import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./apps/web/e2e",
  testMatch: "live-api.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.SARV_LIVE_BASE_URL ?? "http://localhost:8080",
    ignoreHTTPSErrors: true,
  },
})
