import { describe, expect, it } from "vitest";
import { validateProductionConfig } from "./env.js";

const production = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://example.invalid/test",
  JWT_SECRET: "a".repeat(48),
  FRONTEND_ORIGIN: "https://example.com",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "test-only-key"
};

describe("production configuration", () => {
  it("rejects a missing database and weak token secret", () => {
    expect(() => validateProductionConfig({ ...production, DATABASE_URL: "" })).toThrow("DATABASE_URL");
    expect(() => validateProductionConfig({ ...production, JWT_SECRET: "dev-only-change-me" })).toThrow("JWT_SECRET");
  });

  it("requires an HTTPS frontend origin and storage configuration", () => {
    expect(() => validateProductionConfig({ ...production, FRONTEND_ORIGIN: "http://example.com" })).toThrow("HTTPS");
    expect(() => validateProductionConfig({ ...production, SUPABASE_SERVICE_ROLE_KEY: "" })).toThrow("SUPABASE_SERVICE_ROLE_KEY");
    expect(() => validateProductionConfig(production)).not.toThrow();
  });

  it("limits production token lifetime", () => {
    expect(() => validateProductionConfig({ ...production, JWT_EXPIRES_IN: "12h" })).toThrow("between 1 minute and 1 hour");
    expect(() => validateProductionConfig({ ...production, JWT_EXPIRES_IN: "30m" })).not.toThrow();
  });
});
