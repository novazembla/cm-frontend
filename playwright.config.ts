import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import { BANDS, type BandName } from "./test/support/viewport";
import { PINNED_NOW } from "./test/browser/fixtures/clock";
import {
  TEST_PREVIEW_KEY,
  TEST_PREVIEW_ORIGIN,
} from "./test/support/previewTicket";
import { MOCK_ORIGIN, NEXT_ORIGIN } from "./test/browser/fixtures/ports";

// The test process and its workers, the mock API and Next.js all run in one time zone.
process.env.TZ = "Europe/Berlin";

// The same rule as `runIdOf` in scripts/test/run-coverage.mjs (keep both in step).
const sanitize = (id: string) => {
  const clean = id.replace(/[^A-Za-z0-9._-]/g, "-");
  if (clean === "" || clean === "." || clean === "..")
    throw new Error(`CM_TEST_RUN_ID is not usable: "${id}"`);
  return clean;
};

const runId = sanitize(process.env.CM_TEST_RUN_ID ?? "browser");
const visual = process.env.CM_VISUAL === "1";
const root = resolve(__dirname);

// The server-side network guard appends every refused connection to this file; the guard fixture reads it.
process.env.CM_NET_GUARD_LOG = resolve(
  root,
  "test-results",
  runId,
  "net-guard-server.log"
);

const touch = { hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
const mouse = { hasTouch: false, isMobile: false, deviceScaleFactor: 1 };

// The page tests run in two passes (CM_PAGE_PASS; `main` when unset), one after the other because they share port 4501.
// - main: a production build (`next build` into .next-pagetest, then `next start`), several workers in parallel, every
//   folder of test/browser/ except smoke/. The world scenario stays loaded for the whole pass.
// - dev: `next dev`, one worker, smoke/ and the render check at @desktop (what only React's development build shows:
//   hydration and key warnings). Its tests own the mock and may switch the scenario.
// The screenshot tests (CM_VISUAL=1, `npm run test:visual`) run in two passes too, one after the other, started by
// scripts/test/run-visual.mjs with CM_VISUAL_PASS:
// - parallel: the main pass's server (production build, `next start`) and workers; every visual test except those tagged
//   `@serial-server`.
// - serial: the dev pass's server (`next dev`) and one worker; only the tests tagged `@serial-server`.
// With CM_VISUAL=1 and no CM_VISUAL_PASS (a hand-run `CM_VISUAL=1 npx playwright test <spec>`) every visual test runs serially
// on the dev server. A visual test tags itself `@serial-server` when it overrides data the Next.js server renders or shares.
const SERIAL_SERVER = "@serial-server";
const visualPass = process.env.CM_VISUAL_PASS;
if (visualPass !== undefined && !["parallel", "serial"].includes(visualPass)) {
  throw new Error(
    `CM_VISUAL_PASS must be "parallel" or "serial", not "${visualPass}"`
  );
}
if (visualPass !== undefined && !visual)
  throw new Error("CM_VISUAL_PASS needs CM_VISUAL=1");
if (
  process.env.CM_PAGE_PASS !== undefined &&
  !["main", "dev"].includes(process.env.CM_PAGE_PASS)
) {
  throw new Error(
    `CM_PAGE_PASS must be "main" or "dev", not "${process.env.CM_PAGE_PASS}"`
  );
}
const pass = visual
  ? visualPass === "parallel"
    ? "main"
    : "dev"
  : process.env.CM_PAGE_PASS === "dev"
    ? "dev"
    : "main";
// CM_COVERAGE=1 (npm run test:coverage:browser): the main pass on a coverage build (.next-pagecov); see docs/testing/README.md.
const coverage = process.env.CM_COVERAGE === "1";
if (coverage && pass !== "main")
  throw new Error("CM_COVERAGE=1 measures the main pass only");
process.env.CM_PAGE_PASS = pass; // the workers and the global setup read it
const prod = pass === "main";
process.env.CM_PAGE_SERVER = prod ? "prod" : "dev";
const SMOKE = /[\\/]smoke[\\/].*\.spec\.ts$/;
const RENDER = /[\\/]render[\\/].*\.spec\.ts$/;
const bandNames = Object.keys(BANDS) as BandName[];

// One project per band. A spec opts in to a band with a tag (`@mobile`, ...); the project's grep selects it.
const band = (name: BandName) => ({
  name: visual ? `visual-${name}` : name,
  // The serial visual pass needs the band tag and the serial tag; the lookaheads accept them in either order.
  grep:
    visualPass === "serial"
      ? new RegExp(`^(?=.*${SERIAL_SERVER}(?![\\w-]))(?=.*@${name}(?![\\w-]))`)
      : new RegExp(`@${name}(?![\\w-])`),
  ...(visual
    ? {
        testMatch: /\.visual\.spec\.ts$/,
        ...(visualPass === "parallel"
          ? { grepInvert: new RegExp(`${SERIAL_SERVER}(?![\\w-])`) }
          : {}),
      }
    : prod
      ? { testMatch: /\.spec\.ts$/, testIgnore: [/\.visual\.spec\.ts$/, SMOKE] }
      : {
          testMatch: name === "desktop" ? [SMOKE, RENDER] : [SMOKE],
          testIgnore: [/\.visual\.spec\.ts$/],
          grepInvert: /\[BUG\]/, // the [BUG] tests of the render check run in the main pass
        }),
  metadata: { serial: !prod }, // a serial test owns the mock and the Next.js server (test/browser/fixtures/mock-api.ts)
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: BANDS[name].width, height: BANDS[name].height },
    ...(BANDS[name].touch ? touch : mouse),
  },
});
const projects = bandNames.map(band);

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
  PREVIEW_KEY: TEST_PREVIEW_KEY,
  PREVIEW_ORIGIN: TEST_PREVIEW_ORIGIN,
  NODE_ENV: "development", // explicit: a stray NODE_ENV=test would switch Next.js to the .env.test files
  NEXT_TELEMETRY_DISABLED: "1", // also stops the dev server from asking npm for newer versions
  TZ: "Europe/Berlin",
};

