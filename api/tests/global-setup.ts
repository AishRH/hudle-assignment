import { execSync } from "node:child_process";
import { TEST_DATABASE_URL } from "./test-env.js";

export default function setup() {
  // Creates the test database if needed, then applies migrations
  execSync("npx prisma migrate deploy", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL, DATABASE_URL_UNPOOLED: TEST_DATABASE_URL },
  });
}
