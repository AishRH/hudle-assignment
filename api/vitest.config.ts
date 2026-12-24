import { defineConfig } from "vitest/config";
import { TEST_DATABASE_URL } from "./tests/test-env.js";

export default defineConfig({
  test: {
    globalSetup: "tests/global-setup.ts",
    env: { DATABASE_URL: TEST_DATABASE_URL, SESSION_SECRET: "test-secret" },
    fileParallelism: false,
  },
});
