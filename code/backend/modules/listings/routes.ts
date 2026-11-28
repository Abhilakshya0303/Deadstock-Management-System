import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../types/auth.js";
import { getListingPublicationError } from "./listing-policy.js";
import { createListingOrder, OrderServiceError } from "../orders/service.js";

const listingSchema = z.object({ inventoryId: z.string().uuid(), title: z.string().min(3).max(120), description: z.string().min(10).max(2000), price: z.number().min(0).max(99_999_999.99), quantity: z.number().int().positive().max(2_147_483_647) });
const marketplaceQuery = z.object({ search: z.string().trim().max(120).optional(), category: z.string().trim().max(120).optional(), condition: z.enum(["NEW", "GOOD", "DAMAGED"]).optional(), minPrice: z.coerce.number().nonnegative().optional(), maxPrice: z.coerce.number().nonnegative().optional(), sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"), page: z.coerce.number().int().positive().default(1), pageSize: z.coerce.number().int().min(1).max(50).default(12) });
const listingUpdateSchema = z.object({ title: z.string().min(3).max(120).optional(), description: z.string().min(10).max(2000).optional(), price: z.number().min(0).max(99_999_999.99).optional(), quantity: z.number().int().positive().max(2_147_483_647).optional(), listing_status: z.enum(["DRAFT", "PUBLISHED"]).optional() }).refine((value) => Object.keys(value).length > 0);
export const listingRouter = Router();

listingRouter.post("/", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const body = listingSchema.parse(req.body);
    const inventory = await prisma.inventoryItem.findFirst({ where: { id: body.inventoryId, vendor_id: req.user!.id } });
    if (!inventory) return res.status(404).json({ success: false, error: { message: "Inventory item not found" } });
    if (inventory.status !== "DEADSTOCK_FLAGGED" && inventory.status !== "SUBMITTED_FOR_VERIFICATION") return res.status(409).json({ success: false, error: { message: "Only flagged deadstock can be listed" } });
    if (inventory.expiry_date && inventory.expiry_date.getTime() < Date.now()) return res.status(409).json({ success: false, error: { message: "Expired inventory cannot be published" } });
    const verified = await prisma.verificationRecord.findFirst({ where: { inventory_id: inventory.id, verification_status: "VERIFIED" } });
    const publicationError = getListingPublicationError(verified?.verification_status, body.quantity, inventory.quantity);
    if (publicationError) return res.status(verified ? 400 : 409).json({ success: false, error: { message: publicationError } });
    const listing = await prisma.$transaction(async (tx: any) => {
      const current = await tx.inventoryItem.findFirst({ where: { id: inventory.id, vendor_id: req.user!.id } });
      const currentVerification = await tx.verificationRecord.findFirst({ where: { inventory_id: inventory.id, verification_status: "VERIFIED" } });
      const publicationFailure = getListingPublicationError(currentVerification?.verification_status, body.quantity, current?.quantity ?? 0);
      if (!current || (current.status !== "DEADSTOCK_FLAGGED" && current.status !== "SUBMITTED_FOR_VERIFICATION") || publicationFailure || (current.expiry_date && current.expiry_date.getTime() < Date.now())) throw new OrderServiceError(409, publicationFailure ?? "Inventory is no longer eligible for listing");
      const existingListings = await tx.listing.findMany({ where: { inventory_id: inventory.id }, select: { quantity: true } });
      const allocated = existingListings.reduce((sum: number, row: any) => sum + row.quantity, 0);
      if (allocated + body.quantity > current.quantity) throw new OrderServiceError(409, "Published and paused listing quantities exceed available inventory");
      const created = await tx.listing.create({ data: { inventory_id: inventory.id, vendor_id: req.user!.id, title: body.title, description: body.description, price: body.price, quantity: body.quantity, listing_status: "PUBLISHED", published_at: new Date() } });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "LISTING_PUBLISHED", entity_type: "listing", entity_id: created.id, after: { inventoryId: inventory.id, title: created.title, quantity: created.quantity, price: String(created.price) }, request_id: req.requestId ?? null } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    res.status(201).json({ success: true, data: listing });
  } catch (error) {
    if (error instanceof OrderServiceError) return res.status(error.status).json({ success: false, error: { message: error.message } });
    if ((error as { code?: string })?.code === "P2034") return res.status(409).json({ success: false, error: { message: "Inventory changed while the listing was being created; refresh and retry" } });
    next(error);
  }
});

listingRouter.get("/marketplace", async (req, res, next) => {
  try {
    const query = marketplaceQuery.parse(req.query);
    if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) return res.status(400).json({ success: false, error: { message: "minPrice cannot exceed maxPrice" } });
    const now = new Date();
    const inventoryFilter = {
      ...(query.category ? { category: { contains: query.category, mode: "insensitive" as const } } : {}),
      ...(query.condition ? { condition: query.condition } : {}),
      verification_records: { some: { verification_status: "VERIFIED" as const } },
      OR: [{ expiry_date: null }, { expiry_date: { gte: now } }]
    };
    const where: Prisma.listingWhereInput = { listing_status: "PUBLISHED", quantity: { gt: 0 }, inventory: { is: inventoryFilter }, ...(query.search ? { title: { contains: query.search, mode: "insensitive" } } : {}), ...(query.minPrice !== undefined || query.maxPrice !== undefined ? { price: { ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}) } } : {}) };
    const orderBy = query.sort === "price_asc" ? { price: "asc" as const } : query.sort === "price_desc" ? { price: "desc" as const } : { published_at: "desc" as const };
    const [listings, total] = await Promise.all([
      prisma.listing.findMany({ where, include: { inventory: true }, orderBy, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      prisma.listing.count({ where })
    ]);
    res.json({ success: true, data: { items: listings, total, page: query.page, pageSize: query.pageSize } });
  } catch (error) { next(error); }
});

