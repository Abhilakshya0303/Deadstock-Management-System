import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../types/auth.js";
import { evaluateInventoryLifecycle, formatInventoryLifecycleSummary } from "./aging.js";

const inventoryCondition = z.enum(["NEW", "GOOD", "DAMAGED"]);
const inventoryFields = z.object({
  productName: z.string().min(2).max(120),
  category: z.string().min(2).max(120),
  quantity: z.number().int().positive(),
  purchaseDate: z.coerce.date(),
  expiryDate: z.coerce.date().optional().nullable(),
  condition: inventoryCondition
}).strict();
const inventoryCreateSchema = inventoryFields.refine((item) => item.purchaseDate <= new Date(), { message: "Purchase date cannot be in the future", path: ["purchaseDate"] })
  .refine((item) => !item.expiryDate || item.expiryDate >= item.purchaseDate, { message: "Expiry date cannot precede purchase date", path: ["expiryDate"] });
const inventoryUpdateSchema = inventoryFields.partial();
class InventoryConflict extends Error {}
const inventoryListQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(120).optional()
}).strict();

function inventoryWhereForUser(userId: string, role: string) {
  return role === "ADMIN" ? {} : { vendor_id: userId };
}

function mapInventory(item: {
  id: string;
  vendor_id: string;
  product_name: string;
  category: string;
  quantity: number;
  purchase_date: Date;
  expiry_date: Date | null;
  condition: string;
  status: string;
  created_at: Date;
  deadstock_flagged_at: Date | null;
}) {
  const lifecycle = evaluateInventoryLifecycle({
    purchaseDate: item.purchase_date,
    expiryDate: item.expiry_date,
    currentStatus: item.status as "ACTIVE" | "AGING" | "DEADSTOCK_FLAGGED" | "SUBMITTED_FOR_VERIFICATION"
  });
  return {
    ...item,
    status: lifecycle.status,
    deadstock_flagged_at: item.deadstock_flagged_at ?? lifecycle.deadstockFlaggedAt,
    lifecycle: formatInventoryLifecycleSummary(lifecycle)
  };
}

function lifecycleItems(
  items: Parameters<typeof mapInventory>[0][],
  statuses: Array<"AGING" | "DEADSTOCK_FLAGGED">
) {
  return items.map(mapInventory).filter((item) => statuses.includes(item.status as "AGING" | "DEADSTOCK_FLAGGED"));
}

export const inventoryRouter = Router();

inventoryRouter.use(requireAuth, requireRole("VENDOR", "ADMIN"));

inventoryRouter.post("/", requireRole("VENDOR"), async (req, res, next) => {
  try {
    const body = inventoryCreateSchema.parse(req.body);
    const lifecycle = evaluateInventoryLifecycle({
      purchaseDate: body.purchaseDate,
      expiryDate: body.expiryDate ?? null
    });
    const inventory = await prisma.$transaction(async (tx: any) => {
      const item = await tx.inventoryItem.create({ data: {
        vendor_id: req.user!.id,
        product_name: body.productName,
        category: body.category,
        quantity: body.quantity,
        purchase_date: body.purchaseDate,
        expiry_date: body.expiryDate ?? null,
        condition: body.condition,
        status: lifecycle.status,
        deadstock_flagged_at: lifecycle.deadstockFlaggedAt
      } });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "INVENTORY_CREATED", entity_type: "inventoryItem", entity_id: item.id,
        after: { productName: item.product_name, category: item.category, quantity: item.quantity, condition: item.condition, status: item.status },
        request_id: req.requestId ?? null } });
      return item;
    });
    res.status(201).json({ success: true, data: mapInventory(inventory) });
  } catch (error) {
    next(error);
  }
});

