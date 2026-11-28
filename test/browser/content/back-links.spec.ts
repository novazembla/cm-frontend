import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { NEXT_ORIGIN } from "../fixtures/ports";
import {
  bandSettled,
  cardsGroup,
  declineTracking,
  featureId,
  idsIn,
  openWithMap,
  recordedLocation,
  recordedTour,
  scrollCarouselTo,
  scrollPageToCard,
  tourStops,
} from "./helpers";

// B1 the back arrow in the page title row, which becomes "one step back" when the visitor came from a page of the site
// (real history: browser-only), and the scroll position of a tour that comes back after a visit to one of its stops
// (real scrolling and history). Where the arrow points without history (the list, the introduction, the map) is in
// test/tours/tour-contents.test.tsx, test/locations/location-detail.test.tsx and test/app-shell/page-title.test.tsx; the
// arrow may take a visitor who came from another site back there (Q37), so it has no test of its own here.

const BACK = /^(Zurück|back)/i;
const TOUR = "tour-complete-de";
const tour = recordedTour(TOUR);
const stops = tourStops(TOUR);
const complete = recordedLocation("location-complete-de");
const HIGHLIGHT = "tourStopsHighlight";

const back = (page: Page) => page.getByRole("link", { name: BACK });

test.describe("back arrow", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("B1-1 inside the site the arrow goes back to the page the visitor came from", async ({
    page,
    map,
  }) => {
    await openWithMap(page, map, "/", "highlights");
    await page
      .getByRole("link", { name: complete.title.de, exact: true })
      .click();
    await expect(page).toHaveURL(/\/ort\/location-complete-de\/?$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: complete.title.de,
        exact: true,
      })
    ).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL(`${NEXT_ORIGIN}/`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Highlights", exact: true })
    ).toBeVisible();
  });
});

const tourGroup = (page: Page, narrow: boolean) =>
  cardsGroup(page, narrow ? tour.title.de : "Tour");
/** The introduction and the facts come first, so the third stop is the fifth card (index 4). */
const STOP3_CARD = 4;
const stop3Link = (page: Page) =>
  page.getByRole("link", { name: stops[2].title.de, exact: true });

test.describe("a tour comes back where it was, below 720 px", {
  tag: ["@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("SR-1 after a stop and back, the carousel is where it was and the stop is highlighted", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, `/tour/${TOUR}`, "tourStops");
    await bandSettled(tourGroup(page, true), info);
    await scrollCarouselTo(tourGroup(page, true), STOP3_CARD);
    const left = await tourGroup(page, true).evaluate((el) => el.scrollLeft);
    expect(left).toBeGreaterThan(0);
    await stop3Link(page).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/3$`));
    await back(page).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/?$`));
    await bandSettled(tourGroup(page, true), info);
    await expect
      .poll(async () =>
        Math.abs(
          (await tourGroup(page, true).evaluate((el) => el.scrollLeft)) - left
        )
      )
      .toBeLessThan(6);
    await expect
      .poll(() => idsIn(map, HIGHLIGHT))
      .toEqual([featureId(stops[2].spot)]);
  });

  test("SR-3 after the introduction and back, the stops are drawn on the map again", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, `/tour/${TOUR}`, "tourStops");
    await bandSettled(tourGroup(page, true), info);
    await page.locator(`a[href="/tour/${TOUR}/0"]`).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/0$`));
    await back(page).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/?$`));
    await bandSettled(tourGroup(page, true), info);
    await expect.poll(() => map.hasLayer("tourStops")).toBe(true);
  });
});

test.describe("a tour comes back where it was, from 720 px", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("SR-2 after a stop and back, the page is scrolled to where it was and the stop is highlighted", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, `/tour/${TOUR}`, "tourStops");
    await bandSettled(tourGroup(page, false), info);
    await scrollPageToCard(tourGroup(page, false), STOP3_CARD);
    const top = await page.evaluate(() => window.scrollY);
    expect(top).toBeGreaterThan(0);
    await stop3Link(page).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/3$`));
    await back(page).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/?$`));
    await bandSettled(tourGroup(page, false), info);
    await expect
      .poll(async () =>
        Math.abs((await page.evaluate(() => window.scrollY)) - top)
      )
      .toBeLessThan(6);
    await expect
      .poll(() => idsIn(map, HIGHLIGHT))
      .toEqual([featureId(stops[2].spot)]);
  });

  test("SR-4 after the introduction and back, the stops are drawn on the map again", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, `/tour/${TOUR}`, "tourStops");
    await bandSettled(tourGroup(page, false), info);
    await page.locator(`a[href="/tour/${TOUR}/0"]`).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/0$`));
    await back(page).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${TOUR}/?$`));
    await bandSettled(tourGroup(page, false), info);
    await expect.poll(() => map.hasLayer("tourStops")).toBe(true);
  });
});
