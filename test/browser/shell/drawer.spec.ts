import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import {
  declineTracking,
  PATHS,
  resizeTo,
  settledBox,
  shellReady,
  swipe,
  warm,
} from "./helpers";
import { must } from "../../support/must";

// S7 the drawer (content panel over the map). It is `.motionDragContainer`; it has no role, so it is found by its class.
// Browser-only reasons: the real layout and the slide animation (the chevron slides the drawer out of the way from
// 992 px), the resize across the debounced handlers, and the touch gestures below 992 px.
const drawer = (page: Page) => page.locator(".motionDragContainer");
const chevron = (page: Page, name: "Hide content" | "Show content") =>
  page.getByRole("button", { name });

/** The drawer's left edge in the viewport; negative when it is pushed out to the left. */
const left = async (page: Page) => must(await drawer(page).boundingBox()).x;

async function ready(
  page: Page,
  path: string,
  map: { waitForCanvas(): Promise<void>; waitForIdle(): Promise<void> }
) {
  await page.goto(path);
  await shellReady(page);
  await map.waitForCanvas();
  await map.waitForIdle();
  await expect(drawer(page)).toBeVisible();
  // The drawer resets itself (opens, stops its animation) in a resize handler debounced by 350 ms, and ignores input
  // while it moves. The page's own clock runs those timers out now, so no late reset can undo the first click.
  await page.clock.runFor(500);
}

test.describe("drawer chevron", {
  tag: ["@tablet-landscape", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S7-1 the chevron (German names) hides the content and shows it again", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundDe, map);
    const open = await left(page);
    await page.getByRole("button", { name: "Hauptinhalt ausblenden" }).click();
    await expect(
      page.getByRole("button", { name: "Hauptinhalt einblenden" })
    ).toBeVisible();
    await expect.poll(() => left(page)).toBeLessThan(open - 200);
    await page.clock.runFor(500); // the drawer ignores clicks while it moves (350 ms)
    await page.getByRole("button", { name: "Hauptinhalt einblenden" }).click();
    await expect(
      page.getByRole("button", { name: "Hauptinhalt ausblenden" })
    ).toBeVisible();
    await expect.poll(() => left(page)).toBeCloseTo(open, 0);
  });
}); // the chevron is the same on both bands: the next cases run at one band

test.describe("drawer chevron after a mouse click", {
  tag: ["@tablet-landscape", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  // read once the colour transition of the button has ended
  const background = (page: Page, name: string) =>
    page.getByRole("button", { name }).evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished));
      return getComputedStyle(el).backgroundColor;
    });

  test("the chevron looks like at rest after a mouse click", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const resting = await background(page, "Hide content");
    await chevron(page, "Hide content").click();
    await page.clock.runFor(500); // the drawer ignores clicks while it moves (350 ms)
    await expect(chevron(page, "Show content")).toBeVisible();
    expect(await background(page, "Show content")).toBe(resting);
  });

  test("the chevron keeps a visible focus mark for the keyboard", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const resting = await background(page, "Hide content");
    await chevron(page, "Hide content").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(chevron(page, "Hide content")).toBeFocused();
    expect(await background(page, "Hide content")).not.toBe(resting);
  });
});

test.describe("drawer on the home page and resize", {
  tag: ["@tablet", "@tablet-landscape", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("a width change leaves the content where it was", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.homeEn, map);
    const top = async () => must(await drawer(page).boundingBox()).y;
    const before = await top();
    const view = must(page.viewportSize());
    await resizeTo(page, { width: view.width + 40, height: view.height });
    await expect(drawer(page)).toBeVisible();
    expect(await top()).toBeCloseTo(before, 0);
  });
});

