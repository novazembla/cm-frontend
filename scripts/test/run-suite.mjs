#!/usr/bin/env node
/**
 * run-suite – `npm run test:all` and `npm run test:bugs`.
 *
 *   node scripts/test/run-suite.mjs --all  [--run-id <id>]
 *   node scripts/test/run-suite.mjs --bugs [--run-id <id>] [--scope <name>]... [--wp WPn] [--module <name>] [--only <IDs>]
 *
 * --all : every Vitest test, `[BUG]` tests included. Keeps going after failures, then prints a
 *         summary: passed / failed [BUG] (expected) / OTHER failures (regressions), and runs
 *         check-bugs.mjs. Exit 0 only if there are no other failures and check-bugs passes.
 * --bugs: only tests whose title contains [BUG] (Vitest -t), then check-bugs.mjs. With
 *         --scope <name> (repeatable, scripts/test/bug-scopes.mjs) or --wp WPn
 *         (= --scope <CURRENT_ROUND>-wpN), only the [BUG] tests of the scope's IDs run and only
 *         the scope's entries are checked. --module <name> / --only <IDs> are passed to
 *         check-bugs (they do not narrow the test run).
 *
 * Reports go to test-results/<run-id>/ (run id: --run-id, else $CM_TEST_RUN_ID, else
 * "all" / "bugs" / "bugs-<scope>"). The directory is emptied first.
 *
 * A slimmed copy of the CultureMap monorepo's run-suite: one runner (Vitest), no e2e stack,
 * no flake history.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { BUG_IN_TITLE, readReport } from "./check-bugs.mjs";
import { SCOPES, scopeTestPattern, wpScope } from "./bug-scopes.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const argv = process.argv.slice(2);
const mode = argv.includes("--bugs") ? "bugs" : argv.includes("--all") ? "all" : null;
if (!mode) {
  console.error("usage: run-suite.mjs --all|--bugs [--run-id <id>] [--scope <name>]... [--wp WPn] [--module <name>]... [--only <IDs>]");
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
const runId = rawRunId.replace(/[^\w.+-]/g, "_");
const resultsRoot = resolve(REPO_ROOT, "test-results");
const outDir = resolve(resultsRoot, runId);
if (!outDir.startsWith(`${resultsRoot}${sep}`)) {
  console.error(`refusing to delete ${outDir}: it is not inside ${resultsRoot}`);
  process.exit(2);
}
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const env = { ...process.env, TZ: "Europe/Berlin" };
const run = (label, cmd, args) => {
  console.log(`\n=== ${label}: ${[cmd, ...args].join(" ")}`);
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { cwd: REPO_ROOT, stdio: "inherit", env });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`=== ${label}: exit ${r.status} (${secs} s)`);
  return { status: r.status ?? 1, secs };
};

const bugPattern = mode === "bugs" ? scopePattern ?? "\\[BUG\\]" : null;
const vitestJson = resolve(outDir, mode === "bugs" ? "vitest-bugs.json" : "vitest.json");

const vitestArgs = ["run", "--passWithNoTests"];
if (bugPattern) vitestArgs.push("-t", bugPattern);
vitestArgs.push("--reporter=default", "--reporter=json", `--outputFile.json=${vitestJson}`);
const vitest = run("vitest", resolve(REPO_ROOT, "node_modules/.bin/vitest"), vitestArgs);

// ---------- summary ----------
const missing = [];
if (!existsSync(vitestJson)) missing.push("vitest JSON report missing (Vitest crashed?)");
const reports = existsSync(vitestJson) ? [vitestJson] : [];

const tests = reports.flatMap((f) => {
  try {
    return readReport(f);
  } catch (err) {
    missing.push(`${f.replace(`${REPO_ROOT}/`, "")} unreadable: ${err?.message ?? err}`);
    return [];
  }
});
// Same rule as check-bugs: a [BUG] test carries "[BUG] <ID>" in its title.
const isBug = (t) => BUG_IN_TITLE.test(t.title);
const passed = tests.filter((t) => t.status === "passed");
const skipped = tests.filter((t) => t.status === "skipped");
const failedBug = tests.filter((t) => t.status === "failed" && isBug(t));
const other = tests.filter((t) => t.status === "failed" && !isBug(t));
const passingBug = passed.filter(isBug);

// files that failed to load (a test file with an import error has no assertions)
for (const f of reports) {
  let json = {};
  try {
    json = JSON.parse(readFileSync(f, "utf8"));
  } catch {
    // reported above
  }
  for (const tr of json.testResults ?? []) {
    if (tr.status === "failed" && !(tr.assertionResults ?? []).some((a) => a.status === "failed")) {
      other.push({ file: tr.name.replace(`${REPO_ROOT}/`, ""), title: "(file failed to run)", message: tr.message ?? "" });
    }
  }
}
// a runner that exits non-zero without any recorded failure crashed – never report that as OK
if (vitest.status !== 0 && !tests.some((t) => t.status === "failed") && !other.length) {
  missing.push(`vitest exited ${vitest.status} without a failed test (unhandled error or setup failure – see log above)`);
}

const check = run("check-bugs", process.execPath, [
  resolve(REPO_ROOT, "scripts/test/check-bugs.mjs"),
  "--run-id", runId,
  ...scopes.flatMap((sc) => ["--scope", sc]),
  ...passThrough,
  ...reports.flatMap((f) => ["--report", f]),
]);

console.log(`\n================ ${mode === "all" ? "test:all" : "test:bugs"} summary (${runId}) ================`);
console.log(`  vitest exit ${vitest.status}  ${vitest.secs} s`);
console.log(`  passed:                          ${passed.length}${passingBug.length ? `  (of which ${passingBug.length} [BUG] tests PASS – see check-bugs)` : ""}`);
console.log(`  failed [BUG] tests (expected):   ${failedBug.length}`);
console.log(`  skipped / todo:                  ${skipped.length}`);
console.log(`  OTHER failures (regressions):    ${other.length}`);
for (const t of other) console.log(`    ✗ ${t.file} › ${t.title}`);
for (const m of missing) console.log(`  ! ${m}`);
console.log(`  check-bugs:                      ${check.status === 0 ? "ok" : "FAILED"}`);
console.log(`  report:                          ${reports.map((f) => f.replace(`${REPO_ROOT}/`, "")).join(", ") || "none"}`);

const ok = other.length === 0 && check.status === 0 && missing.length === 0;
console.log(ok ? "  RESULT: OK" : "  RESULT: FAILED");
process.exit(ok ? 0 : 1);
