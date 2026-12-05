import type { Locator, Page } from "@playwright/test";
import type { MapHelper } from "../browser/fixtures/map";
import { expect } from "./fixtures";
import type { Lang } from "./seed";
import { must } from "../support/must";

export { type Lang, PREFIX, SEED } from "./seed";

/** The layer of the clustered locations (map, search embed) and the ones of the tour pages. */
export const POINTS = "clustered-locations";
export const HIGHLIGHTS = "highlights";
export const TOUR_STOPS = "tourStops";

/** The shell is drawn after the fonts are ready: the header is the first sign that it stands. */
export const shellReady = (page: Page) =>
  page.getByRole("banner").waitFor({ state: "visible" });

/** Opens a path and waits until the map has drawn `layer` and settled. */
export async function openWithMap(
  page: Page,
  map: MapHelper,
  path: string,
  layer: string
) {
  await page.goto(path);
  await map.waitForCanvas();
  await map.waitForMapReady(layer);
}

/** The path of the page the browser is on now. */
export const pathNow = (page: Page) => new URL(page.url()).pathname;

/** Waits for the page's path (a trailing slash does not matter). */
export const expectPath = (page: Page, path: string) =>
  expect.poll(() => pathNow(page).replace(/\/$/, "")).toBe(path);

/** The heading of the page. */
export const h1 = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });

/** The line above the location list: "<n> Orte gefunden" or "<n> locations found". */
export const locationCount = (page: Page) =>
  page.getByText(/^\d+ (Orte?|locations?) (gefunden|found)$/);

export async function resultCount(page: Page): Promise<number> {
  const line = locationCount(page);
  await expect(line).toBeVisible();
  return Number(must((await line.innerText()).match(/^\d+/))[0]);
}

/**
 * Finds the card of a seed location by its seed title, loading further pages of the list until it shows (the list
 * is sorted by title and shows 20 at a time), and returns its link and the path the link has. The seed also holds
 * a location with only an English title (shown on German pages too), so "the first card" is not a card to rely on.
 */
export async function seedCard(
  page: Page,
  lang: Lang,
  title: string
): Promise<{ link: Locator; path: string }> {
  const link = page
    .getByRole("article")
    .getByRole("link", { name: title, exact: true })
    .first();
  const more = page.getByRole("button", {
    name: lang === "de" ? "Weitere Orte laden" : "Load more locations",
    exact: true,
  });
  const cards = page.getByRole("article");
  while (!(await link.isVisible()) && (await more.isVisible())) {
    const before = await cards.count();
    // the button is hidden on screen while the list loads by itself: it is reached and pressed with the keyboard
    await more.press("Enter");
    await expect.poll(() => cards.count()).toBeGreaterThan(before);
  }
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  if (!href) throw new Error("the card has no link");
  return { link, path: new URL(href, page.url()).pathname.replace(/\/$/, "") };
}

/** A location's path: the route of its language and a slug. */
export const LOCATION_PATH: Record<Lang, RegExp> = {
  de: /^\/ort\/[a-z0-9-]+$/,
  en: /^\/en\/location\/[a-z0-9-]+$/,
};

/** Texts of the pages in both languages (public/locales). */
export const TEXT = {
  de: {
    highlights: "Highlights",
    map: /^Karte$/i,
    mainNav: "Hauptnavigation",
    events: "Veranstaltungen",
    dateRange: "Zeitraum",
    today: "Heute",
    tours: "Touren",
    institution: "Einrichtungsart",
    memorials: "Erinnerungsorte",
    search: "Search",
  },
  en: {
    highlights: "Highlights",
    map: /^Map$/i,
    mainNav: "primary navigation",
    events: "Events",
    dateRange: "Date (range)",
    today: "Today",
    tours: "Tours",
    institution: "Type of institution",
    memorials: "Memorials",
    search: "Search",
  },
} as const;

/** Opens a filter panel by its heading, unless it is open already. */
export async function openPanel(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  if ((await button.getAttribute("aria-expanded")) !== "true")
    await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
}
