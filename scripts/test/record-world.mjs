#!/usr/bin/env node
// Records the mock data world (test/fixtures/world/recorded/, images/) from the monorepo's seeded API.
//
//   node scripts/test/record-world.mjs --plan                        what would be recorded (no network, no monorepo)
//   node scripts/test/record-world.mjs [--monorepo <dir>]            record into test/fixtures/world/
//   node scripts/test/record-world.mjs --check [--monorepo <dir>]    record into test-results/record-world-check/ and diff
//
// The monorepo directory: --monorepo, else CM_MONOREPO_DIR, else ../cm-monorepo (a setting, never a fixed path).
// The recorder accepts the monorepo's main checkout as well as a linked worktree. It refuses a dirty tree, and unless that checkout's HEAD is the commit of `staging` (--allow-commit <sha> overrides),
// and unless 127.0.0.1:4599 is free (with --attach: unless an API already answers there).
// It starts `npm run e2e:serve-api` with an offset clock that starts at the pin (scripts/test/record-clock-preload.cjs),
// so nothing has to be shifted (--date-mode shift is the fallback), and it reaches only http://127.0.0.1:4599.
// It sends no mutation and does not log in.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import net from "node:net";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  FRONTEND_ROOT,
  extractDocuments,
  validateAnswer,
} from "../../test/fixtures/world/documents.mjs";
import {
  assertRecordableCheckout,
  checkMonorepoCheckout,
} from "./monorepo-checkout.mjs";
import { WORLD_DIR, fileOfKey } from "../../test/fixtures/world/files.mjs";
import {
  API_ORIGIN,
  CSV_SLUG,
  berlinDay,
  collectImageMetas,
  originalUrlOf,
  daysBetween,
  findRealClockLeaks,
  findTies,
  findVolatile,
  normalizeCsvSlugs,
  rewriteImages,
  sortUnorderedImages,
  scanTextDates,
  shiftValue,
  slugify,
} from "../../test/fixtures/world/normalize.mjs";
import {
  EXPECTED_KEYS,
  GEOJSON_PATH,
  LANGS,
  MANUAL_KEYS,
  PAGE_SIZE_DISCOVERY,
  buildIntents,
  readPin,
  recordSetHash,
} from "../../test/fixtures/world/record-set.mjs";

export const API_PORT = 4599;
const READY_LINE = `READY ${API_ORIGIN}`;
const SEED_ASSETS = "packages/api/src/db/seed/dev/assets/images";
const sha256Bytes = (bytes) => createHash("sha256").update(bytes).digest("hex");
const PRELOAD = join(FRONTEND_ROOT, "scripts/test/record-clock-preload.cjs");
const DEFAULT_MAX_IMAGE_MB = 12;

// ---------------------------------------------------------------- arguments

