import type { Page } from "@playwright/test";
import { expect, test, type MockRow } from "../fixtures";
import type { MockApi } from "../fixtures/mock-api";
import {
  EVENTS_DE,
  EVENTS_EN,
  EVENTS_FILTERED,
  LOCATIONS_DE,
  LOCATIONS_EN,
  LOCATIONS_FILTERED,
  cardsOf,
  declineTracking,
  drawer,
  goBackToList,
  keysOf,
  loadMore,
  loadPages,
  moreButton,
  openCardOfLastPage,
  openList,
  ownRequests,
  settled,
  topOf,
  type ListCase,
  type Opened,
} from "./helpers";
import { must } from "../../support/must";
import {
  hasDateWindow,
  pickRange,
  settled as settledEvents,
} from "../events/helpers";
import { resultCount } from "../map/helpers";

// Going back to a list. Browser-only: the real client-side navigation and the window scroll across it. What the list
// shows, its filters and its "load more" request are jsdom tests (test/events/events-filter.test.tsx,
// test/map/locations-filter.test.tsx). The cards are picked by position and compared by id or address, never by title.

const PIXELS = 8;

/**
 * Every card that was shown when the visitor left is back, in the same order. The list may have gone on by itself since
 * (the end of the list can stand near the window), so it may hold more, never fewer.
 */
async function expectCardsBack(page: Page, list: ListCase, shown: string[]) {
  await expect
    .poll(() => cardsOf(page, list).count())
    .toBeGreaterThanOrEqual(shown.length);
  expect((await keysOf(page, list)).slice(0, shown.length)).toEqual(shown);
}

/**
 * The opened card is drawn and stands where it stood. Images that load late move the page for a moment before the list
 * puts the card back, so the distance is read until it is right, not once.
 */
async function expectCardWhereItStood(
  page: Page,
  list: ListCase,
  opened: Opened
) {
  await expect
    .poll(() => topOf(page, list, opened.key), {
      message: "the opened card is drawn",
    })
    .not.toBeNull();
  await expect
    .poll(async () =>
      Math.abs(must(await topOf(page, list, opened.key)) - opened.top)
    )
    .toBeLessThanOrEqual(PIXELS);
}

/** The tests that hold for every list. */
function backTests(list: ListCase, what: string) {
  test(`going back to ${what} shows every card that was loaded before`, async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, list);
    await loadPages(page, list);
    const opened = await openCardOfLastPage(page, list);
    await goBackToList(page, mock, list);
    await expectCardsBack(page, list, opened.keys);
  });

  test(`going back to ${what} puts the opened card where it stood`, async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, list);
    await loadPages(page, list);
    const opened = await openCardOfLastPage(page, list);
    await goBackToList(page, mock, list);
    await expectCardWhereItStood(page, list, opened);
  });

  test(`going back to ${what} loads the pages shown in one request and does not ask for the first page again`, async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, list);
    await loadPages(page, list);
    const opened = await openCardOfLastPage(page, list);
    const asked = ownRequests(await goBackToList(page, mock, list)).map(
      (row) => [row.variables?.pageIndex, row.variables?.pageSize]
    );
    // a page may be loaded by itself between the click and the departure: the request holds at least what was drawn
    expect(
      asked.some(
        ([index, size]) =>
          index === 0 &&
          Number(size) % list.pageSize === 0 &&
          Number(size) >= opened.keys.length
      )
    ).toBe(true);
    expect(asked).not.toContainEqual([0, list.pageSize]);
  });
}

test.describe("going back to the event list", {
  tag: ["@desktop", "@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));
  backTests(EVENTS_DE, "the event list");
});

test.describe("going back to the location list on the map", {
  tag: ["@desktop", "@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));
  backTests(LOCATIONS_DE, "the map's location list");
});

test.describe("going back to a filtered list", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("going back to a filtered map shows every card that was loaded before", async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, LOCATIONS_FILTERED);
    const shown = await loadPages(page, LOCATIONS_FILTERED);
    expect(shown.length).toBeGreaterThan(LOCATIONS_FILTERED.pageSize);
    const opened = await openCardOfLastPage(page, LOCATIONS_FILTERED);
    await goBackToList(page, mock, LOCATIONS_FILTERED);
    await expectCardsBack(page, LOCATIONS_FILTERED, opened.keys);
  });
});

