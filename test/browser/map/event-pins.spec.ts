import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import {
  EVENT_ALONE,
  EVENT_AT_VENUE,
  EVENT_COLOR,
  EVENT_TITLE,
  POINT_LAYER,
  REST_ZOOM,
  VENUE_ID,
  bringIntoView,
  focusEvent,
  closeDrawerBelow992,
  declineTracking,
  eventPinWorld,
  geoPin,
  hoverOn,
  isTouch,
  resultCount,
  recordedIds,
  WHERE_TOI_3,
  legCenter,
  legs,
  openMap,
  popupOf,
  spiderfy,
  type EventPin,
} from "./helpers";
import { must } from "../../support/must";

// Event pins on the map: the API's `/geojson` carries events with an own place, and the map draws them next to the locations.
// Browser-only reason: the pins, the popup anchored on them, the camera and the spiderfy legs belong to the real map (WebGL).
// The events are written by hand in the API's shape (`eventPinWorld`); the recorded world's own-place events are checked in test/map/world-event-pins.test.ts.

const ALONE_TITLE = EVENT_TITLE[EVENT_ALONE.id];

test.describe("event pins on the map", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context, mock }) => {
    await declineTracking(context);
    await eventPinWorld(mock);
  });

  test("EP-1 an event is drawn as a pin of its own colour, next to the locations", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await focusEvent(page, map, EVENT_ALONE, false);
    const pin = (await map.uniqueFeatures(POINT_LAYER)).find(
      (f) => f.properties.id === EVENT_ALONE.id
    );
    expect(pin, "the event is a single point of the point layer").toBeDefined();
    expect(must(pin).properties.color).toBe(EVENT_COLOR);
    expect(must(pin).properties.type).toBe("event");
    // the recorded locations are still drawn
    await map.jumpTo(...geoPin(VENUE_ID).geometry.coordinates, REST_ZOOM);
    expect((await map.uniqueFeatures("clusters")).length).toBeGreaterThan(0);
  });

  test("EP-2 hovering an event shows its title and its dates in Berlin time", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const at = await focusEvent(page, map, EVENT_ALONE, false);
    await hoverOn(page, at);
    await expect(popupOf(page).locator(".title")).toHaveText(ALONE_TITLE);
    await expect(popupOf(page).locator(".date")).toHaveText(
      EVENT_ALONE.dateText
    );
    expect(
      await popupOf(page)
        .locator(".date")
        .evaluate((el) => el.scrollWidth <= el.clientWidth)
    ).toBe(true);
  });

  test("EP-3 a click on an event opens the event page, and the map moves to its point", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const at = await focusEvent(page, map, EVENT_ALONE, false);
    await page.mouse.click(at.x, at.y);
    await expect(page).toHaveURL(
      new RegExp(`/veranstaltung/${EVENT_ALONE.slugDe}$`)
    );
    await map.waitForMapReady();
    // the map pans so that the point stands where the drawer leaves room for it: left of the middle by the desktop offset
    const box = must(
      await page.locator(".maplibregl-canvas").first().boundingBox()
    );
    const now = await map.screenPoint(EVENT_ALONE.at[0], EVENT_ALONE.at[1]);
    const expected = {
      x: box.x + box.width / 2 + (must(page.viewportSize()).width - 725) / 2,
      y: box.y + box.height / 2 + 40,
    };
    expect(Math.abs(now.x - expected.x), "across").toBeLessThanOrEqual(4);
    expect(Math.abs(now.y - expected.y), "up and down").toBeLessThanOrEqual(4);
  });

  test("EP-4 the English map opens the English event page", async ({
    page,
    map,
  }) => {
    await openMap(page, map, "/en/map");
    const at = await focusEvent(page, map, EVENT_ALONE, false);
    await page.mouse.click(at.x, at.y);
    await expect(page).toHaveURL(
      new RegExp(`/en/event/${EVENT_ALONE.slugEn}$`)
    );
  });

  test("EP-5 an event at the point of a venue is one cluster with it; its leg opens the event, the venue's leg the venue", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await spiderfy(page, map, false, EVENT_AT_VENUE.at, 2, 2);
    await expect(legs(page)).toHaveCount(2);
    const venue = await legCenter(page, VENUE_ID);
    const event = await legCenter(page, EVENT_AT_VENUE.id);
    expect(
      Math.hypot(venue.x - event.x, venue.y - event.y),
      "the legs do not overlap"
    ).toBeGreaterThanOrEqual(32);

    await hoverOn(page, event);
    await expect(popupOf(page).locator(".date")).toHaveText(
      EVENT_AT_VENUE.dateText
    );
    await page.mouse.click(event.x, event.y);
    await expect(page).toHaveURL(
      new RegExp(`/veranstaltung/${EVENT_AT_VENUE.slugDe}$`)
    );
  });

  test("EP-6 the leg of the venue in that cluster still opens the venue", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await spiderfy(page, map, false, EVENT_AT_VENUE.at, 2, 2);
    const venue = await legCenter(page, VENUE_ID);
    await page.mouse.click(venue.x, venue.y);
    await expect(page).toHaveURL(
      new RegExp(`/ort/${geoPin(VENUE_ID).properties.slug.de}$`)
    );
  });
});

