import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import {
  ADMIN_ORIGIN,
  apiOrigin,
  e2eMode,
  MAP_ORIGIN,
  NEXT_ORIGIN,
  NEXT_PORT,
  PREVIEW_KEY,
  SOURCE_API_PORT,
} from "./env";

// End-to-end tests: a real API on this machine, the real clock, the real map style of the cm-map container.
// Start them with `npm run test:e2e` (source) or `npm run test:e2e:url` (url); scripts/test/run-e2e.mjs checks the
// ports, the monorepo and the API first and sets CM_E2E_MODE, CM_E2E_API_URL and CM_E2E_MONOREPO_DIR.

process.env.TZ = "Europe/Berlin";

const mode = e2eMode();
const api = apiOrigin(); // http://127.0.0.1:<port> or the config does not load
if (mode === "source" && api !== `http://127.0.0.1:${SOURCE_API_PORT}`) {
  throw new Error(
    `in source mode the API is http://127.0.0.1:${SOURCE_API_PORT}, not ${api}`
  );
}
const monorepo = process.env.CM_E2E_MONOREPO_DIR;
if (mode === "source" && !monorepo)
  throw new Error(
    "CM_E2E_MONOREPO_DIR is not set (the runner sets it in source mode)"
  );

const root = resolve(__dirname, "../..");

const sanitize = (id: string) => {
  // the same rule as scripts/test/run-e2e.mjs, which hands over its already sanitized run id
  const clean = id.replace(/[^\w.+-]/g, "_");
  if (clean === "" || clean === "." || clean === "..")
    throw new Error(`CM_TEST_RUN_ID is not usable: "${id}"`);
  return clean;
};
const runId = sanitize(process.env.CM_TEST_RUN_ID ?? "e2e");

// The server-side network guard appends every refused connection to this file; the guard fixture reads it.
process.env.CM_NET_GUARD_LOG = resolve(
  root,
  "test-results",
  runId,
  "net-guard-server.log"
);

const verbose = !!process.env.CM_TEST_VERBOSE;

// CM_COVERAGE=1 (npm run test:coverage:e2e): the client code of a production coverage build is measured, as in the page
// tests (docs/testing/README.md, "Coverage"). Normal e2e runs stay on `next dev`.
const coverage = process.env.CM_COVERAGE === "1";
if (coverage) {
  process.env.CM_COVERAGE_LAYER = "e2e";
  // the runner gives the e2e run its own run id (it empties that folder), and the report goes to the coverage run's folder
  process.env.CM_COVERAGE_DIR = resolve(
    root,
    "test-results",
    sanitize(process.env.CM_COVERAGE_RUN_ID ?? runId),
    "coverage-e2e"
  );
}

// Every setting the app reads is set here, so no value from a .env file can take effect.
const appEnv = {
  NEXT_PUBLIC_API_URL: api,
  NEXT_PUBLIC_MAP_JSON_URL: `${MAP_ORIGIN}/culturemap.json`,
  NEXT_PUBLIC_URL: NEXT_ORIGIN,
  NEXT_PUBLIC_UMAMI_TRACKING_ID: "",
  NEXT_PUBLIC_UMAMI_URL: "",
  NEXT_PUBLIC_TEST_HOOKS: "1", // the read-only map probe the specs wait on
  PREVIEW_KEY,
  PREVIEW_ORIGIN: ADMIN_ORIGIN,
  NODE_ENV: coverage ? "production" : "development", // explicit: a stray NODE_ENV=test would switch Next.js to the .env.test files
  NEXT_TELEMETRY_DISABLED: "1",
  TZ: "Europe/Berlin",
  // Read by next.config.mjs (distDir): the e2e server builds into its own folder, apart from the page tests' `.next/`.
  // The coverage build has a folder of its own, so a dev server of a normal run and a coverage build never meet.
  NEXT_DIST_DIR: coverage ? ".next-e2ecov" : ".next-e2e",
};

// Backstop beside the guard: the server side refuses every connection that is not loopback.
const serverGuard = `--require ${resolve(root, "test/browser/net-guard-preload.cjs")}`;

const nextBin = "node node_modules/next/dist/bin/next";
// Coverage run: a production build that keeps client code readable (CM_COVERAGE_BUILD=1, next.config.mjs), then the server.
const nextCommand = coverage
  ? `CM_COVERAGE_BUILD=1 ${nextBin} build && ${nextBin} start -H 127.0.0.1 -p ${NEXT_PORT}`
  : `${nextBin} dev -H 127.0.0.1 -p ${NEXT_PORT}`;

export default defineConfig({
  testDir: __dirname,
  testMatch: /\.spec\.ts$/,
  // a spec that writes data or needs a freshly seeded API (`*.source.spec.ts`) runs only against the throwaway API of source mode
  testIgnore: mode === "source" ? [] : [/\.source\.spec\.ts$/],
  outputDir: resolve(root, "test-results", runId, "playwright-artifacts"),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  // the first visit of a page compiles it in `next dev`; expect < test timeout, so a failure is an assertion
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  globalSetup: coverage
    ? ["../browser/fixtures/coverage-setup.ts", "./global-setup.ts"]
    : "./global-setup.ts",
  globalTeardown: coverage
    ? ["../browser/fixtures/coverage-teardown.ts", "./global-teardown.ts"]
    : "./global-teardown.ts",
  use: {
    baseURL: NEXT_ORIGIN,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Backstop of the network guard: anything that is not loopback goes to a dead proxy and fails.
    proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" },
  },
  // One project: a desktop with a mouse. The layouts of the other bands are the page tests' subject.
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: [
    ...(mode === "source"
      ? [
          {
            name: "api",
            command: "npm run e2e:serve-api",
            cwd: monorepo,
            url: `${api}/health`,
            reuseExistingServer: false,
            timeout: 240_000,
            gracefulShutdown: { signal: "SIGTERM" as const, timeout: 20_000 },
            stderr: "pipe" as const,
            stdout: verbose ? ("pipe" as const) : ("ignore" as const),
            env: { TZ: "Europe/Berlin" },
          },
        ]
      : []),
    {
      name: coverage ? "next-prod" : "next-dev",
      command: nextCommand,
      cwd: root,
      url: `${NEXT_ORIGIN}/favicon.ico`,
      reuseExistingServer: false,
      timeout: coverage ? 900_000 : 180_000, // a build comes first in a coverage run
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
      stderr: "pipe",
      stdout: verbose ? "pipe" : "ignore",
      env: {
        ...appEnv,
        CM_NET_GUARD_LOG: process.env.CM_NET_GUARD_LOG,
        NODE_OPTIONS: `${serverGuard} ${process.env.NODE_OPTIONS ?? ""}`.trim(),
      },
    },
  ],
});
