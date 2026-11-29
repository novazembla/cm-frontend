import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import type { MockApi, MockRow } from "../fixtures/mock-api";
import { openMap } from "../map/helpers";
import { settled } from "../shell/helpers";
import { must } from "../../support/must";

export { declineTracking, settled } from "../shell/helpers";

// What the specs of this folder share: the two lists (events, map locations) described alike, so one flow serves both.

const RECORDED = join(__dirname, "../../fixtures/world/recorded");

/** The slugs the world has a detail answer for: a card that leads elsewhere makes the Next.js server ask for an unrecorded page. */
const detailSlugs = new Set<string>(
  ["event", "location"].flatMap((kind) =>
    JSON.parse(
      readFileSync(join(RECORDED, `frontendSettings+${kind}.json`), "utf8")
    ).entries.map((e: { variables: { slug: string } }) => e.variables.slug)
  )
);

export type ListKind = "events" | "locations";

export type ListCase = {
  kind: ListKind;
  /** The address the list is opened at. */
  path: string;
  /** The address the page shows when it has settled (the event list adds `/date=all`). */
  settledUrl: RegExp;
  /** The button that loads the next page. */
  moreButton: string;
  /** Cards per page (events 50, locations 20). */
  pageSize: number;
  /** How many times "load more" is pressed before a card is opened. */
  loads: number;
  /** The link of the page header that leads to the list (desktop), by its text. */
  headerLink: RegExp;
};

const DE_EVENTS = {
  kind: "events",
  settledUrl: /\/veranstaltungen(\/.*)?$/,
  moreButton: "Weitere Veranstaltungen anzeigen",
  pageSize: 50,
  headerLink: /^Veranstaltungen$/,
} as const;
const DE_LOCATIONS = {
  kind: "locations",
  settledUrl: /\/karte(\/.*)?$/,
  moreButton: "Weitere Orte laden",
  pageSize: 20,
  headerLink: /^Karte$/,
} as const;

export const EVENTS_DE: ListCase = {
  ...DE_EVENTS,
  path: "/veranstaltungen",
  loads: 2,
};
export const EVENTS_EN: ListCase = {
  ...DE_EVENTS,
  path: "/en/events",
  settledUrl: /\/en\/events(\/.*)?$/,
  moreButton: "Load more events",
  headerLink: /^Events$/,
  loads: 2,
};
/** One event type: a filtered address whose list is a single page (16 events), so it has no "load more". */
export const EVENTS_FILTERED: ListCase = {
  ...DE_EVENTS,
  path: "/veranstaltungen/tet=21",
  settledUrl: /\/veranstaltungen\/.*tet=21$/,
  loads: 0,
};
export const LOCATIONS_DE: ListCase = {
  ...DE_LOCATIONS,
  path: "/karte",
  loads: 2,
};
export const LOCATIONS_EN: ListCase = {
  ...DE_LOCATIONS,
  path: "/en/map",
  settledUrl: /\/en\/map(\/.*)?$/,
  moreButton: "Load more locations",
  headerLink: /^Map$/,
  loads: 2,
};
/** The institution type with the most places: two pages (35). */
export const LOCATIONS_FILTERED: ListCase = {
  ...DE_LOCATIONS,
  path: "/karte/toi=6",
  loads: 1,
};

// ---- the page ------------------------------------------------------------------------------------------------

/** The cards of the list (an event card is an article; a location card is an article that carries its id). */
export const cardsOf = (page: Page, list: ListCase): Locator =>
  list.kind === "events"
    ? page.getByRole("article")
    : page.locator("article[data-id]");

/** The drawer of the page (below 992 px it covers the map; open it sits at the left edge). */
export const drawer = (page: Page) => page.locator(".motionDragContainer");

/** A card's identity: the card's `data-id` (event and location cards both carry one), else the address of its first link. */
export async function keysOf(page: Page, list: ListCase): Promise<string[]> {
  return cardsOf(page, list).evaluateAll((els) =>
    els.map(
      (el) =>
        el.getAttribute("data-id") ??
        el.querySelector("a")?.getAttribute("href") ??
        ""
    )
  );
}

/** Opens the list and waits until it shows its first page. */
export async function openList(
  page: Page,
  map: MapHelper,
  list: ListCase
): Promise<void> {
  if (list.kind === "locations") await openMap(page, map, list.path, "fitted");
  else await page.goto(list.path);
  await expect(cardsOf(page, list).first()).toBeVisible();
  await settled(page);
}

/**
 * Loads the next page the way a visitor does: by scrolling to the end of the list, which starts the request by itself.
 * The one place that knows how; the button is pressed in `pressLoadMore`.
 */
export async function loadMore(page: Page, list: ListCase): Promise<void> {
  const before = await cardsOf(page, list).count();
  await cardsOf(page, list).last().scrollIntoViewIfNeeded();
  await expect.poll(() => cardsOf(page, list).count()).toBeGreaterThan(before);
  await settled(page);
}

