import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../types/auth.js";
import { getListingPublicationError } from "./listing-policy.js";

const listingSchema = z.object({ inventoryId: z.string().uuid(), title: z.string().min(3).max(120), description: z.string().min(10).max(2000), price: z.number().nonnegative(), quantity: z.number().int().positive() });
const marketplaceQuery = z.object({ search: z.string().trim().max(120).optional(), category: z.string().trim().max(120).optional(), condition: z.enum(["NEW", "GOOD", "DAMAGED"]).optional(), minPrice: z.coerce.number().nonnegative().optional(), maxPrice: z.coerce.number().nonnegative().optional(), sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"), page: z.coerce.number().int().positive().default(1), pageSize: z.coerce.number().int().min(1).max(50).default(12) });
const listingUpdateSchema = z.object({ title: z.string().min(3).max(120).optional(), description: z.string().min(10).max(2000).optional(), price: z.number().nonnegative().optional(), quantity: z.number().int().positive().optional(), listing_status: z.enum(["DRAFT", "PUBLISHED"]).optional() }).refine((value) => Object.keys(value).length > 0);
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
    const listing = await prisma.listing.create({ data: { inventory_id: inventory.id, vendor_id: req.user!.id, title: body.title, description: body.description, price: body.price, quantity: body.quantity, listing_status: "PUBLISHED", published_at: new Date() } });
    res.status(201).json({ success: true, data: listing });
  } catch (error) { next(error); }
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
    const where: Prisma.listingWhereInput = { listing_status: "PUBLISHED", inventory: { is: inventoryFilter }, ...(query.search ? { title: { contains: query.search, mode: "insensitive" } } : {}), ...(query.minPrice !== undefined || query.maxPrice !== undefined ? { price: { ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}) } } : {}) };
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

listingRouter.get("/:listingId", async (req, res, next) => {
  try {
    const id = req.params.listingId;
    if (typeof id !== "string") return res.status(400).json({ success: false, error: { message: "Invalid listing ID" } });
    const listing = await prisma.listing.findFirst({ where: { id, listing_status: "PUBLISHED" }, include: { inventory: true } });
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
    const existing = await prisma.listing.findFirst({ where: { id, vendor_id: req.user!.id }, include: { inventory: true } });
    if (!existing) return res.status(404).json({ success: false, error: { message: "Listing not found" } });
    if ((body.quantity ?? existing.quantity) > existing.inventory.quantity) return res.status(400).json({ success: false, error: { message: "Listing quantity exceeds available inventory" } });
    const willBePublished = (body.listing_status ?? existing.listing_status) === "PUBLISHED";
    if (willBePublished) {
      const verified = await prisma.verificationRecord.findFirst({ where: { inventory_id: existing.inventory_id, verification_status: "VERIFIED" } });
      const reason = getListingPublicationError(verified?.verification_status, body.quantity ?? existing.quantity, existing.inventory.quantity);
      if (reason) return res.status(409).json({ success: false, error: { message: reason } });
      if (existing.inventory.expiry_date && existing.inventory.expiry_date.getTime() < Date.now()) return res.status(409).json({ success: false, error: { message: "Expired inventory cannot be published" } });
    }
    const updated = await prisma.listing.update({ where: { id }, data: { ...body, published_at: body.listing_status === "PUBLISHED" ? new Date() : existing.published_at } });
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});

// Prototype-only buyer action. It intentionally does not take payment or reduce stock;
// a later production phase can replace this with orders/reservations persisted in Prisma.
listingRouter.post("/:listingId/reserve", requireAuth, requireRole("BUYER"), async (req, res, next) => {
  try {
    const listingId = req.params.listingId;
    if (typeof listingId !== "string") return res.status(400).json({ success: false, error: { message: "Invalid listing ID" } });
    const listing = await prisma.listing.findFirst({ where: { id: listingId, listing_status: "PUBLISHED" } });
    if (!listing) return res.status(404).json({ success: false, error: { message: "Published listing not found" } });
    res.status(201).json({ success: true, data: { listingId, buyerId: req.user!.id, message: "Interest recorded. The vendor will be contacted in the next stage." } });
  } catch (error) { next(error); }
});
