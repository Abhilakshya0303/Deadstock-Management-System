import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { PrismaClient } from "@prisma/client";
import { app } from "./app.js";
import { prisma } from "./config/prisma.js";
import { env } from "./config/env.js";
import { hashPassword } from "./modules/auth/password.js";
import { issueAuthToken } from "./modules/auth/token.js";
import { createListingOrder } from "./modules/orders/service.js";

const enabled = process.env.STAGING_INTEGRATION === "1" && !!process.env.DATABASE_URL;
const ids: { vendor?: string; buyers: string[]; inventory?: string; listing?: string } = { buyers: [] };
let vendorToken: string;
let buyerTokens: string[];

describe.skipIf(!enabled)("Deadstock PostgreSQL staging contract", () => {
  beforeAll(async () => {
    const marker = crypto.randomUUID();
    const passwordHash = await hashPassword("StagingOnly123!");
    const vendor = await prisma.users.create({ data: { name: "Staging Vendor", email: `staging-vendor-${marker}@example.invalid`, password_hash: passwordHash, role: "VENDOR" } });
    ids.vendor = vendor.id;
    const buyers = await Promise.all([0, 1].map((index) => prisma.users.create({ data: {
      name: `Staging Buyer ${index}`, email: `staging-buyer-${index}-${marker}@example.invalid`, password_hash: passwordHash, role: "BUYER"
    } })));
    ids.buyers = buyers.map((buyer) => buyer.id);
    vendorToken = issueAuthToken({ id: vendor.id, role: "VENDOR" }, env.JWT_SECRET, env.JWT_EXPIRES_IN);
    buyerTokens = buyers.map((buyer) => issueAuthToken({ id: buyer.id, role: "BUYER" }, env.JWT_SECRET, env.JWT_EXPIRES_IN));
    const inventory = await prisma.inventoryItem.create({ data: {
      vendor_id: vendor.id, product_name: "Staging stock", category: "FURNITURE", quantity: 1,
      purchase_date: new Date(Date.now() - 90 * 86400000), condition: "GOOD", status: "DEADSTOCK_FLAGGED"
    } });
    ids.inventory = inventory.id;
    await prisma.verificationRecord.create({ data: { inventory_id: inventory.id, submitted_by: vendor.id,
      proof_url: "staging-fixture-only", verification_status: "VERIFIED", rule_result: { decision: "PASS", ruleVersion: "staging-fixture" } } });
    const listing = await prisma.listing.create({ data: { inventory_id: inventory.id, vendor_id: vendor.id,
      title: "Staging stock", description: "Staging integration fixture", price: "125.00", quantity: 1,
      listing_status: "PUBLISHED", published_at: new Date() } });
    ids.listing = listing.id;
  });

  afterAll(async () => {
    if (ids.inventory) {
      const orders = await prisma.order.findMany({ where: { vendor_id: ids.vendor }, select: { id: true } });
      const orderIds = orders.map((order: { id: string }) => order.id);
      await prisma.stockMovement.deleteMany({ where: { order_id: { in: orderIds } } });
      await prisma.orderItem.deleteMany({ where: { order_id: { in: orderIds } } });
      await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
      await prisma.auditLog.deleteMany({ where: { actor_id: { in: [ids.vendor, ...ids.buyers] } } });
      await prisma.listing.deleteMany({ where: { inventory_id: ids.inventory } });
      await prisma.verificationRecord.deleteMany({ where: { inventory_id: ids.inventory } });
      await prisma.inventoryItem.delete({ where: { id: ids.inventory } });
    }
    if (ids.buyers.length) await prisma.users.deleteMany({ where: { id: { in: ids.buyers } } });
    if (ids.vendor) await prisma.users.delete({ where: { id: ids.vendor } });
  });

  it("has RLS enabled on every application table", async () => {
    const rows = await prisma.$queryRawUnsafe(
      "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN ('users','inventory_items','verification_records','listings','orders','order_items','stock_movements','audit_logs')"
    ) as Array<{ relname: string; relrowsecurity: boolean }>;
    expect(rows).toHaveLength(8);
    expect(rows.every((row) => row.relrowsecurity)).toBe(true);
    const roles = await prisma.$queryRawUnsafe(
      "SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated')"
    ) as Array<{ rolname: string }>;
    for (const role of roles) {
      let roleSelected = false;
      try {
        await prisma.$transaction(async (tx: any) => {
          await tx.$executeRawUnsafe(role.rolname === "anon" ? "SET LOCAL ROLE anon" : "SET LOCAL ROLE authenticated");
          roleSelected = true;
          const result = await tx.$queryRawUnsafe("SELECT count(*)::int AS count FROM users") as Array<{ count: number }>;
          expect(result[0].count).toBe(0);
        });
      } catch (error) {
        const databaseCode = (error as { code?: string; meta?: { code?: string } }).meta?.code;
        if (!roleSelected || databaseCode !== "42501") throw error;
      }
    }
  });

  it("reserves the last unit once, replays safely, restores once, and counts only fulfillment", async () => {
    const keys = [crypto.randomUUID(), crypto.randomUUID()];
    const attempts = await Promise.allSettled(ids.buyers.map((buyerId, index) => createListingOrder({
      buyerId, listingId: ids.listing!, quantity: 1, idempotencyKey: keys[index]
    })));
    expect(attempts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const winnerIndex = attempts.findIndex((result) => result.status === "fulfilled");
    const winner = attempts[winnerIndex] as PromiseFulfilledResult<Awaited<ReturnType<typeof createListingOrder>>>;
    const orderId = winner.value.order.id;
    expect((await prisma.listing.findUnique({ where: { id: ids.listing } })).quantity).toBe(0);
    expect((await prisma.inventoryItem.findUnique({ where: { id: ids.inventory } })).quantity).toBe(0);
    const replay = await createListingOrder({ buyerId: ids.buyers[winnerIndex], listingId: ids.listing!, quantity: 1, idempotencyKey: keys[winnerIndex] });
    expect(replay.replayed).toBe(true);
    expect(replay.order.id).toBe(orderId);

    const cancelled = await request(app).patch(`/api/orders/${orderId}/cancel`).set("Authorization", `Bearer ${buyerTokens[winnerIndex]}`);
    expect(cancelled.status).toBe(200);
    const cancelledAgain = await request(app).patch(`/api/orders/${orderId}/cancel`).set("Authorization", `Bearer ${buyerTokens[winnerIndex]}`);
    expect(cancelledAgain.status).toBe(200);
    expect((await prisma.listing.findUnique({ where: { id: ids.listing } })).quantity).toBe(1);
    expect((await prisma.inventoryItem.findUnique({ where: { id: ids.inventory } })).quantity).toBe(1);

    const second = await createListingOrder({ buyerId: ids.buyers[winnerIndex], listingId: ids.listing!, quantity: 1, idempotencyKey: crypto.randomUUID() });
    const confirmed = await request(app).patch(`/api/orders/${second.order.id}/confirm`).set("Authorization", `Bearer ${vendorToken}`);
    expect(confirmed.status).toBe(200);
    const fulfilled = await request(app).patch(`/api/orders/${second.order.id}/fulfill`).set("Authorization", `Bearer ${vendorToken}`);
    expect(fulfilled.status).toBe(200);
    expect((await prisma.listing.findUnique({ where: { id: ids.listing } })).quantity).toBe(0);
    expect((await prisma.inventoryItem.findUnique({ where: { id: ids.inventory } })).quantity).toBe(0);
    const metrics = await request(app).get("/api/orders/vendor/metrics").set("Authorization", `Bearer ${vendorToken}`);
    expect(metrics.body.data).toEqual({ fulfilledOrderCount: 1, fulfilledRevenueINR: "125.00" });

    const freshClient = new PrismaClient();
    try {
      expect((await freshClient.order.findUnique({ where: { id: second.order.id } }))?.status).toBe("FULFILLED");
    } finally {
      await freshClient.$disconnect();
    }
  });
});
