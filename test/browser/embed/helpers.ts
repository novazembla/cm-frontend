import type { BrowserContext, Page, TestInfo } from "@playwright/test";
import { expect } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import { NEXT_ORIGIN } from "../fixtures/ports";
import { focusPin, isTouch, popupOf, type Pt } from "../map/helpers";
import { must } from "../../support/must";

export { declineTracking } from "../shell/helpers";
export { NEXT_ORIGIN };

/** What the embed creators put into the text box: the address on this site and a fixed frame around it. */
export const iframeCode = (src: string) =>
  `<iframe src="${src}" width="100%" height="300px" style="border:1px solid #ccc;" loading="lazy"></iframe>`;

/** The embed code box of a creator page (the only textarea of the page). */
export const codeBox = (page: Page) =>
  page.locator('textarea[spellcheck="false"]');

/** The preview frame of a creator page. */
export const previewFrame = (page: Page) => page.locator("iframe");

/** Waits for the box and the preview to name the same address, and returns it. */
export async function embedSrc(page: Page): Promise<string> {
  const frame = previewFrame(page);
  await expect(frame).toHaveCount(1);
  const src = must(await frame.getAttribute("src"));
  await expect(codeBox(page)).toHaveValue(iframeCode(src));
  return src;
}

/** A pin of the embedded map opens its page in a new tab: the mouse clicks it, a finger taps it and then the popup's link. */
export async function clickPin(page: Page, at: Pt, info: TestInfo) {
  if (isTouch(info)) {
    await page.touchscreen.tap(at.x, at.y);
    await popupOf(page).locator("a.arrow").click();
  } else {
    await page.mouse.click(at.x, at.y);
  }
}

/** Focuses a recorded pin of the point layer and clicks it; resolves with the tab it opened. */
export async function openPinInNewTab(
  page: Page,
  map: MapHelper,
  id: string,
  info: TestInfo
) {
  const at = await focusPin(page, map, id, isTouch(info));
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    clickPin(page, at, info),
  ]);
  return { popup, at };
}

/** Counts the navigations of every tab of the context to the detail pages of places. */
export function countPlaceNavigations(context: BrowserContext) {
  const seen: string[] = [];
  context.on("request", (r) => {
    if (
      r.isNavigationRequest() &&
      new URL(r.url()).pathname.startsWith("/ort/")
    )
      seen.push(r.url());
  });
  return seen;
}
