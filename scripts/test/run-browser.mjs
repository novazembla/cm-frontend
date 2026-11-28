#!/usr/bin/env node
/**
 * run-browser – `npm run test:browser`: the page tests without `[BUG]` tests, as the two passes of docs/testing/README.md
 * ("Two passes"): main (production build, parallel), then dev (`next dev`, one worker). Both always run, one after the other
 * (they share port 4501); the exit code is non-zero when either failed. Each pass writes its own report:
 * test-results/<run id>/playwright-main.json and playwright-dev.json (run id: $CM_TEST_RUN_ID, else "browser").
 * Extra arguments (a file, --project, ...) go to both passes.
 *
 *   node scripts/test/run-browser.mjs [--pass main|dev] [playwright arguments]
 */
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const argv = process.argv.slice(2);
const i = argv.indexOf("--pass");
const only = i > -1 ? argv.splice(i, 2)[1] : null;
const passes = only ? [only] : ["main", "dev"];
for (const p of passes) {
  if (p !== "main" && p !== "dev") {
    console.error(`unknown pass "${p}" (main or dev)`);
    process.exit(2);
  }
}
const runId = (process.env.CM_TEST_RUN_ID ?? "browser").replace(
  /[^A-Za-z0-9._-]/g,
  "-"
);

let failed = false;
for (const pass of passes) {
  console.log(`\n=== page tests: ${pass} pass`);
  const r = spawnSync(
    resolve(root, "node_modules/.bin/playwright"),
    ["test", "--grep-invert", "\\[BUG\\]", ...argv],
    {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        TZ: "Europe/Berlin",
        CM_PAGE_PASS: pass,
        PLAYWRIGHT_JSON_OUTPUT_FILE: resolve(
          root,
          "test-results",
          runId,
          `playwright-${pass}.json`
        ),
      },
    }
  );
  console.log(`=== ${pass} pass: exit ${r.status}`);
  if (r.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
