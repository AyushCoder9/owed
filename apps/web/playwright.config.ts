import { defineConfig, devices } from "@playwright/test";

const live = process.env.LIVE_URL;
const local = "http://localhost:4311";
export default defineConfig({
  testDir: "../../e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: live ? 1 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: live ?? local, timezoneId: "Asia/Kolkata", locale: "en-GB", trace: "retain-on-failure" },
  projects: [
    // Reading thirty documents and comparing pictures need a fresh local server, not the live site.
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: live ? /reading|visual/ : [] },
    { name: "phone", use: { ...devices["Pixel 7"] }, testIgnore: /security|keyboard|reading|visual/ },
    { name: "safari", use: { ...devices["Desktop Safari"] }, testIgnore: /security|passkey|reading|visual/ },
  ],
  ...(live
    ? {}
    : {
        webServer: {
          command: "rm -rf .data/e2e && next start -p 4311",
          url: `${local}/api/health`,
          reuseExistingServer: false,
          env: { SITE_URL: local, OWED_DATA_DIR: ".data/e2e" },
        },
      }),
});
