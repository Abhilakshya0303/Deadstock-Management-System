import bcrypt from "bcryptjs";
import { env } from "../../config/env.js";

export function hashPassword(password: string): Promise<string> {
  if (!Number.isInteger(env.PASSWORD_SALT_ROUNDS) || env.PASSWORD_SALT_ROUNDS < 10 || env.PASSWORD_SALT_ROUNDS > 15) {
    throw new Error("PASSWORD_SALT_ROUNDS must be between 10 and 15");
  }
  return bcrypt.hash(password, env.PASSWORD_SALT_ROUNDS);
}

export function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return bcrypt.compare(password, storedHash);
}
