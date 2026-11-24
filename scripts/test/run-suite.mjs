#!/usr/bin/env node
/**
 * run-suite – `npm run test:all` and `npm run test:bugs`.
 *
 *   node scripts/test/run-suite.mjs --all  [--skip-browser] [--run-id <id>]
 *   node scripts/test/run-suite.mjs --bugs [--skip-browser] [--run-id <id>] [--scope <name>]... [--wp WPn] [--module <name>] [--only <IDs>]
 *   node scripts/test/run-suite.mjs --normal [--skip-browser] [--run-id <id>]
 *
 * Two runners: Vitest (jsdom tests), then Playwright (page tests, test/browser/). The page tests run
 * by default; --skip-browser leaves them out (they need Docker and the cm-map container, and they
 * own ports 4501, 4502 and 4580 and the .next directory: never run them beside `npm run dev`).
 *
 * --all   : every test, `[BUG]` tests included. Keeps going after failures, then prints one summary
 *           line per runner and the totals (passed / failed [BUG] (expected) / OTHER failures
 *           (regressions)), and runs check-bugs.mjs. Exit 0 only if there are no other failures,
 *           no missing report and check-bugs passes.
 * --bugs  : only tests whose title contains [BUG], then check-bugs.mjs. With --scope <name>
 *           (repeatable, scripts/test/bug-scopes.mjs) or --wp WPn (= --scope <CURRENT_ROUND>-wpN),
 *           only the [BUG] tests of the scope's IDs run and only the scope's entries are checked.
 *           --module <name> / --only <IDs> are passed to check-bugs (they do not narrow the run).
 *           Playwright is listed first; with no matching test its step is skipped (no server starts).
 * --normal: every test except `[BUG]` tests, no check-bugs (what `npm test` and `npm run test:browser`
 *           run, as one report).
 *
 * Reports go to test-results/<run-id>/ (run id: --run-id, else $CM_TEST_RUN_ID, else
 * "all" / "bugs" / "bugs-<scope>" / "normal"). The directory is emptied first.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { BUG_IN_TITLE, readReport } from "./check-bugs.mjs";
import { SCOPES, scopeTestPattern, wpScope } from "./bug-scopes.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const argv = process.argv.slice(2);
const mode = argv.includes("--bugs") ? "bugs" : argv.includes("--all") ? "all" : argv.includes("--normal") ? "normal" : null;
const skipBrowser = argv.includes("--skip-browser");
if (!mode) {
  console.error("usage: run-suite.mjs --all|--bugs|--normal [--skip-browser] [--run-id <id>] [--scope <name>]... [--wp WPn] [--module <name>]... [--only <IDs>]");
  process.exit(2);
}
const opt = (name) => {
  const i = argv.indexOf(name);
  return i > -1 ? argv[i + 1] : undefined;
};
const opts = (name) => argv.flatMap((a, i) => (a === name && argv[i + 1] !== undefined ? [argv[i + 1]] : []));
const scopes = [...opts("--scope"), ...opts("--wp").map(wpScope)];
for (const sc of scopes) {
  if (!SCOPES[sc]) {
    console.error(`unknown scope ${sc} (known: ${Object.keys(SCOPES).join(", ") || "none"})`);
    process.exit(2);
  }
}
const passThrough = [...opts("--module").flatMap((m) => ["--module", m]), ...(opt("--only") ? ["--only", opt("--only")] : [])];
const scopePattern = scopes.length ? scopeTestPattern(scopes) : null;
const rawRunId = opt("--run-id") ?? process.env.CM_TEST_RUN_ID ?? (scopes.length ? `${mode}-${scopes.join("+")}` : mode);
// The run id names a directory that is deleted below: refuse anything that is not one plain name.
if (rawRunId.trim() === "" || rawRunId === "." || rawRunId === ".." || /[\\/]/.test(rawRunId)) {
  console.error(`refusing run id ${JSON.stringify(rawRunId)}: it must be a plain name (not empty, ".", "..", and without "/" or "\\")`);
  process.exit(2);
}
// the same rule as playwright.config.ts: both name one folder under test-results/
const runId = rawRunId.replace(/[^A-Za-z0-9._-]/g, "-");
const resultsRoot = resolve(REPO_ROOT, "test-results");
const outDir = resolve(resultsRoot, runId);
if (!outDir.startsWith(`${resultsRoot}${sep}`)) {
  console.error(`refusing to delete ${outDir}: it is not inside ${resultsRoot}`);
  process.exit(2);
}
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const env = { ...process.env, TZ: "Europe/Berlin", CM_TEST_RUN_ID: runId };
const run = (label, cmd, args) => {
  console.log(`\n=== ${label}: ${[cmd, ...args].join(" ")}`);
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { cwd: REPO_ROOT, stdio: "inherit", env });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`=== ${label}: exit ${r.status} (${secs} s)`);
  return { status: r.status ?? 1, secs };
};

const bugPattern = mode === "bugs" ? scopePattern ?? "\\[BUG\\]" : null;
const suffix = mode === "bugs" ? "-bugs" : "";
const vitestJson = resolve(outDir, `vitest${suffix}.json`);
const playwrightJson = resolve(outDir, `playwright${suffix}.json`);
const rel = (f) => f.replace(`${REPO_ROOT}/`, "");

const vitestArgs = ["run", "--passWithNoTests"];
if (bugPattern) vitestArgs.push("-t", bugPattern);
if (mode === "normal") vitestArgs.push("-t", "^(?!.*\\[BUG\\])");
vitestArgs.push("--reporter=default", "--reporter=json", `--outputFile.json=${vitestJson}`);
const vitest = run("vitest", resolve(REPO_ROOT, "node_modules/.bin/vitest"), vitestArgs);

// ---------- Playwright (page tests) ----------
const missing = [];
const playwrightBin = resolve(REPO_ROOT, "node_modules/.bin/playwright");
const countListed = (file) => {
  const n = { tests: 0 };
  const walk = (suite) => {
    for (const sp of suite.specs ?? []) n.tests += (sp.tests ?? []).length;
    for (const sub of suite.suites ?? []) walk(sub);
  };
  for (const sub of JSON.parse(readFileSync(file, "utf8")).suites ?? []) walk(sub);
  return n.tests;
};

let playwright = null; // { status, secs } once it ran
let playwrightNote = skipBrowser ? "skipped (--skip-browser)" : "";
if (!skipBrowser) {
  let proceed = true;
  if (mode === "bugs") {
    // Listing starts no web server. With no matching [BUG] test the browser step is skipped.
    const listFile = resolve(outDir, "playwright-list.json");
    const list = spawnSync(playwrightBin, ["test", "--list", "--pass-with-no-tests", "--reporter=json", "--grep", bugPattern], {
      cwd: REPO_ROOT,
      env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: listFile },
      stdio: ["ignore", "ignore", "inherit"],
    });
    if (list.status !== 0 || !existsSync(listFile)) {
      missing.push(`playwright --list failed (exit ${list.status})`);
      proceed = false;
    } else if (countListed(listFile) === 0) {
      proceed = false;
      playwrightNote = "no [BUG] test matches, not run";
    }
  }
  if (proceed) {
    // Ports 4501 and 4580, the cm-map container and a foreign dev server: checked before anything starts.
    console.log("\n=== preflight: ports 4501 and 4580, cm-map on 4590, no other Next.js dev server of this repo");
    const pre = spawnSync(process.execPath, [resolve(REPO_ROOT, "test/mock-api/preflight.mjs")], { cwd: REPO_ROOT, stdio: "inherit", env });
    if (pre.status !== 0) {
      missing.push("page tests not run: preflight failed (see the message above)");
      playwrightNote = "not run (preflight failed)";
    } else {
      const args = ["test", "--reporter=list,json"];
      if (bugPattern) args.push("--grep", bugPattern);
      if (mode === "normal") args.push("--grep-invert", "\\[BUG\\]");
      const t0 = Date.now();
      console.log(`\n=== playwright: ${["playwright", ...args].join(" ")}`);
      const r = spawnSync(playwrightBin, args, {
        cwd: REPO_ROOT,
        stdio: "inherit",
        env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: playwrightJson },
      });
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`=== playwright: exit ${r.status} (${secs} s)`);
      playwright = { status: r.status ?? 1, secs };
    }
  }
}

// ---------- summary ----------
const reportFiles = [
  ["vitest", vitestJson],
  ...(playwright ? [["playwright", playwrightJson]] : []),
];
const reports = [];
for (const [name, f] of reportFiles) {
  if (existsSync(f)) reports.push(f);
  else missing.push(`${name} JSON report missing (${name} crashed?)`);
}

const tests = reports.flatMap((f) => {
  try {
    return readReport(f);
  } catch (err) {
    missing.push(`${rel(f)} unreadable: ${err?.message ?? err}`);
    return [];
  }
});
// Same rule as check-bugs: a [BUG] test carries "[BUG] <ID>" in its title.
const isBug = (t) => BUG_IN_TITLE.test(t.title);
const stats = (list) => ({
  passed: list.filter((t) => t.status === "passed"),
  skipped: list.filter((t) => t.status === "skipped"),
  failedBug: list.filter((t) => t.status === "failed" && isBug(t)),
  other: list.filter((t) => t.status === "failed" && !isBug(t)),
});
const byRunner = { vitest: stats(tests.filter((t) => t.runner === "vitest")), playwright: stats(tests.filter((t) => t.runner === "playwright")) };
const total = stats(tests);
const passingBug = total.passed.filter(isBug);

// files that failed to load, and run-level errors, count as other failures of their runner
for (const f of reports) {
  let json = {};
  try {
    json = JSON.parse(readFileSync(f, "utf8"));
  } catch {
    // reported above
  }
  for (const tr of json.testResults ?? []) {
    if (tr.status === "failed" && !(tr.assertionResults ?? []).some((a) => a.status === "failed")) {
      byRunner.vitest.other.push({ file: rel(tr.name), title: "(file failed to run)", message: tr.message ?? "" });
    }
  }
  // Playwright: webServer, globalSetup and file-load failures arrive in json.errors
  for (const e of json.errors ?? []) {
    const first = `${e.message ?? ""}`.split("\n").find((l) => l.trim()) ?? "(no message)";
    byRunner.playwright.other.push({ file: "playwright", title: `(run error) ${first.slice(0, 200)}`, message: e.message ?? "" });
  }
}
// Playwright ran but reported no test at all: the filter or the tags select nothing; never an OK
if (playwright && !tests.some((t) => t.runner === "playwright")) {
  missing.push("playwright reported 0 tests run (check the tags and the filter)");
}
const otherAll = [...byRunner.vitest.other, ...byRunner.playwright.other];
// a runner that exits non-zero without any recorded failure crashed – never report that as OK
for (const [name, r] of [["vitest", vitest], ["playwright", playwright]]) {
  if (!r || r.status === 0) continue;
  const s = byRunner[name];
  if (!s.other.length && !tests.some((t) => t.runner === name && t.status === "failed")) {
    missing.push(`${name} exited ${r.status} without a failed test (unhandled error or setup failure – see log above)`);
  }
}

const check =
  mode === "normal"
    ? null
    : run("check-bugs", process.execPath, [
        resolve(REPO_ROOT, "scripts/test/check-bugs.mjs"),
        "--run-id", runId,
        ...scopes.flatMap((sc) => ["--scope", sc]),
        ...passThrough,
        ...(mode === "all" && !skipBrowser && !scopes.length && !passThrough.length ? ["--full-run"] : []),
        ...reports.flatMap((f) => ["--report", f]),
      ]);

const line = (name, r, s, extra = "") =>
  `  ${name.padEnd(11)} exit ${r ? r.status : "-"}  ${r ? `${r.secs} s` : "not run"}  passed ${s.passed.length}  [BUG] failing ${s.failedBug.length}  other ${s.other.length}  skipped ${s.skipped.length}${extra}`;
const perProject = () => {
  const names = [...new Set(tests.filter((t) => t.runner === "playwright").map((t) => t.project))].filter(Boolean).sort();
  if (!names.length) return "";
  const parts = names.map((n) => {
    const l = tests.filter((t) => t.runner === "playwright" && t.project === n);
    return `${n} ${l.filter((t) => t.status === "passed").length}/${l.length}`;
  });
  return `  (${parts.join(", ")})`;
};

console.log(`\n================ test:${mode} summary (${runId}) ================`);
console.log(line("vitest", vitest, byRunner.vitest));
console.log(playwright ? line("playwright", playwright, byRunner.playwright, perProject()) : `  playwright  ${playwrightNote}`);
console.log(`  total       passed ${total.passed.length}${passingBug.length ? ` (of which ${passingBug.length} [BUG] tests PASS – see check-bugs)` : ""}  [BUG] failing (expected) ${total.failedBug.length}  OTHER failures (regressions) ${otherAll.length}  skipped ${total.skipped.length}`);
for (const t of otherAll) console.log(`    ✗ ${t.file} › ${t.title}`);
for (const m of missing) console.log(`  ! ${m}`);
if (check) console.log(`  check-bugs:  ${check.status === 0 ? "ok" : "FAILED"}`);
console.log(`  reports:     ${reports.map(rel).join(", ") || "none"}`);

const ok = otherAll.length === 0 && (!check || check.status === 0) && missing.length === 0;
console.log(ok ? "  RESULT: OK" : "  RESULT: FAILED");
process.exit(ok ? 0 : 1);
