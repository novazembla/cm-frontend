import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { chakraTheme } from "../../../theme";
import { declineTracking } from "../shell/helpers";
import { expectRendered, type Landmark, type StyleCheck } from "./expect-rendered";

// Render check of the suggestion forms (D45): the location form and the event form at a phone and a desktop width (the
// two-column rows on both sides of 768 px are checked in forms/layout.spec.ts). English once for the route pair of the
// location form (/ort-vorschlagen and /en/suggest-a-location); the event form has no English route name.

// Both forms have text fields, so they log FE-806 on `next dev` (the dev pass); FE-806 is proven in jsdom
// (test/suggestions/field-input-key.test.tsx) and left out of the load check here.
const KEY_SPREAD = /A props object containing a "key" prop is being spread into JSX/;
const KNOWN_ON_FORMS = [KEY_SPREAD]; // FE-806

type Theme = { breakpoints: Record<string, string>; fonts: { body: string }; colors: { blur: { blurredWhite: string } } };
const theme = chakraTheme as unknown as Theme;

// The header's height is set in components/app/Header.tsx (60 px, 80 px from the `xl` breakpoint of the theme).
const headerHeight = (width: number) => (width >= parseFloat(theme.breakpoints.xl) * 16 ? "80px" : "60px");

const styles = (width: number): StyleCheck[] => [
  { name: "header background", target: (p) => p.getByRole("banner"), property: "backgroundColor", expected: theme.colors.blur.blurredWhite },
  { name: "header height", target: (p) => p.getByRole("banner"), property: "height", expected: headerHeight(width) },
  { name: "body font family", target: "body", property: "fontFamily", expected: new RegExp(theme.fonts.body) },
];

const header: Landmark = { name: "header", locator: (p) => p.getByRole("banner"), fit: "viewport" };
const main: Landmark = { name: "main content", locator: (p) => p.getByRole("main") };
const footer: Landmark = { name: "footer", locator: (p) => p.getByRole("contentinfo") };
const toolbar: Landmark = { name: "toolbar", locator: (p) => p.getByRole("navigation", { name: "Werkzeuge" }), fit: "viewport" };
const submit = (name: string): Landmark => ({ name: "submit button", locator: (p) => p.getByRole("button", { name, exact: true }) });

/** The landmarks of a band: the toolbar only exists below 720 px. */
const forBand = (band: BandName, ...list: Landmark[]) => (BANDS[band].width < 720 ? [header, toolbar, ...list] : [header, ...list]);

for (const [name, path] of [
  ["location form", "/ort-vorschlagen"],
  ["event form", "/veranstaltung-vorschlagen"],
] as const) {
  test.describe(`render check: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`${path} draws header, form and footer`, async ({ page }, testInfo) => {
      const band = testInfo.project.name as BandName;
      await expectRendered(page, { path, known: KNOWN_ON_FORMS, landmarks: forBand(band, main, submit("Vorschlag abschicken"), footer), styles: styles(BANDS[band].width) });
    });
  });
}

test.describe("render check: location form in English", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/en/suggest-a-location draws header, form and footer", async ({ page }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, { path: "/en/suggest-a-location", known: KNOWN_ON_FORMS, landmarks: forBand(band, main, submit("Submit suggestion"), footer), styles: styles(BANDS[band].width) });
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