listingRouter.get("/mine", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try { const listings = await prisma.listing.findMany({ where: { vendor_id: req.user!.id }, include: { inventory: true }, orderBy: { created_at: "desc" } }); res.json({ success: true, data: listings }); }
  catch (error) { next(error); }
});

listingRouter.get("/eligible-inventory", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const candidates = await prisma.inventoryItem.findMany({ where: { vendor_id: req.user!.id } });
    const eligible = [];
    for (const item of candidates) {
      if (item.status !== "DEADSTOCK_FLAGGED" && item.status !== "SUBMITTED_FOR_VERIFICATION") continue;
      if (item.expiry_date && item.expiry_date.getTime() < Date.now()) continue;
      const verification = await prisma.verificationRecord.findFirst({ where: { inventory_id: item.id, verification_status: "VERIFIED" } });
      if (!verification) continue;
      const existing = await prisma.listing.findMany({ where: { inventory_id: item.id }, select: { quantity: true } });
      const allocated = existing.reduce((sum: number, listing: any) => sum + listing.quantity, 0);
      eligible.push({ id: item.id, product_name: item.product_name, category: item.category, condition: item.condition, available_quantity: Math.max(0, item.quantity - allocated) });
    }
    res.json({ success: true, data: eligible });
  } catch (error) { next(error); }
});

listingRouter.get("/:listingId", async (req, res, next) => {
  try {
    const id = req.params.listingId;
    if (typeof id !== "string") return res.status(400).json({ success: false, error: { message: "Invalid listing ID" } });
    const listing = await prisma.listing.findFirst({ where: { id, listing_status: "PUBLISHED", quantity: { gt: 0 } }, include: { inventory: true } });
    if (!listing || (listing.inventory.expiry_date && listing.inventory.expiry_date.getTime() < Date.now())) return res.status(404).json({ success: false, error: { message: "Published listing not found" } });
    const verified = await prisma.verificationRecord.findFirst({ where: { inventory_id: listing.inventory_id, verification_status: "VERIFIED" } });
    if (!verified) return res.status(404).json({ success: false, error: { message: "Published listing not found" } });
    res.json({ success: true, data: listing });
  } catch (error) { next(error); }
});

