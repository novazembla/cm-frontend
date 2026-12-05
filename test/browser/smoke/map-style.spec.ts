import { MAP_ORIGIN, MOCK_ORIGIN } from "../fixtures/ports";
import { expect, test } from "../fixtures";

test.use({ scenario: "smoke" });

test.describe("map style", { tag: ["@mobile", "@desktop"] }, () => {
  test("the flat style is loaded, the geojson and the glyphs are requested, and no tile is", async ({
    page,
    map,
  }) => {
    const urls: string[] = [];
    page.on("request", (r) => urls.push(r.url()));
    const glyphs = page.waitForRequest(
      (r) =>
        r.url().startsWith(`${MAP_ORIGIN}/fonts/`) && r.url().endsWith(".pbf")
    );

    await page.goto("/karte");
    await map.waitForCanvas();
    await glyphs; // the cluster count label: the two close points form a cluster

    expect(urls).toContain(`${MOCK_ORIGIN}/map-style.json`);
    expect(urls).toContain(`${MOCK_ORIGIN}/geojson`);
    expect(urls.filter((u) => u.startsWith(`${MAP_ORIGIN}/berlin/`))).toEqual(
      []
    );
    expect(urls.filter((u) => u.startsWith(`${MAP_ORIGIN}/sprites/`))).toEqual(
      []
    );
  });
});
