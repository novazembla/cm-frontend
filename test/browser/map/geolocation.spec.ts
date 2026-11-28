import { expect, test } from "../fixtures";
import { closeDrawerBelow992, declineTracking, openMap } from "./helpers";
import { must } from "../../support/must";

// M7 the location button (touch phones only). Positions come from Playwright's geolocation emulation.
// Browser-only: the geolocation API and permission, the real map. Phones (below 720 px, touch) are the one band with the button;
// its absence on the other side of the switch is checked by M1-2 in controls.spec.ts.

const INSIDE = { longitude: 13.4979, latitude: 52.5117 }; // Lichtenberg, the middle of the map's area
const NEARBY = { longitude: 13.5012, latitude: 52.5131 };
const OUTSIDE = { longitude: 2.3522, latitude: 48.8566 }; // Paris: outside the map's limits

const locate = (page: import("@playwright/test").Page) =>
  page.getByRole("button", {
    name: "Mein Standort anzeigen",
    includeHidden: true,
  });
/** Counts how often the page's position watch is answered (a position or an error), so a test waits for the answer. */
const countAnswers = (page: import("@playwright/test").Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __geoAnswers: number };
    w.__geoAnswers = 0;
    const watch = navigator.geolocation.watchPosition.bind(
      navigator.geolocation
    );
    navigator.geolocation.watchPosition = (ok, fail, options) =>
      watch(
        (p) => {
          w.__geoAnswers++;
          ok(p);
        },
        (e) => {
          w.__geoAnswers++;
          fail?.(e);
        },
        options
      );
  });
const answered = (page: import("@playwright/test").Page) =>
  expect
    .poll(
      () =>
        page.evaluate(
          () => (window as unknown as { __geoAnswers: number }).__geoAnswers
        ),
      { message: "the position watch was answered" }
    )
    .toBeGreaterThanOrEqual(1);
const dot = (page: import("@playwright/test").Page) =>
  page.locator(".userlocation");

test.describe("location button", { tag: ["@mobile"] }, () => {
  test.use({ geolocation: INSIDE, permissions: ["geolocation"] });
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M7-1 a position inside the area is shown as a dot on the map, and the map pans to it", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await map.afterMove(() => locate(page).click());
    await expect(dot(page)).toHaveCount(1);
    const at = await map.screenPoint(INSIDE.longitude, INSIDE.latitude);
    const box = must(await dot(page).boundingBox());
    expect(Math.abs(box.x + box.width / 2 - at.x)).toBeLessThanOrEqual(4);
    expect(Math.abs(box.y + box.height / 2 - at.y)).toBeLessThanOrEqual(4);
    // the dot itself lies on the canvas, so "free" here means: inside the viewport and under nothing but the dot
    const onMap = await page.evaluate(
      ([x, y]) =>
        x >= 20 &&
        y >= 20 &&
        x <= innerWidth - 20 &&
        y <= innerHeight - 20 &&
        !!document
          .elementFromPoint(x, y)
          ?.matches(".maplibregl-canvas, .userlocation, .userlocation *"),
      [at.x, at.y] as const
    );
    expect(onMap, "the position is on the visible map").toBe(true);
  });

  test("M7-2 switching it off removes the dot", async ({ page, map }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await map.afterMove(() => locate(page).click());
    await expect(dot(page)).toHaveCount(1);
    await locate(page).click();
    await expect(dot(page)).toHaveCount(0);
  });

  // M7-3 (off and on again at the same position) is pinned in jsdom: test/map/map-services.test.ts, FE-902

  // the update callback keeps the "first position" flag it saw when the watch started
  test("M7-4 a later position moves the dot but does not pull the map back to the visitor", async ({
    page,
    map,
    context,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await map.afterMove(() => locate(page).click());
    await expect(dot(page)).toHaveCount(1);

    // the visitor moves the map away from their position
    const here = await map.center();
    await map.jumpTo(here.lng - 0.004, here.lat + 0.002, await map.zoom());
    const away = await map.center();
    const first = must(await dot(page).boundingBox());

    await context.setGeolocation(NEARBY);
    await expect
      .poll(async () => (await dot(page).boundingBox())?.x)
      .not.toBe(first.x); // the dot is drawn at the new position
    await map.waitForMapReady();
    const now = await map.center();
    expect(now.lng).toBeCloseTo(away.lng, 6);
    expect(now.lat).toBeCloseTo(away.lat, 6);
  });

  test("M7-5 a position outside the area draws no dot and does not move the map", async ({
    page,
    map,
    context,
  }, info) => {
    await context.setGeolocation(OUTSIDE);
    await countAnswers(page);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const before = await map.center();
    await locate(page).click();
    await answered(page);
    // the button's own state is not visible to a test, so the map is given the chance to move (it must not)
    await map.waitForMapReady();
    await expect(dot(page)).toHaveCount(0);
    const after = await map.center();
    expect(after.lng).toBeCloseTo(before.lng, 6);
    expect(after.lat).toBeCloseTo(before.lat, 6);
  });
});

test.describe("location button without permission", {
  tag: ["@mobile"],
}, () => {
  test.use({ geolocation: INSIDE, permissions: [] });
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M7-6 when the browser refuses the position, there is no dot and the map stays usable", async ({
    page,
    map,
  }, info) => {
    await countAnswers(page);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await locate(page).click();
    await answered(page);
    await expect(dot(page)).toHaveCount(0);
    const z = await map.zoom();
    await map.afterMove(() =>
      page
        .getByRole("button", { name: "Karte vergrößern", includeHidden: true })
        .click()
    );
    expect(await map.zoom()).toBeGreaterThan(z);
  });
});
