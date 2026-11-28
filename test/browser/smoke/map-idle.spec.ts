import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { POINT_LAYER } from "../fixtures/map";
import { must } from "../../support/must";

test.use({ scenario: "smoke" });

/** How often the map has gone idle; the probe is read in the page, so a missing probe throws there. */
const idleCount = (page: Page) =>
  page.evaluate(() => {
    const probe = window.cmMapProbe;
    if (!probe) throw new Error("the map probe is missing");
    return probe.idleCount;
  });

test.describe("map probe", { tag: ["@mobile", "@desktop"] }, () => {
  test("the map reaches idle, and the probe answers about zoom, position and layers", async ({
    page,
    map,
  }) => {
    await page.goto("/karte");
    await map.waitForCanvas();
    await map.waitForIdle();
    await map.waitForMapReady();

    // Page overlays cover the middle of the map, so the offset is checked at the corners of the view:
    // the north-west and south-east corners of the bounds are the canvas's own corners on the page.
    const box = must(
      await page.locator(".maplibregl-canvas").first().boundingBox()
    );
    const [[w, s], [e, n]] = await map.bounds();
    expect(w).toBeLessThan(e);
    expect(s).toBeLessThan(n);
    const nw = await map.screenPoint(w, n);
    const se = await map.screenPoint(e, s);
    expect(nw.x).toBeCloseTo(box.x, 0);
    expect(nw.y).toBeCloseTo(box.y, 0);
    expect(se.x).toBeCloseTo(box.x + box.width, 0);
    expect(se.y).toBeCloseTo(box.y + box.height, 0);

    const c = await map.center();
    const mid = await map.screenPoint(c.lng, c.lat);
    // the app pads the camera, so the centre is not the middle of the canvas, but it is on it
    expect(mid.x).toBeGreaterThanOrEqual(box.x);
    expect(mid.x).toBeLessThanOrEqual(box.x + box.width);
    expect(mid.y).toBeGreaterThanOrEqual(box.y);
    expect(mid.y).toBeLessThanOrEqual(box.y + box.height);

    expect(await map.hasLayer(POINT_LAYER)).toBe(true);
    expect(await map.hasLayer("no-such-layer")).toBe(false);
    expect(await map.renderedFeatures("no-such-layer")).toEqual([]);
  });
});

test.describe("map probe, mouse", { tag: ["@desktop"] }, () => {
  // The smoke map starts at its highest allowed zoom, so the input zooms out. Page overlays can cover
  // parts of the map, so the input goes to a point where the canvas itself is the topmost element. On
  // the mobile bands a filter panel covers the whole map and a pinch cannot be sent: they only run the test above.
  test("a mouse wheel zoom moves the map and the probe reports the next idle", async ({
    page,
    map,
  }) => {
    await page.goto("/karte");
    await map.waitForCanvas();
    await map.waitForMapReady();

    // the tracking question covers the map until it is answered
    await page.getByRole("button", { name: "Nein, danke" }).click();

    const zoomBefore = await map.zoom();
    const countBefore = await idleCount(page);
    const free = await page.evaluate(() => {
      for (let y = 40; y < innerHeight; y += 40) {
        for (let x = 40; x < innerWidth; x += 40) {
          if (document.elementFromPoint(x, y)?.matches(".maplibregl-canvas"))
            return { x, y };
        }
      }
      return null;
    });
    expect(free).not.toBeNull();

    await map.afterMove(async () => {
      await page.mouse.move(must(free).x, must(free).y);
      await page.mouse.wheel(0, 400);
    });

    expect(await map.zoom()).toBeLessThan(zoomBefore);
    expect(await idleCount(page)).toBeGreaterThan(countBefore);
  });
});
