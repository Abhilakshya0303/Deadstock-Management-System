import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword } from "../modules/auth/password.js";

const input = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  name: z.string().trim().min(2).max(120),
  password: z.string().min(12).max(200).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/)
}).parse({ email: process.env.ADMIN_EMAIL, name: process.env.ADMIN_NAME, password: process.env.ADMIN_PASSWORD });

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for admin provisioning");
const prisma = new PrismaClient();
async function main() {
  try {
    const existing = await prisma.users.findUnique({ where: { email: input.email } });
    if (existing) throw new Error("Admin email already belongs to an account; choose a new address");
    await prisma.users.create({ data: { name: input.name, email: input.email, role: "ADMIN", password_hash: await hashPassword(input.password) } });
    console.log("Admin account created");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
