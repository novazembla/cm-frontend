import { expect } from "@playwright/test";
import type { ListQueryVars, ListWhere } from "../../../types/api";
import { MOCK_ORIGIN } from "./ports";

/** A clause of the list filter; the events list adds a date window under `dates`. */
export type Clause = ListWhere & {
  dates?: { some?: { AND?: unknown; date?: { lt?: unknown } } };
};

export type MockRow = {
  seq: number;
  method: string;
  path: string;
  key: string;
  variables:
    | (Omit<ListQueryVars, "where"> & {
        where?: Clause;
      } & Record<string, unknown>)
    | null;
  side: "browser" | "server";
  origin: string | null;
  /** The id of the test whose browser sent it; null for the Next.js server. */
  testId: string | null;
  status: number | null;
  unmatched: boolean;
};

export type OverrideSpec = {
  data?: unknown;
  errors?: unknown[];
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  delayMs?: number;
  /** Hold the response until `mock.release(key)`. */
  hold?: boolean;
  /** Use the override this many times, then fall back to the scenario. */
  times?: number;
};

/** The header the browser of a test sends; the mock keys the state a browser can carry by it. */
export const TEST_ID_HEADER = "x-cm-test-id";

export type RequestFilter = {
  key?: string;
  unmatched?: boolean;
  since?: number;
};

async function call(method: "GET" | "POST", path: string, body?: unknown) {
  const res = await fetch(`${MOCK_ORIGIN}${path}`, {
    method,
    headers:
      body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok)
    throw new Error(
      `mock-api ${method} ${path} answered ${res.status}: ${text}`
    );
  return text ? JSON.parse(text) : null;
}

/**
 * The mock as one test sees it. A test in a parallel project shares the mock with other tests: it sees only the
 * requests that carry its id, and the scenario stays the one loaded for the run. A test in a serial project
 * (project metadata `serial`) owns the whole mock: it picks the scenario, and it also sees the requests of the
 * Next.js server (which carry no id).
 */
export class MockApi {
  /** Unmatched rows up to this sequence number were taken by the test and no longer fail it. */
  private acknowledged = 0;

  constructor(
    readonly testId: string,
    private readonly serial: boolean
  ) {}

  async begin(scenario: string, mapStyle: "flat" | "real") {
    if (this.serial) {
      await call("POST", "/__reset");
      await call("POST", "/__scenario", {
        name: scenario,
        mapStyle,
        testId: this.testId,
      });
      return;
    }
    const loaded = (await call("GET", "/__scenario")).scenario;
    if (loaded !== scenario) {
      throw new Error(
        `mock-api: scenario "${scenario}" is not loaded ("${loaded}" is); only serial projects switch the scenario`
      );
    }
    await call("POST", "/__scenario", { mapStyle, testId: this.testId });
  }

  /** Forgets what the test left in the mock; a serial test also puts the world back for the tests after it. */
  async end() {
    await call("POST", "/__end", { testId: this.testId });
    if (this.serial) await call("POST", "/__reset");
  }

  /**
   * An override answers the requests of this test's browser. In a serial project it answers every request,
   * the Next.js server's too; a parallel test cannot reach the server's requests.
   */
  override(key: string, spec: OverrideSpec) {
    return call("POST", "/__override", {
      key,
      ...spec,
      testId: this.testId,
      global: this.serial,
    });
  }

  release(key: string) {
    return call("POST", "/__release", { key, testId: this.testId });
  }

  async requests(
    filter: RequestFilter & { claim?: boolean } = {}
  ): Promise<MockRow[]> {
    const q = new URLSearchParams({ testId: this.testId });
    if (this.serial) q.set("withServer", "1");
    if (filter.claim) q.set("claim", "1");
    if (filter.key) q.set("key", filter.key);
    if (filter.unmatched) q.set("unmatched", "1");
    if (filter.since !== undefined) q.set("since", String(filter.since));
    return call("GET", `/__requests?${q}`);
  }

  /** Waits until a request with this key (and matching predicate) was logged; no sleeping. */
  async waitForRequest(
    key: string,
    predicate: (row: MockRow) => boolean = () => true
  ): Promise<MockRow> {
    let found: MockRow | undefined;
    await expect
      .poll(
        async () => {
          found = (await this.requests({ key })).find(predicate);
          return !!found;
        },
        { message: `waiting for a mock-api request "${key}"` }
      )
      .toBe(true);
    return found as MockRow;
  }

  /** Returns the unmatched rows not taken yet and marks them as taken. */
  async takeUnmatched(): Promise<MockRow[]> {
    const rows = await this.requests({
      unmatched: true,
      since: this.acknowledged,
      claim: true,
    });
    if (rows.length) this.acknowledged = rows[rows.length - 1].seq;
    return rows;
  }
}
