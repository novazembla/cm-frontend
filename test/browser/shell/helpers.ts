import {
  expect,
  type APIRequestContext,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { NEXT_ORIGIN } from "../fixtures/ports";
import { must } from "../../support/must";

export const CONSENT_COOKIE = "cm-allow-tracking";

/** The bands of the page specs of this step, by header layout (see the band table of the plan). */
export const MOBILE = ["@mobile", "@mobile-landscape"]; // below 720: bottom toolbar
export const TABLET = ["@tablet", "@phablet-landscape"]; // 720-991: menu and search button in the header
export const TABLET_WIDE = ["@tablet-landscape"]; // 992-1199: menu button only
export const DESKTOP = ["@desktop", "@desktop-l"]; // 1200 and up: inline navigation

/** Pages of the recorded world; the shell does not care about their content. */
export const PATHS = {
  notFoundDe: "/gibt-es-nicht",
  notFoundEn: "/en/does-not-exist",
  homeDe: "/",
  homeEn: "/en",
  toursDe: "/touren",
  toursEn: "/en/tours",
  suggestDe: "/ort-vorschlagen",
  suggestEn: "/en/suggest-a-location",
};

/** Stores "no tracking" so the consent banner does not cover the page; only the consent spec goes without. */
export async function declineTracking(context: BrowserContext) {
  await context.addCookies([
    { name: CONSENT_COOKIE, value: "no", url: NEXT_ORIGIN },
  ]);
}

/** The shell is drawn after the fonts are ready: the header is the first sign that it stands. */
export async function shellReady(page: Page) {
  await page.getByRole("banner").waitFor({ state: "visible" });
}

/**
 * The button that opens the quick search in the current band: the toolbar (below 720), the header (720-991)
 * or the map's own button column (992 and up). Found by its state, not by its name: the names are a subject
 * of their own cases.
 */
export const openSearchButton = (page: Page) =>
  page.locator('button[aria-controls="search"][aria-expanded="false"]');

/** Real touch swipe through the DevTools protocol (Playwright has only `tap` for touch). */
export async function swipe(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps = 8
) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [from],
    });
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y }],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } finally {
    await cdp.detach();
  }
}

/**
 * `next dev` compiles a page on its first request. A client-side navigation to a page that is not compiled yet
 * turns into a reload of the current page, so a test that clicks through to a page asks Next for it first.
 */
export async function warm(request: APIRequestContext, ...paths: string[]) {
  for (const path of paths) {
    const res = await request.get(`${NEXT_ORIGIN}${path}`, {
      timeout: 120_000,
      maxRedirects: 0,
    });
    if (res.status() >= 500)
      throw new Error(`warm-up of ${path} answered ${res.status()}`);
  }
}

/**
 * Resizes the window and waits until the page has seen the `resize` event and the debounced handlers
 * (350 ms in the app) have run, on the page's own clock.
 */
export async function resizeTo(
  page: Page,
  size: { width: number; height: number }
) {
  await page.evaluate(() => {
    (window as unknown as { __resized: Promise<void> }).__resized = new Promise(
      (resolve) =>
        window.addEventListener("resize", () => resolve(), { once: true })
    );
  });
  await page.setViewportSize(size);
  await page.evaluate(
    () => (window as unknown as { __resized: Promise<void> }).__resized
  );
  await page.clock.runFor(500);
}

/**
 * The box of an element once it has one and two looks in a row agree: a responsive element can be re-rendered or
 * moved in the frames after it first shows, and `boundingBox()` answers null (or a transitional box) meanwhile.
 */
export async function settledBox(locator: Locator) {
  let last = "";
  type Box = { x: number; y: number; width: number; height: number };
  let box: Box | null = null;
  await expect
    .poll(
      async () => {
        box = await locator.boundingBox();
        const now = box ? JSON.stringify(box) : "";
        const settled = now !== "" && now === last;
        last = now;
        return settled;
      },
      { message: "waiting for the element to have a settled box" }
    )
    .toBe(true);
  // the poll callback sets `box`, which the compiler cannot see: name the type
  return must<Box>(box);
}

// Waits until the client has taken the page over: all scripts loaded and run, the network quiet, React holding the
// container, and the render work that follows flushed (two animation frames and a timer turn). A read before that sees
// only the server's page.
export async function settled(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => {
    const root = document.getElementById("__next");
    return (
      !!root && Object.keys(root).some((k) => k.startsWith("__reactContainer"))
    );
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(resolve, 0))
        )
      )
  );
}
