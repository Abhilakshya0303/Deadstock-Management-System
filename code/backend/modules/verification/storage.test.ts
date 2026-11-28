import { describe, expect, it } from "vitest";
import { ProofValidationError, validateProofFile } from "./storage.js";

function file(buffer: Buffer, mimetype: string) {
  return { buffer, size: buffer.length, mimetype };
}

describe("validateProofFile", () => {
  it("accepts allowed MIME types only when their file signatures match", () => {
    expect(validateProofFile(file(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), "image/png"))).toBe("image/png");
    expect(validateProofFile(file(Buffer.from([0xff, 0xd8, 0xff]), "image/jpeg"))).toBe("image/jpeg");
    expect(validateProofFile(file(Buffer.from("%PDF-1.7"), "application/pdf"))).toBe("application/pdf");
  });

  it("rejects a MIME/signature mismatch and empty or oversized files", () => {
    expect(() => validateProofFile(file(Buffer.from("not an image"), "image/png"))).toThrow(ProofValidationError);
    expect(() => validateProofFile(file(Buffer.alloc(0), "application/pdf"))).toThrow(/between 1 byte and 5 MB/);
    expect(() => validateProofFile(file(Buffer.alloc(5 * 1024 * 1024 + 1), "application/pdf"))).toThrow(/between 1 byte and 5 MB/);
  });
});
