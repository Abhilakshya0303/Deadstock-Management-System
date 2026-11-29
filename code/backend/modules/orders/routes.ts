import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole, type AuthenticatedUser } from "../../types/auth.js";
import { createListingOrder, OrderServiceError } from "./service.js";

const createSchema = z.object({ listingId: z.string().uuid(), quantity: z.number().int().positive().max(10000) }).strict();
export const orderRouter = Router();

function fail(res: any, error: unknown, next: (error: unknown) => void) {
  if (error instanceof OrderServiceError) return res.status(error.status).json({ success: false, error: { message: error.message } });
  if ((error as { code?: string })?.code === "P2034") return res.status(409).json({ success: false, error: { message: "Order state changed concurrently; refresh and retry" } });
  next(error);
}

async function orderForActor(orderId: string, user: AuthenticatedUser) {
  const where = user.role === "ADMIN" ? { id: orderId } : user.role === "BUYER" ? { id: orderId, buyer_id: user.id } : { id: orderId, vendor_id: user.id };
  return prisma.order.findFirst({ where, include: { items: { include: { listing: true } } } });
}

orderRouter.post("/", requireAuth, requireRole("BUYER"), async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const key = req.get("Idempotency-Key")?.trim();
    if (!key || key.length > 120) return res.status(400).json({ success: false, error: { message: "Idempotency-Key header is required (maximum 120 characters)" } });
    const result = await createListingOrder({ buyerId: req.user!.id, listingId: body.listingId, quantity: body.quantity, idempotencyKey: key, requestId: req.requestId });
    res.status(result.replayed ? 200 : 201).json({ success: true, data: result.order, meta: { replayed: result.replayed } });
  } catch (error) { fail(res, error, next); }
});

orderRouter.get("/vendor/metrics", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const fulfilled = await prisma.order.findMany({ where: { vendor_id: req.user!.id, status: "FULFILLED" }, select: { total: true } });
    const revenue = fulfilled.reduce((sum: Prisma.Decimal, row: any) => sum.add(row.total), new Prisma.Decimal(0));
    res.json({ success: true, data: { fulfilledOrderCount: fulfilled.length, fulfilledRevenueINR: revenue.toFixed(2) } });
  } catch (error) { fail(res, error, next); }
});

orderRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const where = req.user!.role === "ADMIN" ? {} : req.user!.role === "BUYER" ? { buyer_id: req.user!.id } : { vendor_id: req.user!.id };
    const orders = await prisma.order.findMany({ where, include: { items: true }, orderBy: { created_at: "desc" } });
    res.json({ success: true, data: orders });
  } catch (error) { fail(res, error, next); }
});

orderRouter.get("/:orderId", requireAuth, async (req, res, next) => {
  try {
    const orderId = z.string().uuid().parse(req.params.orderId);
    const order = await orderForActor(orderId, req.user!);
    if (!order) return res.status(404).json({ success: false, error: { message: "Order not found" } });
    res.json({ success: true, data: order });
  } catch (error) { fail(res, error, next); }
});

orderRouter.patch("/:orderId/confirm", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const orderId = z.string().uuid().parse(req.params.orderId);
    const order = await prisma.order.findFirst({ where: { id: orderId, vendor_id: req.user!.id } });
    if (!order) return res.status(404).json({ success: false, error: { message: "Order not found" } });
    if (order.status === "CONFIRMED") return res.json({ success: true, data: order });
    if (order.status !== "PENDING") return res.status(409).json({ success: false, error: { message: "Only pending orders can be confirmed" } });
    const changed = await prisma.$transaction(async (tx: any) => {
      const result = await tx.order.updateMany({ where: { id: order.id, vendor_id: req.user!.id, status: "PENDING" }, data: { status: "CONFIRMED" } });
      if (result.count !== 1) return false;
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "ORDER_CONFIRMED", entity_type: "order", entity_id: order.id, before: { status: "PENDING" }, after: { status: "CONFIRMED" }, request_id: req.requestId ?? null } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!changed) return res.status(409).json({ success: false, error: { message: "Order status changed; refresh and try again" } });
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include: { items: true } });
    res.json({ success: true, data: updated });
  } catch (error) { fail(res, error, next); }
});

