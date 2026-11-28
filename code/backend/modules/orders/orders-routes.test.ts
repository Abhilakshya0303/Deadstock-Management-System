import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { issueAuthToken } from "../auth/token.js";
import { app } from "../../app.js";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    listing: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    inventoryItem: { update: vi.fn(), updateMany: vi.fn() },
    verificationRecord: { findFirst: vi.fn() },
    order: { create: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
    orderItem: { create: vi.fn(), count: vi.fn().mockResolvedValue(0) },
    stockMovement: { create: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(async (work: (tx: any) => Promise<unknown>) => work(mockPrisma))
  }
}));

vi.mock("../../config/prisma.js", () => ({ prisma: mockPrisma }));

const vendorId = "11111111-1111-4111-8111-111111111111";
const buyerId = "22222222-2222-4222-8222-222222222222";
const inventoryId = "33333333-3333-4333-8333-333333333333";
const listingId = "44444444-4444-4444-8444-444444444444";
const orderId = "55555555-5555-4555-8555-555555555555";
const buyerToken = issueAuthToken({ id: buyerId, role: "BUYER" }, "dev-only-change-me", "12h");
const vendorToken = issueAuthToken({ id: vendorId, role: "VENDOR" }, "dev-only-change-me", "12h");
const listing = {
  id: listingId, vendor_id: vendorId, inventory_id: inventoryId, title: "Office chairs", price: "125.00", quantity: 5,
  listing_status: "PUBLISHED", inventory: { id: inventoryId, product_name: "Office chairs", quantity: 7, expiry_date: null, vendor_id: vendorId }
};