/** The button of the list, found by its name (it is hidden on screen while the list loads by itself). */
export const moreButton = (page: Page, list: ListCase): Locator =>
  page.getByRole("button", { name: list.moreButton });

/** Loads the next page with the button, reached and pressed with the keyboard. */
export async function pressLoadMore(page: Page, list: ListCase): Promise<void> {
  const before = await cardsOf(page, list).count();
  await moreButton(page, list).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => cardsOf(page, list).count()).toBeGreaterThan(before);
  await settled(page);
}

/** Loads `list.loads` more pages and returns the identities of every card, in the order shown. */
export async function loadPages(page: Page, list: ListCase): Promise<string[]> {
  for (let i = 0; i < list.loads; i++) await loadMore(page, list);
  return keysOf(page, list);
}

export type Opened = {
  index: number;
  key: string;
  href: string;
  /** The distance of the card's top from the top of the window when the visitor left. */
  top: number;
  /** The identity of every card the list held when the visitor left (it may have loaded a page on the way). */
  keys: string[];
};

/**
 * Opens the first card, of the last loaded page that has one, with a recorded detail page, after bringing it to 200 px
 * below the top of the window, and waits for the detail page. The last page may be short (the world's look-ahead
 * events end with a page of four), so the pages are tried from the last one backwards.
 */
export async function openCardOfLastPage(
  page: Page,
  list: ListCase
): Promise<Opened> {
  const cards = cardsOf(page, list);
  const hrefs = await cards.evaluateAll((els) =>
    els.map((el) => el.querySelector("a")?.getAttribute("href") ?? "")
  );
  const keys = await keysOf(page, list);
  let index = -1;
  for (
    let start = hrefs.length - 1 - ((hrefs.length - 1) % list.pageSize);
    start >= 0 && index < 0;
    start -= list.pageSize
  ) {
    index = hrefs.findIndex(
      (h, i) =>
        i >= start &&
        i < start + list.pageSize &&
        detailSlugs.has(h.split("/").pop() ?? "")
    );
  }
  expect(index, "a card with a recorded detail page").toBeGreaterThan(-1);
  const card = cards.nth(index);
  await card.scrollIntoViewIfNeeded();
  const there = must(await card.boundingBox()).y;
  await page.evaluate((d) => window.scrollBy(0, d), there - 200);
  // the scroll may have loaded a page by itself: what the visitor leaves with is what is drawn now
  const keysAtClick = await keysOf(page, list);
  // the distance is read by the page when the click arrives: pictures that load late move the cards for a moment
  await page.evaluate(() => {
    window.addEventListener(
      "click",
      (event) => {
        const card = (event.target as Element).closest("[data-id]");
        (window as unknown as { clickTop: number | null }).clickTop =
          card?.getBoundingClientRect().top ?? null;
      },
      { capture: true, once: true }
    );
  });
  await card.locator("a").first().click();
  await expect(page).toHaveURL(new RegExp(`${hrefs[index]}$`));
  const top = must(
    await page.evaluate(
      () => (window as unknown as { clickTop: number | null }).clickTop
    )
  );
  // the list is gone and the detail page stands (an event page holds one article of its own, a location page the few
  // cards of its neighbourhood): going back before that would only cancel the route change
  await expect.poll(() => cards.count()).toBeLessThan(keysAtClick.length);
  await settled(page);
  return {
    index,
    key: keys[index],
    href: hrefs[index],
    top,
    keys: keysAtClick,
  };
}

/**
 * The browser's back button, then waits until the list has asked for its items again (the request goes out after the
 * page and the map are up, which can take longer than the quiet that `settled` waits for), then until it has settled.
 * Returns the requests of the list that went out meanwhile.
 */
export async function goBackToList(
  page: Page,
  mock: MockApi,
  list: ListCase
): Promise<MockRow[]> {
  const before = await mock.requests({ key: list.kind });
  await page.goBack();
  await expect(page).toHaveURL(list.settledUrl);
  await expect
    .poll(async () => (await mock.requests({ key: list.kind })).length)
    .toBeGreaterThan(before.length);
  await settled(page);
  const lastSeq = before.at(-1)?.seq ?? 0;
  return (await mock.requests({ key: list.kind })).filter(
    (row) => row.seq > lastSeq
  );
}

/** The requests that ask for the list's own query (the first load under the initial variables has no `AND`). */
export const ownRequests = (rows: MockRow[]): MockRow[] =>
  rows.filter((row) => row.variables?.where?.AND);

/** The top of the card with this identity from the top of the window, or null when it is not drawn. */
export async function topOf(
  page: Page,
  list: ListCase,
  key: string
): Promise<number | null> {
  const keys = await keysOf(page, list);
  const i = keys.indexOf(key);
  if (i < 0) return null;
  return (await cardsOf(page, list).nth(i).boundingBox())?.y ?? null;
}
