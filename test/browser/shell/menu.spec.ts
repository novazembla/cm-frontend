import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { declineTracking, PATHS, shellReady, warm } from "./helpers";
import { must } from "../../support/must";

// S3 mobile menu (below 1200). English pinned: /en/... and the English names.
// Browser-only reasons: the menu's real width and the place of its button per band (three looks: the phone toolbar at
// full width, the tablet header at 80 vw, the wide tablet at 66.66 vw), and focus, keyboard and scroll lock, which
// run at one band. Opening, closing and the entries are pinned in test/app-shell/mobile-nav.test.tsx.
const MENU_BANDS = ["@mobile", "@tablet", "@tablet-landscape"];

const inToolbar = (band: BandName) => BANDS[band].width < 720;

/** The open button of the band: toolbar below 720, header from 720. */
const openMenuButton = (page: Page, band: BandName) =>
  (inToolbar(band)
    ? page.getByRole("navigation", { name: "toolbar" })
    : page.getByRole("banner")
  ).getByRole("button", {
    name: "Open menu",
  });

/** The menu panel's own navigation. */
const panel = (page: Page) =>
  page.getByRole("navigation", { name: "primary navigation" });

// The menu fades in (0.3 s) and its dismiss layer attaches after it opens; once the fade is done the listener is in
// place, so a key press cannot land before it.
const menuSettled = (page: Page) =>
  expect
    .poll(
      () =>
        panel(page).evaluate((nav) => {
          for (let el: Element | null = nav; el; el = el.parentElement) {
            if (getComputedStyle(el).opacity !== "1") return false;
          }
          return true;
        }),
      {
        message: "waiting for the menu to finish fading in",
      }
    )
    .toBe(true);

test.describe("mobile menu", { tag: MENU_BANDS }, () => {
  test.beforeEach(async ({ context, page }) => {
    await declineTracking(context);
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
  });

  test("S3-1 the menu is closed at first; the button opens it and shows the main navigation", async ({
    page,
  }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expect(panel(page)).toHaveCount(0);
    const open = openMenuButton(page, band);
    await expect(open).toHaveAttribute("aria-expanded", "false");
    await open.click();
    await expect(panel(page)).toBeVisible();
    // the entry without an English path is not in the menu either
    await expect(panel(page).getByRole("link")).toHaveText([
      "Map",
      "Tours",
      "Suggest a location",
      "About the Map",
    ]);
  });

  test("S3-2 the menu is as wide as its band says", async ({
    page,
  }, testInfo) => {
    const band = testInfo.project.name as BandName;
    const { width } = BANDS[band];
    await openMenuButton(page, band).click();
    const box = must(await panel(page).boundingBox());
    const share = width < 720 ? 1 : width < 992 ? 0.8 : 0.6666; // 100vw, 80vw, 66.66vw
    // a scrollbar of up to 20px may take part of the width
    expect(box.width).toBeGreaterThan(width * share - 20);
    expect(box.width).toBeLessThanOrEqual(width * share + 1);
  });
});

test.describe("mobile menu: keyboard, focus and scroll lock", {
  tag: ["@mobile"],
}, () => {
  test.beforeEach(async ({ context, page }) => {
    await declineTracking(context);
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
  });

  test("S3-4 Escape closes the menu", async ({ page }, testInfo) => {
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await expect(panel(page)).toBeVisible();
    await menuSettled(page);
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
  });

  test("S3-5 a click on an entry navigates and closes the menu", async ({
    page,
    request,
  }, testInfo) => {
    await warm(request, "/en/tours");
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await panel(page).getByRole("link", { name: "Tours" }).click();
    await expect(page).toHaveURL(/\/en\/tours$/);
    await expect(panel(page)).toHaveCount(0);
  });

  test("S3-6 focus stays inside the open menu when tabbing", async ({
    page,
  }, testInfo) => {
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

  test("S3-7 the page behind the open menu does not scroll, and scrolls again after closing", async ({
    page,
  }, testInfo) => {
    const overflow = () =>
      page.evaluate(() => getComputedStyle(document.body).overflow);
    expect(await overflow()).not.toBe("hidden");
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await expect(panel(page)).toBeVisible();
    await expect.poll(overflow).toBe("hidden");
    await panel(page).getByRole("button", { name: "Close menu" }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect.poll(overflow).not.toBe("hidden");
  });

  // The page behind the menu, seen by a visitor: a mouse wheel over the open menu moves the page not at all, and moves
  // it again after the menu is closed. A page that scrolls on the phone is needed.
  test("S3-8 a mouse wheel over the open menu does not move the page behind it", async ({
    page,
  }, testInfo) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    const scrollable = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    );
    expect(scrollable, "the page is taller than the viewport").toBeGreaterThan(
      100
    );
    const open = openMenuButton(page, testInfo.project.name as BandName);
    await open.click();
    await expect(panel(page)).toBeVisible();
    await menuSettled(page);
    const view = must(page.viewportSize());
    await page.mouse.move(view.width / 2, view.height / 2);
    await page.mouse.wheel(0, 400);
    // the wheel is a task of its own: one frame later the page would have moved
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    );
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await panel(page).getByRole("button", { name: "Close menu" }).click();
    await expect(panel(page)).toHaveCount(0);
    await page.mouse.wheel(0, 400);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
  });

  test("S3-9 the first Tab after opening lands on an entry of the menu", async ({
    page,
  }, testInfo) => {
    await openMenuButton(page, testInfo.project.name as BandName).click();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(panel(page).locator(":focus")).toHaveCount(1);
  });

  // Focus goes back to the button that opened the menu; a keyboard visitor is not left at the top of the page.
  test("after Escape the focus is back on the button that opened the menu", async ({
    page,
  }, testInfo) => {
    const open = openMenuButton(page, testInfo.project.name as BandName);
    await open.click();
    await expect(panel(page)).toBeVisible();
    await menuSettled(page);
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(open).toBeFocused();
  });
});
