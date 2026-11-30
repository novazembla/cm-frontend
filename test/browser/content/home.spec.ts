import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { resizeTo, swipe } from "../shell/helpers";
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
  near,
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

// The cards without a point (a location without coordinates, an event without an own place or venue) leave the map where it is.
const withoutPoint = home.cards
  .map((c, i) => ({ c, i }))
  .filter(({ c }) => !c.spot)
  .map(({ i }) => i);
const lastWithPoint = home.cards.findLastIndex((c) => c.spot);

/**
 * Runs `action`, lets the page handle the scroll it caused (two frames), and waits until the map has stopped
 * moving. A move the scroll starts has begun by then, so the map is idle only when it has arrived.
 */
async function settleAfter(
  page: Page,
  map: { waitForIdle(): Promise<void> },
  action: () => Promise<void>
) {
  await action();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  await map.waitForIdle();
}

const dist = (
  a: { lng: number; lat: number },
  b: { lng: number; lat: number }
) => Math.hypot(a.lng - b.lng, a.lat - b.lat);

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
    // start on the card before the tour card (the event with its own place), so the swipe lands on the tour card, a
    // card with another point
    await settleAfter(page, map, () =>
      scrollCarouselTo(group(page), tourCard - 1)
    );
    const before = await map.center();
    const startLeft = await group(page).evaluate((el) => el.scrollLeft);
    const box = must(await group(page).boundingBox());
    const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    const y = Math.min(box.y + 60, view.h - 30);
    await swipe(page, { x: view.w - 40, y }, { x: 20, y }, 10);
    await expect
      .poll(() =>
        group(page).evaluate((el, start) => el.scrollLeft - start, startLeft)
      )
      .toBeGreaterThan(100);
    await expect
      .poll(async () => {
        const c = await map.center();
        return Math.hypot(c.lng - before.lng, c.lat - before.lat);
      })
      .toBeGreaterThan(1e-4);
  });

  test("H2-6 a card without a point leaves the map where it is, and the next card with a point moves it", async ({
    page,
    map,
  }, info) => {
    expect(withoutPoint.length, "a card without a point").toBeGreaterThan(0);
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    const before = await map.center();
    for (const index of withoutPoint) {
      await settleAfter(page, map, () => scrollCarouselTo(group(page), index));
      expect(
        dist(await map.center(), before),
        `card ${index + 1}`
      ).toBeLessThan(1e-6);
    }
    await settleAfter(page, map, () =>
      scrollCarouselTo(group(page), lastWithPoint)
    );
    expect(dist(await map.center(), before)).toBeGreaterThan(1e-4);
  });

  test("H2-7 back on the first card after a card without a point, the map moves to the first card's place", async ({
    page,
    map,
  }, info) => {
    expect(home.cards[0].spot, "the first card has a point").not.toBeNull();
    expect(withoutPoint, "a card without a point").not.toHaveLength(0);
    expect(
      home.cards[tourCard].spot?.id,
      "the tour's first stop is not the first card's place"
    ).not.toBe(home.cards[0].spot?.id);
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    const before = await map.center();
    await settleAfter(page, map, () =>
      scrollCarouselTo(group(page), withoutPoint[0])
    );
    expect(dist(await map.center(), before)).toBeLessThan(1e-6);
    await settleAfter(page, map, () => scrollCarouselTo(group(page), 0));
    const back = await map.center();
    expect(dist(back, before)).toBeGreaterThan(1e-4);
    // the first card's place is where the map puts a card's place: the tour card (another place) lands on the same spot
    const firstSpot = await screenOf(map, must(home.cards[0].spot));
    await settleAfter(page, map, () => scrollCarouselTo(group(page), tourCard));
    expect(dist(await map.center(), back)).toBeGreaterThan(1e-4);
    expect(
      near(await screenOf(map, must(home.cards[tourCard].spot)), firstSpot),
      "the tour's first stop lands where the first card's place was"
    ).toBeLessThan(5);
  });

  test("H2-8 closing the mission statement keeps the map at the card it is on", async ({
    page,
    map,
  }, info) => {
    const spot = must(home.cards[lastWithPoint].spot);
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    const firstView = await map.center();
    await settleAfter(page, map, () =>
      scrollCarouselTo(group(page), lastWithPoint)
    );
    expect(dist(await map.center(), firstView)).toBeGreaterThan(1e-4);
    await settleAfter(page, map, () =>
      page.getByRole("button", { name: TEXT.close, exact: true }).click()
    );
    // closing the bar changes the offset, so the centre moves a little: it must stay far nearer to the card's place
    // than to the first view, and the place must still be on the visible map
    const after = await map.center();
    expect(
      dist(after, firstView),
      "not back at the first view"
    ).toBeGreaterThan(1e-4);
    expect(dist(after, spot), "at the card's place").toBeLessThan(
      dist(after, firstView) / 2
    );
    const at = await screenOf(map, spot);
    const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    expect(at.x).toBeGreaterThanOrEqual(0);
    expect(at.x).toBeLessThanOrEqual(view.w);
    expect(at.y).toBeGreaterThanOrEqual(0);
    expect(at.y).toBeLessThanOrEqual(view.h);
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

  test("H3-3 a card without a point leaves the map where it is, and the next card with a point moves it", async ({
    page,
    map,
  }, info) => {
    expect(withoutPoint.length, "a card without a point").toBeGreaterThan(0);
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    const before = await map.center();
    for (const index of withoutPoint) {
      await settleAfter(page, map, () => scrollPageToCard(group(page), index));
      expect(
        dist(await map.center(), before),
        `card ${index + 1}`
      ).toBeLessThan(1e-6);
    }
    await settleAfter(page, map, () =>
      scrollPageToCard(group(page), lastWithPoint)
    );
    expect(dist(await map.center(), before)).toBeGreaterThan(1e-4);
  });

  test("H3-4 below the last card the map stays at the last card's place", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    await settleAfter(page, map, () =>
      scrollPageToCard(group(page), lastWithPoint)
    );
    const atCard = await map.center();
    await settleAfter(page, map, () =>
      page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    );
    expect(dist(await map.center(), atCard)).toBeLessThan(1e-6);
  });

  test("H3-5 a small scroll above the first card leaves the map on the first view", async ({
    page,
    map,
  }, info) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    const firstView = await map.center();
    // the first card is still below the line the page's scroll handler uses (its container's own offsetTop)
    const cardTop = await group(page).evaluate(
      (el) => (el.querySelector(".cardContainer") as HTMLElement).offsetTop
    );
    expect(
      cardTop - 20,
      "the first card starts below the line"
    ).toBeGreaterThan(10 + 100);
    await settleAfter(page, map, () =>
      page.evaluate(() => window.scrollTo(0, 10))
    );
    expect(dist(await map.center(), firstView)).toBeLessThan(1e-6);
  });
});

