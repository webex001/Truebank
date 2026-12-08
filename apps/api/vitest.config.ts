import { defineConfig } from "vitest/config";
import { TEST_DATABASE_URL } from "./test/testDatabase";

export default defineConfig({
  test: {
    globalSetup: "./test/globalSetup.ts",
    env: {
      NODE_ENV: "test",
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: "test-secret-that-is-at-least-32-characters-long",
      SIMULATOR_ENABLED: "false",
    },
    // Integration tests share one database, so run files one after another.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
