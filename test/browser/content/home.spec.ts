import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { swipe } from "../shell/helpers";
import {
  ALL_BANDS,
  BELOW_720,
  FROM_720,
  bandSettled,
  below720,
  cardsGroup,
  declineTracking,
  featureId,
  homeCards,
  idsIn,
  openWithMap,
  scrollCarouselTo,
  scrollPageToCard,
  screenOf,
} from "./helpers";
import { must } from "../../support/must";

// H1 to H3: the home page, in every band (D41: its look differs per band). Browser-only reasons: the layout of the
// mission statement (a fixed bar below 720 px, the top of the drawer from 720 px) and of the highlight cards (a
// horizontal carousel below 720 px, a vertical list from 720 px), real scrolling and swiping, and the real map.
// The cards' links, the texts in both languages and which place the map pans to are jsdom tests in test/homepage.

const HOME = "/";
const TEXT = { close: "Schließen" };
const HIGHLIGHTS = "highlights";

const home = homeCards();
const tourCard = home.cards.findIndex((c) => c.kind === "tour");

const group = (page: Page) => cardsGroup(page, "Highlights");

test.describe("home: mission statement", { tag: ALL_BANDS }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("H1-1 the mission statement stands above the highlights", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    const statement = page.getByText(home.missionStatement.de, { exact: true });
    await expect(statement).toBeVisible();
    const heading = page.getByRole("heading", {
      level: 1,
      name: "Highlights",
      exact: true,
    });
    await expect(heading).toBeVisible();
    const [s, h] = [await statement.boundingBox(), await heading.boundingBox()];
    expect(must(s).y).toBeLessThan(must(h).y);
    // below 720 px the bar is fixed under the header (60 px) and does not wait for the panel
    if (below720(info)) expect(must(s).y).toBeLessThan(200);
  });
});

test.describe("home: mission statement below 720 px", {
  tag: BELOW_720,
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("H1-2 the close button hides the bar", async ({ page, map }) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    const statement = page.getByText(home.missionStatement.de, { exact: true });
    await expect(statement).toBeVisible();
    await page.getByRole("button", { name: TEXT.close, exact: true }).click();
    await expect(statement).toBeHidden();
  });
});

test.describe("home: the map shows the highlights", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("H1-5 the map draws the places of the highlights that are in view", async ({
    page,
    map,
  }) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    const expected = new Set<string>();
    for (const c of home.cards) {
      if (!c.spot) continue;
      const at = await screenOf(map, c.spot);
      if (at.x >= 0 && at.y >= 0 && at.x <= view.w && at.y <= view.h)
        expected.add(featureId(c.spot));
    }
    expect(expected.size, "a highlight place in view").toBeGreaterThan(0);
    expect(await idsIn(map, HIGHLIGHTS)).toEqual(Array.from(expected).sort());
  });
});

test.describe("home: the carousel below 720 px", { tag: BELOW_720 }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("H2-1 the cards sit in a row that scrolls sideways", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    const cards = group(page).getByRole("article");
    await expect(cards).toHaveCount(home.cards.length);
    const [a, b] = [
      await cards.nth(0).boundingBox(),
      await cards.nth(1).boundingBox(),
    ];
    expect(Math.abs(must(a).y - must(b).y)).toBeLessThan(2);
    expect(must(b).x).toBeGreaterThan(must(a).x + must(a).width - 1);
    const { scroll, client } = await group(page).evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
    }));
    expect(scroll).toBeGreaterThan(client);
  });

  test("H2-2 scrolling the carousel to the tour card moves the map", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    const before = await map.center();
    await scrollCarouselTo(group(page), tourCard);
    await expect
      .poll(async () => {
        const c = await map.center();
        return Math.hypot(c.lng - before.lng, c.lat - before.lat);
      })
      .toBeGreaterThan(1e-4);
  });

  test("H2-5 a swipe over the cards scrolls the carousel and moves the map", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    const before = await map.center();
    const box = must(await group(page).boundingBox());
    const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    const y = Math.min(box.y + 60, view.h - 30);
    await swipe(page, { x: view.w - 40, y }, { x: 20, y }, 10);
    await expect
      .poll(() => group(page).evaluate((el) => el.scrollLeft))
      .toBeGreaterThan(100);
    await expect
      .poll(async () => {
        const c = await map.center();
        return Math.hypot(c.lng - before.lng, c.lat - before.lat);
      })
      .toBeGreaterThan(1e-4);
  });
});

test.describe("home: the list from 720 px", { tag: FROM_720 }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("H3-1 the cards are stacked, and the list does not scroll sideways", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    const cards = group(page).getByRole("article");
    await expect(cards).toHaveCount(home.cards.length);
    const [a, b] = [
      await cards.nth(0).boundingBox(),
      await cards.nth(1).boundingBox(),
    ];
    expect(Math.abs(must(a).x - must(b).x)).toBeLessThan(2);
    expect(must(b).y).toBeGreaterThan(must(a).y + must(a).height - 1);
    const { scroll, client } = await group(page).evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client + 1);
  });

  test("H3-2 scrolling the page to the tour card moves the map", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    const before = await map.center();
    await scrollPageToCard(group(page), tourCard);
    await expect
      .poll(async () => {
        const c = await map.center();
        return Math.hypot(c.lng - before.lng, c.lat - before.lat);
      })
      .toBeGreaterThan(1e-4);
  });
});
