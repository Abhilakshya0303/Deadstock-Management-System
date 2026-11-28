import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { issueAuthToken } from "./modules/auth/token.js";
import { app } from "./app.js";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    users: {
      findUnique: vi.fn(),
      create: vi.fn()
    },
    inventoryItem: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      count: vi.fn()
    },
    verificationRecord: { updateMany: vi.fn() },
    listing: { updateMany: vi.fn(), findMany: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(async (work: (tx: unknown) => Promise<unknown>) => work(mockPrisma))
  }
}));

vi.mock("./config/prisma.js", () => ({ prisma: mockPrisma }));

const vendor = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Test Vendor",
  email: "vendor@example.com",
  role: "VENDOR" as const,
  created_at: new Date("2026-01-01T00:00:00.000Z")
};

const inventory = {
  id: "22222222-2222-4222-8222-222222222222",
  vendor_id: vendor.id,
  product_name: "Surplus chairs",
  category: "FURNITURE",
  quantity: 4,
  purchase_date: new Date(Date.now() - 75 * 24 * 60 * 60 * 1000),
  expiry_date: null,
  condition: "GOOD",
  status: "DEADSTOCK_FLAGGED",
  created_at: new Date(),
  deadstock_flagged_at: new Date()
};

describe("Aryan API foundation", () => {
  beforeEach(() => { vi.clearAllMocks(); mockPrisma.listing.findMany.mockResolvedValue([]); });

  it("registers a vendor and returns the shared auth token shape", async () => {
    mockPrisma.users.findUnique.mockResolvedValue(null);
    mockPrisma.users.create.mockResolvedValue({ ...vendor, password_hash: "hidden" });

    const response = await request(app).post("/api/auth/register").send({
      name: vendor.name,
      email: vendor.email,
      password: "Vendor123456!",
      role: "VENDOR"
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ id: vendor.id, role: "VENDOR" });
    expect(response.body.data.token.split(".")).toHaveLength(3);
  });

  it("protects inventory routes and creates vendor-owned inventory", async () => {
    const token = issueAuthToken({ id: vendor.id, role: "VENDOR" }, "dev-only-change-me", "12h");
    mockPrisma.inventoryItem.create.mockResolvedValue(inventory);

    const unauthenticated = await request(app).post("/api/inventory").send({});
    expect(unauthenticated.status).toBe(401);

    const response = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${token}`)
      .send({
        productName: "Surplus chairs",
        category: "FURNITURE",
        quantity: 4,
        purchaseDate: "2025-01-01",
        condition: "GOOD"
      });

    expect(response.status).toBe(201);
    expect(mockPrisma.inventoryItem.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ vendor_id: vendor.id })
    }));
  });

  it("allows the browser order idempotency header from the local frontend origin", async () => {
    const response = await request(app).options("/api/orders")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type,idempotency-key");
    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-headers"]).toContain("Idempotency-Key");
  });

  it("filters aging data using the current lifecycle calculation", async () => {
    const token = issueAuthToken({ id: vendor.id, role: "VENDOR" }, "dev-only-change-me", "12h");
    mockPrisma.inventoryItem.findMany.mockResolvedValue([inventory]);

    const response = await request(app)
      .get("/api/inventory/deadstock")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].status).toBe("DEADSTOCK_FLAGGED");
  });

  it("rejects forged lifecycle status and preserves vendor ownership on updates", async () => {
    const token = issueAuthToken({ id: vendor.id, role: "VENDOR" }, "dev-only-change-me", "12h");
    const forged = await request(app).patch(`/api/inventory/${inventory.id}`)
      .set("Authorization", `Bearer ${token}`).send({ status: "SUBMITTED_FOR_VERIFICATION" });
    expect(forged.status).toBe(400);
    expect(mockPrisma.inventoryItem.update).not.toHaveBeenCalled();

    mockPrisma.inventoryItem.findFirst.mockResolvedValueOnce(null);
    const otherVendor = await request(app).patch(`/api/inventory/${inventory.id}`)
      .set("Authorization", `Bearer ${token}`).send({ quantity: 8 });
    expect(otherVendor.status).toBe(404);
    expect(mockPrisma.inventoryItem.findFirst).toHaveBeenCalledWith({
      where: { id: inventory.id, vendor_id: vendor.id }
    });
  });

  it("invalidates approval and publication when verified inventory changes", async () => {
    const token = issueAuthToken({ id: vendor.id, role: "VENDOR" }, "dev-only-change-me", "12h");
    mockPrisma.inventoryItem.findFirst.mockResolvedValueOnce(inventory).mockResolvedValueOnce(inventory);
    mockPrisma.inventoryItem.update.mockResolvedValueOnce({ ...inventory, quantity: 3 });
    const response = await request(app).patch(`/api/inventory/${inventory.id}`)
      .set("Authorization", `Bearer ${token}`).send({ quantity: 3 });
    expect(response.status).toBe(200);
    expect(mockPrisma.verificationRecord.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { inventory_id: inventory.id, verification_status: "VERIFIED" }, data: { verification_status: "INVALIDATED" }
    }));
    expect(mockPrisma.listing.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { inventory_id: inventory.id, listing_status: "PUBLISHED" }, data: { listing_status: "DRAFT" }
    }));
    expect(mockPrisma.auditLog.create).toHaveBeenCalled();
  });

  it("bounds inventory pagination and retains owner filtering", async () => {
    const token = issueAuthToken({ id: vendor.id, role: "VENDOR" }, "dev-only-change-me", "12h");
    mockPrisma.inventoryItem.findMany.mockResolvedValue([inventory]);
    mockPrisma.inventoryItem.count.mockResolvedValue(1);
    const response = await request(app).get("/api/inventory?page=1&pageSize=10")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.meta).toEqual({ total: 1, page: 1, pageSize: 10 });
    expect(mockPrisma.inventoryItem.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { vendor_id: vendor.id }, skip: 0, take: 10
    }));
    const invalid = await request(app).get("/api/inventory?pageSize=1000")
      .set("Authorization", `Bearer ${token}`);
    expect(invalid.status).toBe(400);
  });

  it("rejects admin inventory mutation and client-owned stock status", async () => {
    const adminToken = issueAuthToken({ id: vendor.id, role: "ADMIN" }, "dev-only-change-me", "12h");
    const admin = await request(app).post("/api/inventory").set("Authorization", `Bearer ${adminToken}`)
      .send({ productName: "Chairs", category: "FURNITURE", quantity: 2, purchaseDate: "2025-01-01", condition: "GOOD" });
    expect(admin.status).toBe(403);
    const vendorToken = issueAuthToken({ id: vendor.id, role: "VENDOR" }, "dev-only-change-me", "12h");
    const forged = await request(app).post("/api/inventory").set("Authorization", `Bearer ${vendorToken}`)
      .send({ productName: "Chairs", category: "FURNITURE", quantity: 2, purchaseDate: "2025-01-01", condition: "GOOD", status: "DEADSTOCK_FLAGGED" });
    expect(forged.status).toBe(400);
    expect(mockPrisma.inventoryItem.create).not.toHaveBeenCalled();
  });

  it("returns a request ID on health responses", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.body).toEqual({ success: true, data: { status: "ok" } });
  });
});
