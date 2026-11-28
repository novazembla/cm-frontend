import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { declineTracking, PATHS, shellReady, warm } from "./helpers";
import { must } from "../../support/must";

// S1 header, S2 toolbar, S8 footer. Texts are asserted in the pinned locale: English through /en, German by default.

// Browser-only reason: the header has five looks by width (the real layout and breakpoints): the phone toolbar, the
// tablet header with menu and search buttons, the wide tablet with the menu button only, the inline navigation, and
// the inline navigation from 1360 px. The entries and their paths are pinned in test/app-shell/header.test.tsx, the
// logo link and the footer entries in test/app-shell/footer.test.tsx.
test.describe("header per band", {
  tag: ["@mobile", "@tablet", "@tablet-landscape", "@desktop", "@desktop-l"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S1-2 the header offers the controls of its band and no others, and the language link", async ({
    page,
  }, testInfo) => {
    const band = testInfo.project.name as BandName;
    const { width } = BANDS[band];
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    const header = page.getByRole("banner");
    const inlineNav = header.getByRole("navigation", {
      name: "primary navigation",
    });
    const menuButton = header.getByRole("button", { name: "Open menu" });
    const searchButton = header.getByRole("button", { name: "Open search" });
    const toolbar = page.getByRole("navigation", { name: "toolbar" });

    // inline navigation from 1200, menu button from 720, search button only in 720-991, toolbar below 720
    await expect(inlineNav).toHaveCount(width >= 1200 ? 1 : 0);
    await expect(menuButton).toHaveCount(width >= 720 && width < 1200 ? 1 : 0);
    await expect(searchButton).toHaveCount(width >= 720 && width < 992 ? 1 : 0);
    await expect(toolbar).toHaveCount(width < 720 ? 1 : 0);
    await expect(header.getByRole("link", { name: /^de$/i })).toBeVisible();
  });
});

// Browser-only reason: real client-side navigation across the stack.
test.describe("inline navigation", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S1-6 a click on an entry goes to its page and the entry is marked active", async ({
    page,
    request,
  }) => {
    await warm(request, "/touren");
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await page
      .getByRole("banner")
      .getByRole("link", { name: /^Touren$/i })
      .click();
    await expect(page).toHaveURL(/\/touren$/);
    await expect(
      page.getByRole("banner").getByRole("link", { name: /^Touren$/i })
    ).toHaveClass(/active/);
  });
});

test.describe("navigation width limit", {
  tag: ["@desktop", "@desktop-l"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S1-7 below 1360 the navigation is limited to 450px, above it is not", async ({
    page,
  }, testInfo) => {
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    const nav = page
      .getByRole("banner")
      .getByRole("navigation", { name: "Hauptnavigation" });
    const box = must(await nav.boundingBox());
    if (testInfo.project.name === "desktop")
      expect(box.width).toBeLessThanOrEqual(450);
    else expect(box.width).toBeGreaterThan(450);
  });
});

// Browser-only reason: the toolbar sits on the bottom edge of the real viewport; the buttons navigate for real.
test.describe("bottom toolbar", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S2-1 English: menu, search and suggest buttons, and the suggest button goes to the form", async ({
    page,
    request,
  }) => {
    await warm(request, "/en/suggest-a-location");
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    const toolbar = page.getByRole("navigation", { name: "toolbar" });
    await expect(toolbar.getByRole("button")).toHaveCount(3);
    await expect(
      toolbar.getByRole("button", { name: "Open menu" })
    ).toBeVisible();
    await expect(
      toolbar.getByRole("button", { name: "Open search" })
    ).toBeVisible();
    await toolbar
      .getByRole("button", { name: "Suggest a new location" })
      .click();
    await expect(page).toHaveURL(/\/en\/suggest-a-location$/);
  });

  test("S2-2 German: the suggest button goes to the German form", async ({
    page,
    request,
  }) => {
    await warm(request, "/ort-vorschlagen");
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await page
      .getByRole("navigation", { name: "Werkzeuge" })
      .getByRole("button", { name: "Kulturellen Ort vorschlagen" })
      .click();
    await expect(page).toHaveURL(/\/ort-vorschlagen$/);
  });

  test("S2-3 the toolbar sits on the bottom edge of the viewport", async ({
    page,
  }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    const toolbar = page.getByRole("navigation", { name: "toolbar" });
    const viewport = must(page.viewportSize());
    const box = must(await toolbar.boundingBox());
    expect(Math.round(box.y + box.height)).toBe(viewport.height);
  });
});

// Browser-only reason: real scrolling. The footer entries are pinned in test/app-shell/footer.test.tsx.
test.describe("footer", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S8-3 back to top scrolls the page to its top", async ({ page }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    await footer.getByRole("button", { name: "Back to top" }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
});

// Browser-only reason: layout, the footer must clear the fixed toolbar.
test.describe("footer clearance", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S8-4 at the end of the page the last footer link is not covered by the toolbar", async ({
    page,
  }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    const last = page
      .getByRole("contentinfo")
      .getByRole("link", { name: /Visit Berlin/ });
    await expect(last).toBeVisible();
    // The page can still grow after it first shows (images, fonts) and the scroll position stays where it was: scroll to the end
    // again until the page stands at its end, and take both boxes together: screen positions move with a scroll.
    const toolbar = page.getByRole("navigation", { name: "toolbar" });
    await expect
      .poll(
        async () => {
          await page.evaluate(() =>
            window.scrollTo(0, document.documentElement.scrollHeight)
          );
          return page.evaluate(
            () =>
              Math.abs(
                window.scrollY +
                  window.innerHeight -
                  document.documentElement.scrollHeight
              ) < 1
          );
        },
        { message: "the page stands at its end" }
      )
      .toBe(true);
    const [lastBox, toolbarBox] = await Promise.all([
      last.boundingBox(),
      toolbar.boundingBox(),
    ]);
    expect(lastBox, "the last footer link has a box").not.toBeNull();
    expect(toolbarBox, "the toolbar has a box").not.toBeNull();
    expect(must(lastBox).y + must(lastBox).height).toBeLessThanOrEqual(
      must(toolbarBox).y
    );
  });
});
