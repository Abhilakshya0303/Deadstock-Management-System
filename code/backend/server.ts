import "dotenv/config";
import { env } from "./config/env.js";
import { app } from "./app.js";
import { prisma } from "./config/prisma.js";
import { checkProofStorageReady } from "./modules/verification/storage.js";

async function main() {
  if (process.env.NODE_ENV === "production") {
    await prisma.$connect();
    await prisma.users.count();
    await checkProofStorageReady();
  }
  app.listen(env.PORT, () => console.log(`API listening on port ${env.PORT}`));
}

main().catch((error) => { console.error("API startup failed", error); process.exitCode = 1; });
