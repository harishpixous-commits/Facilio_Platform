#!/usr/bin/env node
// One command for the whole suite:
//   1. recreate the e2e database,
//   2. build the API and (when missing) the Angular app,
//   3. start the API, which also serves the built Angular app,
//   4. wait for /health,
//   5. run Playwright,
//   6. stop the API and exit with Playwright's status.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resetDatabase } from "./reset-db.mjs";
import { APP_URL, DB } from "./lib/env.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const port = new URL(APP_URL).port || "5143";
const angularDist = path.join(repo, "dist/facilio/browser");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", cwd: repo, ...options });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

async function waitForHealth(timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${APP_URL}/health`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function stop(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/F", "/T", "/PID", String(child.pid)], { stdio: "ignore" });
  } else {
    try { process.kill(-child.pid, "SIGTERM"); } catch { child.kill("SIGTERM"); }
  }
}

let api;
let status = 1;
try {
  await resetDatabase();

  console.log("Building the API…");
  const build = run("dotnet", ["build", "backend/Facilio.slnx", "-v", "quiet", "--nologo"]);
  if (build !== 0) throw new Error("dotnet build failed");

  if (!existsSync(angularDist)) {
    console.log("Building the Angular app (first run)…");
    const ng = run(process.execPath, ["node_modules/@angular/cli/bin/ng.js", "build", "--configuration", "development"]);
    if (ng !== 0) throw new Error("ng build failed");
  }

  const connectionString =
    `Server=${DB.host};Port=${DB.port};Database=${DB.database};User=${DB.user};Password=${DB.password};AllowUserVariables=True`;

  console.log(`Starting the API on ${APP_URL} with ${DB.database}…`);
  api = spawn(
    "dotnet",
    ["run", "--project", "backend/src/Facilio.API", "--no-build", "--urls", APP_URL],
    {
      cwd: repo,
      env: {
        ...process.env,
        ASPNETCORE_ENVIRONMENT: "Development",
        Database__ConnectionString: connectionString,
        Database__RunMigrationsOnStartup: "true",
        Database__SeedDemoAccounts: "true",
        Jwt__Secret: "e2e-only-jwt-secret-with-at-least-32-characters",
        Jobs__Enabled: "true",
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32",
    },
  );
  api.stdout.on("data", (d) => process.stdout.write(`[api] ${d}`));
  api.stderr.on("data", (d) => process.stderr.write(`[api] ${d}`));

  if (!(await waitForHealth())) throw new Error("The API did not answer /health in time");

  status = run(process.execPath, [
    "node_modules/@playwright/test/cli.js",
    "test",
    "--config",
    "tests/e2e/playwright.config.ts",
  ]);
} catch (err) {
  console.error(err.message || err);
} finally {
  stop(api);
}

process.exit(status);
