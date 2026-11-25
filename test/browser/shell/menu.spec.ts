import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { declineTracking, MOBILE, PATHS, shellReady, TABLET, TABLET_WIDE, warm } from "./helpers";

// S3 mobile menu (below 1200). English pinned: /en/... and the English names.
const MENU_BANDS = [...MOBILE, ...TABLET, ...TABLET_WIDE];

const inToolbar = (band: BandName) => BANDS[band].width < 720;

/** The open button of the band: toolbar below 720, header from 720. */
const openMenuButton = (page: Page, band: BandName) =>
  (inToolbar(band) ? page.getByRole("navigation", { name: "toolbar" }) : page.getByRole("banner")).getByRole("button", {
    name: "Open menu",
  });

/** The menu panel's own navigation. */
const panel = (page: Page) => page.getByRole("navigation", { name: "primary navigation" });

test.describe("mobile menu", { tag: MENU_BANDS }, () => {
  test.beforeEach(async ({ context, page }) => {
    await declineTracking(context);
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
  });

  test("S3-1 the menu is closed at first; the button opens it and shows the main navigation", async ({ page }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expect(panel(page)).toHaveCount(0);
    const open = openMenuButton(page, band);
    await expect(open).toHaveAttribute("aria-expanded", "false");
    await open.click();
    await expect(panel(page)).toBeVisible();
    // the entry without an English path is not in the menu either
    await expect(panel(page).getByRole("link")).toHaveText(["Map", "Tours", "Suggest a location", "About the Map"]);
  });

  test("S3-2 the menu is as wide as its band says", async ({ page }, testInfo) => {
    const band = testInfo.project.name as BandName;
    const { width } = BANDS[band];
    await openMenuButton(page, band).click();
    const box = (await panel(page).boundingBox())!;
    const share = width < 720 ? 1 : width < 992 ? 0.8 : 0.6666; // 100vw, 80vw, 66.66vw
    // a scrollbar of up to 20px may take part of the width
    expect(box.width).toBeGreaterThan(width * share - 20);
    expect(box.width).toBeLessThanOrEqual(width * share + 1);
  });

  test("S3-3 the close button of the panel closes the menu", async ({ page }, testInfo) => {
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await panel(page).getByRole("button", { name: "Close menu" }).click();
    await expect(panel(page)).toHaveCount(0);
  });

  test("S3-4 Escape closes the menu", async ({ page }, testInfo) => {
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
  });

  test("S3-5 a click on an entry navigates and closes the menu", async ({ page, request }, testInfo) => {
    await warm(request, "/en/tours");
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await panel(page).getByRole("link", { name: "Tours" }).click();
    await expect(page).toHaveURL(/\/en\/tours$/);
    await expect(panel(page)).toHaveCount(0);
  });

  test("S3-6 focus stays inside the open menu when tabbing", async ({ page }, testInfo) => {
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await expect(panel(page)).toBeVisible();
    // 4 links and the close button; more presses than that must wrap around inside the panel
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      await expect(panel(page).locator(":focus")).toHaveCount(1);
    }
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Shift+Tab");
      await expect(panel(page).locator(":focus")).toHaveCount(1);
    }
  });

  test("S3-7 the page behind the open menu does not scroll, and scrolls again after closing", async ({ page }, testInfo) => {
    const overflow = () => page.evaluate(() => getComputedStyle(document.body).overflow);
    expect(await overflow()).not.toBe("hidden");
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await expect(panel(page)).toBeVisible();
    await expect.poll(overflow).toBe("hidden");
    await panel(page).getByRole("button", { name: "Close menu" }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect.poll(overflow).not.toBe("hidden");
  });

  test("S3-8 the open button turns into a close button, and a press on it closes the menu", async ({ page }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await openMenuButton(page, band).click();
    const scope = inToolbar(band) ? page.getByRole("navigation", { name: "toolbar" }) : page.getByRole("banner");
    const close = scope.getByRole("button", { name: "Close menu" });
    await expect(close).toHaveAttribute("aria-expanded", "true");
    await close.click();
    await expect(panel(page)).toHaveCount(0);
    await expect(openMenuButton(page, band)).toHaveAttribute("aria-expanded", "false");
  });
});
