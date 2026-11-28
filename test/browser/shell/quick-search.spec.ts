import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  declineTracking,
  openSearchButton,
  PATHS,
  shellReady,
  warm,
} from "./helpers";
import { must } from "../../support/must";

// S6 quick search. Browser-only reasons: the overlay looks different per band (below 720 the toolbar button opens it and
// turns into its close button, from 720 the panel has its own close button, from 992 the map's button opens it), and a
// result opens its page by real routing. The request, the answer and the buttons' targets are pinned in
// test/app-shell/quick-search.test.tsx.
const BANDS_MOB_TABW_DESK = ["@mobile", "@tablet-landscape", "@desktop"];

/** Opens the search the way the band offers it; the map's own button needs the map to be loaded first. */
async function openSearch(
  page: Page,
  map: { waitForCanvas(): Promise<void>; waitForIdle(): Promise<void> }
) {
  await shellReady(page);
  await map.waitForCanvas();
  await map.waitForIdle();
  await openSearchButton(page).click();
  await expect(page.getByRole("textbox", { name: "Search" })).toBeVisible();
}

const searchBox = (page: Page) => page.getByRole("textbox", { name: "Search" });

test.describe("quick search", { tag: BANDS_MOB_TABW_DESK }, () => {
  test.beforeEach(async ({ context, request }) => {
    await declineTracking(context);
    await warm(request, PATHS.notFoundEn); // an uncompiled page makes `next dev` reload the page that asks for it
  });

  test("S6-1 the panel opens with the search field, and Escape closes it", async ({
    page,
    map,
  }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await expect(searchBox(page)).toHaveAttribute("placeholder", "Keyword");
    await page.keyboard.press("Escape");
    await expect(searchBox(page)).toHaveCount(0);
  });

  test("S6-2 the close control of the open search closes it", async ({
    page,
    map,
  }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    // below 720 the toolbar button turns into the close button; from 720 the panel has its own close button
    const close = page.getByRole("button", { name: "Close search" });
    await close.first().click();
    await expect(searchBox(page)).toHaveCount(0);
  });
});

// Browser-only reasons: focus, keyboard and the wheel over the real layout. The search is an overlay over the page.
test.describe("quick search: keyboard, focus and scroll lock", {
  tag: BANDS_MOB_TABW_DESK,
}, () => {
  test.beforeEach(async ({ context, request }) => {
    await declineTracking(context);
    await warm(request, PATHS.toursEn);
  });

  test("S6-3 focus stays inside the open search when tabbing", async ({
    page,
    map,
  }) => {
    await page.goto(PATHS.toursEn);
    await openSearch(page, map);
    // the panel is the part of the page that holds the search field; more presses than it has stops must wrap around
    const inside = page.locator("#search");
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      await expect(inside.locator(":focus")).toHaveCount(1);
    }
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Shift+Tab");
      await expect(inside.locator(":focus")).toHaveCount(1);
    }
  });

  // Focus goes back to the button that opened the search; a keyboard visitor is not left at the top of the page.
  test("after Escape the focus is back on the button that opened the search", async ({
    page,
    map,
  }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    await map.waitForCanvas();
    await map.waitForIdle();
    await openSearchButton(page).click();
    await expect(searchBox(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(searchBox(page)).toHaveCount(0);
    await expect(openSearchButton(page)).toBeFocused();
  });
});

// Only the phone page scrolls as a whole; from 720 px the content is a panel beside the map.
test.describe("quick search: scroll lock on the phone", {
  tag: ["@mobile"],
}, () => {
  test.beforeEach(async ({ context, request }) => {
    await declineTracking(context);
    await warm(request, PATHS.toursEn);
  });

  test("S6-4 a mouse wheel over the open search does not move the page behind it, and moves it after closing", async ({
    page,
    map,
  }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    const scrollable = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    );
    expect(scrollable, "the page is taller than the viewport").toBeGreaterThan(
      100
    );
    await openSearch(page, map);
    const view = must(page.viewportSize());
    await page.mouse.move(view.width / 2, view.height / 2);
    await page.mouse.wheel(0, 400);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    );
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.keyboard.press("Escape");
    await expect(searchBox(page)).toHaveCount(0);
    await page.mouse.wheel(0, 400);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
  });
});

test.describe("quick search result", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S6-11 a result opens its page and closes the search", async ({
    page,
    map,
    request,
  }) => {
    await warm(request, "/ort/location-complete-de");
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await map.waitForCanvas();
    await map.waitForIdle();
    await openSearchButton(page).click();
    await page.getByRole("textbox", { name: "Search" }).fill("Location:");
    await page.locator('a[href="/ort/location-complete-de"]').click();
    await expect(page).toHaveURL(/\/ort\/location-complete-de$/);
    await expect(page.getByRole("textbox", { name: "Search" })).toHaveCount(0);
  });
});
