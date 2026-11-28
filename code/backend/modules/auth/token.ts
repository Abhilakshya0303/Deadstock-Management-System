import jwt from "jsonwebtoken";
import type { AuthenticatedUser, Role } from "../../types/auth.js";

const roles: Role[] = ["VENDOR", "BUYER", "ADMIN"];

export function issueAuthToken(user: AuthenticatedUser, secret: string, expiresIn: string): string {
  if (!/^\d+[smhd]$/.test(expiresIn)) throw new Error("Invalid token expiry configuration");
  return jwt.sign({ role: user.role }, secret, {
    algorithm: "HS256",
    subject: user.id,
    expiresIn: expiresIn as jwt.SignOptions["expiresIn"],
    issuer: "deadstock-api",
    audience: "deadstock-web"
  });
}

export function verifyAuthToken(token: string, secret: string): AuthenticatedUser {
  const payload = jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: "deadstock-api",
    audience: "deadstock-web"
  });
  if (typeof payload === "string" || typeof payload.sub !== "string" || !roles.includes(payload.role as Role)) {
    throw new Error("Invalid token payload");
  }
  return { id: payload.sub, role: payload.role as Role };
}
