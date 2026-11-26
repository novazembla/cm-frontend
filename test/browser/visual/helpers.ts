import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { MapHelper } from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import { geojsonFeatures } from "../map/helpers";

// Shared by the visual specs: the page is loaded, the map has settled, the fonts and images are in, then one screenshot
// is compared with its baseline. Every spec sets `clock: "fixed"` and declines tracking, so no banner covers the page.

export type Shot = {
  /** Address of the page. */
  path: string;
  /** File name of the baseline (without extension); the project (band) and the spec file are part of its folder. */
  name: string;
  /**
   * The whole content. Below 720 px the page itself scrolls: a full-page picture. From 720 px the content is a panel
   * beside the fixed map, so a full-page picture would show white under the map; the viewport is made as tall as the
   * content (at most `MAX_CONTENT_HEIGHT`) and the viewport is shot. A `target` shot is a clip and ignores this.
   */
  fullPage?: boolean;
  /** The page has a map: wait for it to settle (and, with a `layer`, to draw it). */
  map?: MapHelper;
  /**
   * The layer the page adds to the map when its data is drawn (the point layer unless the page shows a tour). `null`
   * for a page whose map draws no data (forms, 404 and 500, the creators): the map only has to be there and idle.
   */
  layer?: string | null;
  /**
   * Force the order "the map's own data comes after the page": the answers of `GET /geojson` are held until the page has
   * loaded, then released (`requests`: how many maps ask for it, the page's own and the ones in frames). With this order the
   * map draws the tour's layers without the layer of all places under them.
   */
  lateMap?: { mock: MockApi; requests: number };
  /** Room around a `target` clip, in px on every edge (clamped to the page). */
  margin?: number;
  /** The window size of the shot (the band's size when not given). */
  viewport?: { width: number; height: number };
  /** Shoot this element (it scrolls into view) instead of the page; `fullPage` does not apply. */
  target?: (page: Page) => Locator;
  /** The map canvas is hidden for the shot (a state that differs from load to load); the page around it stays as it is. */
  hideCanvas?: boolean;
  /** The preview frames are hidden for the shot (their content differs from load to load); the page around them stays. */
  hideFrames?: boolean;
  /** The page keeps the scroll position `ready` left it at (an open popover below the first screen); the default is the top. */
  keepScroll?: boolean;
  /** What else must be on screen before the shot. */
  ready?: (page: Page) => Promise<void>;
  /** The element that shows the layout is drawn; the header unless the layout has none. */
  shell?: (page: Page) => Locator;
};

/** Slow first compile of a page on `next dev`. */
export const SHOT_TIMEOUT = 120_000;

// Style sheets applied only while the screenshot is taken (the `stylePath` option of `toHaveScreenshot`; it reaches into frames).
const HIDE_CANVAS = join(__dirname, "hide-canvas.css");
const HIDE_FRAMES = join(__dirname, "hide-frames.css");
const HIDE_MARKED = join(__dirname, "hide-marked.css");

/** The room a clip leaves around its element by default (px). */
export const CLIP_MARGIN = 20;

/** The tallest viewport a shot asks for; a page with more content is cut off here (the shot names it in its annotations). */
export const MAX_CONTENT_HEIGHT = 6000;

const GEOJSON = "GET /geojson";

/** Holds the answer of the map's own data for the next `times` requests; returns how many requests came before. */
export async function holdMapData(mock: MockApi, times = 1): Promise<number> {
  const seen = (await mock.requests({ key: GEOJSON })).length;
  await mock.override(GEOJSON, { body: { type: "FeatureCollection", features: geojsonFeatures() }, hold: true, times });
  return seen;
}

/** Waits until `times` requests for the map's own data came in after `seen`, then lets them through. */
export async function releaseMapData(mock: MockApi, seen: number, times = 1) {
  await expect
    .poll(async () => (await mock.requests({ key: GEOJSON })).length, { message: "waiting for the maps to ask for their data" })
    .toBeGreaterThanOrEqual(seen + times);
  await mock.release(GEOJSON);
}

