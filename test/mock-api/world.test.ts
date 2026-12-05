// @vitest-environment node
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { must } from "../support/must";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The mock API is started as the page tests start it (a child process), on a free loopback port of its own,
// with a tiny recorded directory in place of the real recording.
/** What the mock answers: a GraphQL envelope. The tests read a field only where the mock gives it. */
type Body<D = unknown> = {
  data: D;
  errors: { message: string; extensions: { code: string } }[];
};

type Row = Record<string, unknown>;
const server = resolve(__dirname, "server.mjs");
const PIN = "2030-03-28T10:37:00+01:00";
const SETTINGS = {
  frontendSettings: {
    __typename: "FrontendSettings",
    taxMapping: {},
    taxonomies: [],
  },
};

let dir = "";
let port = 0;
let child: ChildProcess;
let stderr = "";

const freePort = () =>
  new Promise<number>((resolvePort, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port: p } = s.address() as net.AddressInfo;
      s.close(() => resolvePort(p));
    });
  });

const call = <T = Body>(method: string, path: string, body?: unknown) =>
  new Promise<{ status: number; json: T | null; text: string }>(
    (resolveCall, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port,
          path,
          method,
          headers: { "content-type": "application/json" },
        },
        (res) => {
          const chunks: Uint8Array[] = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            const text = Buffer.concat(chunks).toString("utf8");
            let json: T | null = null;
            try {
              json = JSON.parse(text);
            } catch {
              // not JSON (sitemap)
            }
            resolveCall({ status: res.statusCode ?? 0, json, text });
          });
        }
      );
      req.on("error", reject);
      req.end(body === undefined ? undefined : JSON.stringify(body));
    }
  );

const gql = <T = Body>(query: string, variables: unknown) =>
  call<T>("POST", "/graphql", { query, variables });
const SETTINGS_QUERY = "query { frontendSettings { taxMapping } }";
const LOCATION_QUERY =
  "query ($slug: String!) { frontendSettings { taxMapping } location(slug: $slug) { id } }";
const SUGGESTION =
  "mutation suggestion($data: LocationSuggestionInput!) { suggestion(data: $data) { id } }";
const IMAGE_STATUS =
  "query imageStatus($id: Int!) { imageStatus(id: $id) { id status meta } }";

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "cm-world-test-"));
  writeFileSync(
    join(dir, "frontendSettings.json"),
    JSON.stringify({
      key: "frontendSettings",
      entries: [{ label: "settings", variables: {}, data: SETTINGS }],
    })
  );
  writeFileSync(
    join(dir, "frontendSettings+location.json"),
    JSON.stringify({
      key: "frontendSettings+location",
      entries: [
        {
          label: "known",
          variables: { slug: "location-complete-de" },
          data: { ...SETTINGS, location: { __typename: "Location", id: 7 } },
        },
        {
          label: "gone",
          variables: { slug: "does-not-exist" },
          data: null,
          errors: [{ message: "Not found" }],
        },
      ],
    })
  );
  port = await freePort();
  child = spawn(process.execPath, [server, "--port", String(port)], {
    env: {
      PATH: process.env.PATH ?? "",
      CM_CLOCK_PIN: PIN,
      CM_WORLD_RECORDED_DIR: dir,
    } as unknown as NodeJS.ProcessEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  must(child.stderr).on("data", (c) => (stderr += c));
  await new Promise<void>((ready, fail) => {
    child.once("exit", (code) =>
      fail(new Error(`mock exited with ${code}: ${stderr}`))
    );
    must(child.stdout).on(
      "data",
      (c) => String(c).includes("listening") && ready()
    );
  });
  expect((await call("GET", "/__scenario?name=world")).status).toBe(200);
});

afterAll(async () => {
  if (child) {
    const exited = new Promise((r) => child.once("exit", r));
    child.kill("SIGTERM");
    await exited;
  }
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const unmatchedRows = async () =>
  must((await call<Row[]>("GET", "/__requests?unmatched=1")).json);

describe("world scenario and the { unmatched } hook of the mock", () => {
  it("answers a recorded query for its variables", async () => {
    const res = await gql(SETTINGS_QUERY, {});
    expect(must(res.json).data).toEqual(SETTINGS);
    expect(await unmatchedRows()).toEqual([]);
  });

  it("answers by deep equality: the order of keys does not matter, undefined is dropped", async () => {
    const res = await call<Body<{ location: { id: number } }>>(
      "POST",
      "/graphql",
      {
        query: LOCATION_QUERY,
        variables: { slug: "location-complete-de", extra: undefined },
      }
    );
    expect(must(res.json).data.location.id).toBe(7);
  });

  it("replays a recorded GraphQL error answer as recorded, and does not count it as unmatched", async () => {
    const res = await gql(LOCATION_QUERY, { slug: "does-not-exist" });
    expect(res.status).toBe(200);
    expect(must(res.json).errors[0].message).toBe("Not found");
    expect(await unmatchedRows()).toEqual([]);
  });

  it("flags a known operation with unrecorded variables as unmatched, naming the canonical variables", async () => {
    const res = await gql(LOCATION_QUERY, { slug: "other" });
    expect(res.status).toBe(200);
    expect(must(res.json).data).toBeNull();
    expect(must(res.json).errors[0].extensions.code).toBe(
      "MOCK_UNKNOWN_VARIABLES"
    );
    expect(must(res.json).errors[0].message).toContain(
      'frontendSettings+location: no recorded answer for variables {"slug":"other"}'
    );
    const rows = await unmatchedRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      key: "frontendSettings+location",
      variables: { slug: "other" },
      unmatched: true,
    });
    expect(stderr).toContain("no recorded answer for variables");
  });

  it("still reports an operation without any fixture as MOCK_UNKNOWN_OPERATION", async () => {
    const res = await gql("query tours { tours { totalCount } }", {});
    expect(must(res.json).errors[0].extensions.code).toBe(
      "MOCK_UNKNOWN_OPERATION"
    );
  });

  it("answers the mutations by hand", async () => {
    const res = await gql(SUGGESTION, { data: { title: "x" } });
    expect(must(res.json).data).toEqual({
      suggestion: { __typename: "Location", id: 9001 },
    });
  });

  it("walks an uploaded image through UPLOADED, PROCESSING and READY, and starts again when the scenario loads again", async () => {
    const statuses = async () => {
      const seen: number[] = [];
      for (let i = 0; i < 4; i++)
        seen.push(
          must(
            (
              await gql<Body<{ imageStatus: { status: number } }>>(
                IMAGE_STATUS,
                { id: 5 }
              )
            ).json
          ).data.imageStatus.status
        );
      return seen;
    };
    expect(await statuses()).toEqual([0, 1, 4, 4]);
    expect((await call("GET", "/__scenario?name=world")).status).toBe(200);
    expect(await statuses()).toEqual([0, 1, 4, 4]);
  });

  it("serves the hand-written sitemap files", async () => {
    const res = await call("GET", "/sitemap/sitemap_index.xml");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<sitemapindex");
  });
});
