import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  REST_ZOOM,
  SAME_A,
  SAME_B,
  SAME_NEXT,
  SPIDER_PLACE,
  bringIntoView,
  closeDrawerBelow992,
  declineTracking,
  emptySpot,
  frames,
  freePlaced,
  geoPin,
  isTouch,
  legs,
  openMap,
  pinch,
  press,
  spiderWorld,
  type Pt,
} from "./helpers";
import { must } from "../../support/must";

// ZC the map stops at zoom 18, whatever the gesture, and the groups of places end there. Browser-only: gestures (wheel, pinch,
// double click, the zoom buttons) on the real map, and the groups it draws while it zooms. Mouse and touch are different code
// (primary input), so each case runs at both bands where the gesture differs.

const SAME_IDS = [SAME_A, SAME_B, SAME_NEXT];

/** Records the zoom on every frame until `stopZoom`: a bounce that is over before the next idle still shows. */
async function recordZoom(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __zooms: number[]; __zoomRun: boolean };
    w.__zooms = [];
    w.__zoomRun = true;
    const probe = window.cmMapProbe;
    if (!probe) throw new Error("the map probe is missing");
    const tick = () => {
      if (!w.__zoomRun) return;
      w.__zooms.push(probe.zoom());
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
const stopZoom = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __zooms: number[]; __zoomRun: boolean };
    w.__zoomRun = false;
    return w.__zooms;
  });

/** One zoom-in step at `at`: two fingers apart on touch, the wheel otherwise. It does not wait: at the limit it makes no move. */
async function zoomStep(page: Page, at: Pt, touch: boolean) {
  if (touch) await pinch(page, at, 60, 220);
  else {
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, -600);
  }
}

