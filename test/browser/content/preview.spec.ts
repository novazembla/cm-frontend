import { PINNED_NOW, expect, test } from "../fixtures";
import {
  sealPreviewTicket,
  TEST_PREVIEW_ORIGIN,
} from "../../support/previewTicket";

// The preview route through the real Next.js server: the cookies are set by `res.setPreviewData`, which Next.js itself
// signs. The handler's own cases are in jsdom (test/server-routes/preview.test.ts). The tickets are sealed with
// PREVIEW_KEY and the posts' Origin is PREVIEW_ORIGIN of playwright.config.ts; the server's clock is pinned, so a ticket's `exp` counts from the pin.
const PIN = Math.floor(Date.parse(PINNED_NOW) / 1000);
const ticket = (path: string) =>
  sealPreviewTicket({ token: "abc", path, exp: PIN + 3600 });

test.describe("preview mode", { tag: ["@desktop"] }, () => {
  test("POST /api/preview with a ticket sets the preview cookies and answers 303 to the page asked for", async ({
    request,
  }) => {
    const res = await request.post("/api/preview", {
      headers: { origin: TEST_PREVIEW_ORIGIN },
      form: { ticket: ticket("/ort/location-complete-de") },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(303);
    expect(res.headers().location).toBe("/ort/location-complete-de");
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

  test("POST /api/preview with a ticket that is not a ticket answers 401 and sets no cookie", async ({
    request,
  }) => {
    const res = await request.post("/api/preview", {
      headers: { origin: TEST_PREVIEW_ORIGIN },
      form: { ticket: "v1.not-a-ticket" },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(401);
    expect(
      res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie")
    ).toEqual([]);
  });

  test("POST /api/preview with an expired ticket answers 401 and sets no cookie", async ({
    request,
  }) => {
    const res = await request.post("/api/preview", {
      headers: { origin: TEST_PREVIEW_ORIGIN },
      form: {
        ticket: sealPreviewTicket({ path: "/", exp: PIN - 1 }),
      },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(401);
    expect(
      res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie")
    ).toEqual([]);
  });

  for (const [name, headers] of [
    ["a foreign origin", { origin: "https://evil.example" }],
    ["no origin", {}],
  ] as const) {
    test(`POST /api/preview with a good ticket from ${name} answers 403 and sets no cookie`, async ({
      request,
    }) => {
      const res = await request.post("/api/preview", {
        headers,
        form: { ticket: ticket("/ort/location-complete-de") },
        maxRedirects: 0,
      });
      expect(res.status()).toBe(403);
      expect(
        res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie")
      ).toEqual([]);
    });
  }

  test("GET /api/preview answers 405 with Allow: POST", async ({ request }) => {
    const res = await request.get("/api/preview", { maxRedirects: 0 });
    expect(res.status()).toBe(405);
    expect(res.headers().allow).toBe("POST");
  });
});
