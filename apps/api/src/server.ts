import "dotenv/config";
import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./db";
import { startSettlement } from "./simulator/settlement";
import { startSimulator } from "./simulator/simulator";
import { seed } from "./seed/seed";

async function main() {
  if (config.SEED_ON_START && (await prisma.user.count()) === 0) {
    const { users } = await seed(prisma);
    console.log(
      `[seed] empty database seeded with demo users: ${users.join(", ")}`,
    );
  }

  const server = createApp().listen(config.PORT, () => {
    console.log(
      `Truebank API listening on http://localhost:${config.PORT} (docs: /api/docs)`,
    );
  });

  const stopSimulator = config.SIMULATOR_ENABLED
    ? startSimulator(config.SIMULATOR_INTERVAL_MS)
    : () => {};
  // Runs even with the simulator off, so payments left pending from a previous run still settle.
  const stopSettlement = startSettlement({
    delayMs: config.CARD_SETTLEMENT_DELAY_MS,
    checkEveryMs: Math.min(
      10_000,
      Math.max(1_000, config.CARD_SETTLEMENT_DELAY_MS / 4),
    ),
  });

  const shutdown = () => {
    stopSimulator();
    stopSettlement();
    server.close(() => {
      void prisma.$disconnect().then(() => process.exit(0));
    });
    // Open SSE connections would otherwise keep the server alive.
    server.closeAllConnections();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
