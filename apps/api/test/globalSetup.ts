import { execSync } from "node:child_process";
import { TEST_DATABASE_URL } from "./testDatabase";

/**
 * Brings the test database up to date with the migrations (creating it if
 * needed). Non-destructive: each test empties the tables itself (see resetDb).
 */
export default function setup() {
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: "pipe",
  });
}
