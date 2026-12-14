import compression from "compression";
import cookieParser from "cookie-parser";
import express, { Router } from "express";
import helmet from "helmet";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerUi from "swagger-ui-express";
import { parse as parseYaml } from "yaml";
import { authRouter } from "./auth/routes";
import { requireAuth } from "./auth/session";
import { config } from "./config";
import { prisma } from "./db";
import { errorHandler, notFound } from "./lib/error";
import { accountsRouter } from "./modules/accounts/routes";
import { dashboardRouter } from "./modules/dashboard/routes";
import { loansRouter } from "./modules/loans/routes";
import { recipientsRouter } from "./modules/recipients/routes";
import { transactionsRouter } from "./modules/transactions/routes";
import { transfersRouter } from "./modules/transfers/routes";
import { eventsRouter } from "./realtime/routes";

const here = path.dirname(fileURLToPath(import.meta.url));
// Works from src/ (dev, tests) and dist/ (production build).
const openApiPath = path.resolve(here, "../openapi.yaml");

export function createApp() {
  const app = express();
  app.set("trust proxy", config.TRUST_PROXY);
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
  api.use("/auth", authRouter);
  api.use("/events", eventsRouter);
  api.use("/accounts", requireAuth, accountsRouter);
  api.use("/transactions", requireAuth, transactionsRouter);
  api.use("/recipients", requireAuth, recipientsRouter);
  api.use("/transfers", requireAuth, transfersRouter);
  api.use("/loans", requireAuth, loansRouter);
  api.use("/dashboard", requireAuth, dashboardRouter);

  if (existsSync(openApiPath)) {
    const spec = parseYaml(readFileSync(openApiPath, "utf8"));
    api.get("/openapi.json", (_req, res) => {
      res.json(spec);
    });
    api.use(
      "/docs",
      swaggerUi.serve,
      swaggerUi.setup(spec, { customSiteTitle: "Truebank API" }),
    );
  }
  api.use(notFound);
  app.use("/api", api);

  // In production the API also serves the built React app (single origin).
  const webDist = config.WEB_DIST_DIR;
  if (webDist && existsSync(webDist)) {
    app.use(
      express.static(webDist, { index: false, maxAge: "1y", immutable: true }),
    );
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.set("Cache-Control", "no-cache");
      res.sendFile(path.join(webDist, "index.html"));
    });
  }

  app.use(errorHandler);
  return app;
}