test.describe("home: starting on the list, then crossing 720 px and back", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("H3-6 after a card moved the map below 720 px, the list's first card moves it again", async ({
    page,
    map,
  }, info) => {
    const desktop = must(info.project.use.viewport);
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    await settleAfter(page, map, () => scrollPageToCard(group(page), 0));
    const atFirstCard = await map.center();
    await resizeTo(page, { width: 390, height: 800 });
    await expect(group(page)).toHaveAttribute("tabindex", "0");
    await map.waitForIdle();
    await settleAfter(page, map, () =>
      scrollCarouselTo(group(page), lastWithPoint)
    );
    expect(dist(await map.center(), atFirstCard)).toBeGreaterThan(1e-4);
    await resizeTo(page, desktop);
    await expect(group(page)).not.toHaveAttribute("tabindex", /.*/);
    await map.waitForIdle();
    // out of every card first, so that the next scroll is a change
    await settleAfter(page, map, () =>
      page.evaluate(() => window.scrollTo(0, 0))
    );
    await settleAfter(page, map, () => scrollPageToCard(group(page), 0));
    expect(dist(await map.center(), atFirstCard)).toBeLessThan(1e-6);
  });

  test("H3-7 switching the language opens the page again on the first view", async ({
    page,
    map,
  }) => {
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await map.waitForIdle();
    const firstView = await map.center();
    await settleAfter(page, map, () =>
      scrollPageToCard(group(page), lastWithPoint)
    );
    expect(dist(await map.center(), firstView)).toBeGreaterThan(1e-4);
    await page.getByRole("banner").getByRole("link", { name: /^en$/i }).click();
    await expect(page).toHaveURL(/\/en\/?$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await map.waitForIdle();
    expect(dist(await map.center(), firstView)).toBeLessThan(1e-6);
  });
});

test.describe("home: an event with an own place", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("H3-8 scrolling to the card of an event with an own place moves the map to that point, not to the venue", async ({
    page,
    map,
  }, info) => {
    const index = home.cards.findIndex((c) => c.spot?.own);
    expect(
      index,
      "a card of an event with an own place"
    ).toBeGreaterThanOrEqual(0);
    const card = home.cards[index];
    const own = must(card.spot, "the own-place card has a point");
    const venue = must(card.venue, "the event also has a venue");
    expect(featureId(own)).toMatch(/^evt-/);
    await openWithMap(page, map, HOME, HIGHLIGHTS);
    await bandSettled(group(page), info);
    await map.waitForIdle();
    // a card's place lands on the map where the drawer leaves room for it: that spot is taken from the first card
    const first = must(home.cards[0].spot, "the first card has a point");
    await settleAfter(page, map, () => scrollPageToCard(group(page), 0));
    const focus = await screenOf(map, first);
    await settleAfter(page, map, () => scrollPageToCard(group(page), index));
    expect(
      near(await screenOf(map, own), focus),
      "the own point is where a card's place is put"
    ).toBeLessThan(5);
    expect(
      near(await screenOf(map, venue), focus),
      "the venue is not"
    ).toBeGreaterThan(50);
    const ids = await idsIn(map, HIGHLIGHTS);
    expect(ids).toContain(featureId(own));
    expect(ids).not.toContain(featureId(venue));
  });
});
