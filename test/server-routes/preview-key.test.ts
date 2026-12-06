import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";
import {
  sealPreviewTicket,
  TEST_PREVIEW_KEY,
  TEST_PREVIEW_ORIGIN,
} from "../support/previewTicket";

// The route logs a key problem once per process, so every test loads a fresh copy of it.
async function loadHandler() {
  vi.resetModules();
  return (await import("~/pages/api/preview")).default;
}

function callWith(
  handler: Awaited<ReturnType<typeof loadHandler>>,
  ticket: string
) {
  const result: { status?: number; previewData?: unknown } = {};
  const res = {
    status(code: number) {
      result.status = code;
      return res;
    },
    json() {
      return res;
    },
    setHeader() {
      return res;
    },
    setPreviewData(data: unknown) {
      result.previewData = data;
      return res;
    },
    redirect() {
      return res;
    },
  };
  handler(
    {
      method: "POST",
      body: { ticket },
      headers: { origin: TEST_PREVIEW_ORIGIN },
    } as unknown as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return result;
}

const ticket = () =>
  sealPreviewTicket({ exp: Math.floor(Date.now() / 1000) + 120 });

let logged: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("PREVIEW_ORIGIN", TEST_PREVIEW_ORIGIN);
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("preview route: the key", () => {
  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["too short", "7e57"],
    ["too long", `${TEST_PREVIEW_KEY}00`],
    ["not hex", "zz".repeat(32)],
    ["hex with a bad character after a good start", `${"7e".repeat(31)}7g`],
  ])("a key that is %s refuses a ticket with 401", async (_name, key) => {
    vi.stubEnv("PREVIEW_KEY", key);
    const handler = await loadHandler();

    const result = callWith(handler, ticket());

    expect(result.status).toBe(401);
    expect(result.previewData).toBeUndefined();
  });

  it("logs a bad key once per process and never the value", async () => {
    const bad = "not-a-key-but-secret-looking";
    vi.stubEnv("PREVIEW_KEY", bad);
    const handler = await loadHandler();

    callWith(handler, ticket());
    callWith(handler, ticket());
    callWith(handler, ticket());

    expect(logged).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(bad);
  });

  it("logs nothing with a good key, which opens the ticket", async () => {
    vi.stubEnv("PREVIEW_KEY", TEST_PREVIEW_KEY);
    const handler = await loadHandler();

    const result = callWith(handler, ticket());

    expect(result.previewData).toEqual({ accessToken: "preview-token" });
    expect(logged).not.toHaveBeenCalled();
  });

  it("accepts a key in upper-case hex", async () => {
    vi.stubEnv("PREVIEW_KEY", TEST_PREVIEW_KEY.toUpperCase());
    const handler = await loadHandler();

    expect(callWith(handler, ticket()).previewData).toBeDefined();
  });
});

describe("preview route: the admin origin setting", () => {
  it.each([
    ["unset", undefined],
    ["a path", `${TEST_PREVIEW_ORIGIN}/admin`],
  ])("a setting that is %s refuses with 403", async (_name, value) => {
    vi.stubEnv("PREVIEW_ORIGIN", value);
    const handler = await loadHandler();

    const result = callWith(handler, ticket());

    expect(result.status).toBe(403);
    expect(result.previewData).toBeUndefined();
  });

  it("logs a bad setting once per process and never the value", async () => {
    const bad = "secret-looking-not-an-origin";
    vi.stubEnv("PREVIEW_ORIGIN", bad);
    const handler = await loadHandler();

    callWith(handler, ticket());
    callWith(handler, ticket());

    expect(logged).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(bad);
  });
});