test.describe("event pins with touch", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context, mock }) => {
    await declineTracking(context);
    await eventPinWorld(mock);
  });

  test("EP-7 the popup of an event offers 'Veranstaltung ansehen' and the dates", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await focusEvent(page, map, EVENT_ALONE, isTouch(info));
    await page.touchscreen.tap(at.x, at.y);
    await expect(popupOf(page).locator(".title")).toHaveText(ALONE_TITLE);
    await expect(popupOf(page).locator(".date")).toHaveText(
      EVENT_ALONE.dateText
    );
    await expect(popupOf(page).locator("a.arrow")).toHaveText(
      "Veranstaltung ansehen"
    );
  });

  test("EP-8 English: the popup offers 'View event' and the dates as day/month/year", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map, "/en/map");
    await closeDrawerBelow992(page, info);
    const at = await focusEvent(page, map, EVENT_ALONE, isTouch(info));
    await page.touchscreen.tap(at.x, at.y);
    await expect(popupOf(page).locator(".date")).toHaveText(
      "29/03/2030 – 31/03/2030"
    );
    // the date range is not cut off by the popup's width
    expect(
      await popupOf(page)
        .locator(".date")
        .evaluate((el) => el.scrollWidth <= el.clientWidth)
    ).toBe(true);
    await expect(popupOf(page).locator("a.arrow")).toHaveText("View event");
  });
});

// A filter keeps the locations of the list's answer; the events are the ones the feed answers for the same filter. The mock answers
// `GET /geojson` the same for every query, so the two answers are ordered overrides: the map's own data first, then the answer to the
// filter, which is asked for by a click after the map is ready.
test.describe("event pins and the filter", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  /** Opens the map with `own` as its data and `answer` as the feed's answer to the filter, then ticks "Erinnerungsorte". */
  async function filtered(
    page: Page,
    map: MapHelper,
    mock: Parameters<typeof eventPinWorld>[0],
    own: EventPin[],
    answer: EventPin[]
  ) {
    await eventPinWorld(mock, own, 1);
    await eventPinWorld(mock, answer, 1);
    await openMap(page, map);
    const header = page.getByRole("button", {
      name: "Einrichtungsart",
      exact: true,
    });
    if ((await header.getAttribute("aria-expanded")) !== "true")
      await header.click();
    await page
      .locator("form")
      .getByText("Erinnerungsorte", { exact: true })
      .click();
    await expect
      .poll(() => resultCount(page))
      .toBe(recordedIds(WHERE_TOI_3).length);
    await expect
      .poll(async () => (await mock.requests({ key: "GET /geojson" })).length)
      .toBe(2);
    await map.waitForMapReady();
  }

  /** Whether the map draws something at the event's point, looked at the way a visitor can reach it. */
  async function drawnAt(page: Page, map: MapHelper, event: EventPin) {
    await bringIntoView(page, map, event.at, false, REST_ZOOM);
    const near = (f: { coordinates?: [number, number] }) =>
      !!f.coordinates &&
      Math.abs(f.coordinates[0] - event.at[0]) < 1e-4 &&
      Math.abs(f.coordinates[1] - event.at[1]) < 1e-4;
    return [
      ...(await map.uniqueFeatures(POINT_LAYER)),
      ...(await map.uniqueFeatures("clusters")),
    ].some(near);
  }

  test("EP-9 an event the feed answers for the filter stays on the map", async ({
    page,
    map,
    mock,
  }) => {
    await filtered(page, map, mock, [EVENT_ALONE], [EVENT_ALONE]);
    expect(await drawnAt(page, map, EVENT_ALONE)).toBe(true);
  });

  test("EP-10 an event the feed does not answer for the filter is gone", async ({
    page,
    map,
    mock,
  }) => {
    await filtered(page, map, mock, [EVENT_ALONE], []);
    expect(await drawnAt(page, map, EVENT_ALONE)).toBe(false);
  });
});