export async function shoot(page: Page, shot: Shot) {
  if (shot.viewport) await page.setViewportSize(shot.viewport);
  const seen = shot.lateMap ? await holdMapData(shot.lateMap.mock, shot.lateMap.requests) : 0;
  await page.goto(shot.path);
  await (shot.shell?.(page) ?? page.getByRole("banner")).waitFor({ state: "visible" });
  if (shot.lateMap) await releaseMapData(shot.lateMap.mock, seen, shot.lateMap.requests);
  if (shot.map) {
    await shot.map.waitForCanvas();
    if (shot.layer === null) await shot.map.waitForIdle();
    else await shot.map.waitForMapReady(shot.layer);
    await cameraSteady(page);
  }
  await shot.ready?.(page);
  if (shot.map) await cameraSteady(page); // what `ready` did (a filter, a tour) may have moved it again
  await settle(page);
  // The page stands at its top: a fixed header is drawn where it sits in the document, not where an earlier click scrolled to.
  if (!shot.keepScroll) await page.evaluate(() => window.scrollTo(0, 0));
  // park the pointer outside the page: no hover state in the picture
  await page.mouse.move(-1, -1);
  const wide = (page.viewportSize()?.width ?? 0) >= 720;
  const fullPage = (shot.fullPage ?? false) && !wide;
  if ((shot.fullPage ?? false) && wide && !shot.target) {
    await fitViewportToContent(page, shot);
    if (shot.map) await cameraSteady(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(-1, -1);
  }
  // A picture of more than the viewport draws a fixed bar (the phone's bottom bar) where the viewport was, across the content.
  if (fullPage || shot.target) await markFixedBottomBars(page);
  const style = [shot.hideCanvas ? HIDE_CANVAS : null, shot.hideFrames ? HIDE_FRAMES : null, HIDE_MARKED].filter((f): f is string => f !== null);
  const options = { animations: "disabled", caret: "hide", stylePath: style } as const;
  if (shot.target) {
    // a clip of the full page, not an element shot: the element shot scrolls the element into view and the fixed header then covers its top
    const box = await shot.target(page).boundingBox();
    expect(box, "the element to shoot has a box").not.toBeNull();
    const size = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
    const m = shot.margin ?? CLIP_MARGIN;
    const left = Math.max(0, Math.floor(box!.x) - m);
    const top = Math.max(0, Math.floor(box!.y) - m);
    const right = Math.min(size.w, Math.ceil(box!.x + box!.width) + m);
    const bottom = Math.min(size.h, Math.ceil(box!.y + box!.height) + m);
    const clip = { x: left, y: top, width: right - left, height: bottom - top };
    await expect(page).toHaveScreenshot(`${shot.name}.png`, { ...options, fullPage: true, clip });
  }
  else await expect(page).toHaveScreenshot(`${shot.name}.png`, { ...options, fullPage });
}

/** Makes the viewport as tall as the document (at most `MAX_CONTENT_HEIGHT`), until the layout stops growing, and lets the map follow. */
async function fitViewportToContent(page: Page, shot: Shot) {
  const { width, height: first } = page.viewportSize()!;
  let height = first;
  for (let i = 0; i < 5; i++) {
    const wanted = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
    const next = Math.min(MAX_CONTENT_HEIGHT, Math.max(first, wanted));
    if (wanted > MAX_CONTENT_HEIGHT) test.info().annotations.push({ type: "cut off", description: `content is ${wanted} px high, shot is ${MAX_CONTENT_HEIGHT} px` });
    if (next === height) break;
    height = next;
    await page.setViewportSize({ width, height });
    // two frames: the layout and the map's own resize have run
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
  if (shot.map) await shot.map.waitForIdle();
}

/** Marks the fixed bars along the bottom edge of the viewport (a bar is at most 100 px high); `hide-marked.css` hides them. */
async function markFixedBottomBars(page: Page) {
  await page.evaluate(() => {
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      const style = getComputedStyle(el);
      if (style.position === "fixed" && style.bottom === "0px" && el.getBoundingClientRect().height <= 100) el.setAttribute("data-shot-hide", "");
    }
  });
}

/** The part of a creator page that holds the code box and the preview frame (the innermost block around both). */
export const codeAndPreview = (page: Page) =>
  page
    .locator("div")
    .filter({ has: page.locator('textarea[spellcheck="false"]') })
    .filter({ has: page.locator("iframe") })
    .last();

/** Fonts loaded, and every image (also the lazy ones) decoded. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const images = Array.from(document.images);
    for (const img of images) img.loading = "eager";
    await Promise.all(images.map((img) => img.decode().catch(() => undefined)));
  });
}

/** The camera stands still: centre and zoom are the same in three looks in a row (a fit after a filter or a tour eases for a while). */
async function cameraSteady(page: Page) {
  let last = "";
  let same = 0;
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(() => {
          const p = window.cmMapProbe!;
          return JSON.stringify([p.center(), p.zoom()]);
        });
        same = now === last ? same + 1 : 0;
        last = now;
        return same >= 3;
      },
      { message: "waiting for the camera to stand still" }
    )
    .toBe(true);
}

/** The preview frame of a creator page: its map is drawn, idle, and its camera stands still (the fit to the code's places eases for a while). */
export async function previewSteady(page: Page) {
  await expect(page.frameLocator("iframe").locator(".maplibregl-canvas").first()).toBeVisible();
  let last = "";
  let same = 0;
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(
          await Promise.all(
            page
              .frames()
              .filter((f) => f !== page.mainFrame())
              .map((f) =>
f.evaluate(() => (window.cmMapProbe?.idle ? [window.cmMapProbe.center(), window.cmMapProbe.zoom()] : null)))
          )
        );
        same = now === last && !now.includes("null") ? same + 1 : 0;
        last = now;
        return same >= 3;
      },
      { message: "waiting for the map of the preview frame to stand still" }
    )
    .toBe(true);
}
