#!/usr/bin/env node
/**
 * run-e2e – `npm run test:e2e` and `npm run test:e2e:url` (skeleton).
 *
 *   node scripts/test/run-e2e.mjs --mode source|url [--run-id <id>] [-- <playwright args>]
 *
 * End-to-end tests run against a real API on this machine and are not part of the gate.
 *   url    : an API that already runs locally; its address is $E2E_API_URL, which must be a
 *            loopback address (127.0.0.1, localhost, ::1). There is no default address.
 *   source : the API is started from the cm-monorepo working tree with a throwaway database.
 *            Not available until the monorepo has an entry point for it.
 *
 * The run fails with a plain message when the e2e config does not exist yet, when the API is
 * not configured, is not loopback, or does not answer. Reports go to test-results/<run-id>/
 * (run id: --run-id, else $CM_TEST_RUN_ID, else "e2e"); the directory is emptied first.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { request } from "node:http";
import { BUG_IN_TITLE, readReport } from "./check-bugs.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const argv = process.argv.slice(2);
const dd = argv.indexOf("--");
const own = dd > -1 ? argv.slice(0, dd) : argv;
const passArgs = dd > -1 ? argv.slice(dd + 1) : [];
const opt = (name) => {
  const i = own.indexOf(name);
  return i > -1 ? own[i + 1] : undefined;
};
const fail = (message, code = 1) => {
  console.error(`run-e2e: ${message}`);
  process.exit(code);
};

const mode = opt("--mode");
if (mode !== "source" && mode !== "url") fail("usage: run-e2e.mjs --mode source|url [--run-id <id>] [-- <playwright args>]", 2);

const rawRunId = opt("--run-id") ?? process.env.CM_TEST_RUN_ID ?? "e2e";
if (rawRunId.trim() === "" || rawRunId === "." || rawRunId === ".." || /[\\/]/.test(rawRunId)) {
  fail(`refusing run id ${JSON.stringify(rawRunId)}: it must be a plain name (not empty, ".", "..", and without "/" or "\\")`, 2);
}
const runId = rawRunId.replace(/[^\w.+-]/g, "_");

const configFile = resolve(REPO_ROOT, "test/e2e/playwright.config.ts");
if (!existsSync(configFile)) fail("no e2e config yet (test/e2e/playwright.config.ts does not exist).");

if (mode === "source") {
  fail("mode source is not available yet: the monorepo has no entry point that starts the API with a throwaway database.");
}

// ---- mode url: loopback only, no default ----
const raw = process.env.E2E_API_URL;
if (!raw) fail("E2E_API_URL is not set. Set it to the address of an API that runs on this machine, e.g. http://127.0.0.1:<port>.");
let api;
try {
  api = new URL(raw);
} catch {
  fail(`E2E_API_URL is not a URL: ${JSON.stringify(raw)}`);
}
const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(api.hostname);
if (api.protocol !== "http:" || !loopback) {
  fail(`E2E_API_URL must be an http address on this machine (127.0.0.1, localhost or [::1]), not ${api.protocol}//${api.hostname}.`);
}
const reachable = await new Promise((done) => {
  const req = request(api, { method: "GET", timeout: 3000 }, (res) => {
    res.resume();
    done(true);
  });
  req.on("timeout", () => req.destroy());
  req.on("error", () => done(false));
  req.end();
});
if (!reachable) fail(`the API at ${api.origin} does not answer. Start it, or fix E2E_API_URL.`);

const resultsRoot = resolve(REPO_ROOT, "test-results");
const outDir = resolve(resultsRoot, runId);
if (!outDir.startsWith(`${resultsRoot}${sep}`)) fail(`refusing to delete ${outDir}: it is not inside ${resultsRoot}`, 2);
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const json = resolve(outDir, "e2e.json");
const t0 = Date.now();
const r = spawnSync(
  resolve(REPO_ROOT, "node_modules/.bin/playwright"),
  ["test", "--config", configFile, "--reporter=list,json", "--pass-with-no-tests", ...passArgs],
  { cwd: REPO_ROOT, stdio: "inherit", env: { ...process.env, TZ: "Europe/Berlin", CM_TEST_RUN_ID: runId, PLAYWRIGHT_JSON_OUTPUT_FILE: json } }
);
const secs = ((Date.now() - t0) / 1000).toFixed(1);

let tests = [];
let problem = "";
if (!existsSync(json)) problem = "the Playwright JSON report is missing";
else {
  try {
    tests = readReport(json);
  } catch (err) {
    problem = `the report is unreadable: ${err?.message ?? err}`;
  }
}
const failed = tests.filter((t) => t.status === "failed");
const failedBug = failed.filter((t) => BUG_IN_TITLE.test(t.title));
const other = failed.filter((t) => !BUG_IN_TITLE.test(t.title));
let runErrors = 0;
try {
  runErrors = (JSON.parse(readFileSync(json, "utf8")).errors ?? []).length;
} catch {
  // reported above
}
if (!problem && r.status !== 0 && !failed.length && !runErrors) problem = `playwright exited ${r.status} without a failed test`;

console.log(`\n================ test:e2e summary (${runId}) ================`);
console.log(`  playwright exit ${r.status}  ${secs} s  passed ${tests.filter((t) => t.status === "passed").length}  [BUG] failing ${failedBug.length}  other ${other.length + runErrors}  skipped ${tests.filter((t) => t.status === "skipped").length}`);
for (const t of other) console.log(`    ✗ ${t.file} › ${t.title}`);
if (problem) console.log(`  ! ${problem}`);
const ok = !problem && other.length === 0 && runErrors === 0;
console.log(ok ? "  RESULT: OK" : "  RESULT: FAILED");
process.exit(ok ? 0 : 1);
