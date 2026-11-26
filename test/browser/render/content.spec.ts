import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { declineTracking } from "../shell/helpers";
import { homeCards } from "../content/helpers";
import { expectRendered, type Landmark } from "./expect-rendered";

// Render check of the content pages (D45): the home page, the tours list, a tour, a tour stop, the introduction, a
// location and a content page. The home page looks different per band (D41), the others at phone and desktop. English
// once per route pair.

const header: Landmark = { name: "header", locator: (p) => p.getByRole("banner"), fit: "viewport" };
const main: Landmark = { name: "main content", locator: (p) => p.getByRole("main") };
const toolbar: Landmark = { name: "toolbar", locator: (p) => p.getByRole("navigation", { name: "Werkzeuge" }), fit: "viewport" };
const map: Landmark = { name: "map", locator: (p) => p.locator(".maplibregl-canvas"), fit: "viewport" };

/** The landmarks of a band: the toolbar only exists below 720 px. */
const forBand = (band: BandName, ...list: Landmark[]) => (BANDS[band].width < 720 ? [header, toolbar, ...list] : [header, ...list]);

// FE-1107: the arrow of the mission statement is an anchor inside an anchor; React logs it as a DOM nesting warning on
// `next dev`. The warning is left out of the load check of the home page; the bug has its own [BUG] test below.
// React logs it twice, with the tags as arguments: "In HTML, %s cannot be a descendant of <%s>." ("<a>", "a") and
// "<%s> cannot contain a nested %s." ("a", "<a>").
const NESTED_ANCHOR = /cannot be a descendant of <%s>\.[\s\S]* <a> a\b/;
const NESTED_ANCHOR_PARENT = /<%s> cannot contain a nested %s\.[\s\S]* a <a>/;
const KNOWN_ON_HOME = [NESTED_ANCHOR, NESTED_ANCHOR_PARENT]; // FE-1107

const TOUR = "tour-complete-de";
const PAGES = [
  { name: "tours list", de: "/touren", en: "/en/tours" },
  { name: "tour", de: `/tour/${TOUR}`, en: "/en/tour/tour-complete-en" },
  { name: "tour stop", de: `/tour/${TOUR}/2`, en: "/en/tour/tour-complete-en/2" },
  { name: "tour introduction", de: `/tour/${TOUR}/0`, en: "/en/tour/tour-complete-en/0" },
  { name: "location", de: "/ort/location-complete-de", en: "/en/location/location-complete-en" },
  { name: "content page", de: "/seite/impressum", en: "/en/page/page-published-en" },
] as const;

test.describe("render check: home page", { tag: ["@mobile", "@tablet", "@tablet-landscape", "@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/ draws header, content and map", async ({ page, map: mapHelper }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, {
      path: "/",
      ready: async () => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
      },
      known: KNOWN_ON_HOME,
      landmarks: forBand(band, main, map),
    });
  });
});

test.describe("render check: home page in English", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/en draws header, content and map", async ({ page, map: mapHelper }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, {
      path: "/en",
      ready: async () => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
      },
      known: KNOWN_ON_HOME,
      landmarks: forBand(band, main, map),
    });
  });
});

test.describe("render check: anchors of the home page", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("[BUG] FE-1107 the mission statement's arrow is one link, not a link inside a link", async ({ page, map: mapHelper }) => {
    await page.goto("/");
    await mapHelper.waitForCanvas();
    await mapHelper.waitForIdle();
    await expect(page.getByText(homeCards().missionStatement.de, { exact: true })).toBeVisible();
    expect(await page.locator("a a").count()).toBe(0);
  });
});

for (const { name, de, en } of PAGES) {
  test.describe(`render check: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`${de} draws header, content and map`, async ({ page, map: mapHelper }, testInfo) => {
      const band = testInfo.project.name as BandName;
      await expectRendered(page, {
        path: de,
        ready: async () => {
          await mapHelper.waitForCanvas();
          await mapHelper.waitForIdle();
        },
        landmarks: forBand(band, main, map),
      });
    });
  });

  test.describe(`render check: ${name} in English`, { tag: ["@desktop"] }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`${en} draws header, content and map`, async ({ page, map: mapHelper }, testInfo) => {
      const band = testInfo.project.name as BandName;
      await expectRendered(page, {
        path: en,
        ready: async () => {
          await mapHelper.waitForCanvas();
          await mapHelper.waitForIdle();
        },
        landmarks: forBand(band, main, map),
      });
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  });
}
