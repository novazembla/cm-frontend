import { describe, expect, it, vi } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";
import handler from "~/pages/api/preview";

const SECRET = "test-preview-secret";

/** Calls the preview route with the given query and records what it answers. */
function callPreview(query: Record<string, string>) {
  const result: {
    status?: number;
    json?: unknown;
    redirect?: string;
    previewData?: unknown;
  } = {};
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
    redirect(url: string) {
      result.redirect = url;
      return res;
    },
  };
  handler(
    { query } as unknown as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return result;
}

describe("preview route (pages/api/preview)", () => {
  it("refuses a wrong secret with 401 and sets no preview data", () => {
    vi.stubEnv("PREVIEW_SECRET", SECRET);

    const result = callPreview({
      secret: "wrong",
      slug: "/ort/some-place",
      token: "token",
    });

    expect(result.status).toBe(401);
    expect(result.previewData).toBeUndefined();
    expect(result.redirect).toBeUndefined();
  });

  it("with the right secret, sets the token as preview data and redirects to the slug's path", () => {
    vi.stubEnv("PREVIEW_SECRET", SECRET);

    const result = callPreview({
      secret: SECRET,
      slug: "/ort/some-place",
      token: "token",
    });

    expect(result.previewData).toEqual({ accessToken: "token" });
    expect(result.redirect).toBe("/ort/some-place");
  });

  it("with the right secret, a slug that names another site still redirects to a path on this site", () => {
    vi.stubEnv("PREVIEW_SECRET", SECRET);

    const result = callPreview({
      secret: SECRET,
      slug: "https://attacker.example/phish",
      token: "token",
    });

    expect(result.redirect).toMatch(/^\/(?![/\\])/);
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    "",
    "/\t/evil.example",
    "evil.example",
  ])(
    "a slug of %j never leaves the site: redirects to /, or is refused when empty",
    (slug) => {
      vi.stubEnv("PREVIEW_SECRET", SECRET);

      const result = callPreview({ secret: SECRET, slug, token: "token" });

      if (slug === "") {
        expect(result.status).toBe(401);
        expect(result.redirect).toBeUndefined();
      } else {
        expect(result.redirect).toBe("/");
      }
    }
  );

  it("keeps a path with a query string and a hash", () => {
    vi.stubEnv("PREVIEW_SECRET", SECRET);

    const result = callPreview({
      secret: SECRET,
      slug: "/ort/x?a=1#b",
      token: "token",
    });

    expect(result.redirect).toBe("/ort/x?a=1#b");
  });
});
