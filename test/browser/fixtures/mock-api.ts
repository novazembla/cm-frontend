import { expect } from "@playwright/test";
import { MOCK_ORIGIN } from "./ports";

export type MockRow = {
  seq: number;
  method: string;
  path: string;
  key: string;
  variables: Record<string, any> | null;
  side: "browser" | "server";
  origin: string | null;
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

export type RequestFilter = { key?: string; unmatched?: boolean; since?: number };

async function call(method: "GET" | "POST", path: string, body?: unknown) {
  const res = await fetch(`${MOCK_ORIGIN}${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`mock-api ${method} ${path} answered ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

export class MockApi {
  /** Unmatched rows up to this sequence number were taken by the test and no longer fail it. */
  private acknowledged = 0;

  async begin(scenario: string, mapStyle: "flat" | "real") {
    await call("POST", "/__reset");
    await call("POST", "/__scenario", { name: scenario, mapStyle });
  }

  override(key: string, spec: OverrideSpec) {
    return call("POST", "/__override", { key, ...spec });
  }

  release(key: string) {
    return call("POST", "/__release", { key });
  }

  async requests(filter: RequestFilter = {}): Promise<MockRow[]> {
    const q = new URLSearchParams();
    if (filter.key) q.set("key", filter.key);
    if (filter.unmatched) q.set("unmatched", "1");
    if (filter.since !== undefined) q.set("since", String(filter.since));
    return call("GET", `/__requests?${q}`);
  }

  /** Waits until a request with this key (and matching predicate) was logged; no sleeping. */
  async waitForRequest(key: string, predicate: (row: MockRow) => boolean = () => true): Promise<MockRow> {
    let found: MockRow | undefined;
    await expect
      .poll(async () => {
        found = (await this.requests({ key })).find(predicate);
        return !!found;
      }, { message: `waiting for a mock-api request "${key}"` })
      .toBe(true);
    return found as MockRow;
  }

  /** Returns the unmatched rows not taken yet and marks them as taken. */
  async takeUnmatched(): Promise<MockRow[]> {
    const rows = await this.requests({ unmatched: true, since: this.acknowledged });
    if (rows.length) this.acknowledged = rows[rows.length - 1].seq;
    return rows;
  }
}
