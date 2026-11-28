import { MAP_ORIGIN } from "../fixtures/ports";
import { expect, test } from "../fixtures";

test.use({ scenario: "smoke" });

test.describe("real map", { tag: ["@mobile", "@desktop"] }, () => {
  test.use({ mapStyle: "real" });

  test("the real style loads style, tiles and glyphs from the map container", async ({
    page,
    map,
  }) => {
    const failed: string[] = [];
    page.on("requestfailed", (r) =>
      failed.push(`${r.url()} ${r.failure()?.errorText}`)
    );

    const metadata = page.waitForResponse(`${MAP_ORIGIN}/berlin/metadata.json`);
    const tile = page.waitForResponse(
      (r) => /\/berlin\/\d+\/\d+\/\d+\.pbf$/.test(r.url()) && r.status() === 200
    );
    const glyph = page.waitForResponse(
      (r) => r.url().startsWith(`${MAP_ORIGIN}/fonts/`) && r.ok()
    );
    const sprite = page.waitForResponse(
      (r) => r.url().startsWith(`${MAP_ORIGIN}/sprites/berlin`) && r.ok()
    );

    await page.goto("/karte");
    await map.waitForCanvas();

    expect((await metadata).status()).toBe(200);
    expect((await tile).status()).toBe(200);
    expect((await glyph).ok()).toBe(true);
    expect((await sprite).ok()).toBe(true);
    expect(failed).toEqual([]);
  });
});
