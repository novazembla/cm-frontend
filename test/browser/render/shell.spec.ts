import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { chakraTheme } from "../../../theme";
import { declineTracking } from "../shell/helpers";
import { expectRendered, type Landmark, type StyleCheck } from "./expect-rendered";

// Render check of the app shell (D45): the map page, the 404 page and the 500 page, at the bands where their look
// differs. The header has five looks (phone, tablet, wide tablet, desktop, desktop from 1360 px).

type Theme = {
  breakpoints: Record<string, string>;
  fonts: { body: string };
  colors: { blur: { blurredWhite: string } };
  styles: { global: Record<string, Record<string, unknown>> };
};
const theme = chakraTheme as unknown as Theme;

const BREAKPOINT_ORDER = ["base", "sm", "md", "lg", "xl", "2xl"] as const;
const px = (em: string) => parseFloat(em) * 16;

/** The value of a responsive array of the theme (`chakraToBreakpointArray`) at a viewport width. */
function responsive(values: unknown, width: number): string {
  const list = values as (string | undefined)[];
  let found: string | undefined;
  BREAKPOINT_ORDER.forEach((name, i) => {
    const from = name === "base" ? 0 : px(theme.breakpoints[name]);
    if (width >= from && list[i] !== undefined) found = list[i];
  });
  return found!;
}

// The header's height is set in components/app/Header.tsx (60 px, 80 px from the `xl` breakpoint of the theme).
const headerHeight = (width: number) => (width >= px(theme.breakpoints.xl) ? "80px" : "60px");

const header: Landmark = { name: "header", locator: (p) => p.getByRole("banner"), fit: "viewport" };
const main: Landmark = { name: "main content", locator: (p) => p.getByRole("main") };
const footer: Landmark = { name: "footer", locator: (p) => p.getByRole("contentinfo") };
const toolbar: Landmark = { name: "toolbar", locator: (p) => p.getByRole("navigation", { name: "Werkzeuge" }), fit: "viewport" };
const map: Landmark = { name: "map", locator: (p) => p.locator(".maplibregl-canvas"), fit: "viewport" };

// the page headings (`PageTitle`) carry the class `highlight`, which the theme sizes on its own
const HIGHLIGHT = "h1.highlight,h2.highlight,h3.highlight,.highlight";

function styles(width: number, heading: (p: Page) => Locator, rule: string): StyleCheck[] {
  return [
    // the theme's blurred white, which the header takes from its layer style
    { name: "header background", target: (p) => p.getByRole("banner"), property: "backgroundColor", expected: theme.colors.blur.blurredWhite },
    { name: "header height", target: (p) => p.getByRole("banner"), property: "height", expected: headerHeight(width) },
    { name: "body font family", target: "body", property: "fontFamily", expected: new RegExp(theme.fonts.body) },
    { name: "body font size", target: "body", property: "fontSize", expected: responsive(theme.styles.global.body.fontSize, width) },
    { name: "main heading font size", target: heading, property: "fontSize", expected: responsive(theme.styles.global[rule].fontSize, width).replace(" !important", "") },
  ];
}

/** The landmarks of a band: the toolbar only exists below 720 px. */
const forBand = (band: BandName, ...list: Landmark[]) => (BANDS[band].width < 720 ? [header, toolbar, ...list] : [header, ...list]);

// Console errors that the map page logs today; each has a [BUG] test and is left out of the load check.
// FE-806 (proven in jsdom, test/suggestions/field-input-key.test.tsx) shows only on `next dev`, the dev pass; FE-807 has its own test below.
const KEY_SPREAD = /A props object containing a "key" prop is being spread into JSX/;
const INVALID_HREF = /Invalid href '\/ort\/\/' passed to next\/router/;
const KNOWN_ON_KARTE = [KEY_SPREAD, INVALID_HREF]; // FE-806, FE-807

const SHELL_BANDS = ["@mobile", "@tablet", "@tablet-landscape", "@desktop", "@desktop-l"];

test.describe("render check: map page", { tag: SHELL_BANDS }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/karte draws header, drawer, map and the theme's styles", async ({ page, map: mapHelper }, testInfo) => {
    const band = testInfo.project.name as BandName;
    const { width } = BANDS[band];
    await expectRendered(page, {
      path: "/karte",
      ready: async (p) => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
        await p.getByRole("main").waitFor({ state: "visible" });
      },
      known: KNOWN_ON_KARTE,
      landmarks: forBand(band, main, map),
      styles: styles(width, (p) => p.getByRole("heading", { level: 2 }), "h2, h3, h4, h5, h6"),
    });
  });
});

test.describe("render check: map page in English", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/en/map draws header, drawer and map", async ({ page, map: mapHelper }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, {
      path: "/en/map",
      ready: async () => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
      },
      known: KNOWN_ON_KARTE,
      landmarks: forBand(band, main, map),
    });
  });
});

// The load check ignores the messages of KNOWN_ON_KARTE; here FE-807 is the subject (FE-806 is proven in jsdom).
test.describe("render check: console errors of the map page", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [id, title, pattern] of [
    ["FE-807", "no card links to a location address without a slug", INVALID_HREF],
  ] as const) {
    test(`[BUG] ${id} /karte: ${title}`, async ({ page, map: mapHelper }) => {
      const errors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" && pattern.test(m.text())) errors.push(m.text().slice(0, 200));
      });
      await page.goto("/karte");
      await mapHelper.waitForCanvas();
      await mapHelper.waitForIdle();
      expect(errors).toEqual([]);
    });
  }
});

for (const [name, path, status] of [
  ["404 page", "/gibt-es-nicht", 404],
  ["500 page", "/500", 500],
] as const) {
  test.describe(`render check: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`${path} draws header, main content and footer with the theme's styles`, async ({ page }, testInfo) => {
      const band = testInfo.project.name as BandName;
      await expectRendered(page, {
        path,
        status,
          landmarks: forBand(band, main, footer),
        styles: styles(BANDS[band].width, (p) => p.getByRole("heading", { level: 1 }), HIGHLIGHT),
      });
    });
  });
}
