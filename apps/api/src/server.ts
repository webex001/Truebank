import "dotenv/config";
import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./db";

async function main() {
  const server = createApp().listen(config.PORT, () => {
    console.log(
      `Truebank API listening on http://localhost:${config.PORT} (docs: /api/docs)`,
    );
  });

  const shutdown = () => {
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
