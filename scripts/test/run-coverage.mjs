#!/usr/bin/env node
/**
 * run-coverage – coverage of the browser layers and the merged total (docs/testing/README.md, "Coverage").
 *
 *   node scripts/test/run-coverage.mjs --layer browser|e2e|total [--run-id <id>] [--without browser|e2e] [--monorepo <dir>]
 *
 *   browser : the page tests of the main pass on a coverage build (.next-pagecov), all of them including [BUG] tests;
 *             client code from the pages, server code from the V8 dumps of `next build` and `next start`.
 *   e2e     : the end-to-end tests in source mode (monorepo API in Docker, checkout from --monorepo as for test:e2e), client code only (a production coverage build in .next-e2ecov, as for the browser layer).
 *   total   : the jsdom tests once more under the Monocart provider (raw data), then one merge of that and the raw data of
 *             the browser and e2e runs of the same run id. It stops when a raw folder is missing: Monocart would skip it silently.
 *
 * Reports go to test-results/<run id>/coverage-<layer>/ (coverage-summary.json, coverage-final.json, lcov.info, index.html;
 * raw/ for merging). Run id: --run-id, else $CM_TEST_RUN_ID, else "coverage". Run it alone: it takes ports 4501/4502/4580/4599.
 * Test failures do not fail the run; the exit code says whether the report was written.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { delimiter, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i > -1 ? argv[i + 1] : undefined;
};
const fail = (message, code = 1) => {
  console.error(`run-coverage: ${message}`);
  process.exit(code);
};

const layer = opt("--layer");
if (!["browser", "e2e", "total"].includes(layer ?? ""))
  fail(
    "usage: run-coverage.mjs --layer browser|e2e|total [--run-id <id>] [--without browser|e2e] [--monorepo <dir>]",
    2
  );
const rawRunId = opt("--run-id") ?? process.env.CM_TEST_RUN_ID ?? "coverage";
if (
  rawRunId.trim() === "" ||
  rawRunId === "." ||
  rawRunId === ".." ||
  /[\\/]/.test(rawRunId)
)
  fail(`refusing run id ${JSON.stringify(rawRunId)}`, 2);
// The same rule as `sanitize` in playwright.config.ts (which also receives this id; keep both in step). The e2e config
// and run-e2e.mjs keep `+` as well, so an id without `+` is the same everywhere.
const runIdOf = (id) => id.replace(/[^A-Za-z0-9._-]/g, "-");
const runId = runIdOf(rawRunId);
const out = resolve(ROOT, "test-results", runId);
const dirOf = (name) => resolve(out, name);

const run = (command, args, env) =>
  spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, TZ: "Europe/Berlin", ...env },
  });

/** Playwright's JSON report: how many tests passed and failed (failures include [BUG] tests, which fail on purpose). */
const testLine = (file) => {
  if (!existsSync(file)) return "no test report";
  const stats = JSON.parse(readFileSync(file, "utf8")).stats ?? {};
  return `${stats.expected ?? 0} passed, ${stats.unexpected ?? 0} failed, ${stats.flaky ?? 0} flaky, ${stats.skipped ?? 0} skipped`;
};

const finish = (name, testReport) => {
  const summary = dirOf(`coverage-${name}`) + "/coverage-summary.json";
  if (testReport) console.log(`\n${name} tests: ${testLine(testReport)}`);
  if (!existsSync(summary))
    fail(`no report was written (${summary} is missing)`);
  console.log(`report: test-results/${runId}/coverage-${name}/`);
  process.exit(0);
};

if (layer === "browser") {
  rmSync(dirOf("coverage-browser"), { recursive: true, force: true });
  run(resolve(ROOT, "node_modules/.bin/playwright"), ["test"], {
    CM_COVERAGE: "1",
    CM_PAGE_PASS: "main",
    CM_TEST_RUN_ID: runId,
  });
  finish("browser", dirOf("playwright.json"));
}

