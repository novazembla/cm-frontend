import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";
import handler from "~/pages/api/preview";

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Calls the preview route with the given query and records what it answers. */
function callPreview(query: Record<string, string | string[] | undefined>) {
  const result: { status?: number; json?: unknown; previewData?: unknown } = {};
  const res = {
    status(code: number) {
      result.status = code;
      return res;
    },
    json(body: unknown) {
      result.json = body;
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
    { query } as unknown as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return result;
}

const rest = { slug: "/ort/some-place", token: "token" };

describe("preview route: the secret", () => {
  it("without a configured secret and without a secret in the query, it is refused", () => {
    vi.stubEnv("PREVIEW_SECRET", undefined);
    const result = callPreview({ ...rest });
    expect(result.status).toBe(401);
    expect(result.json).toEqual({ message: "Invalid token" });
    expect(result.previewData).toBeUndefined();
  });

  it("with an empty configured secret and an empty secret in the query, it is refused", () => {
    vi.stubEnv("PREVIEW_SECRET", "");
    const result = callPreview({ secret: "", ...rest });
    expect(result.status).toBe(401);
    expect(result.previewData).toBeUndefined();
  });

  it("a secret given twice is refused, even when both equal the configured one", () => {
    vi.stubEnv("PREVIEW_SECRET", "a");
    const result = callPreview({ secret: ["a", "a"], ...rest });
    expect(result.status).toBe(401);
    expect(result.previewData).toBeUndefined();
  });

  it("a secret of another length is refused", () => {
    vi.stubEnv("PREVIEW_SECRET", "long-secret");
    const result = callPreview({ secret: "long", ...rest });
    expect(result.status).toBe(401);
    expect(result.previewData).toBeUndefined();
  });

  it("the right secret is still accepted", () => {
    vi.stubEnv("PREVIEW_SECRET", "long-secret");
    const result = callPreview({ secret: "long-secret", ...rest });
    expect(result.previewData).toEqual({ accessToken: "token" });
  });
});
