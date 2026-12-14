import { defineConfig } from "@playwright/test";
const existing = process.env.PLAYWRIGHT_BASE_URL;
export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: existing ?? "http://localhost:3100",
    trace: "retain-on-failure",
  },
  webServer: existing
    ? undefined
    : {
        command: "pnpm --filter @outreach/web exec next dev --port 3100",
        url: "http://localhost:3100",
        reuseExistingServer: false,
        timeout: 120000,
      },
});
