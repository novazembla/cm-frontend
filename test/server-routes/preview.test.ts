import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";
import handler from "~/pages/api/preview";
import {
  sealPreviewTicket,
  sealRaw,
  TEST_PREVIEW_KEY,
} from "../support/previewTicket";

const NOW = 1_900_000_000;

beforeEach(() => {
  vi.stubEnv("PREVIEW_KEY", TEST_PREVIEW_KEY);
  vi.useFakeTimers();
  vi.setSystemTime(NOW * 1000);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** Calls the preview route and records what it answers. */
function callPreview(
  method: string,
  body: Record<string, unknown> | undefined
) {
  const result: {
    status?: number;
    json?: unknown;
    redirect?: string;
    redirectStatus?: number;
    previewData?: unknown;
    previewOptions?: unknown;
    headers: Record<string, string>;
  } = { headers: {} };
  const res = {
    status(code: number) {
      result.status = code;
      return res;
    },
    json(payload: unknown) {
      result.json = payload;
      return res;
    },
    setHeader(name: string, value: string) {
      result.headers[name] = value;
      return res;
    },
    setPreviewData(data: unknown, options: unknown) {
      result.previewData = data;
      result.previewOptions = options;
      return res;
    },
    redirect(status: number, url: string) {
      result.redirectStatus = status;
      result.redirect = url;
      return res;
    },
  };
  handler(
    { method, body } as unknown as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return result;
}

const post = (ticket: unknown) => callPreview("POST", { ticket });
const valid = (path: string) =>
  sealPreviewTicket({ token: "the-token", path, exp: NOW + 120 });

function expectRefused(result: ReturnType<typeof callPreview>) {
  expect(result.status).toBe(401);
  expect(result.previewData).toBeUndefined();
  expect(result.redirect).toBeUndefined();
}

describe("preview route (pages/api/preview): a valid ticket", () => {
  it("sets the token as preview data for 15 minutes and answers 303 to the path", () => {
    const result = post(valid("/ort/some-place"));

    expect(result.previewData).toEqual({ accessToken: "the-token" });
    expect(result.previewOptions).toEqual({ maxAge: 900 });
    expect(result.redirectStatus).toBe(303);
    expect(result.redirect).toBe("/ort/some-place");
  });

  it("keeps a path with a query string and a hash", () => {
    expect(post(valid("/ort/x?a=1#b")).redirect).toBe("/ort/x?a=1#b");
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    "",
    "/\t/evil.example",
    "evil.example",
    "/a\u007f",
    "/\u20ac",
    "/\u00e4",
  ])("a path of %j never leaves the site: 303 to /", (path) => {
    const result = post(valid(path));

    expect(result.redirectStatus).toBe(303);
    expect(result.redirect).toBe("/");
  });
});

describe("preview route: a ticket that is refused with 401 and sets nothing", () => {
  const ticket = valid("/ort/some-place");
  const [prefix, body] = [ticket.slice(0, 3), ticket.slice(3)];
  const bytes = Buffer.from(body, "base64url");
  const flip = (index: number) => {
    const copy = Buffer.from(bytes);
    copy[index] ^= 0x01;
    return prefix + copy.toString("base64url");
  };

  it.each([
    ["a changed IV", flip(0)],
    ["a changed ciphertext", flip(12)],
    ["a changed tag", flip(bytes.length - 1)],
    ["another version prefix", `v2.${body}`],
    ["no prefix", body],
    ["a foreign character in the body", `${prefix}${body}!`],
    ["a space in the body", `${prefix}${body.slice(0, 10)} ${body.slice(10)}`],
    [
      "a body that is too short",
      `${prefix}${bytes.subarray(0, 28).toString("base64url")}`,
    ],
    ["an empty body", "v1."],
    [
      "a ticket of another key",
      sealPreviewTicket({ exp: NOW + 120 }, "ab".repeat(32)),
    ],
    ["a ticket that expired", sealPreviewTicket({ exp: NOW - 1 })],
    ["a ticket that expires right now", sealPreviewTicket({ exp: NOW })],
    ["JSON that is not an object", sealRaw("42")],
    ["text that is not JSON", sealRaw("not json")],
    ["a missing token", sealRaw(JSON.stringify({ path: "/", exp: NOW + 120 }))],
    [
      "a token that is not text",
      sealRaw(JSON.stringify({ token: 1, path: "/", exp: NOW + 120 })),
    ],
    [
      "a path that is not text",
      sealRaw(JSON.stringify({ token: "t", path: 1, exp: NOW + 120 })),
    ],
    [
      "an exp that is not a number",
      sealRaw(JSON.stringify({ token: "t", path: "/", exp: "9999999999" })),
    ],
    [
      "an exp that is not an integer",
      sealRaw(JSON.stringify({ token: "t", path: "/", exp: NOW + 120.5 })),
    ],
  ])("%s", (_name, bad) => {
    expectRefused(post(bad));
  });

  it.each([
    ["no ticket", undefined],
    ["a ticket that is not text", 42],
    ["a ticket given twice", [ticket, ticket]],
  ])("%s", (_name, bad) => {
    expectRefused(post(bad));
  });

  it("a request without a body", () => {
    expectRefused(callPreview("POST", undefined));
  });
});

describe("preview route: the method", () => {
  it.each(["GET", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"])(
    "%s answers 405 with Allow: POST and sets nothing",
    (method) => {
      const result = callPreview(method, { ticket: valid("/") });

      expect(result.status).toBe(405);
      expect(result.headers.Allow).toBe("POST");
      expect(result.previewData).toBeUndefined();
      expect(result.redirect).toBeUndefined();
    }
  );
});