test.describe("drawer chevron and resize", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S7-3 a width change brings a hidden drawer back", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const open = await left(page);
    await chevron(page, "Hide content").click();
    await expect.poll(() => left(page)).toBeLessThan(open - 200);
    const view = must(page.viewportSize());
    await resizeTo(page, { width: view.width + 40, height: view.height });
    await expect(chevron(page, "Hide content")).toBeVisible();
    await expect.poll(() => left(page)).toBeCloseTo(open, 0);
  });

  test("a click on what is left of a closed drawer opens it", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const open = await left(page);
    await chevron(page, "Hide content").click();
    await expect.poll(() => left(page)).toBeLessThan(open - 200);
    await page.clock.runFor(500); // the drawer ignores input while it moves (350 ms)
    // the slide can still be on its way when the drawer has passed the mark above: the click aims at where it ends
    const box = await settledBox(drawer(page));
    await page.mouse.click(box.x + box.width - 10, 400);
    await expect(chevron(page, "Hide content")).toBeVisible();
    await expect.poll(() => left(page)).toBeCloseTo(open, 0);
  });

  // only the height changes (an address bar, a keyboard), the visitor's choice stays
  test("a change of the height alone does not bring a hidden drawer back", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const open = await left(page);
    await chevron(page, "Hide content").click();
    await expect.poll(() => left(page)).toBeLessThan(open - 200);
    const view = must(page.viewportSize());
    await resizeTo(page, { width: view.width, height: view.height - 80 });
    await expect(chevron(page, "Show content")).toBeVisible();
    expect(await left(page)).toBeLessThan(open - 200);
  });
});

test.describe("drawer after client-side navigation", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("after a client-side navigation a width change still brings a hidden drawer back", async ({
    page,
    map,
    request,
  }) => {
    await warm(request, "/touren");
    await ready(page, PATHS.notFoundDe, map);
    await page
      .getByRole("banner")
      .getByRole("link", { name: /^Touren$/i })
      .click();
    await expect(page).toHaveURL(/\/touren$/);
    const hide = page.getByRole("button", { name: "Hauptinhalt ausblenden" });
    await expect(hide).toBeVisible();
    const open = await left(page);
    await hide.click();
    await expect.poll(() => left(page)).toBeLessThan(open - 200);
    const view = must(page.viewportSize());
    await resizeTo(page, { width: view.width + 40, height: view.height });
    await expect(hide).toBeVisible();
    await expect.poll(() => left(page)).toBeCloseTo(open, 0);
  });
});

test.describe("no chevron below 992", { tag: ["@mobile", "@tablet"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S7-6 there is no chevron button", async ({ page, map }) => {
    await ready(page, PATHS.notFoundEn, map);
    await expect(
      page.getByRole("button", { name: /Hide content|Show content/ })
    ).toHaveCount(0);
  });
});

test.describe("drawer by touch", { tag: ["@mobile", "@tablet"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S7-7 a tap on the strip outside the drawer closes it; a tap on what is left of it opens it again", async ({
    page,
    map,
  }, testInfo) => {
    await ready(page, PATHS.notFoundEn, map);
    const { width } = BANDS[testInfo.project.name as BandName];
    const open = await left(page);
    await page.touchscreen.tap(width - 8, 300);
    await expect.poll(() => left(page)).toBeLessThan(open - 100);
    await page.clock.runFor(500); // the drawer ignores input while it moves (350 ms)
    await page.touchscreen.tap(8, 300);
    await expect.poll(() => left(page)).toBeCloseTo(open, 0);
  });

  test("S7-8 a swipe to the left closes the drawer, a swipe to the right opens it", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const open = await left(page);
    await swipe(page, { x: 250, y: 300 }, { x: 60, y: 300 });
    await expect.poll(() => left(page)).toBeLessThan(open - 100);
    await page.clock.runFor(500); // the drawer ignores input while it moves (350 ms)
    await swipe(page, { x: 40, y: 300 }, { x: 260, y: 300 });
    await expect.poll(() => left(page)).toBeCloseTo(open, 0);
  });

  // a swipe to the right whose y stays exactly the same reads as "no pull to the left" and closes
  test("a swipe to the right that stays on one line leaves an open drawer open", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const open = await left(page);
    await swipe(page, { x: 40, y: 300 }, { x: 260, y: 300 });
    await page.clock.runFor(500); // runs the gesture's own timers out
    // a slide that has begun must have ended before the position is read
    await page.evaluate(() =>
      Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => undefined))
      )
    );
    expect(await left(page)).toBeCloseTo(open, 0);
  });
});

test.describe("drawer by touch, vertical", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S7-9 a vertical swipe does not close the drawer", async ({
    page,
    map,
  }) => {
    await ready(page, PATHS.notFoundEn, map);
    const open = await left(page);
    await swipe(page, { x: 200, y: 500 }, { x: 190, y: 200 });
    // nothing to wait for: the drawer would have started to move in the same frame
    await page.clock.runFor(500);
    expect(await left(page)).toBeCloseTo(open, 0);
  });
});
