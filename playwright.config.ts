import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import { BANDS, type BandName } from "./test/support/viewport";
import { PINNED_NOW } from "./test/browser/fixtures/clock";
import { MOCK_ORIGIN, NEXT_ORIGIN } from "./test/browser/fixtures/ports";

// The test process and its workers, the mock API and Next.js all run in one time zone.
process.env.TZ = "Europe/Berlin";

const sanitize = (id: string) => {
  const clean = id.replace(/[^A-Za-z0-9._-]/g, "-");
  if (clean === "" || clean === "." || clean === "..") throw new Error(`CM_TEST_RUN_ID is not usable: "${id}"`);
  return clean;
};

const runId = sanitize(process.env.CM_TEST_RUN_ID ?? "browser");
const visual = process.env.CM_VISUAL === "1";
const root = resolve(__dirname);

// The server-side network guard appends every refused connection to this file; the guard fixture reads it.
process.env.CM_NET_GUARD_LOG = resolve(root, "test-results", runId, "net-guard-server.log");

const touch = { hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
const mouse = { hasTouch: false, isMobile: false, deviceScaleFactor: 1 };

// One project per band. A spec opts in to a band with a tag (`@mobile`, ...); the project's grep selects it.
const band = (name: BandName) => ({
  name: visual ? `visual-${name}` : name,
  grep: new RegExp(`@${name}(?![\\w-])`),
  testMatch: visual ? /\.visual\.spec\.ts$/ : /\.spec\.ts$/,
  testIgnore: visual ? [] : [/\.visual\.spec\.ts$/],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: BANDS[name].width, height: BANDS[name].height },
    ...(BANDS[name].touch ? touch : mouse),
  },
});

const verbose = !!process.env.CM_TEST_VERBOSE;

// Every setting the app reads is set here, so no value from a .env file can take effect:
// the process environment wins over .env.local (an empty string counts as set).
const appEnv = {
  NEXT_PUBLIC_API_URL: MOCK_ORIGIN,
  NEXT_PUBLIC_MAP_JSON_URL: `${MOCK_ORIGIN}/map-style.json`,
  NEXT_PUBLIC_URL: NEXT_ORIGIN,
  NEXT_PUBLIC_UMAMI_TRACKING_ID: "",
  NEXT_PUBLIC_UMAMI_URL: "",
  NEXT_PUBLIC_TEST_HOOKS: "1",
  PREVIEW_SECRET: "test-preview-secret",
  ANALYZE: "false",
  NODE_ENV: "development", // explicit: a stray NODE_ENV=test would switch Next.js to the .env.test files
  NEXT_TELEMETRY_DISABLED: "1", // also stops the dev server from asking npm for newer versions
  TZ: "Europe/Berlin",
};

const preloads = ["clock-preload.cjs", "net-guard-preload.cjs"]
  .map((f) => `--require ${resolve(root, "test/browser", f)}`)
  .join(" ");

export default defineConfig({
  testDir: "test/browser",
  outputDir: `test-results/${runId}/playwright-artifacts`,
  snapshotPathTemplate: "{testDir}/__screenshots__/{platform}/{projectName}/{testFilePath}/{arg}{ext}",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  // expect < test timeout: a [BUG] test fails by assertion, not by timeout
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["json", { outputFile: `test-results/${runId}/playwright.json` }]],
  globalSetup: "./test/browser/fixtures/global-setup.ts",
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
  projects: (Object.keys(BANDS) as BandName[]).map(band),
  webServer: [
    {
      name: "mock-api",
      command: "node test/mock-api/preflight.mjs && node test/mock-api/server.mjs",
      url: `${MOCK_ORIGIN}/__health`,
      reuseExistingServer: false,
      timeout: 20_000,
      stderr: "pipe",
      stdout: verbose ? "pipe" : "ignore",
      env: {
        CM_CLOCK_PIN: PINNED_NOW,
        CM_MOCK_ALLOWED_ORIGINS: `${NEXT_ORIGIN},http://127.0.0.1:4502`,
      },
    },
    {
      name: "next-dev",
      command: "node node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 4501",
      url: `${NEXT_ORIGIN}/favicon.ico`,
      reuseExistingServer: false,
      timeout: 180_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
      stderr: "pipe",
      stdout: verbose ? "pipe" : "ignore",
      env: {
        ...appEnv,
        CM_CLOCK_PIN: PINNED_NOW,
        CLOCK_REAL_START: String(Date.now()),
        CM_NET_GUARD_LOG: process.env.CM_NET_GUARD_LOG,
        NODE_OPTIONS: `${preloads} ${process.env.NODE_OPTIONS ?? ""}`.trim(),
      },
    },
  ],
});