// The production build renders its pages through the mock API, so the mock starts first (the web servers start one after
// the other, in the order listed). CM_PAGE_SERVER_SKIP_BUILD=1 reuses the last build.
const distDir = coverage ? ".next-pagecov" : ".next-pagetest";
// Coverage run: where the reports and the V8 dumps of the Next.js processes go (the workers read the first two).
const coverageOut = resolve(root, "test-results", runId, "coverage-browser");
const v8Build = resolve(root, "test-results", runId, "v8-server-build");
const v8Start = resolve(root, "test-results", runId, "v8-server-start");
const v8Pids = resolve(root, "test-results", runId, "v8-server-pids");
if (coverage) {
  process.env.CM_COVERAGE_LAYER = "browser";
  process.env.CM_COVERAGE_DIR = coverageOut;
  process.env.CM_COVERAGE_DIST_DIR = distDir;
  process.env.CM_COVERAGE_V8_DIRS = [v8Build, v8Start].join(",");
  process.env.CM_COVERAGE_V8_PIDS = v8Pids;
}
// absolute paths go into shell commands: single-quoted, so a space or a quote in the checkout's path cannot split them
const shellQuote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`;
const emptyDirsCommand = `node -e "const fs=require('fs');for(const d of process.argv.slice(1)){fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d,{recursive:true})}" ${shellQuote(v8Build)} ${shellQuote(v8Start)} ${shellQuote(v8Pids)}`;
const nextBin = "node node_modules/next/dist/bin/next";
// The server-side guard log starts empty, so the global setup can tell what the build did (the file may be left from an earlier run of the same id).
const emptyGuardLogCommand = `node -e "const fs=require('fs'),p=require('path'),f=process.env.CM_NET_GUARD_LOG;fs.mkdirSync(p.dirname(f),{recursive:true});fs.writeFileSync(f,'');fs.rmSync(f+'.claimed',{force:true})"`;

const coverageProdCommand = `${emptyGuardLogCommand} && ${emptyDirsCommand} && ${process.env.CM_PAGE_SERVER_SKIP_BUILD === "1" ? "" : `CM_COVERAGE_BUILD=1 NODE_V8_COVERAGE=${shellQuote(v8Build)} ${nextBin} build && `}CM_COVERAGE_PID_DIR=${shellQuote(v8Pids)} NODE_V8_COVERAGE=${shellQuote(v8Start)} ${nextBin} start -H 127.0.0.1 -p 4501`;

const preloads = [
  "clock-preload.cjs",
  "net-guard-preload.cjs",
  ...(coverage ? ["coverage-preload.cjs"] : []),
]
  .map((f) => `--require ${resolve(root, "test/browser", f)}`)
  .join(" ");

export default defineConfig({
  testDir: "test/browser",
  outputDir: `test-results/${runId}/playwright-artifacts-${pass}`,
  snapshotPathTemplate:
    "{testDir}/__screenshots__/{platform}/{projectName}/{testFilePath}/{arg}{ext}",
  // The main pass runs in parallel; the dev pass with one worker (its tests switch scenarios). docs/testing/README.md.
  workers: prod ? 4 : 1,
  fullyParallel: prod,
  retries: 0,
  forbidOnly: true,
  // expect < test timeout: a [BUG] test fails by assertion, not by timeout
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["json", { outputFile: `test-results/${runId}/playwright.json` }],
  ],
  globalSetup: coverage
    ? [
        "./test/browser/fixtures/coverage-setup.ts",
        "./test/browser/fixtures/global-setup.ts",
      ]
    : "./test/browser/fixtures/global-setup.ts",
  globalTeardown: coverage
    ? [
        "./test/browser/fixtures/coverage-teardown.ts",
        "./test/browser/fixtures/global-teardown.ts",
      ]
    : "./test/browser/fixtures/global-teardown.ts",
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
  projects,
  webServer: [
    {
      name: "mock-api",
      command:
        "node test/mock-api/preflight.mjs && node test/mock-api/server.mjs",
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
    prod
      ? {
          name: "next-prod",
          command: coverage
            ? coverageProdCommand
            : `${emptyGuardLogCommand} && ${process.env.CM_PAGE_SERVER_SKIP_BUILD === "1" ? "" : "node node_modules/next/dist/bin/next build && "}node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 4501`,
          url: `${NEXT_ORIGIN}/favicon.ico`,
          reuseExistingServer: false,
          timeout: 900_000,
          gracefulShutdown: { signal: "SIGTERM" as const, timeout: 5_000 },
          stderr: "pipe" as const,
          stdout: verbose ? ("pipe" as const) : ("ignore" as const),
          env: {
            ...appEnv,
            NODE_ENV: "production",
            NEXT_DIST_DIR: distDir,
            CM_CLOCK_PIN: PINNED_NOW,
            CLOCK_REAL_START: String(Date.now()),
            CM_NET_GUARD_LOG: process.env.CM_NET_GUARD_LOG,
            NODE_OPTIONS:
              `${preloads} ${process.env.NODE_OPTIONS ?? ""}`.trim(),
          },
        }
      : {
          name: "next-dev",
          command:
            "node node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 4501",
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
            NODE_OPTIONS:
              `${preloads} ${process.env.NODE_OPTIONS ?? ""}`.trim(),
          },
        },
  ],
});
