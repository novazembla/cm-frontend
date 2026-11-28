import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import {
  POINT_LAYER,
  WHERE_TOI_3,
  bringIntoView,
  geoPin,
  holdMapData,
  isTouch,
  recordedEventPinIds,
  recordedIds,
  releaseMapData,
} from "../map/helpers";
import { featureId, tourStops } from "../content/helpers";
import {
  NEXT_ORIGIN,
  clickPin,
  countPlaceNavigations,
  declineTracking,
  openPinInNewTab,
} from "./helpers";
import { must } from "../../support/must";

// X2 the embedded map pages (LayoutLight): the real map, and a click on a place opens the site in a new tab. The tabs
// go to this site (loopback), so the address is read, and only the address. What the filter segment asks the API for
// is proven in jsdom (test/embed/embedded-map.test.tsx); so is the address of the new tab in English (without /en, as embeds are German only;
// test/embed/map-point-navigate.test.ts). Browser-only reasons: the real map, new tabs, touch against mouse.

const FILTER = "toi=3"; // nine recorded places
const COMPLETE = "loc-81"; // "Location: complete", whose page is recorded
const TOUR = "tour-complete-de";
const LOGO = { de: /KULTURKARTE/, en: /CULTURE MAP/ };

/**
 * Opens the embedded tour with the map's own data held until the page has set its tour, then released (the order of a cold
 * load, as in X4-1 and X3-3). In the other order the layer of all places lies under the stops and a click on a stop can hit
 * a place; the camera can also follow the places. Returns once the canvas is there and the data has been let through.
 */
async function openTourMapLate(
  page: Page,
  map: MapHelper,
  mock: MockApi,
  path: string
) {
  const held = await holdMapData(mock);
  await page.goto(path);
  await map.waitForCanvas();
  await releaseMapData(mock, held);
}

test.describe("embedded map page", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  // German once for the map; English once for the route pair (the logo and the address of the site it opens)
  for (const [lang, prefix] of [
    ["de", ""],
    ["en", "/en"],
  ] as const) {
    test(`X2-1 ${lang}: the map with a filter draws the filtered places, with a logo and no site frame`, async ({
      page,
      map,
    }) => {
      await page.goto(`${prefix}/embed/search/${FILTER}`);
      await map.waitForCanvas();
      await map.waitForMapReady();
      // only places of the filter are drawn, not every place of the map
      const allowed = recordedIds(WHERE_TOI_3)
        .map((id) => `loc-${id}`)
        .concat(recordedEventPinIds());
      await expect
        .poll(async () => (await map.uniqueFeatures(POINT_LAYER)).length)
        .toBeGreaterThan(0);
      const drawn = (await map.uniqueFeatures(POINT_LAYER)).map((f) =>
        String(f.properties.id)
      );
      expect(drawn.filter((id) => !allowed.includes(id))).toEqual([]);

      // LayoutLight: no header, no footer, no menu; the logo opens the site in a new tab
      await expect(page.getByRole("banner")).toHaveCount(0);
      await expect(page.getByRole("contentinfo")).toHaveCount(0);
      const logo = page.getByRole("link", { name: LOGO[lang] });
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute("target", "_blank");
      await expect(logo).toHaveAttribute(
        "href",
        `${NEXT_ORIGIN}${prefix === "" ? "/" : prefix}`
      );
    });
  }

  // Every place of the filter lies on the screen (the map fits the filtered places into the view).
  test("the embedded map shows every filtered place", async ({ page, map }) => {
    await page.goto(`/embed/search/${FILTER}`);
    await map.waitForCanvas();
    await map.waitForMapReady();
    const view = must(page.viewportSize());
    const outside: string[] = [];
    for (const id of recordedIds(WHERE_TOI_3).map((n) => `loc-${n}`)) {
      const [lng, lat] = geoPin(id).geometry.coordinates;
      const at = await map.screenPoint(lng, lat);
      if (at.x < 0 || at.y < 0 || at.x > view.width || at.y > view.height)
        outside.push(id);
    }
    expect(outside, "places outside the screen").toEqual([]);
  });

  test("the embedded tour shows every stop", async ({ page, map, mock }) => {
    await openTourMapLate(page, map, mock, `/embed/tour/${TOUR}`);
    await map.waitForMapReady("tourStops");
    const view = must(page.viewportSize());
    const outside: number[] = [];
    for (const stop of tourStops(TOUR)) {
      const at = await map.screenPoint(stop.spot.lng, stop.spot.lat);
      if (at.x < 0 || at.y < 0 || at.x > view.width || at.y > view.height)
        outside.push(stop.number);
    }
    expect(outside, "stops outside the screen").toEqual([]);
  });

  // The new tab opens by the name "_ blank" (with a space): a window of that name, which the next click reuses, not a
  // new tab. Only a browser counts tabs.
  test("every click on a place opens a tab of its own", async ({
    page,
    map,
    context,
  }, info) => {
    await page.goto("/embed/search");
    await map.waitForCanvas();
    await map.waitForMapReady();
    const navigations = countPlaceNavigations(context);
    const { at } = await openPinInNewTab(page, map, COMPLETE, info);
    expect(context.pages()).toHaveLength(2);
    await clickPin(page, at, info);
    // both clicks load the place, so the number of tabs is all that tells the bug from a fixed page
    await expect
      .poll(() => navigations.length, { message: "both clicks load the place" })
      .toBe(2);
    await expect
      .poll(() => context.pages().length, { message: "a second tab opens" })
      .toBe(3);
  });
});

// A click on a pin is a mouse click on a desktop and a tap and the popup's link on a touch screen: both bands.
test.describe("embedded map: a click opens a new tab", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("X2-3 de: a click on a place opens its page in a new tab and leaves the embed alone", async ({
    page,
    map,
  }, info) => {
    await page.goto("/embed/search");
    await map.waitForCanvas();
    await map.waitForMapReady();
    const { popup } = await openPinInNewTab(page, map, COMPLETE, info);
    await expect(popup).toHaveURL(
      `${NEXT_ORIGIN}/ort/${geoPin(COMPLETE).properties.slug.de}`
    );
    expect(page.url()).toBe(`${NEXT_ORIGIN}/embed/search`);
  });

  // The first and the last stop: the tab opens at the number of that very stop.
  for (const which of ["first", "last"] as const) {
    test(`X2-5 the embedded tour draws its stops and a click on the ${which} stop opens that stop in a new tab`, async ({
      page,
      map,
      mock,
    }, info) => {
      const stops = tourStops(TOUR);
      const stop = which === "first" ? stops[0] : stops[stops.length - 1];
      await openTourMapLate(page, map, mock, `/embed/tour/${TOUR}`);
      await map.waitForMapReady("tourStops");
      await expect(page.getByRole("banner")).toHaveCount(0);
      // the stops shown belong to this tour
      const mine = stops.map((x) => featureId(x.spot));
      await expect
        .poll(async () => (await map.uniqueFeatures("tourStops")).length)
        .toBeGreaterThan(0);
      const shown = (await map.uniqueFeatures("tourStops")).map((f) =>
        String(f.properties.id)
      );
      expect(shown.filter((id) => !mine.includes(id))).toEqual([]);

      const at = await bringIntoView(
        page,
        map,
        [stop.spot.lng, stop.spot.lat],
        isTouch(info),
        17
      );
      const [popup] = await Promise.all([
        page.waitForEvent("popup"),
        clickPin(page, at, info),
      ]);
      await expect(popup).toHaveURL(
        `${NEXT_ORIGIN}/tour/${TOUR}/${stop.number}`
      );
    });
  }
});
