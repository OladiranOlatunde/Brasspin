import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.APP_ORIGIN ?? "http://localhost:3000";
const isCI = Boolean(process.env.CI);
const isLocalTarget = new URL(baseURL).hostname === "localhost";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "mobile-390", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    { name: "desktop-1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: isLocalTarget
    ? { command: "pnpm dev", url: baseURL, reuseExistingServer: !isCI, timeout: 120_000 }
    : undefined,
});
