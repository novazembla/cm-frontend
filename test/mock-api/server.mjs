// The mock API for the page tests: plain node:http, no dependencies, loopback only.
// Routes and control endpoints are described in docs/testing/README.md.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { operationKey } from "./operation-key.mjs";
import { failureKind } from "./failure-triggers.mjs";
import { scenarios } from "./scenarios/index.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const IMAGES_DIR = join(here, "..", "fixtures", "world", "images");
const MAP_CONTAINER = "http://127.0.0.1:4590";
const DEFAULT_SCENARIO = "world";

const argPort = process.argv.indexOf("--port");
const port = argPort > -1 ? Number(process.argv[argPort + 1]) : 4580;
const allowedOrigins = new Set(
  (
    process.env.CM_MOCK_ALLOWED_ORIGINS ??
    "http://127.0.0.1:4501,http://127.0.0.1:4502"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

// Page tests may run in parallel. The browser of a test sends its id in this header (the fixtures set it);
// state the browser can carry is keyed by it. Requests from the Next.js server carry no id.
const TEST_ID_HEADER = "x-cm-test-id";
const TEST_ID = /^[\w.-]{1,120}$/;

const state = {
  scenarioName: DEFAULT_SCENARIO,
  scenario: null,
  seq: 0,
  log: [],
  overrides: [], // { key, spec, testId, global, left, gate, release }
  styles: new Map(), // test id -> "flat" | "real" (the style of the map the browser of that test loads)
  scenarios: new Map(), // test id -> Promise of its own view of the scenario (stateful handlers, e.g. the image status polls)
  ended: new Set(), // ids of finished tests: a late request with such an id builds no state
  lastBegun: null, // the id of the test that began last (names the neighbourhood of a request from the server)
  serverRows: [], // every request without a test id, kept across resets: the run-level check reads the unmatched ones
};

async function loadScenario(name) {
  const load = scenarios[name];
  if (!load) return false;
  state.scenario = (await load()).default;
  state.scenarioName = name;
  state.scenarios.clear(); // views of the old scenario
  return true;
}

function reset() {
  for (const o of state.overrides) o.release?.(); // nothing stays held into the next test
  state.log = [];
  state.overrides = [];
  state.styles.clear();
  state.scenarios.clear();
  state.ended.clear();
  return loadScenario(DEFAULT_SCENARIO);
}

/**
 * The scenario for a request. A request with a test id gets a view of its own: the recorded data is shared (parsed once
 * per load), only the handlers the scenario lists in `perTest` (stateful ones, e.g. the image status polls) are new.
 * The promise is cached, so two first requests of one test share one view. A request of a finished test gets the
 * shared scenario and builds nothing that would never be freed.
 */
function scenarioFor(testId) {
  const shared = state.scenario;
  if (!testId || state.ended.has(testId) || !shared.perTest) return shared;
  let own = state.scenarios.get(testId);
  if (!own) {
    own = Promise.resolve({
      ...shared,
      graphql: { ...shared.graphql, ...shared.perTest() },
    });
    state.scenarios.set(testId, own);
  }
  return own;
}

function endTest(testId) {
  state.ended.add(testId);
  // the rows of this test go, and the rows of the server (a serial test that wants them has them by now; the run-level list keeps its own)
  state.log = state.log.filter((r) => r.testId !== null && r.testId !== testId);
  // what stays for the run-level check: unmatched rows nobody took, and rows still being answered
  state.serverRows = state.serverRows.filter(
    (r) => (r.unmatched && !r.claimed) || r.status === null
  );
  state.styles.delete(testId);
  state.scenarios.delete(testId);
  for (const o of state.overrides) if (o.testId === testId) o.release?.();
  state.overrides = state.overrides.filter((o) => o.testId !== testId);
}

const flatStyle = () => ({
  version: 8,
  name: "cm-test-flat",
  glyphs: `${MAP_CONTAINER}/fonts/{fontstack}/{range}.pbf`,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#f2f2ef" },
    },
  ],
});

const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sendJson(res, status, value, headers = {}) {
  const body = typeof value === "string" ? value : JSON.stringify(value);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(body);
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin || !allowedOrigins.has(origin)) return null;
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    vary: "Origin",
  };
}