test.describe("going back to a filtered event list", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("after going back to a filtered event address, the same cards are there and the opened card stands where it stood", async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, EVENTS_FILTERED);
    const shown = await loadPages(page, EVENTS_FILTERED);
    const opened = await openCardOfLastPage(page, EVENTS_FILTERED);
    await goBackToList(page, mock, EVENTS_FILTERED);
    expect(await keysOf(page, EVENTS_FILTERED)).toEqual(shown);
    const top = await topOf(page, EVENTS_FILTERED, opened.key);
    expect(Math.abs(must(top) - opened.top)).toBeLessThanOrEqual(PIXELS);
  });
});

test.describe("going back to the English lists", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("going back to the English event list shows every card that was loaded before", async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, EVENTS_EN);
    await loadPages(page, EVENTS_EN);
    const opened = await openCardOfLastPage(page, EVENTS_EN);
    await goBackToList(page, mock, EVENTS_EN);
    await expectCardsBack(page, EVENTS_EN, opened.keys);
  });

  test("going back to the English map's list shows every card that was loaded before", async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, LOCATIONS_EN);
    await loadPages(page, LOCATIONS_EN);
    const opened = await openCardOfLastPage(page, LOCATIONS_EN);
    await goBackToList(page, mock, LOCATIONS_EN);
    await expectCardsBack(page, LOCATIONS_EN, opened.keys);
  });
});

// What holds today and must go on holding after the restore.
const LISTS: [string, ListCase][] = [
  ["event list", EVENTS_DE],
  ["map's location list", LOCATIONS_DE],
];

test.describe("lists after going back and after a new visit", {
  tag: ["@desktop", "@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [what, list] of LISTS) {
    test(`after going back to the ${what}, the drawer is open`, async ({
      page,
      map,
      mock,
    }) => {
      await openList(page, map, list);
      await loadPages(page, list);
      await openCardOfLastPage(page, list);
      await goBackToList(page, mock, list);
      await expect(drawer(page)).toBeVisible();
      expect(must(await drawer(page).boundingBox()).x).toBeGreaterThanOrEqual(
        0
      );
    });

    test(`after going back to the ${what}, "load more" adds the next page behind the cards shown, without a gap or a copy`, async ({
      page,
      map,
      mock,
    }) => {
      await openList(page, map, list);
      await loadPages(page, list);
      const opened = await openCardOfLastPage(page, list);
      await goBackToList(page, mock, list);
      const shown = await keysOf(page, list);
      expect(shown.slice(0, opened.keys.length)).toEqual(opened.keys);
      if ((await moreButton(page, list).count()) === 0) return;
      await loadMore(page, list);
      const after = await keysOf(page, list);
      expect(new Set(after).size).toBe(after.length);
      expect(after.slice(0, shown.length)).toEqual(shown);
      expect(after.length).toBeGreaterThan(shown.length);
      expect(after.length - shown.length).toBeLessThanOrEqual(list.pageSize);
    });

    test(`after the opened page was reloaded, going back to the ${what} shows every card that was loaded before, the opened one where it stood`, async ({
      page,
      map,
      mock,
    }) => {
      await openList(page, map, list);
      await loadPages(page, list);
      const opened = await openCardOfLastPage(page, list);
      // the page of the history entry is a new document now: the way back loads the list from the server
      await page.reload();
      await settled(page);
      await goBackToList(page, mock, list);
      await expectCardsBack(page, list, opened.keys);
      await expectCardWhereItStood(page, list, opened);
    });

    test(`a reload of the ${what} after "load more" shows the first page only`, async ({
      page,
      map,
    }) => {
      await openList(page, map, list);
      await loadPages(page, list);
      await page.reload();
      await expect(cardsOf(page, list).first()).toBeVisible();
      await settled(page);
      await expect(cardsOf(page, list)).toHaveCount(list.pageSize);
    });
  }
});

