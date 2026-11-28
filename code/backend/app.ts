import express from "express";
import crypto from "node:crypto";
import helmet from "helmet";
import { ZodError } from "zod";
import { MulterError } from "multer";
import { prisma } from "./config/prisma.js";
import { authenticateRequest } from "./modules/auth/middleware.js";
import { authRouter } from "./modules/auth/routes.js";
import { inventoryRouter } from "./modules/inventory/routes.js";
import { listingRouter } from "./modules/listings/routes.js";
import { orderRouter } from "./modules/orders/routes.js";
import { verificationRouter } from "./modules/verification/routes.js";
import { checkProofStorageReady } from "./modules/verification/storage.js";

export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use((req, res, next) => {
  req.requestId = crypto.randomUUID();
  res.setHeader("X-Request-ID", req.requestId);
  const startedAt = Date.now();
  res.on("finish", () => console.info(JSON.stringify({
    level: "info",
    event: "http_request",
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    statusCode: res.statusCode,
    durationMs: Date.now() - startedAt
  })));
  next();
});
// The Vite UI runs on a different local port during development.
app.use((req, res, next) => {
  const origin = req.header("origin");
  if (origin && (origin === process.env.FRONTEND_ORIGIN || (process.env.NODE_ENV !== "production" && (origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173")))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Idempotency-Key");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "100kb" }));
app.use(authenticateRequest);
app.get("/api/health", (_req, res) => res.json({ success: true, data: { status: "ok" } }));
app.get("/api/ready", async (_req, res) => {
  if (process.env.NODE_ENV !== "production") return res.json({ success: true, data: { status: "ready" } });
  try {
    await Promise.all([prisma.users.count(), checkProofStorageReady()]);
    res.json({ success: true, data: { status: "ready" } });
  } catch {
    res.status(503).json({ success: false, error: { message: "A required backend dependency is unavailable" } });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/verification", verificationRouter);
app.use("/api/listings", listingRouter);
app.use("/api/orders", orderRouter);
app.use((_req, res) => res.status(404).json({ success: false, error: { message: "Route not found" } }));
app.use((error: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof ZodError) return res.status(400).json({ success: false, error: { message: "Validation failed", details: error.flatten() } });
  if (error instanceof MulterError) return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ success: false, error: { message: error.code === "LIMIT_FILE_SIZE" ? "Proof file exceeds the 5 MB limit" : "Invalid proof upload" } });
  console.error(JSON.stringify({ level: "error", event: "unhandled_request_error", requestId: req.requestId, errorName: error instanceof Error ? error.name : "UnknownError" }));
  res.status(500).json({ success: false, error: { message: "Internal server error" } });
});