export function parseArgs(argv) {
  const args = {
    plan: false,
    check: false,
    attach: false,
    verbose: false,
    dateMode: "preload",
    anyWeekday: false,
    maxImageMb: DEFAULT_MAX_IMAGE_MB,
  };
  const optionValue = (i, flag) => {
    if (argv[i + 1] === undefined || argv[i + 1].startsWith("--"))
      throw new Error(`${flag} needs a value`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--plan") args.plan = true;
    else if (a === "--check") args.check = true;
    else if (a === "--attach") args.attach = true;
    else if (a === "--verbose") args.verbose = true;
    else if (a === "--any-weekday") args.anyWeekday = true;
    else if (a === "--monorepo") args.monorepo = optionValue(i++, a);
    else if (a === "--allow-commit") args.allowCommit = optionValue(i++, a);
    else if (a === "--out") args.out = optionValue(i++, a);
    else if (a === "--max-image-mb")
      args.maxImageMb = Number(optionValue(i++, a));
    else if (a === "--date-mode") {
      args.dateMode = optionValue(i++, a);
      if (!["preload", "shift"].includes(args.dateMode))
        throw new Error("--date-mode is preload or shift");
    } else throw new Error(`unknown argument ${a}`);
  }
  return args;
}

/**
 * --monorepo, else CM_MONOREPO_DIR, else ../cm-monorepo.
 * @param {any} args
 * @param {Record<string, string | undefined>} [env]
 * @param {string} [frontendRoot]
 */
export function resolveMonorepo(
  args,
  env = process.env,
  frontendRoot = FRONTEND_ROOT
) {
  return resolve(
    args.monorepo ??
      env.CM_MONOREPO_DIR ??
      join(frontendRoot, "..", "cm-monorepo")
  );
}

// ---------------------------------------------------------------- the plan (offline)

/** What would be recorded: per operation key, the documents and the intents. Needs no network. */
export function buildPlan() {
  const { documents, errors } = extractDocuments();
  if (errors.length)
    throw new Error(`document extraction failed:\n  ${errors.join("\n  ")}`);
  const pin = readPin();
  const intents = buildIntents({ pin });
  const byKey = new Map(documents.map((d) => [d.key, d]));
  const rows = EXPECTED_KEYS.filter(
    (key) => byKey.get(key)?.kind === "query"
  ).map((key) => {
    const d = byKey.get(key);
    const mine = intents.filter((i) => i.key === key);
    return {
      key,
      source: `${d.file} › ${d.name}`,
      sha: d.sha,
      manual: MANUAL_KEYS.includes(key),
      intents: mine,
    };
  });
  for (const key of EXPECTED_KEYS)
    if (!byKey.has(key))
      throw new Error(`document "${key}" not found in the app`);
  return {
    pin,
    rows,
    hash: recordSetHash(intents),
    documents: documents.length,
  };
}

function printPlan(plan, verbose) {
  const lines = [];
  lines.push("record-world --plan (no network, no monorepo process)");
  lines.push(
    `pin ${plan.pin}   record set ${plan.hash.slice(0, 12)}   ${plan.documents} documents in the app`
  );
  lines.push("");
  lines.push(`${"key".padEnd(28)} ${"entries".padEnd(8)} source`);
  for (const r of plan.rows) {
    const count = r.manual ? "manual" : String(r.intents.length);
    lines.push(
      `${r.key.padEnd(28)} ${count.padEnd(8)} ${r.source}${r.intents.some((i) => i.pages) ? "   (all pages)" : ""}`
    );
    if (verbose) for (const i of r.intents) lines.push(`    - ${i.label}`);
  }
  lines.push(`${GEOJSON_PATH.padEnd(28)} ${"1".padEnd(8)} GET ${GEOJSON_PATH}`);
  lines.push("");
  lines.push(
    "Answered by hand (test/fixtures/world/manual/), never recorded: the manual rows above, and the mutations."
  );
  lines.push(
    "Entries with a slug (by title) are resolved by the discovery step of a real run."
  );
  return lines.join("\n");
}

// ---------------------------------------------------------------- HTTP (only 127.0.0.1:4599)

/** The one request helper: it refuses any origin other than the recording API. */
export function request(path, { method = "GET", body, headers = {} } = {}) {
  const url = new URL(path, API_ORIGIN);
  if (url.origin !== API_ORIGIN)
    throw new Error(
      `refusing to reach ${url.origin}: the recorder reaches only ${API_ORIGIN}`
    );
  return new Promise((resolveRequest, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port: API_PORT,
        path: url.pathname + url.search,
        method,
        headers: {
          ...(body ? { "content-type": "application/json" } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolveRequest({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          })
        );
      }
    );
    req.setTimeout(60000, () =>
      req.destroy(new Error(`timeout: ${method} ${path}`))
    );
    req.on("error", reject);
    req.end(body);
  });
}

async function graphql(query, variables, operationName) {
  const res = await request("/graphql", {
    method: "POST",
    body: JSON.stringify({
      operationName: operationName ?? undefined,
      query,
      variables,
    }),
  });
  let json;
  try {
    json = JSON.parse(res.body.toString("utf8"));
  } catch {
    return {
      status: res.status,
      json: null,
      text: res.body.toString("utf8").slice(0, 300),
    };
  }
  return { status: res.status, json };
}

export const portBusy = () =>
  new Promise((resolvePort) => {
    const socket = net.connect({ host: "127.0.0.1", port: API_PORT });
    socket.once("connect", () => {
      socket.destroy();
      resolvePort(true);
    });
    socket.once("error", () => resolvePort(false));
  });

