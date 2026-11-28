import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { issueAuthToken } from "../auth/token.js";
import { app } from "../../app.js";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    inventoryItem: { findFirst: vi.fn(), update: vi.fn() },
    verificationRecord: { create: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    listing: { create: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    order: { count: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(async (work: (tx: any) => Promise<unknown>) => work(mockPrisma))
  }
}));

vi.mock("../../config/prisma.js", () => ({ prisma: mockPrisma }));

const vendorId = "11111111-1111-4111-8111-111111111111";
const adminId = "33333333-3333-4333-8333-333333333333";
const inventoryId = "22222222-2222-4222-8222-222222222222";
const vendorToken = issueAuthToken({ id: vendorId, role: "VENDOR" }, "dev-only-change-me", "12h");
const adminToken = issueAuthToken({ id: adminId, role: "ADMIN" }, "dev-only-change-me", "12h");

const inventory = {
  id: inventoryId, vendor_id: vendorId, product_name: "Surplus chairs", category: "FURNITURE", quantity: 4,
  condition: "GOOD", status: "DEADSTOCK_FLAGGED"
};
const demoProofKey = `demo:image/png:${Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString("base64")}`;

describe("Person 3 verification and marketplace API", () => {
  beforeEach(() => { vi.clearAllMocks(); mockPrisma.verificationRecord.findMany.mockResolvedValue([]); });

  it("returns persisted admin workflow metrics only to administrators", async () => {
    mockPrisma.verificationRecord.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    mockPrisma.listing.count.mockResolvedValue(4);
    mockPrisma.order.count.mockResolvedValueOnce(3).mockResolvedValueOnce(2).mockResolvedValueOnce(1).mockResolvedValueOnce(5);
    mockPrisma.verificationRecord.findMany.mockResolvedValue([{ submitted_at: new Date("2026-01-01T00:00:00Z"), reviewed_at: new Date("2026-01-01T03:00:00Z") }]);

    const denied = await request(app).get("/api/verification/admin/metrics").set("Authorization", `Bearer ${vendorToken}`);
    expect(denied.status).toBe(403);
    const response = await request(app).get("/api/verification/admin/metrics").set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      pendingReviews: 2,
      averageReviewHours: 3,
      publishedListings: 4,
      orders: { pending: 3, confirmed: 2, cancelled: 1, fulfilled: 5 },
      exceptions: { rejectedVerifications: 1, cancelledOrders: 1 }
    });
  });

  it("automatically verifies a complete, non-regulated deadstock submission", async () => {
    mockPrisma.inventoryItem.findFirst.mockResolvedValue(inventory);
    mockPrisma.verificationRecord.create.mockResolvedValue({ id: "44444444-4444-4444-8444-444444444444" });
    mockPrisma.inventoryItem.update.mockResolvedValue({});

    const response = await request(app)
      .post(`/api/verification/${inventoryId}/submit`)
      .set("Authorization", `Bearer ${vendorToken}`)
      .send({ proofKey: demoProofKey });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ ruleResult: "PASS", verificationStatus: "VERIFIED" });
    expect(mockPrisma.inventoryItem.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "SUBMITTED_FOR_VERIFICATION" } }));
  });

  it("rejects a client-supplied public proof URL instead of treating it as uploaded evidence", async () => {
    mockPrisma.inventoryItem.findFirst.mockResolvedValue(inventory);
    const response = await request(app).post(`/api/verification/${inventoryId}/submit`)
      .set("Authorization", `Bearer ${vendorToken}`).send({ proofKey: "https://example.invalid/proof.png" });
    expect(response.status).toBe(400);
    expect(mockPrisma.verificationRecord.create).not.toHaveBeenCalled();
  });

  it("puts regulated stock in the admin queue and lets only an admin approve it", async () => {
    const regulated = { ...inventory, category: "MEDICAL" };
    mockPrisma.inventoryItem.findFirst.mockResolvedValue(regulated);
    mockPrisma.verificationRecord.create.mockResolvedValue({ id: "44444444-4444-4444-8444-444444444444" });
    mockPrisma.inventoryItem.update.mockResolvedValue({});

    const submitted = await request(app)
      .post(`/api/verification/${inventoryId}/submit`)
      .set("Authorization", `Bearer ${vendorToken}`)
      .send({ proofKey: demoProofKey });
    expect(submitted.body.data).toMatchObject({ ruleResult: "MANUAL_REVIEW", verificationStatus: "MANUAL_REVIEW" });

    mockPrisma.verificationRecord.findMany.mockResolvedValue([{ id: "44444444-4444-4444-8444-444444444444", proof_url: "demo:image/png:aGVsbG8=", inventory: regulated }]);
    const queue = await request(app).get("/api/verification/admin/queue").set("Authorization", `Bearer ${adminToken}`);
    expect(queue.status).toBe(200);
    expect(queue.body.data).toHaveLength(1);

    mockPrisma.verificationRecord.findUnique.mockResolvedValue({ id: "44444444-4444-4444-8444-444444444444", verification_status: "MANUAL_REVIEW", notes: null });
    mockPrisma.verificationRecord.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.verificationRecord.findUnique.mockResolvedValueOnce({ id: "44444444-4444-4444-8444-444444444444", verification_status: "MANUAL_REVIEW", notes: null }).mockResolvedValueOnce({ id: "44444444-4444-4444-8444-444444444444", verification_status: "VERIFIED" });
    const approved = await request(app)
      .patch("/api/verification/44444444-4444-4444-8444-444444444444/review")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "APPROVE", reason: "Evidence is consistent with the submitted stock." });
    expect(approved.status).toBe(200);
    expect(mockPrisma.verificationRecord.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ verification_status: "MANUAL_REVIEW" }), data: expect.objectContaining({ verification_status: "VERIFIED", reviewer_id: adminId }) }));
  });

  it("enforces verified-before-published and exposes only published marketplace entries", async () => {
    mockPrisma.inventoryItem.findFirst.mockResolvedValue(inventory);
    mockPrisma.verificationRecord.findFirst.mockResolvedValue(null);
    const blocked = await request(app).post("/api/listings").set("Authorization", `Bearer ${vendorToken}`).send({ inventoryId, title: "Surplus chairs", description: "Four good-condition office chairs.", price: 850, quantity: 2 });
    expect(blocked.status).toBe(409);

    mockPrisma.verificationRecord.findFirst.mockResolvedValue({ id: "verified-record", verification_status: "VERIFIED" });
    mockPrisma.listing.findMany.mockResolvedValue([]);
    mockPrisma.listing.create.mockResolvedValue({ id: "listing-id", listing_status: "PUBLISHED" });
    const published = await request(app).post("/api/listings").set("Authorization", `Bearer ${vendorToken}`).send({ inventoryId, title: "Surplus chairs", description: "Four good-condition office chairs.", price: 850, quantity: 2 });
    expect(published.status).toBe(201);

    mockPrisma.listing.findMany.mockResolvedValue([{ id: "listing-id", listing_status: "PUBLISHED", inventory: { expiry_date: null } }]);
    mockPrisma.listing.count.mockResolvedValue(1);
    const marketplace = await request(app).get("/api/listings/marketplace?search=chairs");
    expect(marketplace.status).toBe(200);
    expect(marketplace.body.data.items).toHaveLength(1);
  });
});
