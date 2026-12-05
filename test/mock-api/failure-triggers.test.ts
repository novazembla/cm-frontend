// @vitest-environment node
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { must } from "../support/must";
import { FAILURE_SLUGS, failureKind } from "./failure-triggers.mjs";

/** What the mock answers: a GraphQL envelope. The tests read a field only where the mock gives it. */
type Body<D = unknown> = {
  data: D;
  errors: { message: string; extensions: { code: string } }[];
};

// The stateless failure triggers of the mock: a request whose variables carry a reserved slug always fails the same
// way, for every test id and for the Next.js server (no id), and counts as answered, not as unmatched.
const server = resolve(__dirname, "server.mjs");
const LOCATION =
  "query location($slug: String!) { location(slug: $slug) { id } }";
const SETTINGS = "query { frontendSettings { taxMapping } }";

describe("failureKind", () => {
  it("names the three reserved slugs", () => {
    expect(FAILURE_SLUGS).toEqual({
      http500: "__fail-500",
      graphql: "__fail-graphql",
      drop: "__fail-drop",
    });
  });

  it("finds a reserved value in the variables, also one level down", () => {
    expect(failureKind({ slug: "__fail-500" })).toBe("http500");
    expect(failureKind({ slug: "__fail-graphql" })).toBe("graphql");
    expect(failureKind({ where: { slug: { equals: "__fail-drop" } } })).toBe(
      "drop"
    );
  });

  it("finds nothing in ordinary variables", () => {
    expect(failureKind({ slug: "impressum" })).toBeNull();
    expect(failureKind({ slug: "x__fail-500" })).toBeNull();
    expect(failureKind({ pageIndex: 0 })).toBeNull();
    expect(failureKind({})).toBeNull();
    expect(failureKind(null)).toBeNull();
  });
});

describe("the mock answers", () => {
  let dir = "";
  let port = 0;
  let child: ChildProcess;
  let stderr = "";

  const freePort = () =>
    new Promise<number>((ok, fail) => {
      const s = net.createServer();
      s.once("error", fail);
      s.listen(0, "127.0.0.1", () => {
        const { port: p } = s.address() as net.AddressInfo;
        s.close(() => ok(p));
      });
    });

  const call = <T = Body>(
    method: string,
    path: string,
    body?: unknown,
    testId?: string
  ) =>
    new Promise<{ status: number; json: T | null }>((ok, fail) => {
      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      if (testId) headers["x-cm-test-id"] = testId;
      const req = http.request(
        { host: "127.0.0.1", port, path, method, headers },
        (res) => {
          const chunks: Uint8Array[] = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            let json: T | null = null;
            try {
              json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            } catch {
              // not JSON
            }
            ok({ status: res.statusCode ?? 0, json });
          });
          res.on("error", fail);
        }
      );
      req.on("error", fail);
      req.end(body === undefined ? undefined : JSON.stringify(body));
    });
  const gql = <T = Body>(query: string, variables: unknown, testId?: string) =>
    call<T>("POST", "/graphql", { query, variables }, testId);

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "cm-failure-test-"));
    writeFileSync(
      join(dir, "frontendSettings.json"),
      JSON.stringify({
        key: "frontendSettings",
        entries: [
          {
            label: "settings",
            variables: {},
            data: {
              frontendSettings: {
                __typename: "FrontendSettings",
                taxMapping: {},
                taxonomies: [],
              },
            },
          },
        ],
      })
    );
    port = await freePort();
    child = spawn(process.execPath, [server, "--port", String(port)], {
      env: {
        PATH: process.env.PATH ?? "",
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
  });

  afterAll(async () => {
    if (child) {
      const exited = new Promise((r) => child.once("exit", r));
      child.kill("SIGTERM");
      await exited;
    }
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it("__fail-500 answers HTTP 500, for a test and for the server alike", async () => {
    for (const id of ["a", "b", undefined]) {
      const res = await gql(LOCATION, { slug: "__fail-500" }, id);
      expect(res.status).toBe(500);
      expect(must(res.json).data).toBeUndefined();
    }
  });

  it("__fail-graphql answers 200 with an errors array and no data", async () => {
    for (const id of ["a", undefined]) {
      const res = await gql(LOCATION, { slug: "__fail-graphql" }, id);
      expect(res.status).toBe(200);
      expect(must(res.json).data).toBeNull();
      expect(must(res.json).errors).toHaveLength(1);
      expect(must(res.json).errors[0].message).toMatch(/forced GraphQL error/);
    }
  });

  it("__fail-drop cuts the connection without an answer", async () => {
    await expect(gql(LOCATION, { slug: "__fail-drop" })).rejects.toThrow();
    await expect(gql(LOCATION, { slug: "__fail-drop" }, "a")).rejects.toThrow();
  });

  it("the trigger wins over an override of the same operation", async () => {
    await call("POST", "/__override", {
      key: "location",
      global: true,
      data: { location: { id: 1 } },
    });
    expect((await gql(LOCATION, { slug: "__fail-500" })).status).toBe(500);
    await call("POST", "/__reset");
  });

  it("an ordinary request is not touched, and the triggers leave no unmatched row", async () => {
    await call("POST", "/__reset", { clearServerRows: true });
    expect(
      must(
        (
          await gql<Body<{ frontendSettings: { taxMapping: unknown } }>>(
            SETTINGS,
            {}
          )
        ).json
      ).data.frontendSettings.taxMapping
    ).toEqual({});
    for (const slug of Object.values(FAILURE_SLUGS))
      await gql(LOCATION, { slug }, "a").catch(() => undefined);
    for (const slug of Object.values(FAILURE_SLUGS))
      await gql(LOCATION, { slug }).catch(() => undefined);

    expect((await call("GET", "/__run-unmatched")).json).toEqual([]);
    const rows = must(
      (
        await call<
          {
            variables: { slug: string };
            status: number;
            unmatched: boolean;
          }[]
        >("GET", "/__requests?testId=a")
      ).json
    );
    expect(rows.map((r) => [r.variables.slug, r.status, r.unmatched])).toEqual([
      ["__fail-500", 500, false],
      ["__fail-graphql", 200, false],
      ["__fail-drop", 0, false],
    ]);
  });
});
