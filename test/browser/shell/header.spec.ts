import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { declineTracking, DESKTOP, MOBILE, PATHS, shellReady, TABLET, TABLET_WIDE, warm } from "./helpers";

// S1 header, S2 toolbar, S8 footer. Texts are asserted in the pinned locale: English through /en, German by default.
const NAV_DE = [
  { name: /^Karte$/i, href: "/karte" },
  { name: /^Veranstaltungen$/i, href: "/veranstaltungen" },
  { name: /^Touren$/i, href: "/touren" },
  { name: /^Inhalte vorschlagen$/i, href: "/seite/inhalte-vorschlagen" },
  { name: /^Über die Karte$/i, href: "/seite/ueber-die-kulturkarte" },
];
// the events entry has no English path: it is hidden in English (constitution, route twins)
const NAV_EN = [
  { name: /^Map$/i, href: "/en/map" },
  { name: /^Tours$/i, href: "/en/tours" },
  { name: /^Suggest a location$/i, href: "/en/suggest-a-location" },
  { name: /^About the Map$/i, href: "/en/page/about-the-culture-map" },
];

test.describe("header per band", { tag: [...MOBILE, ...TABLET, ...TABLET_WIDE, ...DESKTOP] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S1-1 the logo links to the home page of the language", async ({ page }) => {
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    await expect(page.getByRole("banner").getByRole("link", { name: /CULTURE MAP\s+Lichtenberg/ })).toHaveAttribute("href", /\/en\/?$/);
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await expect(page.getByRole("banner").getByRole("link", { name: /KULTURKARTE\s+Lichtenberg/ })).toHaveAttribute("href", /\/$/);
  });

  test("S1-2 the header offers the controls of its band and no others", async ({ page }, testInfo) => {
    const band = testInfo.project.name as BandName;
    const { width } = BANDS[band];
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    const header = page.getByRole("banner");
    const inlineNav = header.getByRole("navigation", { name: "primary navigation" });
    const menuButton = header.getByRole("button", { name: "Open menu" });
    const searchButton = header.getByRole("button", { name: "Open search" });
    const toolbar = page.getByRole("navigation", { name: "toolbar" });

    // inline navigation from 1200, menu button from 720, search button only in 720-991, toolbar below 720
    await expect(inlineNav).toHaveCount(width >= 1200 ? 1 : 0);
    await expect(menuButton).toHaveCount(width >= 720 && width < 1200 ? 1 : 0);
    await expect(searchButton).toHaveCount(width >= 720 && width < 992 ? 1 : 0);
    await expect(toolbar).toHaveCount(width < 720 ? 1 : 0);
  });

  test("S1-3 the language link is in the header on every band", async ({ page }) => {
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    await expect(page.getByRole("banner").getByRole("link", { name: /^de$/i })).toBeVisible();
  });
});

test.describe("inline navigation", { tag: DESKTOP }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S1-4 German: every entry of the main navigation, in order, with its path", async ({ page }) => {
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    const links = page.getByRole("banner").getByRole("navigation", { name: "Hauptnavigation" }).getByRole("link");
    await expect(links).toHaveCount(NAV_DE.length);
    for (let i = 0; i < NAV_DE.length; i++) {
      const entry = NAV_DE[i];
      await expect(links.nth(i)).toHaveAccessibleName(entry.name);
      await expect(links.nth(i)).toHaveAttribute("href", entry.href);
    }
  });

  test("S1-5 English: the entry without an English path is hidden", async ({ page }) => {
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    const links = page.getByRole("banner").getByRole("navigation", { name: "primary navigation" }).getByRole("link");
    await expect(links).toHaveCount(NAV_EN.length);
    for (let i = 0; i < NAV_EN.length; i++) {
      const entry = NAV_EN[i];
      await expect(links.nth(i)).toHaveAccessibleName(entry.name);
      await expect(links.nth(i)).toHaveAttribute("href", entry.href);
    }
  });

  test("S1-6 a click on an entry goes to its page and the entry is marked active", async ({ page, request }) => {
    await warm(request, "/touren");
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await page.getByRole("banner").getByRole("link", { name: /^Touren$/i }).click();
    await expect(page).toHaveURL(/\/touren$/);
    await expect(page.getByRole("banner").getByRole("link", { name: /^Touren$/i })).toHaveClass(/active/);
  });
});

