import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";

export class OrderServiceError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

function idempotencyMatches(order: any, listingId: string, quantity: number): boolean {
  return order?.items?.length === 1 && order.items[0].listing_id === listingId && order.items[0].quantity === quantity;
}

async function getPriorOrder(db: any, buyerId: string, key: string) {
  return db.order.findUnique({ where: { buyer_id_idempotency_key: { buyer_id: buyerId, idempotency_key: key } }, include: { items: true } });
}

export async function createListingOrder(input: {
  buyerId: string;
  listingId: string;
  quantity: number;
  idempotencyKey: string;
  requestId?: string;
}) {
  const create = async (db: any) => {
    const prior = await getPriorOrder(db, input.buyerId, input.idempotencyKey);
    if (prior) {
      if (!idempotencyMatches(prior, input.listingId, input.quantity)) throw new OrderServiceError(409, "Idempotency key was already used for a different order request");
      return { order: prior, replayed: true };
    }

    const listing = await db.listing.findFirst({ where: { id: input.listingId, listing_status: "PUBLISHED" }, include: { inventory: true } });
    if (!listing) throw new OrderServiceError(404, "Published listing not found");
    if (listing.vendor_id === input.buyerId) throw new OrderServiceError(409, "Vendors cannot order their own listings");
    if (listing.inventory.expiry_date && listing.inventory.expiry_date.getTime() < Date.now()) throw new OrderServiceError(409, "Expired inventory cannot be ordered");
    const verified = await db.verificationRecord.findFirst({ where: { inventory_id: listing.inventory_id, verification_status: "VERIFIED" } });
    if (!verified) throw new OrderServiceError(409, "Listing verification is no longer valid");

    const eligibility: Prisma.listingWhereInput = {
      id: listing.id,
      listing_status: "PUBLISHED",
      quantity: { gte: input.quantity },
      inventory: { is: {
        verification_records: { some: { verification_status: "VERIFIED" } },
        OR: [{ expiry_date: null }, { expiry_date: { gte: new Date() } }]
      } }
    };
    const listingStock = await db.listing.updateMany({ where: eligibility, data: { quantity: { decrement: input.quantity } } });
    if (listingStock.count !== 1) throw new OrderServiceError(409, "Listing availability changed; refresh and try again");
    const inventoryStock = await db.inventoryItem.updateMany({ where: { id: listing.inventory_id, quantity: { gte: input.quantity } }, data: { quantity: { decrement: input.quantity } } });
    if (inventoryStock.count !== 1) throw new OrderServiceError(409, "Inventory availability changed; refresh and try again");

    const unitPrice = new Prisma.Decimal(String(listing.price));
    const total = unitPrice.mul(input.quantity);
    if (total.gt("9999999999.99")) throw new OrderServiceError(400, "Order total exceeds the supported INR amount");
    const order = await db.order.create({ data: {
      buyer_id: input.buyerId,
      vendor_id: listing.vendor_id,
      idempotency_key: input.idempotencyKey,
      status: "PENDING",
      currency: "INR",
      total
    } });
    const orderItem = await db.orderItem.create({ data: {
      order_id: order.id,
      listing_id: listing.id,
      quantity: input.quantity,
      unit_price: unitPrice,
      product_name_snapshot: listing.inventory.product_name,
      listing_title_snapshot: listing.title
    } });
    order.items = [orderItem];
    await db.stockMovement.create({ data: { inventory_id: listing.inventory_id, listing_id: listing.id, order_id: order.id, actor_id: input.buyerId, movement_type: "RESERVED", quantity_delta: -input.quantity, reason: "Listing stock reserved for order" } });
    await db.auditLog.create({ data: {
      actor_id: input.buyerId,
      action: "ORDER_RESERVED",
      entity_type: "order",
      entity_id: order.id,
      before: { listingQuantity: listing.quantity, inventoryQuantity: listing.inventory.quantity },
      after: { status: order.status, quantity: input.quantity, total: total.toString() },
      request_id: input.requestId ?? null
    } });
    return { order, replayed: false };
  };

  try {
    return await prisma.$transaction(create, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") {
      const prior = await getPriorOrder(prisma, input.buyerId, input.idempotencyKey);
      if (prior && idempotencyMatches(prior, input.listingId, input.quantity)) return { order: prior, replayed: true };
      if (prior) throw new OrderServiceError(409, "Idempotency key was already used for a different order request");
    }
    if ((error as { code?: string })?.code === "P2034") throw new OrderServiceError(409, "Stock changed during checkout; retry with the same idempotency key");
    throw error;
  }
}
