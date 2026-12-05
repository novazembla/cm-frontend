import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import * as theme from "../../../theme/tokens";
import { MOB_DESK, PATHS, declineTracking } from "../events/helpers";
import {
  expectRendered,
  type Landmark,
  type StyleCheck,
} from "./expect-rendered";

// Render check of the event pages (D45): the list and the detail page, German at a phone and a desktop width (the
// event card switches at 720 px), English once per route pair. Both pages sit in the full layout with the map.

const px = (em: string) => parseFloat(em) * 16;

// The header's height is set in components/app/Header.tsx (60 px, 80 px from the `xl` breakpoint of the theme).
const headerHeight = (width: number) =>
  width >= px(theme.breakpoints.xl) ? "80px" : "60px";

const header: Landmark = {
  name: "header",
  locator: (p) => p.getByRole("banner"),
  fit: "viewport",
};
const toolbar: Landmark = {
  name: "toolbar",
  locator: (p) => p.getByRole("navigation", { name: "Werkzeuge" }),
  fit: "viewport",
};
const main: Landmark = {
  name: "main content",
  locator: (p) => p.getByRole("main"),
};
const map: Landmark = {
  name: "map",
  locator: (p) => p.locator(".maplibregl-canvas"),
  fit: "viewport",
};

const forBand = (band: BandName, ...list: Landmark[]) =>
  BANDS[band].width < 720 ? [header, toolbar, ...list] : [header, ...list];

const styles = (width: number): StyleCheck[] => [
  {
    name: "header background",
    target: (p) => p.getByRole("banner"),
    property: "backgroundColor",
    expected: theme.colors.blur.blurredWhite,
  },
  {
    name: "header height",
    target: (p) => p.getByRole("banner"),
    property: "height",
    expected: headerHeight(width),
  },
  {
    name: "body font family",
    target: "body",
    property: "fontFamily",
    expected: new RegExp(theme.fonts.body),
  },
];

test.describe("render check: event list", { tag: MOB_DESK }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/veranstaltungen draws header, list and map with the theme's styles", async ({
    page,
    mock,
    map: mapHelper,
  }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, {
      path: PATHS.listDe,
      ready: async (p: Page) => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
        await mock.waitForRequest("events");
        await p
          .getByRole("heading", { level: 2 })
          .first()
          .waitFor({ state: "visible" });
      },
      landmarks: forBand(band, main, map),
      styles: styles(BANDS[band].width),
    });
  });

  test("/veranstaltung/<slug> draws header, event and map with the theme's styles", async ({
    page,
    map: mapHelper,
  }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, {
      path: PATHS.detailDe("event-complete"),
      ready: async (p: Page) => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
        await p
          .getByRole("heading", { level: 1 })
          .first()
          .waitFor({ state: "visible" });
      },
      landmarks: forBand(band, main, map),
      styles: styles(BANDS[band].width),
    });
  });
});

test.describe("render check: event pages in English", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/en/events draws header, list and map", async ({
    page,
    mock,
    map: mapHelper,
  }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, {
      path: "/en/events",
      ready: async () => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
        await mock.waitForRequest("events");
      },
      landmarks: forBand(band, main, map),
    });
  });

  test("/en/event/<slug> draws header, event and map", async ({
    page,
    map: mapHelper,
  }, testInfo) => {
    const band = testInfo.project.name as BandName;
    await expectRendered(page, {
      path: "/en/event/event-complete-en",
      ready: async (p: Page) => {
        await mapHelper.waitForCanvas();
        await mapHelper.waitForIdle();
        await p
          .getByRole("heading", { level: 1 })
          .first()
          .waitFor({ state: "visible" });
      },
      landmarks: forBand(band, main, map),
    });
  });
});

test.describe("render check: the export dialog of an event on a phone", {
  tag: ["@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("/veranstaltung/<slug>: twelve dates scroll inside the dialog, nothing sticks out sideways and the export button is in reach", async ({
    page,
  }) => {
    // low enough that twelve rows are taller than the dialog
    await page.setViewportSize({ width: 390, height: 560 });
    await page.goto(PATHS.detailDe("event-12-dates"));
    await page
      .getByRole("button", { name: "Termin(e) als iCal/ICS exportieren" })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Termin(e) in den Kalender exportieren",
    });
    await expect(dialog).toBeVisible();

    const overflow = await dialog.evaluate((el) => ({
      page: document.documentElement.scrollWidth - window.innerWidth,
      dialog: el.scrollWidth - el.clientWidth,
    }));
    expect(
      overflow.page,
      "the page does not scroll sideways"
    ).toBeLessThanOrEqual(0);
    expect(
      overflow.dialog,
      "the dialog does not scroll sideways"
    ).toBeLessThanOrEqual(0);

    const scroller = dialog.locator("[data-scroll=dates]");
    expect(
      await scroller.evaluate((el) => el.scrollHeight > el.clientHeight),
      "the table scrolls inside the dialog"
    ).toBe(true);

    await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect(dialog.getByRole("row").last()).toBeInViewport();
    await expect(
      dialog.getByRole("button", { name: "12 Termine exportieren" })
    ).toBeInViewport();
  });
});
