import compression from "compression";
import cookieParser from "cookie-parser";
import express, { Router } from "express";
import helmet from "helmet";
import { config } from "./config";
import { prisma } from "./db";
import { errorHandler, notFound } from "./lib/error";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          // MUI (Emotion) injects <style> tags at runtime.
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          fontSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          // Only when served over HTTPS; otherwise plain-HTTP local/LAN runs would break.
          upgradeInsecureRequests: config.cookieSecure ? [] : null,
        },
      },
    }),
  );
  // Gzip responses, but never the server-sent events stream: compression
  // buffers output, which would delay live updates.
  app.use(
    compression({
      filter: (req, res) =>
        req.path !== "/api/events" && compression.filter(req, res),
    }),
  );
  app.use(express.json({ limit: "20kb" }));
  app.use(cookieParser());

  const api = Router();
  api.get("/health", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  });
  // ROUTES GO HERE (chapters 6 to 9)
  api.use(notFound);
  app.use("/api", api);

  app.use(errorHandler);
  return app;
}
