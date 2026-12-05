import { expect, test } from "../fixtures";
import {
  LIMITS,
  REST_ZOOM,
  closeDrawerBelow992,
  declineTracking,
  dragBy,
  emptySpot,
  freePlaced,
  frames,
  freeSpot,
  isTouch,
  lngLatAt,
  openMap,
  pinch,
  placed,
} from "./helpers";
import { must } from "../../support/must";

// M6 map gestures with real input; every check goes through the probe and waits for the next idle.
// Browser-only: gestures on the real map. Mouse and touch are different code (primary input), so each runs at its own band: desktop and phone.

const near = (a: number, b: number, px = 3) =>
  expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(px);

test.describe("mouse zoom", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M6-3 a wheel step zooms in, and the point under the cursor stays under it", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const at = await emptySpot(page, map);
    const under = await lngLatAt(page, map, at);
    const z0 = await map.zoom();

    await map.afterMove(async () => {
      await page.mouse.move(at.x, at.y);
      await page.mouse.wheel(0, -300);
    });

    expect(await map.zoom()).toBeGreaterThan(z0);
    const now = await map.screenPoint(under[0], under[1]);
    near(now.x, at.x);
    near(now.y, at.y);
  });

  test("M6-4 a double click zooms in by one level around the click", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const at = await emptySpot(page, map);
    const under = await lngLatAt(page, map, at);
    const z0 = await map.zoom();

    await map.afterMove(() => page.mouse.dblclick(at.x, at.y));

    expect(await map.zoom()).toBeCloseTo(z0 + 1, 1);
    const now = await map.screenPoint(under[0], under[1]);
    near(now.x, at.x);
    near(now.y, at.y);
  });

  test("M6-9 zooming in as far as the wheel goes, the map comes to rest at 18", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const at = await emptySpot(page, map);
    // steps up to the deepest zoom: the last one is cut off at 18, which the map does not leave
    for (let i = 0; i < 12 && (await map.zoom()) < REST_ZOOM - 1e-6; i++) {
      await map.afterMove(async () => {
        await page.mouse.move(at.x, at.y);
        await page.mouse.wheel(0, -600);
      });
    }
    // a step at the limit makes no move, so there is no idle to wait for
    await page.mouse.wheel(0, -600);
    await frames(page);
    expect(await map.zoom()).toBeCloseTo(REST_ZOOM, 6);
  });
});

test.describe("touch zoom", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M6-5 spreading two fingers zooms in, pinching them together zooms out", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await emptySpot(page, map);
    const z0 = await map.zoom();

    await map.afterMove(() => pinch(page, at, 60, 200));
    const z1 = await map.zoom();
    expect(z1).toBeGreaterThan(z0 + 0.5);

    await map.afterMove(() => pinch(page, at, 200, 60));
    expect(await map.zoom()).toBeLessThan(z1 - 0.5);
  });

  test("M6-6 a double tap zooms in by one level around the tap", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await emptySpot(page, map);
    const z0 = await map.zoom();

    await map.afterMove(async () => {
      await page.touchscreen.tap(at.x, at.y);
      await page.touchscreen.tap(at.x, at.y);
    });
    expect(await map.zoom()).toBeGreaterThan(z0 + 0.5);
  });
});

test.describe("pan", { tag: ["@mobile", "@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M6-7 dragging moves the map with the finger or the mouse, the way it is dragged", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const touch = isTouch(info);
    const anchor =
      (await freePlaced(page, map, "clusters"))[0] ??
      (await placed(map, "clusters"))[0];
    expect(anchor, "a cluster on screen").toBeDefined();
    const [lng, lat] = must(anchor.feature.coordinates);
    const start = await freeSpot(page);
    const before = await map.screenPoint(lng, lat);
    const c0 = await map.center();

    await map.afterMove(() => dragBy(page, start, { x: -110, y: 70 }, touch));

    const after = await map.screenPoint(lng, lat);
    expect(
      after.x - before.x,
      "moved with the drag, horizontally"
    ).toBeLessThan(-80);
    expect(
      after.y - before.y,
      "moved with the drag, vertically"
    ).toBeGreaterThan(40);
    const c1 = await map.center();
    expect(c1.lng, "the centre went east").toBeGreaterThan(c0.lng);
    expect(c1.lat, "the centre went north").toBeGreaterThan(c0.lat); // the content went down
  });
});

test.describe("limits", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M6-8 zoomed out, the map cannot be dragged out of its limits in any direction", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const touch = isTouch(info);
    // as far out as the map goes (`minZoom` of config/index.ts), where the limits are a few screens wide
    const here = await map.center();
    await map.jumpTo(here.lng, here.lat, 10);
    for (const [dx, dy] of [
      [260, 0],
      [-260, 0],
      [0, 260],
      [0, -260],
    ]) {
      for (let i = 0; i < 6; i++) {
        // the drag starts so that it ends in the middle of the screen, never off it (the drawer is closed on this band)
        const view = await page.evaluate(() => ({
          w: innerWidth,
          h: innerHeight,
        }));
        const start = { x: view.w / 2 - dx / 2, y: view.h / 2 - dy / 2 };
        await map.afterMove(() => dragBy(page, start, { x: dx, y: dy }, touch));
      }
      const [[w, s], [e, n]] = await map.bounds();
      expect(w, "west edge").toBeGreaterThanOrEqual(LIMITS.west - 1e-6);
      expect(e, "east edge").toBeLessThanOrEqual(LIMITS.east + 1e-6);
      expect(s, "south edge").toBeGreaterThanOrEqual(LIMITS.south - 1e-6);
      expect(n, "north edge").toBeLessThanOrEqual(LIMITS.north + 1e-6);
    }
  });
});
