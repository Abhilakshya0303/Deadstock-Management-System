import { Router } from "express";
import { Prisma } from "@prisma/client";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../types/auth.js";
import { runVerificationRules } from "./rule-engine.js";
import { createProofViewUrl, proofKeyBelongsToInventory, ProofValidationError, uploadProof } from "./storage.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const submitSchema = z.object({ proofKey: z.string().min(1).max(1000), notes: z.string().max(1000).optional() });
const reviewSchema = z.object({ decision: z.enum(["APPROVE", "REJECT"]), reason: z.string().trim().min(5).max(1000) });

class VerificationConflict extends Error {
  constructor(message: string) { super(message); }
}

export const verificationRouter = Router();

verificationRouter.get("/admin/metrics", requireAuth, requireRole("ADMIN"), async (_req, res, next) => {
  try {
    const [pendingReviews, rejectedVerifications, publishedListings, pendingOrders, confirmedOrders, cancelledOrders, fulfilledOrders, reviewed] = await Promise.all([
      prisma.verificationRecord.count({ where: { verification_status: "MANUAL_REVIEW" } }),
      prisma.verificationRecord.count({ where: { verification_status: "REJECT" } }),
      prisma.listing.count({ where: { listing_status: "PUBLISHED", quantity: { gt: 0 } } }),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.count({ where: { status: "CONFIRMED" } }),
      prisma.order.count({ where: { status: "CANCELLED" } }),
      prisma.order.count({ where: { status: "FULFILLED" } }),
      prisma.verificationRecord.findMany({ where: { reviewed_at: { not: null } }, select: { submitted_at: true, reviewed_at: true } })
    ]);
    const durations = reviewed
      .filter((record: { submitted_at: Date; reviewed_at: Date | null }) => record.reviewed_at)
      .map((record: { submitted_at: Date; reviewed_at: Date }) => record.reviewed_at.getTime() - record.submitted_at.getTime())
      .filter((duration: number) => duration >= 0);
    const averageReviewHours = durations.length
      ? Number((durations.reduce((sum: number, duration: number) => sum + duration, 0) / durations.length / 3_600_000).toFixed(1))
      : null;
    res.json({ success: true, data: {
      pendingReviews,
      averageReviewHours,
      publishedListings,
      orders: { pending: pendingOrders, confirmed: confirmedOrders, cancelled: cancelledOrders, fulfilled: fulfilledOrders },
      exceptions: { rejectedVerifications, cancelledOrders }
    } });
  } catch (error) { next(error); }
});

