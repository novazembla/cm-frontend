#!/usr/bin/env node
/**
 * run-suite – `npm run test:all` and `npm run test:bugs`.
 *
 *   node scripts/test/run-suite.mjs --all  [--skip-browser] [--run-id <id>]
 *   node scripts/test/run-suite.mjs --bugs [--skip-browser] [--run-id <id>] [--scope <name>]... [--wp WPn] [--module <name>] [--only <IDs>]
 *   node scripts/test/run-suite.mjs --normal [--skip-browser] [--run-id <id>]
 *
 * Two runners: Vitest (jsdom tests), then Playwright (page tests, test/browser/) in two passes, one after the other
 * (docs/testing/README.md, "Two passes"): "main" on a production build with parallel workers, "dev" on `next dev` with
 * one worker. The page tests run by default; --skip-browser leaves them out (they need Docker and the cm-map container,
 * and they own ports 4501, 4502 and 4580 and the .next and .next-pagetest directories: never run them beside
 * `npm run dev` or `npm run build`).
 *
 * --all   : every test, `[BUG]` tests included. Keeps going after failures, then prints one summary
 *           line per runner and the totals (passed / failed [BUG] (expected) / OTHER failures
 *           (regressions)), and runs check-bugs.mjs. Exit 0 only if there are no other failures,
 *           no missing report and check-bugs passes.
 * --bugs  : only tests whose title contains [BUG], then check-bugs.mjs. With --scope <name>
 *           (repeatable, scripts/test/bug-scopes.mjs) or --wp WPn (= --scope <CURRENT_ROUND>-wpN),
 *           only the [BUG] tests of the scope's IDs run and only the scope's entries are checked.
 *           --module <name> / --only <IDs> are passed to check-bugs (they do not narrow the run).
 *           Each pass is listed first; a pass with no matching test is skipped (no server starts).
 * --normal: every test except `[BUG]` tests, no check-bugs (what `npm test` and `npm run test:browser` run).
 *
 * The summary has one line per runner and per pass; a run error of a pass (build, global setup, teardown) counts in that
 * pass. Every report (vitest.json, playwright-main.json, playwright-dev.json) goes to check-bugs.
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
const mode = argv.includes("--bugs")
  ? "bugs"
  : argv.includes("--all")
    ? "all"
    : argv.includes("--normal")
      ? "normal"
      : null;
const skipBrowser = argv.includes("--skip-browser");
if (!mode) {
  console.error(
    "usage: run-suite.mjs --all|--bugs|--normal [--skip-browser] [--run-id <id>] [--scope <name>]... [--wp WPn] [--module <name>]... [--only <IDs>]"
  );
  process.exit(2);
}
const opt = (name) => {
  const i = argv.indexOf(name);
  return i > -1 ? argv[i + 1] : undefined;
};
const opts = (name) =>
  argv.flatMap((a, i) =>
    a === name && argv[i + 1] !== undefined ? [argv[i + 1]] : []
  );
const scopes = [...opts("--scope"), ...opts("--wp").map(wpScope)];
for (const sc of scopes) {
  if (!SCOPES[sc]) {
    console.error(
      `unknown scope ${sc} (known: ${Object.keys(SCOPES).join(", ") || "none"})`
    );
    process.exit(2);
  }
}
const passThrough = [
  ...opts("--module").flatMap((m) => ["--module", m]),
  ...(opt("--only") ? ["--only", opt("--only")] : []),
];
const scopePattern = scopes.length ? scopeTestPattern(scopes) : null;
const rawRunId =
  opt("--run-id") ??
  process.env.CM_TEST_RUN_ID ??
  (scopes.length ? `${mode}-${scopes.join("+")}` : mode);
// The run id names a directory that is deleted below: refuse anything that is not one plain name.
if (
  rawRunId.trim() === "" ||
  rawRunId === "." ||
  rawRunId === ".." ||
  /[\\/]/.test(rawRunId)
) {
  console.error(
    `refusing run id ${JSON.stringify(rawRunId)}: it must be a plain name (not empty, ".", "..", and without "/" or "\\")`
  );
  process.exit(2);
}
// the same rule as playwright.config.ts: both name one folder under test-results/
const runId = rawRunId.replace(/[^A-Za-z0-9._-]/g, "-");
const resultsRoot = resolve(REPO_ROOT, "test-results");
const outDir = resolve(resultsRoot, runId);
if (!outDir.startsWith(`${resultsRoot}${sep}`)) {
  console.error(
    `refusing to delete ${outDir}: it is not inside ${resultsRoot}`
  );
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

const bugPattern = mode === "bugs" ? (scopePattern ?? "\\[BUG\\]") : null;
const suffix = mode === "bugs" ? "-bugs" : "";
const vitestJson = resolve(outDir, `vitest${suffix}.json`);
const rel = (f) => f.replace(`${REPO_ROOT}/`, "");

const vitestArgs = ["run", "--passWithNoTests"];
if (bugPattern) vitestArgs.push("-t", bugPattern);
if (mode === "normal") vitestArgs.push("-t", "^(?!.*\\[BUG\\])");
vitestArgs.push(
  "--reporter=default",
  "--reporter=json",
  `--outputFile.json=${vitestJson}`
);
const vitest = run(
  "vitest",
  resolve(REPO_ROOT, "node_modules/.bin/vitest"),
  vitestArgs
);

// ---------- Playwright (page tests) ----------
const missing = [];
const playwrightBin = resolve(REPO_ROOT, "node_modules/.bin/playwright");
const countListed = (file) => {
  const n = { tests: 0 };
  const walk = (suite) => {
    for (const sp of suite.specs ?? []) n.tests += (sp.tests ?? []).length;
    for (const sub of suite.suites ?? []) walk(sub);
  };
  for (const sub of JSON.parse(readFileSync(file, "utf8")).suites ?? [])
    walk(sub);
  return n.tests;
};

// Two page-test passes, one after the other (they share port 4501): "main" runs every page-test folder except smoke/ on a
// production build in parallel, "dev" runs smoke/ and the render check at @desktop on `next dev` with one worker.
const PASSES = ["main", "dev"];
const passes = []; // { name, status, secs, json } of every pass that ran
const passNotes = {}; // why a pass did not run
if (skipBrowser)
  for (const name of PASSES) passNotes[name] = "skipped (--skip-browser)";
if (!skipBrowser) {
  for (const name of PASSES) {
    const passEnv = { ...env, CM_PAGE_PASS: name };
    const json = resolve(outDir, `playwright-${name}${suffix}.json`);
    let proceed = true;
    if (mode === "bugs") {
      // Listing starts no web server. With no matching [BUG] test the pass is skipped.
      const listFile = resolve(outDir, `playwright-list-${name}.json`);
      const list = spawnSync(
        playwrightBin,
        [
          "test",
          "--list",
          "--pass-with-no-tests",
          "--reporter=json",
          "--grep",
          bugPattern,
        ],
        {
          cwd: REPO_ROOT,
          env: { ...passEnv, PLAYWRIGHT_JSON_OUTPUT_FILE: listFile },
          stdio: ["ignore", "ignore", "inherit"],
        }
      );
      if (list.status !== 0 || !existsSync(listFile)) {
        missing.push(
          `playwright --list (${name}) failed (exit ${list.status})`
        );
        proceed = false;
      } else if (countListed(listFile) === 0) {
        proceed = false;
        passNotes[name] = "no [BUG] test matches, not run";
      }
    }
    if (!proceed) continue;
    // Ports 4501 and 4580, the cm-map container and a foreign dev server: checked before anything starts.
    console.log(
      `\n=== preflight (${name} pass): ports 4501 and 4580, cm-map on 4590, no other Next.js dev server of this repo`
    );
    const pre = spawnSync(
      process.execPath,
      [resolve(REPO_ROOT, "test/mock-api/preflight.mjs")],
      { cwd: REPO_ROOT, stdio: "inherit", env: passEnv }
    );
    if (pre.status !== 0) {
      missing.push(
        `page tests (${name} pass) not run: preflight failed (see the message above)`
      );
      passNotes[name] = "not run (preflight failed)";
      continue;
    }
    const args = ["test", "--reporter=list,json"];
    if (bugPattern) args.push("--grep", bugPattern);
    if (mode === "normal") args.push("--grep-invert", "\\[BUG\\]");
    const t0 = Date.now();
    console.log(
      `\n=== playwright (${name} pass): ${["playwright", ...args].join(" ")}`
    );
    const r = spawnSync(playwrightBin, args, {
      cwd: REPO_ROOT,
      stdio: "inherit",
      env: { ...passEnv, PLAYWRIGHT_JSON_OUTPUT_FILE: json },
    });
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`=== playwright (${name} pass): exit ${r.status} (${secs} s)`);
    passes.push({ name, status: r.status ?? 1, secs, json });
  }
}

// ---------- summary ----------
const reportFiles = [
  ["vitest", vitestJson],
  ...passes.map((p) => [`playwright ${p.name}`, p.json]),
];
const reports = [];
const reportName = new Map();
for (const [name, f] of reportFiles) {
  if (existsSync(f)) {
    reports.push(f);
    reportName.set(f, name);
  } else missing.push(`${name} JSON report missing (${name} crashed?)`);
}

const tests = reports.flatMap((f) => {
  try {
    return readReport(f).map((t) => ({
      ...t,
      pass: reportName.get(f).replace(/^playwright /, ""),
    }));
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
const byRunner = {
  vitest: stats(tests.filter((t) => t.runner === "vitest")),
  playwright: stats(tests.filter((t) => t.runner === "playwright")),
};
const total = stats(tests);
const passingBug = total.passed.filter(isBug);

// files that failed to load, and run-level errors, count as other failures of their runner
for (const f of reports) {
  const pass = reportName.get(f).startsWith("playwright ")
    ? reportName.get(f).replace(/^playwright /, "")
    : null;
  let json = {};
  try {
    json = JSON.parse(readFileSync(f, "utf8"));
  } catch {
    // reported above
  }
  for (const tr of json.testResults ?? []) {
    if (
      tr.status === "failed" &&
      !(tr.assertionResults ?? []).some((a) => a.status === "failed")
    ) {
      byRunner.vitest.other.push({
        file: rel(tr.name),
        title: "(file failed to run)",
        message: tr.message ?? "",
      });
    }
  }
  // Playwright: webServer, globalSetup and file-load failures arrive in json.errors
  for (const e of json.errors ?? []) {
    const first =
      `${e.message ?? ""}`.split("\n").find((l) => l.trim()) ?? "(no message)";
    byRunner.playwright.other.push({
      file: `playwright ${pass}`,
      title: `(run error) ${first.slice(0, 200)}`,
      message: e.message ?? "",
      pass,
    });
  }
}
// Playwright ran but reported no test at all: the filter or the tags select nothing; never an OK
for (const p of passes) {
  if (!tests.some((t) => t.runner === "playwright" && t.pass === p.name)) {
    missing.push(
      `playwright (${p.name} pass) reported 0 tests run (check the tags and the filter)`
    );
  }
}
const otherAll = [...byRunner.vitest.other, ...byRunner.playwright.other];
// a runner that exits non-zero without any recorded failure crashed – never report that as OK
for (const [label, name, r, pass] of [
  ["vitest", "vitest", vitest],
  ...passes.map((p) => [
    `playwright (${p.name} pass)`,
    "playwright",
    p,
    p.name,
  ]),
]) {
  if (!r || r.status === 0) continue;
  const failedHere = (t) =>
    t.runner === name && t.status === "failed" && (!pass || t.pass === pass);
  const errorsHere = byRunner[name].other.filter(
    (t) => !pass || t.pass === pass
  );
  if (!errorsHere.length && !tests.some(failedHere)) {
    missing.push(
      `${label} exited ${r.status} without a failed test (unhandled error or setup failure – see log above)`
    );
  }
}

const check =
  mode === "normal"
    ? null
    : run("check-bugs", process.execPath, [
        resolve(REPO_ROOT, "scripts/test/check-bugs.mjs"),
        "--run-id",
        runId,
        ...scopes.flatMap((sc) => ["--scope", sc]),
        ...passThrough,
        ...(mode === "all" &&
        !skipBrowser &&
        !scopes.length &&
        !passThrough.length
          ? ["--full-run"]
          : []),
        ...reports.flatMap((f) => ["--report", f]),
      ]);

const line = (name, r, s, extra = "") =>
  `  ${name.padEnd(11)} exit ${r ? r.status : "-"}  ${r ? `${r.secs} s` : "not run"}  passed ${s.passed.length}  [BUG] failing ${s.failedBug.length}  other ${s.other.length}  skipped ${s.skipped.length}${extra}`;
const perProject = (pass) => {
  const mine = tests.filter(
    (t) => t.runner === "playwright" && t.pass === pass
  );
  const names = [...new Set(mine.map((t) => t.project))].filter(Boolean).sort();
  if (!names.length) return "";
  const parts = names.map((n) => {
    const l = mine.filter((t) => t.project === n);
    return `${n} ${l.filter((t) => t.status === "passed").length}/${l.length}`;
  });
  return `  (${parts.join(", ")})`;
};

console.log(
  `\n================ test:${mode} summary (${runId}) ================`
);
console.log(line("vitest", vitest, byRunner.vitest));
for (const name of PASSES) {
  const p = passes.find((x) => x.name === name);
  const own = stats(
    tests.filter((t) => t.runner === "playwright" && t.pass === name)
  );
  own.other = [
    ...own.other,
    ...byRunner.playwright.other.filter(
      (t) => t.pass === name && !own.other.includes(t)
    ),
  ];
  console.log(
    p
      ? line(`pw ${name}`, p, own, perProject(name))
      : `  pw ${name}`.padEnd(13) + (passNotes[name] ?? "not run")
  );
}
console.log(
  `  total       passed ${total.passed.length}${passingBug.length ? ` (of which ${passingBug.length} [BUG] tests PASS – see check-bugs)` : ""}  [BUG] failing (expected) ${total.failedBug.length}  OTHER failures (regressions) ${otherAll.length}  skipped ${total.skipped.length}`
);
for (const t of otherAll) console.log(`    ✗ ${t.file} › ${t.title}`);
for (const m of missing) console.log(`  ! ${m}`);
if (check)
  console.log(`  check-bugs:  ${check.status === 0 ? "ok" : "FAILED"}`);
console.log(`  reports:     ${reports.map(rel).join(", ") || "none"}`);

const ok =
  otherAll.length === 0 &&
  (!check || check.status === 0) &&
  missing.length === 0;
console.log(ok ? "  RESULT: OK" : "  RESULT: FAILED");
process.exit(ok ? 0 : 1);
