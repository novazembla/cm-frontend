import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, PINNED_NOW } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import { bandOf } from "../fixtures/bands";
import { shellReady } from "../shell/helpers";

export { declineTracking } from "../shell/helpers";
export { bandOf, isTouch, areFree, type Pt } from "../fixtures/bands";

// What the content specs share: the recorded answers they compare with, the bands of the two layouts, and the
// bookkeeping for the cards that drive the map (a carousel below 720 px, the page scroll from 720 px).

/** Below 720 px: the content is a vertical panel over the map and the cards sit in a horizontal carousel. */
export const BELOW_720 = ["@mobile", "@mobile-landscape"];
/** From 720 px: the content is the drawer and the cards are a vertical list. */
export const FROM_720 = ["@phablet-landscape", "@tablet-landscape", "@desktop"];
export const ALL_BANDS = [...BELOW_720, ...FROM_720];

export const below720 = (info: TestInfo) => bandOf(info).width < 720;

// ---- the recorded world ---------------------------------------------------------------------------------------

const RECORDED = join(__dirname, "../../fixtures/world/recorded");

type Variables = Record<string, unknown>;
/** The `data` of the recorded answer of an operation file for the variables the predicate accepts (a copy). */
export function recordedData(
  file: string,
  accept: (v: Variables) => boolean
): any {
  const json = JSON.parse(readFileSync(join(RECORDED, `${file}.json`), "utf8"));
  const entry = json.entries.find((e: { variables: Variables }) =>
    accept(e.variables)
  );
  if (!entry?.data)
    throw new Error(`${file}: no recorded answer for the requested variables`);
  return entry.data;
}
const bySlug = (slug: string) => (v: Variables) => v.slug === slug;

export type Lang = "de" | "en";
export const recordedLocation = (slug: string) =>
  recordedData("frontendSettings+location", bySlug(slug)).location;
export const recordedPage = (slug: string) =>
  recordedData("frontendSettings+page", bySlug(slug));
export const recordedTour = (slug: string) =>
  recordedData("frontendSettings+tour", bySlug(slug)).tour;

/** Where the map is centred on the home page: `centerOfGravity` of the recorded settings. */
export const centerOfGravity = (): { lng: number; lat: number } =>
  recordedData("frontendSettings", () => true).frontendSettings.centerOfGravity;

export type Spot = { id: number; lng: number; lat: number };
export type Stop = { number: number; title: Record<Lang, string>; spot: Spot };

export function tourStops(slug: string): Stop[] {
  const tour = recordedTour(slug);
  return tour.tourStops
    .map((s: any) => ({
      number: s.number,
      title: s.title,
      spot: { id: s.location.id, lng: s.location.lng, lat: s.location.lat },
    }))
    .sort((a: Stop, b: Stop) => a.number - b.number);
}

/** The id the map gives to the feature of a location (`setHighlights`, `setTourStops`). */
export const featureId = (spot: Spot) => `loc-${spot.id}`;

export type HomeCard = {
  kind: "location" | "event" | "tour";
  title: Record<Lang, string>;
  slug: Record<Lang, string>;
  spot: Spot | null;
};

/**
 * The highlight cards of the home page in the order they are shown, with the place each one stands for.
 * The rule is the page's: an event whose last date has passed is not shown; an event is placed at its location (if
 * it has one) and a tour at its first stop.
 */
export function homeCards(): {
  missionStatement: Record<Lang, string>;
  missionPage: { title: Record<Lang, string>; slug: Record<Lang, string> };
  cards: HomeCard[];
  /** Highlights the page leaves out (an event that is over). */
  expired: Record<Lang, string>[];
} {
  const homepage = recordedData(
    "homepage+frontendSettings",
    () => true
  ).homepage;
  const now = new Date(PINNED_NOW);
  const spotOf = (l: any): Spot | null =>
    l && l.lat != null && l.lng != null
      ? { id: l.id, lng: l.lng, lat: l.lat }
      : null;
  const cards: HomeCard[] = [];
  const expired: Record<Lang, string>[] = [];
  for (const h of homepage.highlights) {
    if (h.type === "event" && now > new Date(h.lastEventDate ?? now)) {
      expired.push(h.title);
      continue;
    }
    const spot =
      h.type === "location"
        ? spotOf(h)
        : h.type === "event"
          ? spotOf(h.location)
          : spotOf(h.tourStops?.[0]?.location);
    cards.push({ kind: h.type, title: h.title, slug: h.slug, spot });
  }
  return {
    missionStatement: homepage.missionStatement,
    missionPage: homepage.missionStatementPage,
    cards,
    expired,
  };
}

// ---- opening ----------------------------------------------------------------------------------------------------

/** Opens a page and waits until the shell stands and the map has drawn `layer` and settled. */
export async function openWithMap(
  page: Page,
  map: MapHelper,
  path: string,
  layer: string
) {
  await page.goto(path);
  await shellReady(page);
  await map.waitForCanvas();
  await map.waitForMapReady(layer);
}

/**
 * The first render knows no viewport (server side), so a page is in its own band only after it mounted: below 720 the
 * carousel is a focusable scroller, from 720 it is a plain list.
 */
export async function bandSettled(group: Locator, info: TestInfo) {
  if (below720(info)) await expect(group).toHaveAttribute("tabindex", "0");
  else await expect(group).not.toHaveAttribute("tabindex", /.*/);
}

// ---- cards ----------------------------------------------------------------------------------------------------

/** The scroller of the cards: a group named by the page's heading (`aria-labelledby="title"`). */
export const cardsGroup = (page: Page, name: string) =>
  page.getByRole("group", { name, exact: true });

/** Scrolls the carousel so that card `index` is at its left edge, in one jump (the app's own smooth scrolling is off). */
export async function scrollCarouselTo(group: Locator, index: number) {
  await group.evaluate((el, i) => {
    const cards = Array.from(el.querySelectorAll("article"));
    const left =
      cards[i].getBoundingClientRect().left -
      el.getBoundingClientRect().left +
      el.scrollLeft;
    el.scrollTo({ left, behavior: "instant" });
  }, index);
}

/** Scrolls the page so that card `index` is the one the page's scroll handler takes as current (its top at the 100 px line). */
export async function scrollPageToCard(group: Locator, index: number) {
  await group.evaluate((el, i) => {
    const wrapper = Array.from(el.querySelectorAll("article"))[i].closest(
      ".cardContainer"
    ) as HTMLElement;
    let top = 0;
    for (
      let node: HTMLElement | null = wrapper;
      node;
      node = node.offsetParent as HTMLElement | null
    )
      top += node.offsetTop;
    window.scrollTo({ top: top - 120 + 10, behavior: "instant" });
  }, index);
}

// ---- the map ---------------------------------------------------------------------------------------------------

export const near = (
  a: { x: number; y: number },
  b: { x: number; y: number }
) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where a recorded place lies on the screen now. */
export const screenOf = (map: MapHelper, spot: { lng: number; lat: number }) =>
  map.screenPoint(spot.lng, spot.lat);

/** The ids of the features of a layer that are in view now. */
export async function idsIn(map: MapHelper, layer: string): Promise<string[]> {
  return (await map.uniqueFeatures(layer))
    .map((f) => String(f.properties.id))
    .sort();
}
