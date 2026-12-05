import { expect, test } from "../fixtures";

// The preview route through the real Next.js server: the cookies are set by `res.setPreviewData`, which Next.js itself
// signs. The handler's own cases are in jsdom (test/server-routes/preview.test.ts). The secret is PREVIEW_SECRET of
// playwright.config.ts.
const SECRET = "test-preview-secret";

test.describe("preview mode", { tag: ["@desktop"] }, () => {
  test("/api/preview with the secret sets the preview cookies and redirects to the page asked for", async ({
    request,
  }) => {
    const res = await request.get(
      `/api/preview?secret=${SECRET}&slug=/ort/location-complete-de&token=abc`,
      { maxRedirects: 0 }
    );
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toBe("/ort/location-complete-de");
    const cookies = res
      .headersArray()
      .filter((h) => h.name.toLowerCase() === "set-cookie")
      .map((h) => h.value);
    expect(cookies.map((c) => c.split("=")[0]).sort()).toEqual([
      "__next_preview_data",
      "__prerender_bypass",
    ]);
    for (const c of cookies) expect(c).toMatch(/Max-Age=900/);
  });

  test("/api/preview with a wrong secret answers 401 and sets no cookie", async ({
    request,
  }) => {
    const res = await request.get(
      "/api/preview?secret=wrong&slug=/ort/location-complete-de&token=abc",
      { maxRedirects: 0 }
    );
    expect(res.status()).toBe(401);
    expect(
      res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie")
    ).toEqual([]);
  });
});
