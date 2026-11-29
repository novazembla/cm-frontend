#!/usr/bin/env node
/**
 * run-visual – `npm run test:visual`: the screenshot tests as the two passes of docs/testing/README.md ("Screenshots"):
 * parallel (production build, `next start`, several workers; every visual test except those tagged @serial-server), then
 * serial (`next dev`, one worker; only the tests tagged @serial-server). Both always run, one after the other (they share
 * port 4501), so one run shows every difference; the exit code is non-zero when either failed. A pass that no test matches
 * (a `-g` that names a test of the other pass, a spec file with no serial test) is skipped, not failed. Each pass writes its
 * own report: test-results/<run id>/playwright-visual-parallel.json and playwright-visual-serial.json (run id: $CM_TEST_RUN_ID,
 * else "browser"). After the passes it lists every shot that was cut at the height cap (the "cut off" annotation of
 * test/browser/visual/helpers.ts), with the page's height and the cap. Extra arguments (--update-snapshots=changed, -g ..., a spec path, --project, ...) go to both passes.
 *
 *   node scripts/test/run-visual.mjs [--pass parallel|serial] [playwright arguments]
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const playwright = resolve(root, "node_modules/.bin/playwright");
const argv = process.argv.slice(2);
const i = argv.indexOf("--pass");
const only = i > -1 ? argv.splice(i, 2)[1] : null;
const passes = only ? [only] : ["parallel", "serial"];
for (const p of passes) {
  if (p !== "parallel" && p !== "serial") {
    console.error(`unknown pass "${p}" (parallel or serial)`);
    process.exit(2);
  }
}
const runId = (process.env.CM_TEST_RUN_ID ?? "browser").replace(
  /[^A-Za-z0-9._-]/g,
  "-"
);

const countTests = (suite) =>
  (suite.specs ?? []).reduce((n, spec) => n + (spec.tests ?? []).length, 0) +
  (suite.suites ?? []).reduce((n, sub) => n + countTests(sub), 0);

/** Every test of a Playwright JSON report that carries a "cut off" annotation. */
function collectCut(suite, found = []) {
  for (const spec of suite.specs ?? [])
    for (const t of spec.tests ?? [])
      for (const a of t.annotations ?? [])
        if (a.type === "cut off")
          found.push(
            `${spec.file} › ${spec.title} [${t.projectName}]: ${a.description}`
          );
  for (const sub of suite.suites ?? []) collectCut(sub, found);
  return found;
}

const cutShots = [];
let failed = false;
for (const pass of passes) {
  const env = {
    ...process.env,
    TZ: "Europe/Berlin",
    CM_VISUAL: "1",
    CM_VISUAL_PASS: pass,
    PLAYWRIGHT_JSON_OUTPUT_FILE: resolve(
      root,
      "test-results",
      runId,
      `playwright-visual-${pass}.json`
    ),
  };
  // Listing starts no web server: a pass with no matching test would only build and start one for nothing.
  const list = spawnSync(
    playwright,
    ["test", "--list", "--pass-with-no-tests", "--reporter=json", ...argv],
    {
      cwd: root,
      env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: undefined }, // the listing goes to stdout
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "inherit"],
    }
  );
  let listed = -1;
  try {
    listed = (JSON.parse(list.stdout).suites ?? []).reduce(
      (n, suite) => n + countTests(suite),
      0
    );
  } catch {
    // an unreadable listing is a failure of the pass below, with Playwright's own message
  }
  if (list.status === 0 && listed === 0) {
    console.log(`\n=== visual tests: ${pass} pass: no matching test, skipped`);
    continue;
  }
  if (list.status !== 0 || listed < 0) {
    console.error(`=== ${pass} pass: listing failed (exit ${list.status})`);
    failed = true;
    continue;
  }
  console.log(`\n=== visual tests: ${pass} pass (${listed} tests)`);
  const started = Date.now();
  const r = spawnSync(playwright, ["test", "--pass-with-no-tests", ...argv], {
    cwd: root,
    stdio: "inherit",
    env,
  });
  console.log(
    `=== ${pass} pass: exit ${r.status}, ${((Date.now() - started) / 1000).toFixed(0)} s`
  );
  if (r.status !== 0) failed = true;
  try {
    const report = JSON.parse(
      readFileSync(env.PLAYWRIGHT_JSON_OUTPUT_FILE, "utf8")
    );
    for (const suite of report.suites ?? []) collectCut(suite, cutShots);
  } catch {
    // no report (the pass failed early): Playwright's own output says why
  }
}
const cutList = [...new Set(cutShots)].sort();
if (cutList.length) {
  console.log(`\n=== shots cut at the height cap (${cutList.length}):`);
  for (const line of cutList) console.log(`  ${line}`);
}
process.exit(failed ? 1 : 0);
