import { z } from "zod";

const bool = z.enum(["true", "false"]).transform((v) => v === "true");

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  COOKIE_SECURE: bool.optional(),
  SIMULATOR_ENABLED: bool.default("true"),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(1000).default(20000),
  // How long a card payment stays pending before it settles or is reversed.
  // Real cards take 1-3 days; the demo default is 2 minutes.
  CARD_SETTLEMENT_DELAY_MS: z.coerce.number().int().min(0).default(120_000),
  SEED_ON_START: bool.default("false"),
  // Which proxies may set X-Forwarded-For. req.ip, and so the login rate
  // limit, comes from that header only for these. Leave at 0 when clients
  // reach the app directly, or anyone can pick their own IP per request.
  // Behind a load balancer use its hop count (e.g. 1) or its addresses
  // (e.g. "loopback, 10.0.0.0/8"). "true" is refused: it trusts any client.
  TRUST_PROXY: z
    .string()
    .trim()
    .default("0")
    .refine((v) => v !== "true", {
      message:
        "TRUST_PROXY=true trusts every client; use a hop count or proxy addresses",
    })
    .transform((v) => (v === "false" ? 0 : /^\d+$/.test(v) ? Number(v) : v)),
  WEB_DIST_DIR: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues
    .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${problems}`);
}

export const config = {
  ...parsed.data,
  cookieSecure:
    parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === "production",
};
