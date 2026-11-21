import app, { initializeApp } from "./app.js";
import { env } from "./config/env.js";
import { closeDatabase } from "./shared/database/mongoClient.js";

async function main(): Promise<void> {
  await initializeApp();

  const server = app.listen(env.PORT, () => {
    console.info(`🚀 Rolês API listening on port ${env.PORT}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.info(`\n${signal} received — shutting down gracefully…`);
    server.close(async () => {
      await closeDatabase();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error: unknown) => {
  console.error("Fatal startup error:", error);
  process.exit(1);
});
