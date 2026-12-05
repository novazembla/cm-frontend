// @vitest-environment node
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { must } from "../support/must";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// What the mock keeps per test when page tests run in parallel: the browser of a test sends its id in a header,
// requests of the Next.js server send none. Started as the page tests start it, on a free loopback port.
/** What the mock answers: a GraphQL envelope. The tests read a field only where the mock gives it. */
type Body<D = unknown> = {
  data: D;
  errors: { message: string; extensions: { code: string } }[];
};

type Row = { key: string; testId: string | null };
type Scenario = { mapStyle: string };
type Overridden = Body<{ overridden?: boolean }>;
const server = resolve(__dirname, "server.mjs");
const ID = "x-cm-test-id";
const SETTINGS_QUERY = "query { frontendSettings { taxMapping } }";
const IMAGE_STATUS =
  "query imageStatus($id: Int!) { imageStatus(id: $id) { id status meta } }";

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

const call = <T = Body>(
  method: string,
  path: string,
  body?: unknown,
  testId?: string
) =>
  new Promise<{ status: number; json: T | null }>((resolveCall, reject) => {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (testId) headers[ID] = testId;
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
            // not JSON (a style from the real container is not used here)
          }
          resolveCall({ status: res.statusCode ?? 0, json });
        });
      }
    );
    req.on("error", reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });

const gql = <T = Body>(query: string, variables: unknown, testId?: string) =>
  call<T>("POST", "/graphql", { query, variables }, testId);
const unknownOperation = (testId?: string) =>
  gql("query noSuchThing { noSuchThing { id } }", {}, testId);
const status = async (id: number, testId?: string) =>
  must(
    (
      await gql<Body<{ imageStatus: { status: number } }>>(
        IMAGE_STATUS,
        { id },
        testId
      )
    ).json
  ).data.imageStatus.status;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "cm-isolation-test-"));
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

describe("state the mock keeps per test", () => {
  it("shows a test only its own rows, and keeps the unmatched requests of the server for the run", async () => {
    await unknownOperation("a");
    await unknownOperation("b");
    await unknownOperation(); // the Next.js server: no id

    const own = must(
      (await call<Row[]>("GET", "/__requests?unmatched=1&testId=a")).json
    );
    expect(own.map((r) => r.testId)).toEqual(["a"]);

    const withServer = must(
      (
        await call<Row[]>(
          "GET",
          "/__requests?unmatched=1&testId=a&withServer=1"
        )
      ).json
    );
    expect(withServer.map((r) => r.testId)).toEqual(["a", null]);

    const runLevel = must((await call<Row[]>("GET", "/__run-unmatched")).json);
    expect(runLevel.map((r) => [r.key, r.testId])).toEqual([
      ["noSuchThing", null],
    ]);
  });

  it("takes a server row off the run-level list when a serial test claims it, and keeps it across a reset", async () => {
    await call("POST", "/__reset");
    expect((await call("GET", "/__run-unmatched")).json).toHaveLength(1); // the reset clears the log, not this list

    await unknownOperation();
    expect((await call("GET", "/__run-unmatched")).json).toHaveLength(2);
    await call("GET", "/__requests?unmatched=1&testId=a&withServer=1&claim=1");
    expect((await call("GET", "/__run-unmatched")).json).toHaveLength(1); // only the row of the first test is left

    await call("POST", "/__reset", { clearServerRows: true });
    expect((await call("GET", "/__run-unmatched")).json).toEqual([]);
  });

  it("keeps the map style per test, and a test id is required to set one", async () => {
    expect(
      (await call("POST", "/__scenario", { mapStyle: "real" })).status
    ).toBe(400);
    await call("POST", "/__scenario", { mapStyle: "real", testId: "a" });
    expect(
      must((await call<Scenario>("GET", "/__scenario?testId=a")).json).mapStyle
    ).toBe("real");
    expect(
      must((await call<Scenario>("GET", "/__scenario?testId=b")).json).mapStyle
    ).toBe("flat");
    await call("POST", "/__end", { testId: "a" });
    expect(
      must((await call<Scenario>("GET", "/__scenario?testId=a")).json).mapStyle
    ).toBe("flat");
  });

  it("gives every test its own counters of the image status polls", async () => {
    expect(await status(1, "a")).toBe(0);
    expect(await status(1, "a")).toBe(1);
    expect(await status(1, "b")).toBe(0); // b starts from the beginning
    expect(await status(1, "a")).toBe(4);
  });

  it("answers an override only to the test that set it, or to everyone when it is global", async () => {
    await call("POST", "/__override", {
      key: "frontendSettings",
      testId: "a",
      data: { overridden: true },
    });
    expect(
      must((await gql<Overridden>(SETTINGS_QUERY, {}, "b")).json).data
        .overridden
    ).toBeUndefined();
    expect(
      must((await gql<Overridden>(SETTINGS_QUERY, {})).json).data.overridden
    ).toBeUndefined(); // the server
    expect(
      must((await gql<Overridden>(SETTINGS_QUERY, {}, "a")).json).data
        .overridden
    ).toBe(true);
    await call("POST", "/__end", { testId: "a" });
    expect(
      must((await gql<Overridden>(SETTINGS_QUERY, {}, "a")).json).data
        .overridden
    ).toBeUndefined();

    await call("POST", "/__override", {
      key: "frontendSettings",
      testId: "a",
      global: true,
      data: { overridden: true },
    });
    expect(
      must((await gql<Overridden>(SETTINGS_QUERY, {})).json).data.overridden
    ).toBe(true);
  });

  it("builds nothing for a request that arrives after its test ended, and lists it at run level when unmatched", async () => {
    await call("POST", "/__reset", { clearServerRows: true });
    await call("POST", "/__end", { testId: "late" });
    await status(5, "late"); // answered by the shared world; no view of its own is built
    expect(await status(5, "fresh")).toBe(0); // a running test still starts from the beginning
    await unknownOperation("late");
    expect((await call("GET", "/__requests?testId=late")).json).toEqual([]);
    const runLevel = must((await call<Row[]>("GET", "/__run-unmatched")).json);
    expect(runLevel.map((r) => [r.key, r.testId])).toEqual([
      ["noSuchThing", "late"],
    ]);
  });
});