orderRouter.patch("/:orderId/cancel", requireAuth, requireRole("BUYER", "VENDOR"), async (req, res, next) => {
  try {
    const orderId = z.string().uuid().parse(req.params.orderId);
    const where = req.user!.role === "BUYER" ? { id: orderId, buyer_id: req.user!.id } : { id: orderId, vendor_id: req.user!.id };
    const order = await prisma.order.findFirst({ where, include: { items: true } });
    if (!order) return res.status(404).json({ success: false, error: { message: "Order not found" } });
    if (order.status === "CANCELLED") return res.json({ success: true, data: order });
    if (order.status !== "PENDING" && order.status !== "CONFIRMED") return res.status(409).json({ success: false, error: { message: "Only pending or confirmed orders can be cancelled" } });
    const changed = await prisma.$transaction(async (tx: any) => {
      const result = await tx.order.updateMany({ where: { id: order.id, status: { in: ["PENDING", "CONFIRMED"] } }, data: { status: "CANCELLED", cancelled_at: new Date() } });
      if (result.count !== 1) return false;
      for (const item of order.items) {
        const listing = await tx.listing.findUnique({ where: { id: item.listing_id }, select: { id: true, inventory_id: true } });
        if (!listing) throw new OrderServiceError(409, "The original listing is unavailable; stock release needs review");
        await tx.listing.update({ where: { id: listing.id }, data: { quantity: { increment: item.quantity } } });
        await tx.inventoryItem.update({ where: { id: listing.inventory_id }, data: { quantity: { increment: item.quantity } } });
        await tx.stockMovement.create({ data: { inventory_id: listing.inventory_id, listing_id: listing.id, order_id: order.id, actor_id: req.user!.id, movement_type: "RELEASED", quantity_delta: item.quantity, reason: "Cancelled order stock released" } });
      }
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "ORDER_CANCELLED", entity_type: "order", entity_id: order.id, before: { status: order.status }, after: { status: "CANCELLED" }, request_id: req.requestId ?? null } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!changed) return res.status(409).json({ success: false, error: { message: "Order status changed; refresh and try again" } });
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include: { items: true } });
    res.json({ success: true, data: updated });
  } catch (error) { fail(res, error, next); }
});

orderRouter.patch("/:orderId/fulfill", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const orderId = z.string().uuid().parse(req.params.orderId);
    const order = await prisma.order.findFirst({ where: { id: orderId, vendor_id: req.user!.id }, include: { items: true } });
    if (!order) return res.status(404).json({ success: false, error: { message: "Order not found" } });
    if (order.status === "FULFILLED") return res.json({ success: true, data: order });
    if (order.status !== "CONFIRMED") return res.status(409).json({ success: false, error: { message: "Only confirmed orders can be fulfilled" } });
    const changed = await prisma.$transaction(async (tx: any) => {
      const result = await tx.order.updateMany({ where: { id: order.id, vendor_id: req.user!.id, status: "CONFIRMED" }, data: { status: "FULFILLED", fulfilled_at: new Date() } });
      if (result.count !== 1) return false;
      for (const item of order.items) {
        const listing = await tx.listing.findUnique({ where: { id: item.listing_id }, select: { id: true, inventory_id: true, quantity: true, listing_status: true } });
        if (!listing) throw new OrderServiceError(409, "The original listing is unavailable; fulfillment needs review");
        await tx.stockMovement.create({ data: { inventory_id: listing.inventory_id, listing_id: item.listing_id, order_id: order.id, actor_id: req.user!.id, movement_type: "FULFILLED", quantity_delta: 0, reason: "Previously reserved stock fulfilled; available quantities were reduced at reservation" } });
        const remainingReservations = await tx.orderItem.count({ where: { listing_id: listing.id, order: { is: { status: { in: ["PENDING", "CONFIRMED"] } } } } });
        if (listing.listing_status === "PUBLISHED" && listing.quantity === 0 && remainingReservations === 0) {
          const sold = await tx.listing.updateMany({ where: { id: listing.id, listing_status: "PUBLISHED", quantity: 0 }, data: { listing_status: "SOLD" } });
          if (sold.count === 1) await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "LISTING_SOLD", entity_type: "listing", entity_id: listing.id, before: { listingStatus: "PUBLISHED", quantity: 0 }, after: { listingStatus: "SOLD", fulfilledOrderId: order.id }, request_id: req.requestId ?? null } });
        }
      }
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "ORDER_FULFILLED", entity_type: "order", entity_id: order.id, before: { status: "CONFIRMED" }, after: { status: "FULFILLED" }, request_id: req.requestId ?? null } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!changed) return res.status(409).json({ success: false, error: { message: "Order status changed; refresh and try again" } });
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include: { items: true } });
    res.json({ success: true, data: updated });
  } catch (error) { fail(res, error, next); }
});
