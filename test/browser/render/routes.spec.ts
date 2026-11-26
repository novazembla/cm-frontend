import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { expectRendered, type Landmark } from "./expect-rendered";

// The page types that no other render check loads (the others: content.spec.ts, events.spec.ts, forms.spec.ts, map.spec.ts,
// shell.spec.ts, embed.spec.ts): the English 404 and 500 pages, the filter routes of the event list in both languages and
// the embed pages in English. Each loads once at the desktop band; the render check's rule applies (answer, console, requests).

const header: Landmark = { name: "header", locator: (p) => p.getByRole("banner"), fit: "viewport" };
const main: Landmark = { name: "main content", locator: (p) => p.getByRole("main") };
const footer: Landmark = { name: "footer", locator: (p) => p.getByRole("contentinfo") };
const map: Landmark = { name: "map", locator: (p) => p.locator(".maplibregl-canvas"), fit: "viewport" };
const code: Landmark = { name: "embed code", locator: (p) => p.locator('textarea[spellcheck="false"]') };
const preview: Landmark = { name: "preview frame", locator: (p) => p.locator("iframe") };
const logo: Landmark = { name: "logo", locator: (p) => p.getByRole("link", { name: /CULTURE MAP/ }) };

// The event filter and the search creator have a text field, so they log FE-806 on `next dev` (the dev pass); FE-806 is
// proven in jsdom (test/suggestions/field-input-key.test.tsx) and left out of the load check here, as in events.spec.ts.
const KEY_SPREAD = /A props object containing a "key" prop is being spread into JSX/;
test.describe("render check: more routes", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [path, status] of [
    ["/en/does-not-exist", 404],
    ["/en/500", 500],
  ] as const) {
    test(`${path} answers ${status} and draws header, main content and footer in English`, async ({ page }) => {
      await expectRendered(page, { path, status, landmarks: [header, main, footer] });
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  }

  for (const [path, lang] of [
    ["/veranstaltungen/tet=20", "de"],
    ["/en/events/tet=20", "en"],
  ] as const) {
    test(`${path} draws the filtered event list`, async ({ page, map: mapHelper }) => {
      await expectRendered(page, {
        path,
        known: [KEY_SPREAD], // FE-806
        ready: async () => {
          await mapHelper.waitForCanvas();
          await mapHelper.waitForIdle();
        },
        landmarks: [header, main, map],
      });
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
    });
  }

  for (const path of ["/en/embed/create/search", "/en/embed/create/select", "/en/embed/create/tour"]) {
    test(`${path} draws header, options, code and preview`, async ({ page }) => {
      await expectRendered(page, {
        path,
        known: path.endsWith("/search") ? [KEY_SPREAD] : [], // FE-806: the search creator has a text field
        ready: async () => {
          await expect(code.locator(page)).toBeVisible();
        },
        landmarks: [header, main, code, preview],
      });
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  }

  for (const path of ["/en/embed/search", "/en/embed/tour/tour-complete-en"]) {
    test(`${path} draws logo and map, without the site frame`, async ({ page, map: mapHelper }) => {
      await expectRendered(page, {
        path,
        shell: (p) => logo.locator(p).first(),
        ready: async () => {
          await mapHelper.waitForCanvas();
          await mapHelper.waitForIdle();
        },
        landmarks: [logo, map],
      });
      await expect(page.getByRole("banner")).toHaveCount(0);
    });
  }
});