listingRouter.patch("/:listingId", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const id = req.params.listingId;
    if (typeof id !== "string") return res.status(400).json({ success: false, error: { message: "Invalid listing ID" } });
    const body = listingUpdateSchema.parse(req.body);
    const updated = await prisma.$transaction(async (tx: any) => {
      const existing = await tx.listing.findFirst({ where: { id, vendor_id: req.user!.id }, include: { inventory: true } });
      if (!existing) throw new OrderServiceError(404, "Listing not found");
      const currentQuantity = body.quantity ?? existing.quantity;
      const siblingListings = await tx.listing.findMany({ where: { inventory_id: existing.inventory_id, id: { not: id } }, select: { quantity: true } });
      const allocatedElsewhere = siblingListings.reduce((sum: number, row: any) => sum + row.quantity, 0);
      if (currentQuantity + allocatedElsewhere > existing.inventory.quantity) throw new OrderServiceError(409, "Listing quantities exceed currently available inventory");
      const willBePublished = (body.listing_status ?? existing.listing_status) === "PUBLISHED";
      if (willBePublished) {
        const verified = await tx.verificationRecord.findFirst({ where: { inventory_id: existing.inventory_id, verification_status: "VERIFIED" } });
        const reason = getListingPublicationError(verified?.verification_status, currentQuantity, existing.inventory.quantity);
        if (reason) throw new OrderServiceError(409, reason);
        if (existing.inventory.expiry_date && existing.inventory.expiry_date.getTime() < Date.now()) throw new OrderServiceError(409, "Expired inventory cannot be published");
      }
      const result = await tx.listing.update({ where: { id }, data: { ...body, published_at: body.listing_status === "PUBLISHED" ? new Date() : existing.published_at } });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: body.listing_status === "PUBLISHED" ? "LISTING_PUBLISHED" : body.listing_status === "DRAFT" ? "LISTING_PAUSED" : "LISTING_UPDATED", entity_type: "listing", entity_id: id, before: { title: existing.title, quantity: existing.quantity, listingStatus: existing.listing_status, price: String(existing.price) }, after: { title: result.title, quantity: result.quantity, listingStatus: result.listing_status, price: String(result.price) }, request_id: req.requestId ?? null } });
      return result;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    res.json({ success: true, data: updated });
  } catch (error) {
    if (error instanceof OrderServiceError) return res.status(error.status).json({ success: false, error: { message: error.message } });
    if ((error as { code?: string })?.code === "P2034") return res.status(409).json({ success: false, error: { message: "Listing stock changed concurrently; refresh and retry" } });
    next(error);
  }
});

listingRouter.delete("/:listingId", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const id = req.params.listingId;
    if (typeof id !== "string") return res.status(400).json({ success: false, error: { message: "Invalid listing ID" } });
    const listing = await prisma.listing.findFirst({ where: { id, vendor_id: req.user!.id } });
    if (!listing) return res.status(404).json({ success: false, error: { message: "Listing not found" } });
    await prisma.$transaction(async (tx: any) => {
      await tx.listing.update({ where: { id }, data: { listing_status: "DRAFT", quantity: 0 } });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "LISTING_WITHDRAWN", entity_type: "listing", entity_id: id, before: { quantity: listing.quantity, listingStatus: listing.listing_status }, after: { quantity: 0, listingStatus: "DRAFT" }, request_id: req.requestId ?? null } });
    });
    res.status(204).send();
  } catch (error) { next(error); }
});

listingRouter.post("/:listingId/reserve", requireAuth, requireRole("BUYER"), async (req, res, next) => {
  try {
    const listingId = req.params.listingId;
    if (typeof listingId !== "string") return res.status(400).json({ success: false, error: { message: "Invalid listing ID" } });
    const quantity = z.object({ quantity: z.number().int().positive().max(10000) }).strict().parse(req.body).quantity;
    const idempotencyKey = req.get("Idempotency-Key")?.trim();
    if (!idempotencyKey || idempotencyKey.length > 120) return res.status(400).json({ success: false, error: { message: "Idempotency-Key header is required (maximum 120 characters)" } });
    const result = await createListingOrder({ buyerId: req.user!.id, listingId, quantity, idempotencyKey, requestId: req.requestId });
    res.status(result.replayed ? 200 : 201).json({ success: true, data: result.order, meta: { replayed: result.replayed } });
  } catch (error) {
    if (error instanceof OrderServiceError) return res.status(error.status).json({ success: false, error: { message: error.message } });
    next(error);
  }
});
