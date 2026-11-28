import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, getBucket } = vi.hoisted(() => ({
  getBucket: vi.fn(),
  createClient: vi.fn()
}));

vi.mock("@supabase/supabase-js", () => ({ createClient }));

import { checkProofStorageReady } from "./storage.js";

const originalUrl = process.env.SUPABASE_URL;
const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const originalBucket = process.env.SUPABASE_PROOF_BUCKET;

describe("checkProofStorageReady", () => {
  beforeEach(() => {
    process.env.SUPABASE_URL = "https://deadstock.example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    delete process.env.SUPABASE_PROOF_BUCKET;
    getBucket.mockReset();
    createClient.mockReset().mockReturnValue({ storage: { getBucket } });
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    if (originalBucket === undefined) delete process.env.SUPABASE_PROOF_BUCKET;
    else process.env.SUPABASE_PROOF_BUCKET = originalBucket;
  });

  it("accepts a configured private verification bucket", async () => {
    getBucket.mockResolvedValue({ data: { id: "verification-proofs", public: false }, error: null });

    await expect(checkProofStorageReady()).resolves.toBeUndefined();
    expect(createClient).toHaveBeenCalledWith("https://deadstock.example.supabase.co", "test-service-role-key");
    expect(getBucket).toHaveBeenCalledWith("verification-proofs");
  });

  it("rejects a public, missing, or unreachable bucket", async () => {
    getBucket.mockResolvedValueOnce({ data: { id: "verification-proofs", public: true }, error: null });
    await expect(checkProofStorageReady()).rejects.toThrow("Private proof storage is unavailable");

    getBucket.mockResolvedValueOnce({ data: null, error: null });
    await expect(checkProofStorageReady()).rejects.toThrow("Private proof storage is unavailable");

    getBucket.mockResolvedValueOnce({ data: null, error: new Error("network") });
    await expect(checkProofStorageReady()).rejects.toThrow("Private proof storage is unavailable");
  });

  it("fails when backend storage credentials are missing", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    await expect(checkProofStorageReady()).rejects.toThrow("Proof storage is not configured");
    expect(createClient).not.toHaveBeenCalled();
  });
});
