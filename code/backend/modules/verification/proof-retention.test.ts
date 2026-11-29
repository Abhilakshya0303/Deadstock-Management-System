import { describe, expect, it } from "vitest";
import { findExpiredOrphanProofKeys } from "./proof-retention.js";

const folder = "33333333-3333-4333-8333-333333333333";
const cutoff = new Date("2026-11-20T00:00:00Z").getTime();

describe("findExpiredOrphanProofKeys", () => {
  it("selects only old, unreferenced proof files from a UUID inventory folder", () => {
    const results = findExpiredOrphanProofKeys(folder, [
      { id: "old", name: "old.png", created_at: "2026-11-01T00:00:00Z" },
      { id: "linked", name: "linked.pdf", created_at: "2026-11-01T00:00:00Z" },
      { id: "recent", name: "recent.jpg", created_at: "2026-11-25T00:00:00Z" },
      { id: null, name: "nested-folder", created_at: "2026-11-01T00:00:00Z" },
      { id: "unknown-date", name: "unknown.png" }
    ], new Set([`${folder}/linked.pdf`]), cutoff);

    expect(results).toEqual([`${folder}/old.png`]);
  });

  it("never scans non-UUID folders", () => {
    expect(findExpiredOrphanProofKeys("unexpected-folder", [
      { id: "old", name: "old.png", created_at: "2026-11-01T00:00:00Z" }
    ], new Set(), cutoff)).toEqual([]);
  });
});
