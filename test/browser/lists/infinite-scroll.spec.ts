import { expect, test } from "../fixtures";
import {
  EVENTS_DE,
  EVENTS_EN,
  LOCATIONS_DE,
  cardsOf,
  declineTracking,
  loadMore,
  loadPages,
  moreButton,
  openList,
  pressLoadMore,
  settled,
  type ListCase,
} from "./helpers";
import { must } from "../../support/must";

// The lists load their next page when the end of the list comes near the window. Browser-only: the scroll and the
// observer. Where the request goes and what the button does are jsdom tests (test/lists/). The 500 items at which the
// button takes over cannot be reached in the world (it holds 104 events and 99 locations): jsdom covers that.

const LISTS: [string, ListCase][] = [
  ["event list", EVENTS_DE],
  ["map's location list", LOCATIONS_DE],
];

test.describe("a list that loads by itself", {
  tag: ["@desktop", "@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [what, list] of LISTS) {
    test(`scrolling to the end of the ${what} loads the next page`, async ({
      page,
      map,
    }) => {
      await openList(page, map, list);
      await expect(cardsOf(page, list)).toHaveCount(list.pageSize);
      await loadMore(page, list);
      await expect(cardsOf(page, list)).toHaveCount(2 * list.pageSize);
    });

    test(`the button of the ${what} is hidden on screen and in the accessibility tree, and it shows with the keyboard focus`, async ({
      page,
      map,
    }) => {
      await openList(page, map, list);
      const button = moreButton(page, list);
      await expect(button).toHaveCount(1);
      // what is hidden is the box around the button: the button inside it keeps its size and is clipped
      const hidden = must(await button.locator("xpath=..").boundingBox());
      expect(hidden.width).toBeLessThanOrEqual(1);
      expect(hidden.height).toBeLessThanOrEqual(1);
      await button.focus();
      await expect(button).toBeFocused();
      const shown = must(await button.boundingBox());
      expect(shown.width).toBeGreaterThan(40);
      expect(shown.height).toBeGreaterThan(20);
      const around = must(await button.locator("xpath=..").boundingBox());
      expect(around.width).toBeGreaterThan(40);
    });

    test(`the button of the ${what} loads the next page when it is pressed with the keyboard`, async ({
      page,
      map,
    }) => {
      await openList(page, map, list);
      await pressLoadMore(page, list);
      expect(await cardsOf(page, list).count()).toBeGreaterThanOrEqual(
        2 * list.pageSize
      );
    });
  }

  test("a message tells how many events are shown after a page was added", async ({
    page,
    map,
  }) => {
    await openList(page, map, EVENTS_DE);
    await loadMore(page, EVENTS_DE);
    await expect(
      page.getByRole("status").filter({ hasText: /angezeigt/ })
    ).toHaveText(/^100 von \d+ angezeigt$/);
  });
});

test.describe("the English list", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("the message is English", async ({ page, map }) => {
    await openList(page, map, EVENTS_EN);
    await loadMore(page, EVENTS_EN);
    await expect(
      page.getByRole("status").filter({ hasText: /shown/ })
    ).toHaveText(/^100 of \d+ shown$/);
  });
});

test.describe("the end of a list that is loaded completely", {
  tag: ["@desktop", "@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("the footer under the map's location list can be reached", async ({
    page,
    map,
  }) => {
    // 99 locations in pages of 20: four pages after the first
    await openList(page, map, LOCATIONS_DE);
    await loadPages(page, { ...LOCATIONS_DE, loads: 4 });
    const loaded = await cardsOf(page, LOCATIONS_DE).count();
    await expect(moreButton(page, LOCATIONS_DE)).toHaveCount(0);
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight)
    );
    await expect(page.getByRole("contentinfo")).toBeInViewport();
    await settled(page);
    expect(await cardsOf(page, LOCATIONS_DE).count()).toBe(loaded);
  });
});

test.describe("a browser without scroll detection", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("shows the button, and it loads the next page", async ({ page }) => {
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, "IntersectionObserver");
    });
    await page.goto(EVENTS_DE.path);
    await expect(cardsOf(page, EVENTS_DE).first()).toBeVisible();
    await settled(page);
    const button = moreButton(page, EVENTS_DE);
    const box = must(await button.boundingBox());
    expect(box.width).toBeGreaterThan(40);
    // scrolled to the end of the list, nothing is loaded by itself
    await cardsOf(page, EVENTS_DE).last().scrollIntoViewIfNeeded();
    await settled(page);
    await expect(cardsOf(page, EVENTS_DE)).toHaveCount(EVENTS_DE.pageSize);
    await button.click();
    await expect(cardsOf(page, EVENTS_DE)).toHaveCount(2 * EVENTS_DE.pageSize);
  });
});
