import "dotenv/config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { prisma } from "../config/prisma.js";
import { findExpiredOrphanProofKeys, type StoredProofObject } from "../modules/verification/proof-retention.js";

const PAGE_SIZE = 100;
const DELETE_BATCH_SIZE = 100;

async function listAll(path: string, client: SupabaseClient<any>, bucket: string): Promise<StoredProofObject[]> {
  const objects: StoredProofObject[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await client.storage.from(bucket).list(path, { limit: PAGE_SIZE, offset });
    if (error) throw new Error(`Storage listing failed for a proof folder: ${error.message}`);
    objects.push(...(data ?? []) as StoredProofObject[]);
    if (!data || data.length < PAGE_SIZE) return objects;
  }
}

async function main() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  const retentionDays = Number(process.env.PROOF_ORPHAN_RETENTION_DAYS ?? 7);
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) {
    throw new Error("PROOF_ORPHAN_RETENTION_DAYS must be an integer between 1 and 365");
  }
  const apply = process.argv.includes("--apply");
  const bucket = process.env.SUPABASE_PROOF_BUCKET ?? "verification-proofs";
  const client = createClient(url, serviceKey);
  const storedRecords: Array<{ proof_url: string }> = await prisma.verificationRecord.findMany({ select: { proof_url: true } });
  const referencedKeys = new Set(storedRecords.map((record) => record.proof_url).filter((key) => !key.startsWith("demo:")));
  const rootObjects = await listAll("", client, bucket);
  const folders = rootObjects.filter((object) => object.id === null).map((object) => object.name);
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const orphanKeys: string[] = [];
  for (const folder of folders) {
    const objects = await listAll(folder, client, bucket);
    orphanKeys.push(...findExpiredOrphanProofKeys(folder, objects, referencedKeys, cutoff));
  }

  console.info(JSON.stringify({ level: "info", event: "proof_orphan_cleanup", mode: apply ? "apply" : "dry_run", retentionDays, candidateCount: orphanKeys.length }));
  if (apply) {
    for (let offset = 0; offset < orphanKeys.length; offset += DELETE_BATCH_SIZE) {
      const { error } = await client.storage.from(bucket).remove(orphanKeys.slice(offset, offset + DELETE_BATCH_SIZE));
      if (error) throw new Error(`Storage removal failed for orphan proofs: ${error.message}`);
    }
    console.info(JSON.stringify({ level: "info", event: "proof_orphan_cleanup_complete", deletedCount: orphanKeys.length }));
  }
}

main().catch((error: unknown) => {
  console.error(JSON.stringify({ level: "error", event: "proof_orphan_cleanup_failed", errorName: error instanceof Error ? error.name : "UnknownError" }));
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$disconnect();
});
