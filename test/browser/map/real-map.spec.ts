import { expect, test } from "../fixtures";
import { MAP_ORIGIN, MOCK_ORIGIN } from "../fixtures/ports";
import { closeDrawerBelow992, declineTracking, openMap } from "./helpers";

// The real style: style, tiles and glyphs come from the cm-map container, /geojson from the mock.
// The only map spec that checks tile rendering; every other one runs on the flat style.

type StyleLayer = {
  id: string;
  type: string;
  source?: string;
  "source-layer"?: string;
};

// Browser-only: the real map (style, tiles, glyphs). Nothing here depends on the band, so it runs at desktop.
test.describe("real map", { tag: ["@desktop"] }, () => {
  test.use({ mapStyle: "real" });
  test.beforeEach(async ({ context }) => declineTracking(context));

  /** The tile zoom levels the page asked for, with the status of each answer. */
  function watchTiles(page: import("@playwright/test").Page) {
    const seen: { z: number; status: number }[] = [];
    page.on("response", (r) => {
      const m = /\/berlin\/(\d+)\/\d+\/\d+\.pbf$/.exec(r.url());
      if (m && r.url().startsWith(MAP_ORIGIN))
        seen.push({ z: Number(m[1]), status: r.status() });
    });
    return seen;
  }

  test("R-1 tiles are requested for the zoom the map shows, and again after zooming in", async ({
    page,
    map,
    request,
  }, info) => {
    const tiles = watchTiles(page);
    await openMap(page, map);
    const meta = await (
      await request.get(`${MAP_ORIGIN}/berlin/metadata.json`)
    ).json();
    const top = Number(meta.maxzoom ?? 22);

    const z0 = Math.min(Math.floor(await map.zoom()), top);
    await expect
      .poll(() => tiles.some((t) => t.z === z0 && t.status === 200), {
        message: `a tile at zoom ${z0}`,
      })
      .toBe(true);

    await closeDrawerBelow992(page, info);
    await map.afterMove(() =>
      page
        .getByRole("button", { name: "Karte vergrößern", includeHidden: true })
        .click()
    );
    const z1 = Math.min(Math.floor(await map.zoom()), top);
    expect(z1).toBeGreaterThan(z0);
    await expect
      .poll(() => tiles.some((t) => t.z === z1 && t.status === 200), {
        message: `a tile at zoom ${z1}`,
      })
      .toBe(true);
  });

  test("R-2 the base map is drawn: layers of the style hold features in view", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const style = (await page.evaluate(
      async (url) => (await fetch(url)).json(),
      `${MOCK_ORIGIN}/map-style.json`
    )) as { layers: StyleLayer[] };
    const base = style.layers.filter(
      (l) => (l.type === "fill" || l.type === "line") && l["source-layer"]
    );
    expect(base.length, "fill and line layers in the style").toBeGreaterThan(0);

    await expect
      .poll(
        async () => {
          let drawn = 0;
          for (const l of base)
            drawn += (await map.renderedFeatures(l.id)).length;
          return drawn;
        },
        { message: "features of the style's fill and line layers in view" }
      )
      .toBeGreaterThan(0);
  });

  test("R-3 the app's points are drawn over the base map", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    expect(
      (await map.uniqueFeatures("clusters")).length +
        (await map.uniqueFeatures("clustered-locations")).length
    ).toBeGreaterThan(0);
  });

  test("R-4 no tile, glyph, sprite or style request fails while the map loads and zooms", async ({
    page,
    map,
    pageConsole,
  }, info) => {
    const failed: string[] = [];
    page.on("requestfailed", (r) =>
      failed.push(`${r.url()} ${r.failure()?.errorText}`)
    );
    page.on("response", (r) => {
      if (
        (r.url().startsWith(MAP_ORIGIN) ||
          r.url().startsWith(`${MOCK_ORIGIN}/map-style`)) &&
        r.status() >= 400
      )
        failed.push(`${r.url()} ${r.status()}`);
    });
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await map.afterMove(() =>
      page
        .getByRole("button", { name: "Karte vergrößern", includeHidden: true })
        .click()
    );
    expect(failed).toEqual([]);
    expect(
      pageConsole
        .messages()
        .filter(
          (m) =>
            m.type !== "warning" && /tile|glyph|sprite|style|pbf/i.test(m.text)
        )
    ).toEqual([]);
  });
});
