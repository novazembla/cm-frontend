import { expect, test } from "../fixtures";
import { NEXT_ORIGIN, declineTracking, embedSrc, iframeCode } from "./helpers";

// X1 the search creator, with what only a browser shows: the preview is a real iframe that loads the embedded map of
// this same site (the code's address is the site's own address), and Copy goes through the real clipboard, which the
// context may read and write here. What the options do to the code is proven in jsdom (test/embed/search-creator.test.tsx,
// embed-code.test.tsx); the English code (it points at the German embed page, as embeds are German only) and the location search are proven there too.

const COPY = "HTML kopieren";
const PREVIEW = "Vorschau";
const CODE = "Embedcode";

const readClipboard = (page: import("@playwright/test").Page) =>
  page.evaluate(() => navigator.clipboard.readText());

test.describe("embed creators", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => {
    await declineTracking(context);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  });

  test("X1-1 the search creator starts with the whole map: code, preview and copy", async ({
    page,
  }) => {
    await page.goto("/embed/create/search");
    await expect(page.getByText(PREVIEW, { exact: true })).toBeVisible();
    await expect(page.getByText(CODE, { exact: true })).toBeVisible();
    const src = await embedSrc(page);
    expect(src).toBe(`${NEXT_ORIGIN}/embed/search/`);
    // the frame shows the embedded map
    await expect(
      page.frameLocator("iframe").locator(".maplibregl-canvas").first()
    ).toBeVisible();

    await page.getByRole("button", { name: COPY, exact: true }).click();
    await expect.poll(() => readClipboard(page)).toBe(iframeCode(src));
  });
});