// ---------------------------------------------------------------- the monorepo and the API process

// The rule lives in monorepo-checkout.mjs; the recorder keeps exporting the pure part.
export { assertRecordableCheckout };

function checkMonorepo(dir, allowCommit) {
  if (!existsSync(join(dir, "package.json")))
    throw new Error(
      `${dir} is not a monorepo checkout (no package.json); set --monorepo or CM_MONOREPO_DIR`
    );
  return checkMonorepoCheckout(dir, allowCommit);
}

export const PASS_ENV = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "TMPDIR",
  "LANG",
  "LC_ALL",
  "XDG_RUNTIME_DIR",
  "SSL_CERT_FILE",
];
export const PASS_ENV_PREFIX = ["DOCKER_", "TESTCONTAINERS_"];

function apiEnv(args, pin, realStart) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (PASS_ENV.includes(k) || PASS_ENV_PREFIX.some((p) => k.startsWith(p)))
      env[k] = v;
  }
  if (args.dateMode === "preload") {
    env.CM_CLOCK_PIN = pin;
    env.CM_CLOCK_REAL_START = String(realStart);
    env.NODE_OPTIONS = `--require=${PRELOAD}`;
  }
  return env;
}

export function startApi(dir, env, logFile) {
  mkdirSync(dirname(logFile), { recursive: true });
  const chunks = [];
  const child = spawn("npm", ["run", "e2e:serve-api"], {
    cwd: dir,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  const log = (c) => chunks.push(c);
  child.stdout.on("data", log);
  child.stderr.on("data", log);
  const flush = () => writeFileSync(logFile, Buffer.concat(chunks));
  const ready = new Promise((resolveReady, reject) => {
    const timer = setTimeout(
      () =>
        reject(new Error(`no "${READY_LINE}" within 240 s; see ${logFile}`)),
      240000
    );
    let seen = "";
    child.stdout.on("data", (c) => {
      seen += c;
      if (
        new RegExp(`^${READY_LINE.replaceAll(".", "\\.")}$`, "m").test(seen)
      ) {
        clearTimeout(timer);
        resolveReady();
      }
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      flush();
      reject(
        new Error(
          `serve-api exited with ${code} before it was ready; see ${logFile}`
        )
      );
    });
  });
  return { child, ready, flush };
}

/** Signals the whole process group: npm, serve-api and its children go together. */
function signalGroup(child, signal) {
  try {
    process.kill(-child.pid, signal);
  } catch {
    try {
      child.kill(signal);
    } catch {
      /* already gone */
    }
  }
}

export async function stopApi(api) {
  if (
    !api?.child ||
    api.child.exitCode !== null ||
    api.child.signalCode !== null
  )
    return;
  const exited = new Promise((r) => api.child.once("exit", r));
  signalGroup(api.child, "SIGTERM");
  const timeout = new Promise((r) => setTimeout(() => r("timeout"), 20000));
  if ((await Promise.race([exited, timeout])) === "timeout") {
    console.error(
      "serve-api did not stop within 20 s; sending SIGKILL (a container may be left running)"
    );
    signalGroup(api.child, "SIGKILL");
  }
  api.flush();
}

// ---------------------------------------------------------------- discovery

const DISCOVERY = {
  location: { field: "locations", fields: "id title slug" },
  event: {
    field: "events",
    fields:
      "id title slug firstEventDate lastEventDate dates { date begin end } locations { id slug }",
  },
  tour: { field: "tours", fields: "id title slug" },
  page: { field: "pages", fields: "id title slug" },
};

async function discover(kind) {
  const { field, fields } = DISCOVERY[kind];
  const query = `query ($pageIndex: Int, $pageSize: Int) { ${field}(where: {}, orderBy: { id: "asc" }, pageIndex: $pageIndex, pageSize: $pageSize) { totalCount ${field} { ${fields} } } }`;
  const all = [];
  for (let pageIndex = 0; ; pageIndex++) {
    const { json } = await graphql(query, {
      pageIndex,
      pageSize: PAGE_SIZE_DISCOVERY,
    });
    const result = json?.data?.[field];
    if (!result)
      throw new Error(
        `discovery of ${field} failed: ${JSON.stringify(json?.errors ?? json).slice(0, 300)}`
      );
    all.push(...result[field]);
    if (all.length >= result.totalCount || result[field].length === 0)
      return all;
  }
}

/**
 * Records the public list never answers (an event whose last day is over) but that `event(slug)` does: the
 * record set marks them `direct`. The slug is the seed's pattern (`<slugified title>-<lang>`), looked up by
 * hand. The record must answer and carry the expected title, so a marked entry stays checked.
 */
async function discoverDirect(intents, listed) {
  const direct = intents.filter((i) => i.by?.direct);
  const query = `query ($slug: String) { event(slug: $slug) { id title slug firstEventDate lastEventDate dates { date begin end } locations { id slug } } }`;
  const added = [];
  for (const i of direct) {
    if (i.by.kind !== "event")
      throw new Error(
        `${i.by.kind} "${i.by.title}": a direct lookup exists for events only`
      );
    const slug = `${slugify(i.by.title)}-${i.lang}`;
    if (listed.concat(added).some((r) => r.slug?.[i.lang] === slug)) continue;
    const { json } = await graphql(query, { slug });
    const rec = json?.data?.event;
    if (!rec)
      throw new Error(
        `${i.by.kind} "${i.by.title}": the direct lookup of "${slug}" answered no record (${JSON.stringify(json?.errors ?? json).slice(0, 200)})`
      );
    if (!findRecord([rec], i.by))
      throw new Error(
        `${i.by.kind} "${i.by.title}": the direct lookup of "${slug}" answered another record (${rec.title?.[i.lang]})`
      );
    added.push(rec);
  }
  return added;
}

const stripLang = (s) =>
  typeof s === "string" ? s.replace(/ \((DE|EN)\)$/, "") : s;

function findRecord(records, rec) {
  return records.find((r) => {
    const names = [r.title?.de, r.title?.en].map(stripLang).filter(Boolean);
    return rec.prefix
      ? names.some((n) => n.startsWith(rec.title))
      : names.includes(rec.title);
  });
}

const berlinDaysOf = (event) =>
  (event?.dates ?? []).map((d) => berlinDay(Date.parse(d.date)));

/** Dates of the pinned day: the self-check of option P, or the record day for the shift fallback. */
function selfCheck({ events, pin, args }) {
  const today = findRecord(events, { title: "Event: today" });
  const past = findRecord(events, { title: "Event: past" });
  if (!today) throw new Error("self-check: the seed has no `Event: today`");
  const pinDay = berlinDay(Date.parse(pin));
  const days = berlinDaysOf(today);
  if (args.dateMode === "preload") {
    if (!days.includes(pinDay)) {
      throw new Error(
        `self-check: no date of \`Event: today\` falls on the pin's Berlin day ${pinDay} (found ${days.join(", ")}). The API ignored the clock preload.`
      );
    }
    if (past && !(Date.parse(past.firstEventDate) < Date.parse(pin)))
      throw new Error(
        "self-check: `Event: past` does not start before the pin. The API ignored the clock preload."
      );
    return { shiftDays: 0, recordDay: pinDay };
  }
  const recordDay = days[0];
  const shiftDays = daysBetween(recordDay, pinDay);
  if (shiftDays % 7 !== 0 && !args.anyWeekday) {
    throw new Error(
      `shift mode keeps the weekdays only when the record day is a Thursday (the shift is ${shiftDays} days); run on a Thursday or pass --any-weekday`
    );
  }
  return { shiftDays, recordDay };
}

// ---------------------------------------------------------------- resolve intents to requests

/** @returns {{ requests: Array<{ key, label, sent, stored, pages? }>, notes: string[], missing: string[] }} */
function resolveIntents(intents, found, csvMap, ctx) {
  const requests = [];
  const notes = [];
  const missing = [];
  const slugOf = (rec, lang) =>
    (typeof rec?.slug === "object" ? rec.slug?.[lang] : rec?.slug) || "";
  for (const i of intents) {
    if (!i.by) {
      requests.push({ ...i, sent: i.variables, stored: i.variables });
      continue;
    }
    const records = found[i.by.kind] ?? [];
    if (i.by.csvImported) {
      const csv = records.filter((r) =>
        [r.slug?.de, r.slug?.en].some((s) => CSV_SLUG.test(s ?? ""))
      );
      if (!csv.length)
        notes.push(
          `${i.label}: no CSV-imported event is public in the seed, nothing recorded`
        );
      for (const r of csv) {
        const raw = slugOf(r, i.lang);
        if (!raw) continue;
        requests.push({
          key: i.key,
          label: `${i.label.replace(/ \((de|en)\)$/, "")}: ${stripLang(r.title?.de)} (${i.lang})`,
          sent: { slug: raw },
          stored: { slug: csvMap[raw] ?? raw },
        });
      }
      continue;
    }
    if (i.by.missionStatement) {
      for (const lang of LANGS) {
        const slug = ctx.homepage?.missionStatementPage?.slug;
        const value = typeof slug === "object" ? slug?.[lang] : slug;
        if (value)
          requests.push({
            key: i.key,
            label: `${i.label} (${lang})`,
            sent: { slug: value },
            stored: { slug: value },
          });
        else
          notes.push(
            `mission statement page: no ${lang} slug in the homepage answer`
          );
      }
      continue;
    }
    let rec;
    if (i.by.locationOfImported) {
      // an event the berlin.de import wrote (slug "veranstaltung-..."), with a venue
      const event = (found.event ?? []).find(
        (e) => /^veranstaltung-/.test(e.slug?.de ?? "") && e.locations?.length
      );
      const venue = event?.locations?.[0];
      rec = venue
        ? ((found.location ?? []).find((l) => l.id === venue.id) ?? venue)
        : undefined;
    } else rec = findRecord(records, i.by);
    const slug = rec ? slugOf(rec, i.lang) : "";
    if (rec && !slug) {
      notes.push(`${i.label}: the seed record has no ${i.lang} slug, skipped`);
      continue;
    }
    if (rec)
      requests.push({
        key: i.key,
        label: i.label,
        sent: { slug },
        stored: { slug },
      });
    else {
      if (!i.by.expectNotFound)
        throw new Error(
          `${i.by.kind} "${i.by.title ?? i.label}": no such record in the seed (mark the intent expectNotFound if it is meant to be missing)`
        );
      const guess = `${slugify(i.by.title ?? i.label)}-${i.lang}`;
      missing.push(
        `${i.by.kind} "${i.by.title ?? i.label}" (${i.lang}): recorded as not found under "${guess}"`
      );
      requests.push({
        key: i.key,
        label: `${i.label} [not in seed]`,
        sent: { slug: guess },
        stored: { slug: guess },
      });
    }
  }
  return { requests, notes, missing };
}

// ---------------------------------------------------------------- the run

async function main(args) {
  const plan = buildPlan();
  if (args.plan) {
    console.log(printPlan(plan, args.verbose));
    return 0;
  }

  const pin = plan.pin;
  const monorepo = resolveMonorepo(args);
  const commit = checkMonorepo(monorepo, args.allowCommit);
  const busy = await portBusy();
  if (args.attach ? !busy : busy) {
    throw new Error(
      args.attach
        ? `--attach: nothing answers on 127.0.0.1:${API_PORT}`
        : `127.0.0.1:${API_PORT} is busy (another serve-api?); stop it first`
    );
  }

  if (args.attach && !args.out && !args.check) {
    throw new Error(
      "--attach does not know the commit of the API it records from, so it may not write test/fixtures/world/; pass --out <dir>"
    );
  }
  const outDir = resolve(
    args.out ??
      (args.check
        ? join(FRONTEND_ROOT, "test-results/record-world-check")
        : WORLD_DIR)
  );
  const realStart = Date.now();
  const { documents } = extractDocuments();
  const docs = new Map(documents.map((d) => [d.key, d]));

  let api = null;
  const stop = async () => stopApi(api);
  for (const [signal, code] of [
    ["SIGINT", 130],
    ["SIGTERM", 143],
    ["SIGHUP", 129],
  ]) {
    process.once(signal, async () => {
      await stop();
      process.exit(code);
    });
  }
  try {
    if (!args.attach) {
      api = startApi(
        monorepo,
        apiEnv(args, pin, realStart),
        join(FRONTEND_ROOT, "test-results/record-world/serve-api.log")
      );
      console.log("starting serve-api (container, migrations, seed) ...");
      await api.ready;
    }
    console.log(`API ready on ${API_ORIGIN}`);
    const pinNow = () =>
      args.dateMode === "preload"
        ? Date.parse(pin) + (Date.now() - realStart)
        : Date.now();

    // discovery
    const found = {};
    for (const kind of Object.keys(DISCOVERY))
      found[kind] = await discover(kind);
    const directIntents = buildIntents({ pin });
    found.event.push(...(await discoverDirect(directIntents, found.event)));
    const { shiftDays, recordDay } = selfCheck({
      events: found.event,
      pin,
      args,
    });
    console.log(
      `self-check ok: record day ${recordDay}, date mode ${args.dateMode}, shift ${shiftDays} days`
    );

    const csvMap = {};
    for (const e of found.event) {
      for (const s of [e.slug?.de, e.slug?.en])
        if (typeof s === "string" && CSV_SLUG.test(s))
          csvMap[s] = s.replace(/-[\w-]{21}$/, `-csv${e.id}`);
    }

    // the nav and footer pages the seed lacks (for the owner: a seed request)
    const seedPageSlugs = new Set(
      found.page.flatMap((p) => [p.slug?.de, p.slug?.en])
    );
    const intents = buildIntents({ pin });
    const missingNav = intents
      .filter(
        (i) =>
          i.key === "frontendSettings+page" &&
          i.label.startsWith("nav ") &&
          !seedPageSlugs.has(i.variables.slug)
      )
      .map((i) => i.variables.slug);
    console.log(
      `nav and footer page slugs missing from the seed (${missingNav.length}): ${missingNav.join(", ") || "none"}`
    );

    // record
    const ctx = {};
    const files = {};
    const allPhotos = new Set();
    const resolved = resolveIntents(
      intents.filter((i) => !i.by?.missionStatement),
      found,
      csvMap,
      ctx
    );
    const queue = [...resolved.requests];
    const notes = [...resolved.notes];
    const missing = [...resolved.missing];
    const recordedLabels = [];

    const record = async (r) => {
      const doc = docs.get(r.key);
      const sentVars = shiftValue(r.sent, -shiftDays);
      const res = await graphql(doc.printed, sentVars, doc.operationName);
      const entry = { label: r.label, variables: r.stored };
      let payload = { data: res.json?.data ?? null, errors: res.json?.errors };
      if (res.status !== 200 || !res.json) {
        entry.status = res.status;
        entry.body = res.json ?? res.text;
        payload = { data: null };
      }
      await learnPhotos(payload.data);
      return { entry, payload, res };
    };

    // the API keeps `originalFileName` private, so a photo is found by the bytes of its original: the seed copies the
    // source file as it is, so the hash of the downloaded original equals the hash of the source file in the checkout
    const sourceDir = join(monorepo, SEED_ASSETS);
    const manifest = JSON.parse(
      readFileSync(join(sourceDir, "manifest.json"), "utf8")
    );
    const fileByHash = new Map(
      manifest.map((m) => [
        sha256Bytes(readFileSync(join(sourceDir, m.file))),
        m.file,
      ])
    );
    const fileByUrl = new Map();
    const learnPhotos = async (data) => {
      for (const meta of collectImageMetas(data)) {
        const url = originalUrlOf(meta);
        if (meta.originalFileName || !url || fileByUrl.has(url)) continue;
        const res = await request(url);
        if (res.status !== 200)
          throw new Error(`GET ${url} answered ${res.status}`);
        const file = fileByHash.get(sha256Bytes(res.body));
        if (!file)
          throw new Error(
            `the original at ${url} is none of the seed's source images`
          );
        fileByUrl.set(url, file);
      }
    };

    const finalise = (entry, payload) => {
      const data = sortUnorderedImages(shiftValue(payload.data, shiftDays));
      const errors = payload.errors;
      const csv = normalizeCsvSlugs({ data, errors }, csvMap);
      const images = rewriteImages(csv.value, {
        fileOf: (meta) => fileByUrl.get(originalUrlOf(meta)),
      });
      const problems = [
        ...csv.problems,
        ...images.problems,
        ...findVolatile(images.value),
        ...findRealClockLeaks(images.value, realStart),
      ];
      if (shiftDays) problems.push(...scanTextDates(images.value, recordDay));
      if (problems.length)
        throw new Error(`${entry.label}:\n  ${problems.join("\n  ")}`);
      for (const p of images.photos) allPhotos.add(p);
      if (payload.data !== null || payload.errors) {
        entry.data = images.value.data;
        if (images.value.errors) entry.errors = images.value.errors;
      } else if (entry.status === undefined) entry.data = null;
      return entry;
    };

    const push = (key, entry) => {
      files[key] ??= [];
      files[key].push(entry);
    };
    for (let n = 0; n < queue.length; n++) {
      const r = queue[n];
      const { entry, payload } = await record(r);
      if (r.key === "homepage+frontendSettings")
        ctx.homepage = payload.data?.homepage;
      push(r.key, finalise(entry, payload));
      recordedLabels.push(r.label);
      console.log(`  ${r.key} › ${r.label}`);

      if (r.pages === "all") {
        const field = r.key === "events" ? "events" : "locations";
        const total = payload.data?.[field]?.totalCount ?? 0;
        const last = Math.ceil(total / r.sent.pageSize) - 1;
        for (let pageIndex = 1; pageIndex <= last; pageIndex++) {
          const more = {
            ...r,
            label: `${r.label} page ${pageIndex}`,
            sent: { ...r.sent, pageIndex },
            stored: { ...r.stored, pageIndex },
            pages: undefined,
          };
          const rec = await record(more);
          push(more.key, finalise(rec.entry, rec.payload));
          console.log(`  ${more.key} › ${more.label}`);
        }
      }
      if (r.key === "homepage+frontendSettings") {
        const later = resolveIntents(
          intents.filter((i) => i.by?.missionStatement),
          found,
          csvMap,
          ctx
        );
        queue.push(...later.requests);
        notes.push(...later.notes);
      }
    }

    // GET /geojson
    const geo = await request(GEOJSON_PATH);
    if (geo.status !== 200)
      throw new Error(`GET ${GEOJSON_PATH} answered ${geo.status}`);
    const geojson = JSON.parse(geo.body.toString("utf8"));
    const geoProblems = findVolatile(geojson);
    if (geoProblems.length)
      throw new Error(`geojson:\n  ${geoProblems.join("\n  ")}`);

    // the day must not have changed during the run: the same self-check, again
    const againEvents = await discover("event");
    againEvents.push(...(await discoverDirect(directIntents, againEvents)));
    const again = selfCheck({ events: againEvents, pin, args });
    if (
      again.recordDay !== recordDay ||
      berlinDay(pinNow()) !==
        (args.dateMode === "preload" ? berlinDay(Date.parse(pin)) : recordDay)
    ) {
      throw new Error("midnight passed during the run; record again");
    }

    // validate everything first: no file is written until every answer fits its document
    const answerProblems = [];
    for (const key of EXPECTED_KEYS) {
      for (const entry of files[key] ?? []) {
        if (entry.status !== undefined && entry.status !== 200) continue;
        for (const p of validateAnswer(docs.get(key).ast, entry.data))
          answerProblems.push(`${key} › ${entry.label}: ${p}`);
      }
    }
    if (answerProblems.length)
      throw new Error(
        `an answer does not fit its document:\n  ${answerProblems.slice(0, 20).join("\n  ")}`
      );
    const ties = findTies(files);
    for (const t of ties)
      console.warn(`warning: ties in an ordered list: ${t}`);

    // images: one source file per photo, copied from the checked-out monorepo (HEAD is the commit of staging)
    const photos = [...allPhotos].sort();
    let bytes = 0;
    for (const p of photos) {
      const from = join(sourceDir, p);
      if (!existsSync(from))
        throw new Error(`photo ${p} is not in ${sourceDir}`);
      bytes += statSync(from).size;
    }
    if (bytes > args.maxImageMb * 1024 * 1024)
      throw new Error(
        `images/ would be ${(bytes / 1048576).toFixed(1)} MB, over the limit of ${args.maxImageMb} MB (--max-image-mb)`
      );

    // write into a temporary folder next to the target, then swap; the target is never emptied first
    mkdirSync(outDir, { recursive: true });
    const tmpDir = join(outDir, ".record-tmp");
    rmSync(tmpDir, { recursive: true, force: true });
    const imagesDir = join(tmpDir, "images");
    const recordedDir = join(tmpDir, "recorded");
    mkdirSync(imagesDir, { recursive: true });
    mkdirSync(recordedDir, { recursive: true });
    for (const p of photos) cpSync(join(sourceDir, p), join(imagesDir, p));
    writeFileSync(join(imagesDir, "CREDITS.md"), credits(photos, manifest));
    const write = (file, value) =>
      writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
    for (const key of EXPECTED_KEYS) {
      if (!files[key]) continue;
      write(join(recordedDir, fileOfKey(key)), {
        key,
        documentSha: docs.get(key).sha,
        entries: files[key],
      });
    }
    write(join(recordedDir, "geojson.json"), geojson);
    write(join(recordedDir, "_meta.json"), {
      monorepoCommit: commit,
      pin,
      dateMode: args.dateMode,
      shiftDays,
      recordSet: plan.hash,
      documents: Object.fromEntries(
        EXPECTED_KEYS.filter((k) => !MANUAL_KEYS.includes(k)).map((k) => [
          k,
          docs.get(k).sha,
        ])
      ),
      ties,
      images: photos,
    });
    for (const sub of ["recorded", "images"]) {
      const target = join(outDir, sub);
      const old = join(outDir, `.${sub}-old`);
      rmSync(old, { recursive: true, force: true });
      if (existsSync(target)) renameSync(target, old);
      renameSync(join(tmpDir, sub), target);
      rmSync(old, { recursive: true, force: true });
    }
    rmSync(tmpDir, { recursive: true, force: true });

    for (const n of notes) console.log(`note: ${n}`);
    if (missing.length)
      console.log(
        `not in the seed (recorded as not found):\n  ${missing.join("\n  ")}`
      );
    console.log(
      `wrote ${Object.keys(files).length} query files, geojson, ${photos.length} images (${(bytes / 1048576).toFixed(1)} MB) to ${outDir}`
    );

    if (args.check) return diffAgainstFixtures(outDir);
    return 0;
  } finally {
    await stop();
  }
}

function credits(photos, manifest) {
  const rows = photos.map((p) => {
    const m = manifest.find((x) => x.file === p);
    if (!m) throw new Error(`photo ${p} is not in the seed's manifest.json`);
    return `| ${p} | ${m.title} | ${m.author} | [${m.license}](${m.licenseUrl}) | [Commons](${m.source}) |`;
  });
  return [
    "# Photo credits",
    "",
    "The photos in this folder are the seed's source images, used only as test data. They are **not** covered by the licence",
    "of this repository; each one keeps its own licence, listed below. All come from Wikimedia Commons.",
    "Generated by `scripts/test/record-world.mjs` from the monorepo's `manifest.json`; do not edit by hand.",
    "",
    "| File | Title | Author | Licence | Source |",
    "|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}

/** `--check`: the fresh recording must equal the committed one byte for byte. */
function diffAgainstFixtures(outDir) {
  const list = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : []);
  const problems = [];
  for (const sub of ["recorded", "images"]) {
    const a = join(outDir, sub);
    const b = join(WORLD_DIR, sub);
    for (const name of new Set([...list(a), ...list(b)])) {
      const fa = join(a, name);
      const fb = join(b, name);
      if (!existsSync(fb))
        problems.push(`${sub}/${name}: new in the recording`);
      else if (!existsSync(fa))
        problems.push(`${sub}/${name}: not in the recording any more`);
      else if (!readFileSync(fa).equals(readFileSync(fb)))
        problems.push(`${sub}/${name}: differs`);
    }
  }
  if (problems.length) {
    console.log(
      `record-world --check: the recording differs from test/fixtures/world/ (${outDir})\n  ${problems.join("\n  ")}`
    );
    return 1;
  }
  console.log("record-world --check: identical to test/fixtures/world/");
  return 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = await main(parseArgs(process.argv.slice(2)));
  } catch (err) {
    console.error(`record-world: ${err.message}`);
    process.exitCode = 1;
  }
}
