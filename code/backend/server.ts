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
  const server = app.listen(env.PORT, () => console.log(`API listening on port ${env.PORT}`));

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received; closing API server`);
    const forceExit = setTimeout(() => {
      console.error("Graceful shutdown timed out");
      server.closeAllConnections();
      process.exit(1);
    }, 10_000);
    forceExit.unref();
    server.close(async (error) => {
      clearTimeout(forceExit);
      try {
        await prisma.$disconnect();
      } catch (disconnectError) {
        console.error("Database disconnect failed", disconnectError);
        process.exitCode = 1;
      }
      if (error) {
        console.error("HTTP server shutdown failed", error);
        process.exitCode = 1;
      }
    });
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

main().catch((error) => { console.error("API startup failed", error); process.exitCode = 1; });