verificationRouter.post("/:inventoryId/submit", requireAuth, requireRole("VENDOR"), async (req, res, next) => {
  try {
    const inventoryId = req.params.inventoryId;
    if (typeof inventoryId !== "string") return res.status(400).json({ success: false, error: { message: "Invalid inventory ID" } });
    const body = submitSchema.parse(req.body);
    const inventory = await prisma.inventoryItem.findFirst({ where: { id: inventoryId, vendor_id: req.user!.id } });
    if (!inventory) return res.status(404).json({ success: false, error: { message: "Inventory item not found" } });
    if (!await proofKeyBelongsToInventory(body.proofKey, inventory.id)) return res.status(400).json({ success: false, error: { message: "proofKey must refer to proof uploaded for this inventory item" } });
    if (inventory.expiry_date && inventory.expiry_date.getTime() < Date.now()) return res.status(409).json({ success: false, error: { message: "Expired inventory is not eligible for verification" } });
    const result = runVerificationRules({ productName: inventory.product_name, category: inventory.category, quantity: inventory.quantity, condition: inventory.condition, inventoryStatus: inventory.status, proofUrl: body.proofKey });
    // PASS is the explainable rule decision; a non-regulated passing item is then
    // automatically VERIFIED, while anything ambiguous remains in manual review.
    const verificationStatus = result.status === "PASS" ? "VERIFIED" : result.status;
    const record = await prisma.$transaction(async (tx: any) => {
      const priorRecords = await tx.verificationRecord.findMany({ where: { inventory_id: inventory.id } });
      const prior = priorRecords.find((item: any) => ["PENDING", "RULE_CHECK", "MANUAL_REVIEW", "VERIFIED"].includes(item.verification_status));
      if (prior) throw new VerificationConflict("This inventory already has an active verification submission");
      const created = await tx.verificationRecord.create({ data: { inventory_id: inventory.id, submitted_by: req.user!.id, proof_url: body.proofKey, notes: body.notes, verification_status: verificationStatus, rule_result: { ruleVersion: "1.0.0", decision: result.status, checks: result.checks } as unknown as Prisma.InputJsonValue } });
      await tx.inventoryItem.update({ where: { id: inventory.id }, data: { status: "SUBMITTED_FOR_VERIFICATION" } });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: "VERIFICATION_SUBMITTED", entity_type: "verificationRecord", entity_id: created.id, after: { inventoryId: inventory.id, verificationStatus, ruleVersion: "1.0.0", decision: result.status }, request_id: req.requestId ?? null } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    res.status(201).json({ success: true, data: { verificationId: record.id, inventoryId: inventory.id, ruleVersion: "1.0.0", ruleResult: result.status, verificationStatus, checks: result.checks } });
  } catch (error) {
    if (error instanceof VerificationConflict || (error as { code?: string })?.code === "P2034") return res.status(409).json({ success: false, error: { message: error instanceof Error ? error.message : "Verification status changed; refresh and try again" } });
    next(error);
  }
});

verificationRouter.post("/:inventoryId/proof", requireAuth, requireRole("VENDOR"), upload.single("proof"), async (req, res, next) => {
  try {
    const inventoryId = req.params.inventoryId;
    if (typeof inventoryId !== "string") return res.status(400).json({ success: false, error: { message: "Invalid inventory ID" } });
    if (!req.file) return res.status(400).json({ success: false, error: { message: "A proof file is required" } });
    const inventory = await prisma.inventoryItem.findFirst({ where: { id: inventoryId, vendor_id: req.user!.id }, select: { id: true } });
    if (!inventory) return res.status(404).json({ success: false, error: { message: "Inventory item not found" } });
    res.status(201).json({ success: true, data: { proofKey: await uploadProof(req.file, inventory.id) } });
  } catch (error) {
    if (error instanceof ProofValidationError) return res.status(400).json({ success: false, error: { message: error.message } });
    next(error);
  }
});

verificationRouter.get("/admin/queue", requireAuth, requireRole("ADMIN"), async (_req, res, next) => {
  try {
    const records = await prisma.verificationRecord.findMany({ where: { verification_status: "MANUAL_REVIEW" }, include: { inventory: true }, orderBy: { submitted_at: "asc" } });
    const data = await Promise.all(records.map(async (record: any) => ({ ...record, proof_url: await createProofViewUrl(record.proof_url) })));
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

verificationRouter.patch("/:verificationId/review", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const verificationId = req.params.verificationId;
    if (typeof verificationId !== "string") return res.status(400).json({ success: false, error: { message: "Invalid verification ID" } });
    const body = reviewSchema.parse(req.body);
    const record = await prisma.verificationRecord.findUnique({ where: { id: verificationId } });
    if (!record) return res.status(404).json({ success: false, error: { message: "Verification record not found" } });
    if (record.verification_status !== "MANUAL_REVIEW") return res.status(409).json({ success: false, error: { message: "Only manual-review records can be decided" } });
    const status = body.decision === "APPROVE" ? "VERIFIED" : "REJECT";
    const transition = await prisma.$transaction(async (tx: any) => {
      const result = await tx.verificationRecord.updateMany({ where: { id: record.id, verification_status: "MANUAL_REVIEW" }, data: { verification_status: status, reviewer_id: req.user!.id, reviewed_at: new Date(), notes: record.notes ? `${record.notes}\nAdmin decision: ${body.reason}` : `Admin decision: ${body.reason}` } });
      if (result.count !== 1) return 0;
      if (body.decision === "REJECT") await tx.inventoryItem.update({ where: { id: record.inventory_id }, data: { status: "DEADSTOCK_FLAGGED" } });
      await tx.auditLog.create({ data: { actor_id: req.user!.id, action: body.decision === "APPROVE" ? "VERIFICATION_APPROVED" : "VERIFICATION_REJECTED", entity_type: "verificationRecord", entity_id: record.id, before: { status: "MANUAL_REVIEW" }, after: { status, reason: body.reason }, request_id: req.requestId ?? null } });
      return result.count;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (transition !== 1) return res.status(409).json({ success: false, error: { message: "This verification was already decided" } });
    const updated = await prisma.verificationRecord.findUnique({ where: { id: record.id } });
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});

verificationRouter.get("/:verificationId/proof", requireAuth, async (req, res, next) => {
  try {
    const verificationId = req.params.verificationId;
    if (typeof verificationId !== "string") return res.status(400).json({ success: false, error: { message: "Invalid verification ID" } });
    const record = await prisma.verificationRecord.findUnique({ where: { id: verificationId }, include: { inventory: true } });
    if (!record) return res.status(404).json({ success: false, error: { message: "Verification record not found" } });
    if (req.user!.role !== "ADMIN" && (req.user!.role !== "VENDOR" || record.inventory.vendor_id !== req.user!.id)) return res.status(403).json({ success: false, error: { message: "Proof access denied" } });
    res.json({ success: true, data: { proofUrl: await createProofViewUrl(record.proof_url), expiresInSeconds: 300 } });
  } catch (error) { next(error); }
});
