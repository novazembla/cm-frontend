import { expect, test } from "../fixtures";
import { NEXT_ORIGIN } from "../fixtures/ports";
import { declineTracking } from "../shell/helpers";

// How the site picks its language: Next.js i18n routing sends a visitor of `/` to `/en` by the browser's language
// or by the NEXT_LOCALE cookie; English pages keep `/en` in their links.

test.describe("locale: the answer of /", { tag: ["@desktop"] }, () => {
  test("without a language preference, / is the German home page", async ({
    request,
  }) => {
    const res = await request.get("/", { maxRedirects: 0 });
    expect(res.status()).toBe(200);
  });

  test("Accept-Language: en redirects / to /en", async ({ request }) => {
    const res = await request.get("/", {
      maxRedirects: 0,
      headers: { "Accept-Language": "en" },
    });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toBe("/en");
  });

  test("the NEXT_LOCALE=en cookie redirects / to /en", async ({ request }) => {
    const res = await request.get("/", {
      maxRedirects: 0,
      headers: { Cookie: "NEXT_LOCALE=en" },
    });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toBe("/en");
  });

  test("the NEXT_LOCALE=de cookie wins over Accept-Language: en", async ({
    request,
  }) => {
    const res = await request.get("/", {
      maxRedirects: 0,
      headers: { Cookie: "NEXT_LOCALE=de", "Accept-Language": "en" },
    });
    expect(res.status()).toBe(200);
  });

  test("/en stays English whatever the browser's language is", async ({
    request,
  }) => {
    const res = await request.get("/en", {
      maxRedirects: 0,
      headers: { "Accept-Language": "de" },
    });
    expect(res.status()).toBe(200);
  });
});

test.describe("locale: links keep the language", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  /** The internal links (an address that starts with a slash) inside a region of the page. */
  const internalLinks = (
    page: import("@playwright/test").Page,
    region: string
  ) =>
    page
      .locator(`${region} a[href]`)
      .evaluateAll((as) =>
        as
          .map((a) => a.getAttribute("href") ?? "")
          .filter((h) => h.startsWith("/") || h.startsWith(location.origin))
      );

  for (const path of [
    "/en",
    "/en/tours",
    "/en/location/location-complete-en",
  ]) {
    test(`the footer links of ${path} stay in English`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("contentinfo")).toBeVisible();
      const links = await internalLinks(page, "[role=contentinfo]");
      expect(links.length).toBeGreaterThan(5);
      for (const href of links)
        expect(new URL(href, NEXT_ORIGIN).pathname, href).toMatch(
          /^\/en(\/|$)/
        );
    });
  }

  test("the cards of /en/tours link to English tour pages", async ({
    page,
  }) => {
    await page.goto("/en/tours");
    const cards = page.locator("main article a[href]");
    await expect(cards.first()).toBeVisible();
    const links = await cards.evaluateAll((as) =>
      as.map((a) => a.getAttribute("href") ?? "")
    );
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(href).toMatch(/^\/en\/tour\//);
  });

  test("the cards of the English home page link to English pages", async ({
    page,
  }) => {
    await page.goto("/en");
    const cards = page.locator("main article a[href]");
    await expect(cards.first()).toBeVisible();
    const links = await cards.evaluateAll((as) =>
      as.map((a) => a.getAttribute("href") ?? "")
    );
    expect(links.length).toBeGreaterThan(0);
    for (const href of links)
      expect(href).toMatch(/^\/en\/(location|event|tour)\//);
  });

  test("the German footer has no /en link (the control of the cases above)", async ({
    page,
  }) => {
    await page.goto("/touren");
    await expect(page.getByRole("contentinfo")).toBeVisible();
    const links = await internalLinks(page, "[role=contentinfo]");
    expect(links.length).toBeGreaterThan(5);
    for (const href of links)
      expect(new URL(href, NEXT_ORIGIN).pathname, href).not.toMatch(
        /^\/en(\/|$)/
      );
  });
});
