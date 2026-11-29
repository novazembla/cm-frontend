#!/usr/bin/env node
/**
 * run-build – `npm run test:build`.
 *
 *   node scripts/test/run-build.mjs [--monorepo <dir>] [--allow-commit <sha>] [--run-id <id>]
 *
 * A production build (`next build`) against a throwaway API on this machine: the monorepo's `e2e:serve-api`
 * (a throwaway Postgres in Docker, the dev seed, 127.0.0.1:4599) is started, the build renders every page the seed
 * knows into its own folder (.next-testbuild, NEXT_DIST_DIR in next.config.mjs), and the API is stopped again.
 *
 * Every setting the app reads is passed explicitly and the build gets no other variable of this shell, so no value
 * of .env.local or any other .env file takes effect (the process environment wins over those files, an empty
 * string counts as set).
 *
 * The monorepo directory is --monorepo, else $CM_MONOREPO_DIR, else ../cm-monorepo (as run-e2e.mjs and
 * record-world.mjs); its HEAD must be the commit of `staging` (--allow-commit <sha> overrides).
 * Run id: --run-id, else $CM_TEST_RUN_ID, else "build". The full log is test-results/<run id>/build.log, the log of
 * the API test-results/<run id>/serve-api.log. The last line is `BUILD: OK` or `BUILD: FAILED (<reason>)`.
 *
 * This script does not take the test-rig locks; the caller does (.claude/agents/orchestrator.md, "Shared machine").
 * It runs alone: no page tests, no `npm run dev` of this repo meanwhile.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { nextHolders } from "./next-holders.mjs";
import { fileURLToPath } from "node:url";
import {
  API_PORT,
  PASS_ENV,
  PASS_ENV_PREFIX,
  portBusy,
  resolveMonorepo,
  startApi,
  stopApi,
} from "./record-world.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DIST_DIR = ".next-testbuild";
const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;
const TAIL_LINES = 40;

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i > -1 ? argv[i + 1] : undefined;
};

const rawRunId = opt("--run-id") ?? process.env.CM_TEST_RUN_ID ?? "build";
if (
  rawRunId.trim() === "" ||
  rawRunId === "." ||
  rawRunId === ".." ||
  /[\\/]/.test(rawRunId)
) {
  console.error(
    `run-build: refusing run id ${JSON.stringify(rawRunId)}: it must be a plain name (not empty, ".", "..", and without "/" or "\\")`
  );
  process.exit(2);
}
const runId = rawRunId.replace(/[^\w.+-]/g, "_");
const resultsRoot = resolve(REPO_ROOT, "test-results");
const outDir = resolve(resultsRoot, runId);
if (!outDir.startsWith(`${resultsRoot}${sep}`)) {
  console.error(`run-build: ${outDir} is not inside ${resultsRoot}`);
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });
const buildLog = join(outDir, "build.log");
const apiLog = join(outDir, "serve-api.log");

/** Every setting the app reads, so nothing comes from a .env file (an empty string counts as set). */
const APP_ENV = {
  NEXT_PUBLIC_API_URL: API_ORIGIN,
  NEXT_PUBLIC_MAP_JSON_URL: "http://127.0.0.1:4590/culturemap.json",
  NEXT_PUBLIC_URL: "http://127.0.0.1:4502",
  NEXT_PUBLIC_UMAMI_TRACKING_ID: "",
  NEXT_PUBLIC_UMAMI_URL: "",
  NEXT_PUBLIC_TEST_HOOKS: "", // the page tests' map probe is never part of this build
  PREVIEW_SECRET: "test-preview-secret",
  NODE_ENV: "production", // explicit: a stray NODE_ENV=test would switch Next.js to the .env.test files
  NEXT_TELEMETRY_DISABLED: "1",
  TZ: "Europe/Berlin",
  NEXT_DIST_DIR: DIST_DIR,
};

/** The shell's basics (PATH, HOME, ...) and the settings above; nothing else of this shell reaches the build or the API. */
function baseEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (PASS_ENV.includes(k) || PASS_ENV_PREFIX.some((p) => k.startsWith(p)))
      env[k] = v;
  }
  return env;
}

let api = null;
let build = null;
let finished = false;