test.describe("a new visit to a list", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [what, list] of LISTS) {
    test(`the link of the header to the ${what}, after "load more", shows the first page only, at the top`, async ({
      page,
      map,
    }) => {
      await openList(page, map, list);
      await loadPages(page, list);
      await openCardOfLastPage(page, list);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page
        .getByRole("banner")
        .getByRole("link", { name: list.headerLink })
        .click();
      await expect(page).toHaveURL(list.settledUrl);
      await expect(cardsOf(page, list).first()).toBeVisible();
      await settled(page);
      await expect(cardsOf(page, list)).toHaveCount(list.pageSize);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });

    test(`the link of the footer to the ${what}, from the foot of a detail page, shows the first page only, at the top`, async ({
      page,
      map,
    }) => {
      await openList(page, map, list);
      await loadPages(page, list);
      await openCardOfLastPage(page, list);
      const footer = page.getByRole("contentinfo");
      await footer.scrollIntoViewIfNeeded();
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(0);
      await footer.getByRole("link", { name: list.headerLink }).click();
      await expect(page).toHaveURL(list.settledUrl);
      await expect(cardsOf(page, list).first()).toBeVisible();
      await settled(page);
      await expect(cardsOf(page, list)).toHaveCount(list.pageSize);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });
  }
});

/**
 * The requests of the new filter, sent after `seen`, ask for the first page at the list's page size: the recorded
 * totals are below one page, so the cards alone cannot tell a first page from a restored longer one.
 */
async function expectFirstPageRequests(
  mock: MockApi,
  list: ListCase,
  seen: number,
  isFilter: (row: MockRow) => boolean
) {
  const rows = ownRequests(
    (await mock.requests({ key: list.kind })).filter((row) => row.seq > seen)
  ).filter(isFilter);
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows)
    expect([row.variables?.pageIndex, row.variables?.pageSize]).toEqual([
      0,
      list.pageSize,
    ]);
}

test.describe("a changed filter after going back", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("starts the event list at its first page", async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, EVENTS_DE);
    await loadPages(page, EVENTS_DE);
    await openCardOfLastPage(page, EVENTS_DE);
    await goBackToList(page, mock, EVENTS_DE);
    const seen = (await mock.requests({ key: "events" })).at(-1)?.seq ?? 0;
    await pickRange(page, "Heute");
    const { totalCount } = await settledEvents(page, mock, hasDateWindow);
    await expectFirstPageRequests(mock, EVENTS_DE, seen, (row) =>
      hasDateWindow(row)
    );
    await expect(cardsOf(page, EVENTS_DE)).toHaveCount(
      Math.min(totalCount, EVENTS_DE.pageSize)
    );
  });

  test("starts the location list at its first page", async ({
    page,
    map,
    mock,
  }) => {
    await openList(page, map, LOCATIONS_DE);
    await loadPages(page, LOCATIONS_DE);
    await openCardOfLastPage(page, LOCATIONS_DE);
    await goBackToList(page, mock, LOCATIONS_DE);
    const seen = (await mock.requests({ key: "locations" })).at(-1)?.seq ?? 0;
    const header = page.getByRole("button", {
      name: "Einrichtungsart",
      exact: true,
    });
    const box = page.getByRole("checkbox", { name: "Erinnerungsorte" });
    if ((await header.getAttribute("aria-expanded")) !== "true")
      await header.click();
    // the visible part of a checkbox is its label; the header of the page covers the box when the list is scrolled
    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .locator("form")
      .getByText("Erinnerungsorte", { exact: true })
      .click();
    await expect(box).toBeChecked();
    await expect(page).toHaveURL(/\/karte\/toi=3$/);
    await settled(page);
    const total = await resultCount(page);
    await expect(cardsOf(page, LOCATIONS_DE)).toHaveCount(
      Math.min(total, LOCATIONS_DE.pageSize)
    );
    await expectFirstPageRequests(mock, LOCATIONS_DE, seen, (row) =>
      JSON.stringify(row.variables?.where).includes('"id":{"in":[3]}')
    );
  });
});