describe("Person 3 durable order API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires an idempotency key and reserves stock using server prices", async () => {
    const response = await request(app).post("/api/orders").set("Authorization", `Bearer ${buyerToken}`).send({ listingId, quantity: 2 });
    expect(response.status).toBe(400);

    mockPrisma.order.findUnique.mockResolvedValue(null);
    mockPrisma.listing.findFirst.mockResolvedValue(listing);
    mockPrisma.verificationRecord.findFirst.mockResolvedValue({ id: "verified" });
    mockPrisma.listing.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.inventoryItem.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.order.create.mockResolvedValue({ id: orderId, buyer_id: buyerId, vendor_id: vendorId, status: "PENDING", total: "250.00" });
    mockPrisma.orderItem.create.mockResolvedValue({ id: "item-id", listing_id: listingId, quantity: 2, unit_price: "125.00", product_name_snapshot: "Office chairs", listing_title_snapshot: "Office chairs" });

    const created = await request(app).post("/api/orders")
      .set("Authorization", `Bearer ${buyerToken}`).set("Idempotency-Key", "checkout-001")
      .send({ listingId, quantity: 2 });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ id: orderId, buyer_id: buyerId, vendor_id: vendorId, status: "PENDING", total: "250.00" });
    expect(mockPrisma.order.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ buyer_id: buyerId, vendor_id: vendorId, total: expect.anything() }) }));
    expect(mockPrisma.listing.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { quantity: { decrement: 2 } } }));
    expect(mockPrisma.inventoryItem.updateMany).toHaveBeenCalledWith({ where: { id: inventoryId, quantity: { gte: 2 } }, data: { quantity: { decrement: 2 } } });
    expect(mockPrisma.stockMovement.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ movement_type: "RESERVED", quantity_delta: -2, order_id: orderId }) }));
  });

  it("returns the prior order for an identical retry and rejects a changed payload", async () => {
    const prior = { id: orderId, items: [{ listing_id: listingId, quantity: 2 }] };
    mockPrisma.order.findUnique.mockResolvedValue(prior);
    const retry = await request(app).post("/api/orders").set("Authorization", `Bearer ${buyerToken}`).set("Idempotency-Key", "checkout-001").send({ listingId, quantity: 2 });
    expect(retry.status).toBe(200);
    expect(retry.body.meta.replayed).toBe(true);
    expect(mockPrisma.listing.updateMany).not.toHaveBeenCalled();

    const changed = await request(app).post("/api/orders").set("Authorization", `Bearer ${buyerToken}`).set("Idempotency-Key", "checkout-001").send({ listingId, quantity: 3 });
    expect(changed.status).toBe(409);
  });

  it("does not reserve stock if the listing's conditional decrement loses a race", async () => {
    mockPrisma.order.findUnique.mockResolvedValue(null);
    mockPrisma.listing.findFirst.mockResolvedValue(listing);
    mockPrisma.verificationRecord.findFirst.mockResolvedValue({ id: "verified" });
    mockPrisma.listing.updateMany.mockResolvedValue({ count: 0 });
    const response = await request(app).post("/api/orders").set("Authorization", `Bearer ${buyerToken}`).set("Idempotency-Key", "checkout-race").send({ listingId, quantity: 2 });
    expect(response.status).toBe(409);
    expect(mockPrisma.inventoryItem.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.order.create).not.toHaveBeenCalled();
  });

  it("cancels a reservation and releases stock exactly once", async () => {
    const pending = { id: orderId, buyer_id: buyerId, vendor_id: vendorId, status: "PENDING", items: [{ listing_id: listingId, quantity: 2 }] };
    mockPrisma.order.findFirst.mockResolvedValueOnce(pending).mockResolvedValueOnce({ ...pending, status: "CANCELLED" });
    mockPrisma.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.listing.findUnique.mockResolvedValue({ id: listingId, inventory_id: inventoryId });
    mockPrisma.listing.update.mockResolvedValue({});
    mockPrisma.inventoryItem.update.mockResolvedValue({});

    const cancelled = await request(app).patch(`/api/orders/${orderId}/cancel`).set("Authorization", `Bearer ${buyerToken}`);
    expect(cancelled.status).toBe(200);
    expect(mockPrisma.listing.update).toHaveBeenCalledWith({ where: { id: listingId }, data: { quantity: { increment: 2 } } });
    expect(mockPrisma.inventoryItem.update).toHaveBeenCalledWith({ where: { id: inventoryId }, data: { quantity: { increment: 2 } } });
    expect(mockPrisma.stockMovement.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ movement_type: "RELEASED", quantity_delta: 2 }) }));

    const retry = await request(app).patch(`/api/orders/${orderId}/cancel`).set("Authorization", `Bearer ${buyerToken}`);
    expect(retry.status).toBe(200);
    expect(mockPrisma.listing.update).toHaveBeenCalledTimes(1);
  });

  it("requires vendor confirmation, closes a fully fulfilled listing, and records one fulfilled transition", async () => {
    const pending = { id: orderId, vendor_id: vendorId, status: "PENDING", items: [{ listing_id: listingId, quantity: 2 }] };
    const confirmed = { ...pending, status: "CONFIRMED" };
    const fulfilled = { ...pending, status: "FULFILLED" };
    mockPrisma.order.findFirst.mockResolvedValueOnce(pending).mockResolvedValueOnce(confirmed);
    mockPrisma.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.order.findUnique.mockResolvedValueOnce(confirmed).mockResolvedValueOnce(fulfilled);
    mockPrisma.listing.findUnique.mockResolvedValue({ id: listingId, inventory_id: inventoryId, quantity: 0, listing_status: "PUBLISHED" });
    mockPrisma.listing.updateMany.mockResolvedValue({ count: 1 });

    const confirm = await request(app).patch(`/api/orders/${orderId}/confirm`).set("Authorization", `Bearer ${vendorToken}`);
    expect(confirm.status).toBe(200);
    expect(confirm.body.data.status).toBe("CONFIRMED");
    const fulfill = await request(app).patch(`/api/orders/${orderId}/fulfill`).set("Authorization", `Bearer ${vendorToken}`);
    expect(fulfill.status).toBe(200);
    expect(fulfill.body.data.status).toBe("FULFILLED");
    expect(mockPrisma.stockMovement.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ movement_type: "FULFILLED", quantity_delta: 0 }) }));
    expect(mockPrisma.listing.updateMany).toHaveBeenCalledWith({ where: { id: listingId, listing_status: "PUBLISHED", quantity: 0 }, data: { listing_status: "SOLD" } });
  });

  it("reports vendor metrics from fulfilled orders only", async () => {
    mockPrisma.order.findMany.mockResolvedValue([{ total: "10.50" }, { total: "4.25" }]);
    const response = await request(app).get("/api/orders/vendor/metrics").set("Authorization", `Bearer ${vendorToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ fulfilledOrderCount: 2, fulfilledRevenueINR: "14.75" });
    expect(mockPrisma.order.findMany).toHaveBeenCalledWith({ where: { vendor_id: vendorId, status: "FULFILLED" }, select: { total: true } });
  });
});
