import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);

export class ProofValidationError extends Error {}

function detectMime(buffer: Buffer): string | undefined {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
}

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Proof storage is not configured");
  return { client: createClient(url, key), bucket: process.env.SUPABASE_PROOF_BUCKET ?? "verification-proofs" };
}

export async function checkProofStorageReady(): Promise<void> {
  const { client, bucket } = config();
  const { data, error } = await client.storage.getBucket(bucket);
  if (error || !data || data.public) throw new Error("Private proof storage is unavailable");
}

export function validateProofFile(file: Pick<Express.Multer.File, "size" | "mimetype" | "buffer">): string {
  if (file.size === 0 || file.size > MAX_PROOF_BYTES || file.buffer.length !== file.size) throw new ProofValidationError("Proof must be between 1 byte and 5 MB");
  const detectedMime = detectMime(file.buffer);
  if (!detectedMime || !ALLOWED_TYPES.has(detectedMime) || file.mimetype !== detectedMime) {
    throw new ProofValidationError("Proof must be a valid JPEG, PNG, or PDF file");
  }
  return detectedMime;
}

export async function uploadProof(file: Express.Multer.File, inventoryId: string): Promise<string> {
  const detectedMime = validateProofFile(file);
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (process.env.NODE_ENV === "production") throw new Error("Proof storage is not configured");
    return `demo:${detectedMime}:${file.buffer.toString("base64")}`;
  }
  const { client, bucket } = config();
  const extension = detectedMime === "image/jpeg" ? "jpg" : detectedMime === "image/png" ? "png" : "pdf";
  const key = `${inventoryId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage.from(bucket).upload(key, file.buffer, { contentType: detectedMime, upsert: false });
  if (error) throw new Error(`Proof upload failed: ${error.message}`);
  // Store only the private object key in Prisma; never expose a permanent public URL.
  return key;
}

export async function createProofViewUrl(key: string): Promise<string> {
  if (key.startsWith("demo:")) {
    if (process.env.NODE_ENV === "production") throw new Error("Demo proof references are disabled in production");
    const separator = key.indexOf(":", 5);
    if (separator < 0) throw new Error("Invalid demo proof reference");
    return `data:${key.slice(5, separator)};base64,${key.slice(separator + 1)}`;
  }
  const { client, bucket } = config();
  const { data, error } = await client.storage.from(bucket).createSignedUrl(key, 5 * 60);
  if (error || !data?.signedUrl) throw new Error("Could not create an authorized proof link");
  return data.signedUrl;
}

export async function proofKeyBelongsToInventory(key: string, inventoryId: string): Promise<boolean> {
  if (key.startsWith("demo:")) {
    if (process.env.NODE_ENV === "production") return false;
    const separator = key.indexOf(":", 5);
    const mime = separator > 0 ? key.slice(5, separator) : "";
    const base64 = separator > 0 ? key.slice(separator + 1) : "";
    if (!ALLOWED_TYPES.has(mime) || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
    const buffer = Buffer.from(base64, "base64");
    try { return validateProofFile({ size: buffer.length, buffer, mimetype: mime }) === mime; }
    catch { return false; }
  }
  const escapedId = inventoryId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const keyPattern = new RegExp(`^${escapedId}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|png|pdf)$`, "i");
  if (!keyPattern.test(key) || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const { client, bucket } = config();
  const { data, error } = await client.storage.from(bucket).createSignedUrl(key, 60);
  return !error && Boolean(data?.signedUrl);
}
