import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL || !process.env.E2E_FIXTURE_DIR) {
  throw new Error("Jalankan npm run test:functional untuk menyiapkan aplikasi dan database fixture.");
}

export default defineConfig({
  testDir: "./tests/functional",
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    channel: process.env.E2E_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "fixture-accounts", testMatch: "**/*.setup.ts" },
    { name: "chromium", testMatch: "**/*.spec.ts", dependencies: ["fixture-accounts"] },
  ],
  webServer: {
    command: "node .next/standalone/server.js",
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
  },
});
