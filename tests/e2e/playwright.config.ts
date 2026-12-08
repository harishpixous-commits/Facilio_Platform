import { defineConfig } from "@playwright/test";
import { APP_URL } from "./lib/env";

// The API hosts both the REST API and the built Angular app, so every test —
// API or browser — talks to one origin. `run-e2e.mjs` starts it.
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts$/,
  // Job tests wait for the background runner, which wakes every 30 seconds and may
  // run the job twice (before and after a renewal), so allow for that.
  timeout: 150_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: APP_URL,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  outputDir: "../../build/e2e-results",
});
