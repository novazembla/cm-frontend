#!/usr/bin/env node
/**
 * run-e2e – `npm run test:e2e` and `npm run test:e2e:url`.
 *
 *   node scripts/test/run-e2e.mjs --mode source|url [--run-id <id>] [--monorepo <dir>] [--allow-commit <sha>] [-- <playwright args>]
 *
 * End-to-end tests run against a real API on this machine (test/e2e/, real clock, real map style) and are not part
 * of the gate.
 *   url    : an API that already runs locally; its address is $E2E_API_URL, which must be http://127.0.0.1:<port>
 *            (the API's CORS allows only the origin http://127.0.0.1:4502). There is no default address.
 *            Specs that write data (test/e2e/*.source.spec.ts) do not run.
 *   source : the API is started by Playwright from the monorepo (`npm run e2e:serve-api`: a throwaway Postgres,
 *            the dev seed, the API on 127.0.0.1:4599). The monorepo directory is --monorepo, else $CM_MONOREPO_DIR,
 *            else ../cm-monorepo (the same setting as scripts/test/record-world.mjs); its tree must be clean and its HEAD
 *            the commit of `staging` (--allow-commit <sha> overrides the commit). Docker must run.
 *
 * Before it starts anything it checks, with a plain message on failure: the config exists; port 4502 (Next.js of the
 * e2e tests) is free; the cm-map container answers on 127.0.0.1:4590; no other Next.js dev server of this repo holds
 * its build folder (.next-e2e, in a coverage run .next-e2ecov, set by NEXT_DIST_DIR in next.config.mjs);
 * in source mode the monorepo, the commit, Docker and port 4599; in url mode that the API answers.
 * Reports go to test-results/<run-id>/ (run id: --run-id, else $CM_TEST_RUN_ID, else "e2e"); the directory is emptied first.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { request } from "node:http";
import net from "node:net";
import { constants } from "node:os";
import { BUG_IN_TITLE, readReport } from "./check-bugs.mjs";
import { resolveMonorepo } from "./record-world.mjs";
import { checkMonorepoCheckout } from "./monorepo-checkout.mjs";
import { nextHolders } from "./next-holders.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const NEXT_PORT = 4502;
const MAP_PORT = 4590;
const SOURCE_API_PORT = 4599;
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
if (mode !== "source" && mode !== "url")
  fail(
    "usage: run-e2e.mjs --mode source|url [--run-id <id>] [--monorepo <dir>] [--allow-commit <sha>] [-- <playwright args>]",
    2
  );

const rawRunId = opt("--run-id") ?? process.env.CM_TEST_RUN_ID ?? "e2e";
if (
  rawRunId.trim() === "" ||
  rawRunId === "." ||
  rawRunId === ".." ||
  /[\\/]/.test(rawRunId)
) {
  fail(
    `refusing run id ${JSON.stringify(rawRunId)}: it must be a plain name (not empty, ".", "..", and without "/" or "\\")`,
    2
  );
}
const runId = rawRunId.replace(/[^\w.+-]/g, "_");

// the report folder is emptied before any check, so check-bugs never reads the report of an earlier run
const resultsRoot = resolve(REPO_ROOT, "test-results");
const outDir = resolve(resultsRoot, runId);
if (!outDir.startsWith(`${resultsRoot}${sep}`))
  fail(`refusing to delete ${outDir}: it is not inside ${resultsRoot}`, 2);
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const configFile = resolve(REPO_ROOT, "test/e2e/playwright.config.ts");
if (!existsSync(configFile))
  fail("no e2e config (test/e2e/playwright.config.ts does not exist).");

const portBusy = (port) =>
  new Promise((done) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      done(true);
    });
    socket.once("error", () => done(false));
  });

const get = (url, timeout = 3000) =>
  new Promise((done) => {
    const req = request(url, { method: "GET", timeout }, (res) => {
      res.resume();
      done(res.statusCode ?? 0);
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => done(0));
    req.end();
  });

// ---- checks that hold in both modes ----
if (await portBusy(NEXT_PORT))
  fail(
    `port ${NEXT_PORT} (Next.js of the e2e tests) is in use. Stop the process that holds it: lsof -iTCP:${NEXT_PORT} -sTCP:LISTEN`
  );
if ((await get(`http://127.0.0.1:${MAP_PORT}/culturemap.json`)) !== 200) {
  fail(
    `the map container from cm-map does not answer on 127.0.0.1:${MAP_PORT}; run \`docker compose up -d\` in cm-map (Docker must run).`
  );
}

// `next dev` keeps <distDir>/dev/lock open (`next build`: <distDir>/lock). The e2e tests build into .next-e2e
// (NEXT_DIST_DIR), a coverage run (CM_COVERAGE=1, production build) into .next-e2ecov; only an older next.config.js
// without that setting makes them share .next/ with the page tests.
const nextConfig = readFileSync(resolve(REPO_ROOT, "next.config.mjs"), "utf8");
const e2eDistDir =
  process.env.CM_COVERAGE === "1" ? ".next-e2ecov" : ".next-e2e";
const distDir = nextConfig.includes("NEXT_DIST_DIR") ? e2eDistDir : ".next";
let holders;
try {
  holders = nextHolders(REPO_ROOT, distDir);
} catch (error) {
  fail(error.message);
}
if (holders.length)
  fail(
    `another process (pid ${holders.join(", ")}) is a Next.js process of this repo running in ${distDir} (it holds a lock there or serves it with \`next start\`; page tests or \`npm run dev\`). Stop it first.`
  );

const env = {
  ...process.env,
  TZ: "Europe/Berlin",
  CM_TEST_RUN_ID: runId,
  CM_E2E_MODE: mode,
};

if (mode === "url") {
  // ---- mode url: 127.0.0.1 only, no default ----
  const raw = process.env.E2E_API_URL;
  if (!raw)
    fail(
      "E2E_API_URL is not set. Set it to the address of an API that runs on this machine, e.g. http://127.0.0.1:<port>."
    );
  let api;
  try {
    api = new URL(raw);
  } catch {
    fail(`E2E_API_URL is not a URL: ${JSON.stringify(raw)}`);
  }
  // not localhost or [::1]: the API's CORS allows the origin http://127.0.0.1:4502 only
  if (
    api.protocol !== "http:" ||
    api.hostname !== "127.0.0.1" ||
    api.port === ""
  ) {
    fail(
      `E2E_API_URL must be http://127.0.0.1:<port>, not ${raw}. The e2e tests run at http://127.0.0.1:${NEXT_PORT}, and the API must allow that origin (CORS).`
    );
  }
  if ((await get(api)) === 0)
    fail(
      `the API at ${api.origin} does not answer. Start it, or fix E2E_API_URL.`
    );
  env.CM_E2E_API_URL = api.origin;
} else {
  // ---- mode source: the monorepo's entry point, started by Playwright ----
  const monorepo = resolveMonorepo({ monorepo: opt("--monorepo") });
  if (!existsSync(join(monorepo, "package.json")))
    fail(
      `${monorepo} is not a monorepo checkout (no package.json); set --monorepo or CM_MONOREPO_DIR.`
    );
  let scripts = {};
  try {
    scripts =
      JSON.parse(readFileSync(join(monorepo, "package.json"), "utf8"))
        .scripts ?? {};
  } catch {
    fail(`${join(monorepo, "package.json")} is not readable.`);
  }
  if (!scripts["e2e:serve-api"])
    fail(
      `the monorepo at ${monorepo} has no script "e2e:serve-api"; it is not on a commit that serves the API for the frontend.`
    );
  if (!existsSync(join(monorepo, "node_modules")))
    fail(
      `the monorepo at ${monorepo} has no node_modules; run npm install there (see packages/api/src/db/seed/dev/README.md).`
    );
  try {
    checkMonorepoCheckout(monorepo, opt("--allow-commit"));
  } catch (error) {
    fail(error.message);
  }
  if (
    spawnSync("docker", ["info"], { stdio: "ignore", timeout: 15000 })
      .status !== 0
  )
    fail("Docker does not answer (`docker info` failed); start Docker.");
  if (await portBusy(SOURCE_API_PORT)) {
    fail(
      `port ${SOURCE_API_PORT} (the monorepo's e2e API) is in use, maybe by another session. Stop the process that holds it: lsof -iTCP:${SOURCE_API_PORT} -sTCP:LISTEN`
    );
  }
  env.CM_E2E_API_URL = `http://127.0.0.1:${SOURCE_API_PORT}`;
  env.CM_E2E_MONOREPO_DIR = monorepo;
}

const json = resolve(outDir, "e2e.json");
const t0 = Date.now();
// Playwright runs as a child that this script can stop. Its runner shuts the web servers down (the monorepo's API with
// its database container, the Next.js server) only after SIGINT; SIGTERM and SIGHUP would end it without that, so each
// of the three signals reaches it as SIGINT. A second signal while it still runs is passed on as SIGTERM.
const child = spawn(
  resolve(REPO_ROOT, "node_modules/.bin/playwright"),
  ["test", "--config", configFile, "--reporter=list,json", ...passArgs],
  {
    cwd: REPO_ROOT,
    stdio: "inherit",
    env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: json },
  }
);
let signalsSeen = 0;
const onSignal = (signal) => {
  if (child.exitCode !== null || child.signalCode !== null) return;
  signalsSeen += 1;
  console.error(
    `run-e2e: ${signal} received; stopping Playwright and the servers it started ...`
  );
  if (signalsSeen > 1)
    console.error(
      `run-e2e: the servers may be left running; check ports ${NEXT_PORT} and ${SOURCE_API_PORT} (lsof -iTCP:<port> -sTCP:LISTEN) and \`docker ps\` for the database container.`
    );
  child.kill(signalsSeen === 1 ? "SIGINT" : "SIGTERM");
};
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => onSignal(signal));
}
const r = await new Promise((done) => {
  child.once("error", (error) => {
    console.error(`run-e2e: cannot start Playwright: ${error.message}`);
    done({ status: 1 });
  });
  child.once("close", (code, signal) =>
    done({
      status: code ?? (signal ? 128 + (constants.signals[signal] ?? 0) : 1),
      signal,
    })
  );
});
const secs = ((Date.now() - t0) / 1000).toFixed(1);
if (signalsSeen > 0) {
  // stopped from outside: Playwright has shut its servers down; its code is the answer, no summary of a partial run
  console.error(
    `run-e2e: stopped after ${secs} s (Playwright exit ${r.status})`
  );
  process.exit(r.status || 130);
}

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
if (!problem && tests.length === 0 && !runErrors) problem = "no test ran";
if (!problem && r.status !== 0 && !failed.length && !runErrors)
  problem = `playwright exited ${r.status} without a failed test`;

console.log(`\n================ test:e2e summary (${runId}) ================`);
console.log(
  `  playwright exit ${r.status}  ${secs} s  passed ${tests.filter((t) => t.status === "passed").length}  [BUG] failing ${failedBug.length}  other ${other.length + runErrors}  skipped ${tests.filter((t) => t.status === "skipped").length}`
);
for (const t of other) console.log(`    ✗ ${t.file} › ${t.title}`);
if (problem) console.log(`  ! ${problem}`);
const ok = !problem && other.length === 0 && runErrors === 0;
console.log(ok ? "  RESULT: OK" : "  RESULT: FAILED");
process.exit(ok ? 0 : 1);
