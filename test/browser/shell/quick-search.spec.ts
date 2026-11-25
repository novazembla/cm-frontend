import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { declineTracking, openSearchButton, PATHS, shellReady, warm } from "./helpers";

// S6 quick search. Browser-only reasons: the overlay looks different per band (below 720 the toolbar button opens it and
// turns into its close button, from 720 the panel has its own close button, from 992 the map's button opens it), and a
// result opens its page by real routing. The request, the answer and the buttons' targets are pinned in
// test/app-shell/quick-search.test.tsx.
const BANDS_MOB_TABW_DESK = ["@mobile", "@tablet-landscape", "@desktop"];

/** Opens the search the way the band offers it; the map's own button needs the map to be loaded first. */
async function openSearch(page: Page, map: { waitForCanvas(): Promise<void>; waitForIdle(): Promise<void> }) {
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

  test("S6-1 the panel opens with the search field, and Escape closes it", async ({ page, map }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await expect(searchBox(page)).toHaveAttribute("placeholder", "Keyword");
    await page.keyboard.press("Escape");
    await expect(searchBox(page)).toHaveCount(0);
  });

  test("S6-2 the close control of the open search closes it", async ({ page, map }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    // below 720 the toolbar button turns into the close button; from 720 the panel has its own close button
    const close = page.getByRole("button", { name: "Close search" });
    await close.first().click();
    await expect(searchBox(page)).toHaveCount(0);
  });
});

test.describe("quick search result", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S6-11 a result opens its page and closes the search", async ({ page, map, request }) => {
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