if (layer === "e2e") {
  rmSync(dirOf("coverage-e2e"), { recursive: true, force: true });
  // run-e2e.mjs empties the folder of its run id, so the e2e run has its own
  const e2eId = `${runId}-e2e-run`;
  const monorepo = opt("--monorepo");
  run(
    "node",
    [
      resolve(ROOT, "scripts/test/run-e2e.mjs"),
      "--mode",
      "source",
      "--run-id",
      e2eId,
      ...(monorepo ? ["--monorepo", monorepo] : []),
    ],
    {
      CM_COVERAGE: "1",
      CM_COVERAGE_RUN_ID: runId,
    }
  );
  finish("e2e", resolve(ROOT, "test-results", e2eId, "e2e.json"));
}

// total
const without = opt("--without");
const parts = ["browser", "e2e"].filter((p) => p !== without);
const missing = parts
  .map((p) => dirOf(`coverage-${p}`) + "/raw")
  .filter((d) => !existsSync(d));
if (missing.length)
  fail(
    `raw coverage data is missing: ${missing.join(", ")}. Run the layer first (test:coverage:browser, test:coverage:e2e), or pass --without.`
  );
rmSync(dirOf("coverage-jsdom-raw"), { recursive: true, force: true });
rmSync(dirOf("coverage-jsdom-vitest"), { recursive: true, force: true });
rmSync(dirOf("coverage-total"), { recursive: true, force: true });
const jsdom = run(
  resolve(ROOT, "node_modules/.bin/vitest"),
  ["run", "--coverage"],
  {
    CM_TEST_RUN_ID: runId,
    CM_COVERAGE_MCR: "1",
    CM_COVERAGE_LAYER: "jsdom",
    CM_COVERAGE_DIR: dirOf("coverage-jsdom-raw"),
  }
);
console.log(
  `\njsdom tests: exit ${jsdom.status} ([BUG] tests fail on purpose)`
);
const jsdomRaw = dirOf("coverage-jsdom-raw") + "/raw";
if (!existsSync(jsdomRaw))
  fail(`the jsdom run wrote no raw coverage data (${jsdomRaw})`);

process.env.CM_COVERAGE_LAYER = "total";
process.env.CM_COVERAGE_DIR = dirOf("coverage-total");
process.env.CM_COVERAGE_INPUT = [
  jsdomRaw,
  ...parts.map((p) => dirOf(`coverage-${p}`) + "/raw"),
].join(delimiter);
const { CoverageReport } = await import("monocart-coverage-reports");
const { mcrOptions } = await import("../../test/support/coverage-mcr.mjs");
const report = new CoverageReport(mcrOptions());
report.cleanCache();
const results = await report.generate();
if (!results) fail("the merge produced no report");
// The total joins the source maps of different builds: where two builds map one function to different places it counts it twice.
// Lines are the figure to read. A file with more lines in the total than in its largest layer is a sign of that; warn only.
const readSummary = (name) => {
  const file = dirOf(name) + "/coverage-summary.json";
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
};
const layerSummaries = [
  "coverage-jsdom-raw",
  ...parts.map((p) => `coverage-${p}`),
].map(readSummary);
const totalSummary = readSummary("coverage-total");
const inflated = Object.entries(totalSummary).filter(
  ([file, m]) =>
    file !== "total" &&
    m.lines.total >
      Math.max(...layerSummaries.map((l) => l[file]?.lines?.total ?? 0))
);
for (const [file, m] of inflated) {
  const largest = Math.max(
    ...layerSummaries.map((l) => l[file]?.lines?.total ?? 0)
  );
  console.warn(
    `warning: ${file}: ${m.lines.total} lines in the total, ${largest} in the largest layer`
  );
}
if (inflated.length)
  console.warn(
    `warning: ${inflated.length} file(s) count more lines in the total than in any layer; read lines of the total with care`
  );
finish("total");