async function finish(ok, reason) {
  if (finished) return;
  finished = true;
  try {
    await stopApi(api);
  } catch (err) {
    console.error(`run-build: stopping the API failed: ${err?.message ?? err}`);
  }
  if (!ok && build) {
    try {
      const lines = readFileSync(buildLog, "utf8").trimEnd().split("\n");
      console.log(
        `--- last ${Math.min(TAIL_LINES, lines.length)} lines of ${buildLog} ---`
      );
      console.log(lines.slice(-TAIL_LINES).join("\n"));
    } catch {
      // no log yet: the failure came before the build started
    }
  }
  console.log(ok ? "BUILD: OK" : `BUILD: FAILED (${reason})`);
  process.exit(ok ? 0 : 1);
}

for (const [signal, name] of [
  ["SIGINT", "interrupted"],
  ["SIGTERM", "terminated"],
  ["SIGHUP", "hangup"],
]) {
  process.once(signal, () => {
    if (build && build.exitCode === null) build.kill("SIGTERM");
    void finish(false, name);
  });
}

async function main() {
  // ---- preflight, plain messages ----
  if (await portBusy()) {
    return `port ${API_PORT} (the monorepo's e2e API) is in use, maybe by another session. Stop the process that holds it: lsof -iTCP:${API_PORT} -sTCP:LISTEN`;
  }

  const monorepo = resolveMonorepo({ monorepo: opt("--monorepo") });
  if (!existsSync(join(monorepo, "package.json")))
    return `${monorepo} is not a monorepo checkout (no package.json); set --monorepo or CM_MONOREPO_DIR.`;
  let scripts = {};
  try {
    scripts =
      JSON.parse(readFileSync(join(monorepo, "package.json"), "utf8"))
        .scripts ?? {};
  } catch {
    return `${join(monorepo, "package.json")} is not readable.`;
  }
  if (!scripts["e2e:serve-api"])
    return `the monorepo at ${monorepo} has no script "e2e:serve-api"; it is not on a commit that serves the API for the frontend.`;
  if (!existsSync(join(monorepo, "node_modules")))
    return `the monorepo at ${monorepo} has no node_modules; run npm install there (see packages/api/src/db/seed/dev/README.md).`;
  const git = (...a) => {
    const run = spawnSync("git", ["-C", monorepo, ...a], { encoding: "utf8" });
    if (run.status !== 0)
      throw new Error(
        `git ${a.join(" ")} failed in ${monorepo}: ${run.stderr.trim()}`
      );
    return run.stdout.trim();
  };
  let head;
  let staging;
  try {
    head = git("rev-parse", "HEAD");
    staging = git("rev-parse", "staging");
  } catch (err) {
    return err.message;
  }
  console.log(`monorepo ${monorepo}\n  HEAD    ${head}\n  staging ${staging}`);
  if (head !== staging && head !== opt("--allow-commit")) {
    return "the checkout's HEAD is not the commit of staging; check out staging (detached) there, or pass --allow-commit <sha>.";
  }

  if (
    spawnSync("docker", ["info"], { stdio: "ignore", timeout: 15000 })
      .status !== 0
  )
    return "Docker does not answer (`docker info` failed); start Docker.";

  // a running `next dev` keeps <distDir>/dev/lock open, and `next build` keeps <distDir>/lock open
  // and a running `next start` takes no lock, so it is found through the process list
  let holders;
  try {
    holders = nextHolders(REPO_ROOT, DIST_DIR);
  } catch (error) {
    return error.message;
  }
  if (holders.length)
    return `another process (pid ${holders.join(", ")}) is a Next.js process of this repo running in ${DIST_DIR} (it holds a lock there or serves it with \`next start\`). Stop it first.`;

  // ---- the API ----
  console.log("starting the API (container, migrations, seed) ...");
  api = startApi(monorepo, { ...baseEnv(), TZ: "Europe/Berlin" }, apiLog);
  try {
    await api.ready;
  } catch (err) {
    return `the API did not start: ${err.message}`;
  }
  console.log(`API ready on ${API_ORIGIN}`);

  // ---- the build ----
  console.log(`building into ${DIST_DIR} (log: ${buildLog}) ...`);
  const log = createWriteStream(buildLog);
  const t0 = Date.now();
  build = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "build"],
    {
      cwd: REPO_ROOT,
      env: { ...baseEnv(), ...APP_ENV },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  build.stdout.pipe(log, { end: false });
  build.stderr.pipe(log, { end: false });
  const [code, signal] = await new Promise((done) =>
    build.once("close", (c, s) => done([c, s]))
  );
  await new Promise((done) => log.end(done));
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`next build finished after ${secs} s (exit ${code ?? signal})`);
  if (code !== 0) return `next build exited with ${code ?? signal}`;
  return null;
}

let reason;
try {
  reason = await main();
} catch (err) {
  reason = err?.message ?? String(err);
}
await finish(!reason, reason);
