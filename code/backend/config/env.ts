import "dotenv/config";

export function validateProductionConfig(values: NodeJS.ProcessEnv): void {
  if (values.NODE_ENV !== "production") return;
  const required = ["DATABASE_URL", "JWT_SECRET", "FRONTEND_ORIGIN", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] as const;
  for (const key of required) {
    if (!values[key]?.trim()) throw new Error(`${key} is required in production`);
  }
  if (values.JWT_SECRET!.length < 32 || values.JWT_SECRET === "dev-only-change-me" || values.JWT_SECRET === "replace-with-a-long-random-secret") {
    throw new Error("JWT_SECRET must be a strong production secret of at least 32 characters");
  }
  if (!values.FRONTEND_ORIGIN!.startsWith("https://")) throw new Error("FRONTEND_ORIGIN must use HTTPS in production");
  if (values.JWT_EXPIRES_IN && !/^\d+[smhd]$/.test(values.JWT_EXPIRES_IN)) throw new Error("JWT_EXPIRES_IN is invalid");
  const expiry = values.JWT_EXPIRES_IN ?? "1h";
  const match = expiry.match(/^(\d+)([smhd])$/);
  const seconds = match ? Number(match[1]) * ({ s: 1, m: 60, h: 3600, d: 86400 }[match[2] as "s" | "m" | "h" | "d"]) : Infinity;
  if (seconds > 3600 || seconds < 60) throw new Error("Production JWT_EXPIRES_IN must be between 1 minute and 1 hour");
}

validateProductionConfig(process.env);

export const env = {
  JWT_SECRET: process.env.JWT_SECRET ?? "dev-only-change-me",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? (process.env.NODE_ENV === "production" ? "1h" : "12h"),
  PASSWORD_SALT_ROUNDS: Number(process.env.PASSWORD_SALT_ROUNDS ?? 12),
  AGING_THRESHOLD_DAYS: Number(process.env.AGING_THRESHOLD_DAYS ?? 30),
  DEADSTOCK_THRESHOLD_DAYS: Number(process.env.DEADSTOCK_THRESHOLD_DAYS ?? 60),
  PORT: Number(process.env.PORT ?? 4000)
} as const;