inventoryRouter.get("/", async (req, res, next) => {
  try {
    const query = inventoryListQuery.parse(req.query);
    const where = { ...inventoryWhereForUser(req.user!.id, req.user!.role),
      ...(query.category ? { category: { contains: query.category, mode: "insensitive" as const } } : {}) };
    const paginated = query.page !== undefined || query.pageSize !== undefined;
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const inventoryItems = await prisma.inventoryItem.findMany({
      where,
      orderBy: { created_at: "desc" },
      ...(paginated ? { skip: (page - 1) * pageSize, take: pageSize } : {})
    });
    const data = inventoryItems.map(mapInventory);
    if (paginated) {
      const total = await prisma.inventoryItem.count({ where });
      return res.json({ success: true, data, meta: { total, page, pageSize } });
    }
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

inventoryRouter.get("/aging", async (req, res, next) => {
  try {
    const inventoryItems = await prisma.inventoryItem.findMany({
      where: inventoryWhereForUser(req.user!.id, req.user!.role),
      orderBy: { created_at: "desc" }
    });
    res.json({ success: true, data: lifecycleItems(inventoryItems, ["AGING", "DEADSTOCK_FLAGGED"]) });
  } catch (error) {
    next(error);
  }
});

inventoryRouter.get("/deadstock", async (req, res, next) => {
  try {
    const inventoryItems = await prisma.inventoryItem.findMany({
      where: inventoryWhereForUser(req.user!.id, req.user!.role),
      orderBy: { created_at: "desc" }
    });
    res.json({ success: true, data: lifecycleItems(inventoryItems, ["DEADSTOCK_FLAGGED"]) });
  } catch (error) {
    next(error);
  }
});

inventoryRouter.get("/:id", async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const item = await prisma.inventoryItem.findFirst({
      where: { id, ...inventoryWhereForUser(req.user!.id, req.user!.role) }
    });
    if (!item) return res.status(404).json({ success: false, error: { message: "Inventory item not found" } });
    res.json({ success: true, data: mapInventory(item) });
  } catch (error) {
    next(error);
  }
});

inventoryRouter.patch("/:id", requireRole("VENDOR"), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = inventoryUpdateSchema.parse(req.body);
    const existing = await prisma.inventoryItem.findFirst({
      where: { id, ...inventoryWhereForUser(req.user!.id, req.user!.role) }
    });
    if (!existing) return res.status(404).json({ success: false, error: { message: "Inventory item not found" } });
    if (existing.status === "SUBMITTED_FOR_VERIFICATION") {
      const verified = await prisma.verificationRecord.findFirst({ where: { inventory_id: existing.id, verification_status: "VERIFIED" } });
      if (!verified) return res.status(409).json({ success: false, error: { message: "Inventory awaiting verification cannot be edited" } });
    }

    const purchaseDate = body.purchaseDate ?? existing.purchase_date;
    const expiryDate = body.expiryDate === undefined ? existing.expiry_date : body.expiryDate;
    if (purchaseDate > new Date() || (expiryDate && expiryDate < purchaseDate)) {
      return res.status(400).json({ success: false, error: { message: "Invalid purchase or expiry date" } });
    }
    const lifecycle = evaluateInventoryLifecycle({
      purchaseDate,
      expiryDate: expiryDate ?? null,
      currentStatus: existing.status === "SUBMITTED_FOR_VERIFICATION" ? undefined : existing.status as "ACTIVE" | "AGING" | "DEADSTOCK_FLAGGED"
    });

    const updateData = {
        product_name: body.productName ?? existing.product_name,
        category: body.category ?? existing.category,
        quantity: body.quantity ?? existing.quantity,
        purchase_date: purchaseDate,
        expiry_date: expiryDate ?? null,
        condition: body.condition ?? existing.condition,
        status: lifecycle.status,
        deadstock_flagged_at: lifecycle.deadstockFlaggedAt
    };
    const materialChange = updateData.product_name !== existing.product_name || updateData.category !== existing.category ||
      updateData.quantity !== existing.quantity || updateData.purchase_date.getTime() !== existing.purchase_date.getTime() ||
      updateData.expiry_date?.getTime() !== existing.expiry_date?.getTime() || updateData.condition !== existing.condition;
    if (body.quantity !== undefined) {
      const listings = await prisma.listing.findMany({ where: { inventory_id: existing.id }, select: { quantity: true } });
      const listedAvailable = listings.reduce((sum: number, listing: { quantity: number }) => sum + listing.quantity, 0);
      if (body.quantity < listedAvailable) return res.status(409).json({ success: false, error: { message: "Inventory quantity cannot be lower than stock still allocated to listings" } });
    }
    if (!materialChange && existing.status === "SUBMITTED_FOR_VERIFICATION") updateData.status = existing.status;
    const updated = await prisma.$transaction(async (tx: any) => {
      const current = await tx.inventoryItem.findFirst({ where: { id: existing.id, vendor_id: req.user!.id } });
      if (!current || current.quantity !== existing.quantity || current.product_name !== existing.product_name || current.category !== existing.category || current.condition !== existing.condition || current.status !== existing.status || current.purchase_date.getTime() !== existing.purchase_date.getTime() || current.expiry_date?.getTime() !== existing.expiry_date?.getTime()) {
        throw new InventoryConflict("Inventory changed while this update was being prepared; refresh and retry");
      }
      if (body.quantity !== undefined) {
        const listings = await tx.listing.findMany({ where: { inventory_id: existing.id }, select: { quantity: true } });
        const listedAvailable = listings.reduce((sum: number, listing: { quantity: number }) => sum + listing.quantity, 0);
        if (body.quantity < listedAvailable) throw new InventoryConflict("Inventory quantity cannot be lower than stock still allocated to listings");
      }
      if (materialChange) {
        await tx.verificationRecord.updateMany({ where: { inventory_id: existing.id, verification_status: "VERIFIED" },
          data: { verification_status: "INVALIDATED" } });
        await tx.listing.updateMany({ where: { inventory_id: existing.id, listing_status: "PUBLISHED" }, data: { listing_status: "DRAFT" } });
      }
      const item = await tx.inventoryItem.update({ where: { id: existing.id }, data: updateData });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "INVENTORY_UPDATED", entity_type: "inventoryItem", entity_id: existing.id,
        before: { productName: existing.product_name, category: existing.category, quantity: existing.quantity, condition: existing.condition, status: existing.status },
        after: { productName: item.product_name, category: item.category, quantity: item.quantity, condition: item.condition, status: item.status },
        request_id: req.requestId ?? null } });
      return item;
    }, { isolationLevel: "Serializable" });

    res.json({ success: true, data: mapInventory(updated) });
  } catch (error) {
    if (error instanceof InventoryConflict || (error as { code?: string })?.code === "P2034") return res.status(409).json({ success: false, error: { message: error instanceof Error ? error.message : "Inventory changed concurrently; refresh and retry" } });
    next(error);
  }
});

inventoryRouter.delete("/:id", requireRole("VENDOR"), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const existing = await prisma.inventoryItem.findFirst({
      where: { id, ...inventoryWhereForUser(req.user!.id, req.user!.role) },
      select: { id: true }
    });
    if (!existing) return res.status(404).json({ success: false, error: { message: "Inventory item not found" } });
    const [verification, listing] = await Promise.all([
      prisma.verificationRecord.findFirst({ where: { inventory_id: existing.id }, select: { id: true } }),
      prisma.listing.findFirst({ where: { inventory_id: existing.id }, select: { id: true } })
    ]);
    if (verification || listing) return res.status(409).json({ success: false, error: { message: "Inventory with verification or listings cannot be deleted" } });
    await prisma.$transaction(async (tx: any) => {
      await tx.inventoryItem.delete({ where: { id: existing.id } });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "INVENTORY_DELETED", entity_type: "inventoryItem", entity_id: existing.id,
        request_id: req.requestId ?? null } });
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
