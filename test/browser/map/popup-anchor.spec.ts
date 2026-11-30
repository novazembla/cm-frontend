import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  REST_ZOOM,
  SAME_A,
  closeDrawerBelow992,
  declineTracking,
  focusPin,
  geoPin,
  hoverOn,
  isTouch,
  legCenter,
  legs,
  openMap,
  popupOf,
  spiderfy,
  type Pt,
} from "./helpers";
import { must } from "../../support/must";

// Where the popup stands on the map: its tip is on the pin it belongs to, lifted by the map's popup offset
// (`services/CultureMap.ts` POPUP_OFFSET_MOUSE and POPUP_OFFSET_TOUCH). Browser-only reason: the real map places the popup
// from the pin's screen point; the real style is checked once because the popup sits on the same canvas over its tiles.
// The popup's content box is measured (the tip itself is hidden by the app's styles): its bottom edge in the middle is the anchor.

const COMPLETE = "loc-81";
const MOUSE_OFFSET = { x: 0, y: -25 };
const TOUCH_OFFSET = { x: 53, y: 27 };
/** The popup is placed to whole pixels, and the pin's point is measured from the rendered tile. */
const TOLERANCE = 3;

/** The point the popup stands on: the middle of the bottom edge of its content (anchor "bottom"). */
async function tip(page: Page): Promise<Pt> {
  await expect(popupOf(page).locator(".title")).toBeVisible();
  await expect(popupOf(page)).toHaveClass(/maplibregl-popup-anchor-bottom/);
  // the popup fades in; its place does not change, but wait until it is in the DOM with its size
  const box = must(
    await popupOf(page).locator(".maplibregl-popup-content").boundingBox()
  );
  return { x: box.x + box.width / 2, y: box.y + box.height };
}

function expectAt(actual: Pt, pin: Pt, offset: Pt) {
  expect(
    Math.abs(actual.x - (pin.x + offset.x)),
    "the tip's distance from the pin, across"
  ).toBeLessThanOrEqual(TOLERANCE);
  expect(
    Math.abs(actual.y - (pin.y + offset.y)),
    "the tip's distance from the pin, up and down"
  ).toBeLessThanOrEqual(TOLERANCE);
}

for (const style of ["flat", "real"] as const) {
  test.describe(`popup anchor, ${style} style`, { tag: ["@desktop"] }, () => {
    test.use({ mapStyle: style });
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`PA-1 ${style}: the popup of a pin stands 25 px above it, in the middle`, async ({
      page,
      map,
    }) => {
      await openMap(page, map);
      const pin = await focusPin(page, map, COMPLETE, false);
      await hoverOn(page, pin);
      expectAt(await tip(page), pin, MOUSE_OFFSET);
    });
  });
}

test.describe("popup anchor with touch", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("PA-2 the popup of a pin is shifted by the touch offset (the finger covers the pin)", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const pin = await focusPin(page, map, COMPLETE, isTouch(info));
    await page.touchscreen.tap(pin.x, pin.y);
    expectAt(await tip(page), pin, TOUCH_OFFSET);
  });
});

test.describe("popup anchor on a spiderfy leg", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("PA-3 the popup of a leg stands 25 px above that leg's pin", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await spiderfy(page, map, false);
    await map.waitForMapReady();
    const pin = await legCenter(page, SAME_A);
    await hoverOn(page, pin);
    expectAt(await tip(page), pin, MOUSE_OFFSET);
  });
});

// FE-2911: the touch offset shifts the popup to the right of the pin, and the map's own flip to the other side is not enough near the edge
test.describe("popup stays inside the map with touch", {
  tag: ["@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  /** The popup's box and the map's box, read in one step once the map stands still. */
  async function boxes(page: Page) {
    await expect(popupOf(page).locator(".title")).toBeVisible();
    return page.evaluate(() => {
      const mapEl = document.querySelector(".maplibregl-map");
      const popupEl = document.querySelector(".maplibregl-popup-content");
      if (!mapEl || !popupEl)
        throw new Error("the map or the popup is missing");
      const map = mapEl.getBoundingClientRect();
      const popup = popupEl.getBoundingClientRect();
      return {
        map: {
          left: map.left,
          top: map.top,
          right: map.right,
          bottom: map.bottom,
        },
        popup: {
          left: popup.left,
          top: popup.top,
          right: popup.right,
          bottom: popup.bottom,
        },
      };
    });
  }

  function expectInside({ map, popup }: Awaited<ReturnType<typeof boxes>>) {
    expect(
      popup.left,
      "the popup's left edge against the map's"
    ).toBeGreaterThanOrEqual(map.left);
    expect(
      popup.right,
      "the popup's right edge against the map's"
    ).toBeLessThanOrEqual(map.right);
    expect(
      popup.top,
      "the popup's top edge against the map's"
    ).toBeGreaterThanOrEqual(map.top);
    expect(
      popup.bottom,
      "the popup's bottom edge against the map's"
    ).toBeLessThanOrEqual(map.bottom);
  }

  test("[BUG] FE-2911 PA-4 the popup of a spiderfy leg stays inside the map on a phone", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await spiderfy(page, map, true);
    await map.waitForMapReady();
    // The legs open where the map brought the cluster, where a leg's popup still fits. Pan the legs to the right edge,
    // the place where the touch offset pushes a popup out. The legs stand around the cluster in a fixed pattern: the
    // one that lies farthest right is the one to bring to the edge and to tap.
    await expect(legs(page)).toHaveCount(3);
    const ids = await legs(page).evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-id") ?? "")
    );
    const centers = await Promise.all(
      ids.map(async (id) => ({ id, ...(await legCenter(page, id)) }))
    );
    const rightmost = centers.reduce((a, b) => (b.x > a.x ? b : a));
    const width = must(page.viewportSize()).width;
    const [[west], [east]] = await map.bounds();
    await map.jumpTo(
      (await map.center()).lng -
        ((width - 15 - rightmost.x) / width) * (east - west),
      (await map.center()).lat,
      await map.zoom()
    );
    await map.waitForMapReady();
    await expect(legs(page)).toHaveCount(3);
    const leg = await legCenter(page, rightmost.id);
    await page.touchscreen.tap(leg.x, leg.y);
    expectInside(await boxes(page));
  });

  test("[BUG] FE-2911 PA-5 the popup of a pin 45 px from the right edge stays inside the map on a phone", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const [lng, lat] = geoPin(COMPLETE).geometry.coordinates;
    await map.jumpTo(lng, lat, REST_ZOOM);
    const at = await map.screenPoint(lng, lat);
    const width = must(page.viewportSize()).width;
    const [[west], [east]] = await map.bounds();
    await map.jumpTo(
      lng - ((width - 45 - at.x) / width) * (east - west),
      lat,
      REST_ZOOM
    );
    const pin = await map.screenPoint(lng, lat);
    await page.touchscreen.tap(pin.x, pin.y);
    expectInside(await boxes(page));
  });
});