/** Turns a handler or override result into { status, body, headers }. */
function normalise(result) {
  if (
    result &&
    typeof result === "object" &&
    "status" in result &&
    "body" in result
  ) {
    return {
      status: result.status,
      body: result.body,
      headers: result.headers ?? {},
    };
  }
  if (result && typeof result === "object" && "errors" in result) {
    return {
      status: 200,
      body: { data: result.data ?? null, errors: result.errors },
      headers: {},
    };
  }
  if (result && typeof result === "object" && "data" in result) {
    return { status: 200, body: { data: result.data }, headers: {} };
  }
  return { status: 200, body: { data: result }, headers: {} };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Finds the first live override for a key and consumes one use. */
function takeOverride(key, testId) {
  const o = state.overrides.find(
    (x) =>
      x.key === key &&
      (x.global || (testId && x.testId === testId)) &&
      (x.left === undefined || x.left > 0)
  );
  if (!o) return null;
  if (o.left !== undefined) o.left -= 1;
  return o;
}

async function applyOverride(o) {
  if (o.spec.delayMs) await sleep(o.spec.delayMs);
  if (o.gate) await o.gate;
}

function makeOverride(spec) {
  const o = {
    key: spec.key,
    spec,
    testId: spec.testId ?? null,
    global: spec.global === true,
    left: spec.times,
    gate: null,
    release: null,
  };
  if (spec.hold) o.gate = new Promise((resolve) => (o.release = resolve));
  return o;
}

async function handleControl(req, res, url) {
  const send = (status, value) => sendJson(res, status, value);
  const raw = req.method === "POST" ? await readBody(req) : Buffer.alloc(0);
  let body = {};
  if (raw.length) {
    try {
      body = JSON.parse(raw.toString("utf8"));
    } catch {
      return send(400, { error: "invalid JSON" });
    }
  }
  const query = Object.fromEntries(url.searchParams);
  const input = { ...query, ...body };

  switch (url.pathname) {
    case "/__health":
      return send(200, { ok: true, scenario: state.scenarioName });
    case "/__reset":
      await reset();
      if (input.clearServerRows) state.serverRows = [];
      return send(200, { ok: true, scenario: state.scenarioName });
    case "/__end":
      if (!input.testId) return send(400, { error: "testId is required" });
      endTest(input.testId);
      return send(200, { ok: true });
    case "/__scenario": {
      if (req.method === "GET" && !input.name && !input.mapStyle) {
        return send(200, {
          scenario: state.scenarioName,
          mapStyle: state.styles.get(input.testId) ?? "flat",
        });
      }
      if (
        input.mapStyle !== undefined &&
        input.mapStyle !== "flat" &&
        input.mapStyle !== "real"
      ) {
        return send(400, { error: `unknown mapStyle "${input.mapStyle}"` });
      }
      if (input.name && !(await loadScenario(input.name))) {
        return send(400, { error: `unknown scenario "${input.name}"` });
      }
      if (input.mapStyle) {
        if (!input.testId)
          return send(400, { error: "mapStyle needs a testId" });
        state.styles.set(input.testId, input.mapStyle);
      }
      if (input.testId) state.lastBegun = input.testId;
      return send(200, {
        ok: true,
        scenario: state.scenarioName,
        mapStyle: state.styles.get(input.testId) ?? "flat",
      });
    }
    case "/__override":
      if (!input.key) return send(400, { error: "key is required" });
      state.overrides.push(makeOverride(input));
      return send(200, { ok: true });
    case "/__release": {
      let released = 0;
      for (const o of state.overrides) {
        if (
          o.key === input.key &&
          o.release &&
          (o.global || o.testId === (input.testId ?? null))
        ) {
          o.release();
          o.release = null;
          released += 1;
        }
      }
      return send(200, { ok: true, released });
    }
    case "/__requests": {
      // testId: only the rows of that test; withServer: also the rows without a test id (a serial test owns the whole mock);
      // claim: the rows without a test id that are returned count as taken by the test and leave the run-level list.
      const since = Number(input.since ?? 0);
      const rows = state.log.filter(
        (r) =>
          r.seq > since &&
          (!input.testId ||
            r.testId === input.testId ||
            (input.withServer && r.testId === null)) &&
          (!input.key || r.key === input.key) &&
          (!input.unmatched || r.unmatched)
      );
      if (input.claim)
        for (const r of rows) if (r.testId === null) r.claimed = true;
      return send(
        200,
        rows.map(({ claimed, ...row }) => row)
      );
    }
    case "/__run-unmatched":
      // unmatched requests that no test took: from the Next.js server (or a browser without an id)
      return send(
        200,
        state.serverRows
          .filter((r) => r.unmatched && !r.claimed)
          .map(({ claimed, ...row }) => row)
      );
    default:
      return send(404, { error: "unknown control endpoint" });
  }
}

async function proxyRealStyle(res, headers) {
  await new Promise((resolve) => {
    const upstream = http.get(`${MAP_CONTAINER}/culturemap.json`, (up) => {
      res.writeHead(up.statusCode ?? 502, { ...up.headers, ...headers });
      up.pipe(res);
      up.on("end", resolve);
    });
    upstream.on("error", (err) => {
      sendJson(
        res,
        502,
        { error: `map container not reachable: ${err.message}` },
        headers
      );
      resolve();
    });
  });
}

async function handle(req, res) {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
  if (url.pathname.startsWith("/__")) return handleControl(req, res, url);

  const cors = corsHeaders(req) ?? {};
  const sentId = req.headers[TEST_ID_HEADER];
  const testId =
    typeof sentId === "string" && TEST_ID.test(sentId) ? sentId : null;
  const record = (entry) => {
    entry.testId = testId;
    entry.afterTest = state.lastBegun; // the test that began last: where to look for a request without an id
    // a request of a finished test is not attributable any more: it only counts for the run-level check
    const late = testId !== null && state.ended.has(testId);
    if (!late) state.log.push(entry);
    if (testId === null || late) state.serverRows.push(entry);
  };
  if (req.method === "OPTIONS") {
    const entry = {
      seq: ++state.seq,
      method: "OPTIONS",
      path: url.pathname,
      key: `OPTIONS ${url.pathname}`,
      variables: null,
      side: req.headers.origin ? "browser" : "server",
      origin: req.headers.origin ?? null,
      status: null,
      unmatched: !cors["access-control-allow-origin"],
    };
    record(entry);
    entry.status = 204;
    res.writeHead(204, {
      ...cors,
      ...(cors["access-control-allow-origin"]
        ? {
            "access-control-allow-methods": "GET, POST, OPTIONS",
            "access-control-allow-headers":
              req.headers["access-control-request-headers"] ?? "*",
            "access-control-max-age": "600",
          }
        : {}),
    });
    return res.end();
  }

  const raw = req.method === "POST" ? await readBody(req) : Buffer.alloc(0);
  const isGraphql = req.method === "POST" && url.pathname === "/graphql";
  let variables = null;
  let key = `${req.method} ${url.pathname}`;
  let invalidBody = false;
  if (isGraphql) {
    try {
      const parsed = JSON.parse(raw.toString("utf8"));
      key = operationKey(parsed);
      variables = parsed.variables ?? {};
    } catch {
      invalidBody = true;
      key = "invalid-graphql-body";
    }
  } else if (
    url.pathname.startsWith("/sitemap/") ||
    url.pathname.startsWith("/images/")
  ) {
    key = `${req.method} ${url.pathname}`;
  }

  const entry = {
    seq: ++state.seq,
    method: req.method,
    path: url.pathname,
    key,
    variables,
    side: req.headers.origin ? "browser" : "server",
    origin: req.headers.origin ?? null,
    status: null,
    unmatched: false,
  };
  if (req.headers.origin && !cors["access-control-allow-origin"])
    entry.unmatched = true;
  record(entry);

  const finish = (status, headers, body) => {
    entry.status = status;
    res.writeHead(status, { ...cors, ...headers });
    res.end(body);
  };
  const unmatched = (status, message) => {
    entry.unmatched = true;
    process.stderr.write(`mock-api: ${message}\n`);
    return finish(
      status,
      { "content-type": "application/json" },
      JSON.stringify({ error: message })
    );
  };
  const finishResult = ({ status, body, headers }) => {
    const isText = typeof body === "string" || Buffer.isBuffer(body);
    return finish(
      status,
      {
        ...(isText
          ? {}
          : { "content-type": "application/json; charset=utf-8" }),
        ...headers,
      },
      isText ? body : JSON.stringify(body)
    );
  };

  if (invalidBody)
    return unmatched(400, "POST /graphql with a body that is not JSON");

  // A reserved failure slug always fails, before any override or scenario is asked. It is an answered request, not an unmatched one.
  const failure = isGraphql ? failureKind(variables) : null;
  if (failure === "http500") {
    return finishResult({
      status: 500,
      headers: {},
      body: { error: "mock-api: forced HTTP 500" },
    });
  }
  if (failure === "graphql") {
    return finishResult({
      status: 200,
      headers: {},
      body: {
        data: null,
        errors: [
          {
            message: "mock-api: forced GraphQL error",
            extensions: { code: "MOCK_FORCED_FAILURE" },
          },
        ],
      },
    });
  }
  if (failure === "drop") {
    entry.status = 0; // no answer: the connection is cut
    return req.socket.destroy();
  }

  const override = takeOverride(key, testId);
  if (override) {
    await applyOverride(override);
    const { spec } = override;
    return finishResult(
      normalise(
        spec.body !== undefined || spec.status !== undefined
          ? {
              status: spec.status ?? 200,
              body: spec.body ?? "",
              headers: spec.headers,
            }
          : spec.errors
            ? { data: spec.data ?? null, errors: spec.errors }
            : { data: spec.data ?? null }
      )
    );
  }

  const scenario = await scenarioFor(testId);

  if (isGraphql) {
    const handler = scenario.graphql?.[key];
    if (handler === undefined) {
      entry.unmatched = true;
      const message = `no fixture for operation "${key}"`;
      process.stderr.write(`mock-api: ${message}\n`);
      return finishResult({
        status: 200,
        headers: {},
        body: {
          data: null,
          errors: [
            {
              message: `mock-api: ${message}`,
              extensions: { code: "MOCK_UNKNOWN_OPERATION" },
            },
          ],
        },
      });
    }
    const result =
      typeof handler === "function"
        ? await handler(variables, { pin: process.env.CM_CLOCK_PIN })
        : handler;
    if (typeof result?.unmatched === "string") {
      // a known operation, but nothing recorded for these variables: counted like an unknown operation
      entry.unmatched = true;
      process.stderr.write(`mock-api: ${result.unmatched}\n`);
      return finishResult({
        status: 200,
        headers: {},
        body: {
          data: null,
          errors: [
            {
              message: `mock-api: ${result.unmatched}`,
              extensions: { code: "MOCK_UNKNOWN_VARIABLES" },
            },
          ],
        },
      });
    }
    return finishResult(normalise(result));
  }

  if (req.method === "GET" && url.pathname === "/geojson") {
    if (!scenario.geojson) return unmatched(404, "scenario has no geojson");
    return finishResult({ status: 200, headers: {}, body: scenario.geojson });
  }

  if (req.method === "GET" && url.pathname === "/map-style.json") {
    if ((testId && state.styles.get(testId)) === "real")
      return proxyRealStyle(res, cors).then(
        () => (entry.status = res.statusCode)
      );
    return finishResult({ status: 200, headers: {}, body: flatStyle() });
  }

  const sitemap = /^\/sitemap\/([\w.-]+\.xml)$/.exec(url.pathname);
  if (req.method === "GET" && sitemap) {
    const xml = scenario.sitemaps?.[sitemap[1]];
    if (xml === undefined) return unmatched(404, `no sitemap "${sitemap[1]}"`);
    return finish(
      200,
      { "content-type": "application/xml; charset=utf-8" },
      xml
    );
  }

  if (req.method === "POST" && url.pathname === "/suggestionImage") {
    entry.bytes = raw.length;
    entry.contentType = req.headers["content-type"] ?? null;
    return finishResult({
      status: 200,
      headers: {},
      body: scenario.suggestionImage ?? { id: 1, claimKey: "claim-key-1" },
    });
  }

  if (req.method === "GET" && url.pathname.startsWith("/images/")) {
    const rel = normalize(
      decodeURIComponent(url.pathname.slice("/images/".length))
    );
    const file = join(IMAGES_DIR, rel);
    if (rel.startsWith("..") || !file.startsWith(IMAGES_DIR + sep))
      return unmatched(403, "path traversal refused");
    try {
      const data = await readFile(file);
      return finish(
        200,
        {
          "content-type":
            MIME[extname(file).toLowerCase()] ?? "application/octet-stream",
        },
        data
      );
    } catch {
      return unmatched(404, `no image "${rel}"`);
    }
  }

  return unmatched(404, `no route ${req.method} ${url.pathname}`);
}

await reset();

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    process.stderr.write(`mock-api: error ${err?.stack ?? err}\n`);
    if (!res.headersSent)
      sendJson(res, 500, { error: "mock-api internal error" });
    else res.end();
  });
});

server.on("error", (err) => {
  process.stderr.write(
    `mock-api: cannot listen on 127.0.0.1:${port}: ${err.message}\n`
  );
  process.exit(1);
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(`mock-api listening on http://127.0.0.1:${port}\n`);
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 200).unref();
  });
}
