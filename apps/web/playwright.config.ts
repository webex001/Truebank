import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const PORT = 4100;
const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://truebank:truebank@localhost:5432/truebank_e2e";

/**
 * End-to-end tests run against the production build: the API serves the built
 * React app from one origin, exactly as in Docker, with a freshly seeded database.
 */
export default defineConfig({
  testDir: "./e2e",
  // Tests share one seeded database and move money, so run them in order.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm --prefix ../api run e2e:server",
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      NODE_ENV: "production",
      PORT: String(PORT),
      DATABASE_URL: E2E_DATABASE_URL,
      JWT_SECRET: "e2e-secret-that-is-at-least-32-characters-long",
      COOKIE_SECURE: "false",
      SIMULATOR_ENABLED: "false",
      // Keep the seeded pending card payments pending for the whole run.
      CARD_SETTLEMENT_DELAY_MS: "3600000",
      WEB_DIST_DIR: path.resolve(import.meta.dirname, "dist"),
    },
  },
});