test.describe("zoom cap", { tag: ["@desktop", "@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("ZC-1 zooming in as far as the gesture goes ends at exactly 18 and stays there, with no bounce", async ({
    page,
    map,
  }, info) => {
    const touch = isTouch(info);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await emptySpot(page, map);
    await recordZoom(page);
    for (let i = 0; i < 20 && (await map.zoom()) < REST_ZOOM - 1e-6; i++)
      await map.afterMove(() => zoomStep(page, at, touch));
    // steps at the limit make no move and so no idle: a bounded number of frames is what there is to wait for
    for (let i = 0; i < 3; i++) {
      await zoomStep(page, at, touch);
      await frames(page, 20);
    }
    const zooms = await stopZoom(page);
    expect(await map.zoom()).toBeCloseTo(REST_ZOOM, 9);
    expect(
      Math.max(...zooms),
      "the highest zoom the map had on any frame"
    ).toBeLessThanOrEqual(REST_ZOOM + 1e-9);
  });

  test("ZC-2 zooming in past 18, the group of the three places within metres never splits", async ({
    page,
    map,
  }, info) => {
    const touch = isTouch(info);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const target = geoPin(SAME_A).geometry.coordinates;
    const at = await bringIntoView(page, map, target, touch, 17);

    // every frame of the gesture: the places that are drawn on their own, and the groups drawn at the place, with their counts
    await page.evaluate(
      ({ ids, where }) => {
        const w = window as unknown as {
          __frames: { zoom: number; singles: string[]; counts: number[] }[];
          __run: boolean;
        };
        w.__frames = [];
        w.__run = true;
        const near = (c?: [number, number]) =>
          !!c &&
          Math.abs(c[0] - where[0]) < 1e-4 &&
          Math.abs(c[1] - where[1]) < 1e-4;
        const probe = window.cmMapProbe;
        if (!probe) throw new Error("the map probe is missing");
        const tick = () => {
          if (!w.__run) return;
          w.__frames.push({
            zoom: probe.zoom(),
            singles: probe
              .renderedFeatures("clustered-locations")
              .map((f) => String(f.properties.id))
              .filter((id) => ids.includes(id)),
            counts: probe
              .renderedFeatures("clusters")
              .filter((f) => near(f.coordinates))
              .map((f) => Number(f.properties.point_count)),
          });
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { ids: SAME_IDS, where: target }
    );
    for (let i = 0; i < 8; i++) {
      await zoomStep(page, at, touch);
      await frames(page, 6);
    }
    await frames(page, 90); // the gesture's last ease, and a bounce that would follow it
    const seen = await page.evaluate(() => {
      const w = window as unknown as {
        __frames: { zoom: number; singles: string[]; counts: number[] }[];
        __run: boolean;
      };
      w.__run = false;
      return w.__frames;
    });

    expect(
      Math.max(...seen.map((f) => f.zoom)),
      "the gesture reached the deepest zoom"
    ).toBeGreaterThanOrEqual(REST_ZOOM - 1e-6);
    const split = seen.filter(
      (f) => f.singles.length > 0 || f.counts.some((n) => n !== 3)
    );
    expect(
      split.map((f) => ({
        zoom: Math.round(f.zoom * 100) / 100,
        singles: f.singles,
        counts: f.counts,
      })),
      "frames in which the group was split"
    ).toEqual([]);
    expect(
      seen.some((f) => f.counts.includes(3)),
      "the group of three was drawn"
    ).toBe(true);
  });

  test("ZC-3 the + button and a double click or tap stop at 18", async ({
    page,
    map,
  }, info) => {
    const touch = isTouch(info);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const plus = page
      .getByRole("navigation", {
        name: "Schnellsuche und Kartennavigation (wenn sichtbar)",
        includeHidden: true,
      })
      .getByRole("button", { name: "Karte vergrößern", includeHidden: true });
    const here = await map.center();

    // half a level short of the limit: one step of the button would go past it
    await map.jumpTo(here.lng, here.lat, REST_ZOOM - 0.5);
    await map.afterMove(() => plus.click());
    expect(await map.zoom(), "after the + button").toBeCloseTo(REST_ZOOM, 6);
    await plus.click();
    await frames(page, 90); // the button's ease takes a second
    expect(await map.zoom(), "after the + button at the limit").toBeCloseTo(
      REST_ZOOM,
      6
    );

    await map.jumpTo(here.lng, here.lat, REST_ZOOM - 0.5);
    const double = async (p: Pt) => {
      if (touch) {
        await page.touchscreen.tap(p.x, p.y);
        await page.touchscreen.tap(p.x, p.y);
      } else await page.mouse.dblclick(p.x, p.y);
    };
    await map.afterMove(async () => double(await emptySpot(page, map)));
    expect(await map.zoom(), "after a double click").toBeCloseTo(REST_ZOOM, 6);
    await double(await emptySpot(page, map));
    await frames(page, 90);
    expect(await map.zoom(), "after a double click at the limit").toBeCloseTo(
      REST_ZOOM,
      6
    );
  });

  // The group of twelve places at one address never splits. A click on it opens its legs where the map is; the map does not zoom in.
  // (A click on a group that does split zooms in to where it splits: M5-1 in markers.spec.ts.)
  test("ZC-4 a click at zoom 15 on a group that never splits opens its legs without changing the zoom", async ({
    page,
    map,
    mock,
  }, info) => {
    const touch = isTouch(info);
    await spiderWorld(mock);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await bringIntoView(page, map, SPIDER_PLACE, touch, 15);
    const group = (await freePlaced(page, map, "clusters")).filter(
      (c) =>
        Math.abs(must(c.feature.coordinates)[0] - SPIDER_PLACE[0]) < 1e-4 &&
        Math.abs(must(c.feature.coordinates)[1] - SPIDER_PLACE[1]) < 1e-4
    );
    expect(group.length, "the group of the twelve places").toBe(1);
    expect(group[0].feature.properties.point_count).toBe(12);
    await expect(legs(page)).toHaveCount(0);

    await press(page, group[0].at, touch);
    await expect(legs(page)).toHaveCount(12);
    await map.waitForMapReady();
    expect(await map.zoom()).toBeCloseTo(15, 6);
  });
});
