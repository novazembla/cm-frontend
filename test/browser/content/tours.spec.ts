import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { shellReady } from "../shell/helpers";
import {
  bandSettled,
  cardsGroup,
  declineTracking,
  featureId,
  idsIn,
  near,
  openWithMap,
  recordedTour,
  scrollCarouselTo,
  scrollPageToCard,
  screenOf,
  tourStops,
} from "./helpers";
import { must } from "../../support/must";

// T1 the tours list, T2 the tour page: the layout of the stop cards and the map. Browser-only reasons: layout and
// overflow, real scrolling, and the real map. Below 720 px the stops are a carousel and its scroll highlights the stop
// on the map; from 720 px they are a list and the page scroll does (one band each side, D41). What the pages show (the
// links, the facts, the back arrows) is in test/tours/tour-contents.test.tsx.

const SLUG = "tour-complete-de";
const tour = recordedTour(SLUG);
const stops = tourStops(SLUG);
const PATH = `/tour/${SLUG}`;
const LIST = "/touren";
const NARROW = ["@mobile"]; // below 720 px
const WIDE = ["@desktop"]; // from 720 px
const STOPS = "tourStops";
const HIGHLIGHT = "tourStopsHighlight";

/** The cards' scroller: named by the h1 (the tour's title) below 720 px, by the page title "Tour" from 720 px. */
const group = (page: Page, narrow: boolean) =>
  cardsGroup(page, narrow ? tour.title.de : "Tour");

async function openTour(
  page: Page,
  map: Parameters<typeof openWithMap>[1],
  path = PATH
) {
  await openWithMap(page, map, path, STOPS);
}

test.describe("tours list", { tag: WIDE }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("T1-2 the cards form one column in the drawer", async ({
    page,
    map,
  }) => {
    await page.goto(LIST);
    await shellReady(page);
    await map.waitForCanvas();
    const cards = page.getByRole("article");
    await expect(cards.first()).toBeVisible();
    const [a, b, c] = [
      await cards.nth(0).boundingBox(),
      await cards.nth(1).boundingBox(),
      await cards.nth(2).boundingBox(),
    ];
    expect(Math.abs(must(a).x - must(b).x)).toBeLessThan(2);
    expect(Math.abs(must(b).x - must(c).x)).toBeLessThan(2);
    expect(must(b).y).toBeGreaterThan(must(a).y);
    expect(must(c).y).toBeGreaterThan(must(b).y);
  });
});

test.describe("tour page: the map", { tag: WIDE }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("T2-2 the map draws the path and the stops, and highlights none yet", async ({
    page,
    map,
  }) => {
    await openTour(page, map);
    expect(await map.hasLayer("tourPath")).toBe(true);
    expect((await map.renderedFeatures("tourPath")).length).toBeGreaterThan(0);
    const stopIds = stops.map((s) => featureId(s.spot));
    const drawn = await idsIn(map, STOPS);
    expect(drawn.length).toBeGreaterThan(0);
    for (const id of drawn) expect(stopIds).toContain(id);
    expect(await idsIn(map, HIGHLIGHT)).toEqual([]);
  });
});

test.describe("tour page below 720 px: the carousel drives the map", {
  tag: NARROW,
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("T2-4 the cards sit in a row: introduction, facts, then the stops in order", async ({
    page,
    map,
  }, info) => {
    await openTour(page, map);
    await bandSettled(group(page, true), info);
    const cards = group(page, true).getByRole("article");
    await expect(cards).toHaveCount(2 + stops.length);
    let last = -Infinity;
    for (let i = 0; i < 2 + stops.length; i++) {
      const box = must(await cards.nth(i).boundingBox());
      expect(box.x).toBeGreaterThan(last);
      last = box.x;
    }
    const { scroll, client } = await group(page, true).evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
    }));
    expect(scroll).toBeGreaterThan(client);
  });

  test("T2-5 scrolling to a stop highlights it on the map, and back to the start clears it", async ({
    page,
    map,
  }, info) => {
    await openTour(page, map);
    await bandSettled(group(page, true), info);
    for (const n of [2, 4, 1]) {
      await scrollCarouselTo(group(page, true), n + 1);
      await expect
        .poll(() => idsIn(map, HIGHLIGHT))
        .toEqual([featureId(stops[n - 1].spot)]);
    }
    await scrollCarouselTo(group(page, true), 0);
    await expect.poll(() => idsIn(map, HIGHLIGHT)).toEqual([]);
  });

  test("T2-6 every highlighted stop is brought to the same resting point", async ({
    page,
    map,
  }, info) => {
    await openTour(page, map);
    await bandSettled(group(page, true), info);
    const rested: { x: number; y: number }[] = [];
    for (const n of [2, 3, 4]) {
      await scrollCarouselTo(group(page, true), n + 1);
      await expect
        .poll(() => idsIn(map, HIGHLIGHT))
        .toEqual([featureId(stops[n - 1].spot)]);
      await map.waitForMapReady(HIGHLIGHT);
      rested.push(await screenOf(map, stops[n - 1].spot));
    }
    const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    expect(rested[0].x).toBeGreaterThan(0);
    expect(rested[0].x).toBeLessThan(view.w);
    expect(rested[0].y).toBeGreaterThan(0);
    expect(rested[0].y).toBeLessThan(view.h);
    expect(near(rested[1], rested[0])).toBeLessThan(4);
    expect(near(rested[2], rested[0])).toBeLessThan(4);
  });
});

test.describe("tour page from 720 px: the list and the page scroll drive the map", {
  tag: WIDE,
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("T2-8 the cards are stacked: introduction, facts, then the stops in order", async ({
    page,
    map,
  }, info) => {
    await openTour(page, map);
    await bandSettled(group(page, false), info);
    const cards = group(page, false).getByRole("article");
    await expect(cards).toHaveCount(2 + stops.length);
    let last = -Infinity;
    for (let i = 0; i < 2 + stops.length; i++) {
      const box = must(await cards.nth(i).boundingBox());
      expect(box.y).toBeGreaterThan(last);
      last = box.y;
    }
    const { scroll, client } = await group(page, false).evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client + 1);
  });

  test("T2-11 scrolling the page to a stop highlights it on the map, and back to the top clears it", async ({
    page,
    map,
  }, info) => {
    await openTour(page, map);
    await bandSettled(group(page, false), info);
    for (const n of [2, 4, 1]) {
      await scrollPageToCard(group(page, false), n + 1);
      await expect
        .poll(() => idsIn(map, HIGHLIGHT))
        .toEqual([featureId(stops[n - 1].spot)]);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(() => idsIn(map, HIGHLIGHT)).toEqual([]);
  });

  test("T2-12 every highlighted stop is brought to the same resting point", async ({
    page,
    map,
  }, info) => {
    await openTour(page, map);
    await bandSettled(group(page, false), info);
    const rested: { x: number; y: number }[] = [];
    for (const n of [2, 3, 4]) {
      await scrollPageToCard(group(page, false), n + 1);
      await expect
        .poll(() => idsIn(map, HIGHLIGHT))
        .toEqual([featureId(stops[n - 1].spot)]);
      await map.waitForMapReady(HIGHLIGHT);
      rested.push(await screenOf(map, stops[n - 1].spot));
    }
    expect(near(rested[1], rested[0])).toBeLessThan(4);
    expect(near(rested[2], rested[0])).toBeLessThan(4);
  });
});