test.describe("navigation width limit", { tag: ["@desktop", "@desktop-l"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S1-7 below 1360 the navigation is limited to 450px, above it is not", async ({ page }, testInfo) => {
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Hauptnavigation" });
    const box = (await nav.boundingBox())!;
    if (testInfo.project.name === "desktop") expect(box.width).toBeLessThanOrEqual(450);
    else expect(box.width).toBeGreaterThan(450);
  });
});

test.describe("bottom toolbar", { tag: MOBILE }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S2-1 English: menu, search and suggest buttons, and the suggest button goes to the form", async ({ page, request }) => {
    await warm(request, "/en/suggest-a-location");
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    const toolbar = page.getByRole("navigation", { name: "toolbar" });
    await expect(toolbar.getByRole("button")).toHaveCount(3);
    await expect(toolbar.getByRole("button", { name: "Open menu" })).toBeVisible();
    await expect(toolbar.getByRole("button", { name: "Open search" })).toBeVisible();
    await toolbar.getByRole("button", { name: "Suggest a new location" }).click();
    await expect(page).toHaveURL(/\/en\/suggest-a-location$/);
  });

  test("S2-2 German: the suggest button goes to the German form", async ({ page, request }) => {
    await warm(request, "/ort-vorschlagen");
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await page.getByRole("navigation", { name: "Werkzeuge" }).getByRole("button", { name: "Kulturellen Ort vorschlagen" }).click();
    await expect(page).toHaveURL(/\/ort-vorschlagen$/);
  });

  test("S2-3 the toolbar sits on the bottom edge of the viewport", async ({ page }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    const toolbar = page.getByRole("navigation", { name: "toolbar" });
    const viewport = page.viewportSize()!;
    const box = (await toolbar.boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(viewport.height);
  });
});

test.describe("footer", { tag: ["@mobile", "@mobile-landscape", "@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S8-1 German: the footer lists the main and the footer entries that have a German path", async ({ page }) => {
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    const links = page.getByRole("contentinfo").getByRole("navigation", { name: "Weitere Inhalte" }).getByRole("link");
    // 5 main entries + the footer entries of config/index.ts (usage, accessibility, embed, imprint, ...): paths, not names
    await expect(links.first()).toHaveAttribute("href", "/karte");
    await expect(links.filter({ hasText: /^Impressum$/ })).toHaveAttribute("href", "/seite/impressum");
    await expect(links.filter({ hasText: /^Veranstaltungen$/ })).toHaveCount(1);
  });

  test("S8-2 English: the footer hides the entries without an English path", async ({ page }) => {
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
    const nav = page.getByRole("contentinfo").getByRole("navigation", { name: "secondary navigation" });
    await expect(nav.getByRole("link", { name: "Imprint" })).toHaveAttribute("href", "/en/page/imprint");
    await expect(nav.getByRole("link", { name: /Veranstaltungen/ })).toHaveCount(0);
  });

  test("S8-3 back to top scrolls the page to its top", async ({ page }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await footer.getByRole("button", { name: "Back to top" }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
});

test.describe("footer clearance", { tag: MOBILE }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S8-4 at the end of the page the last footer link is not covered by the toolbar", async ({ page }) => {
    await page.goto(PATHS.toursEn);
    await shellReady(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = page.getByRole("contentinfo").getByRole("link", { name: /Visit Berlin/ });
    await expect(last).toBeVisible();
    const lastBox = (await last.boundingBox())!;
    const toolbarBox = (await page.getByRole("navigation", { name: "toolbar" }).boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(toolbarBox.y);
  });
});
