import { readFileSync } from "node:fs";
import { expect, test } from "../fixtures";
import {
  MOB_DESK,
  PATHS,
  TEXT,
  card,
  declineTracking,
  openList,
  recordedEvent,
} from "./helpers";
import { must } from "../../support/must";

// The event page needs a browser for the folded list of dates (a height that changes with a click, and a start height
// that depends on the band), the highlight on the real map, and the way from the list to an event and back. What the
// page shows (dates, times, ticket lines, places, the English twin) is a jsdom test (test/events/event-detail-page).
// The page runs on the pinned clock: Thursday 28 March 2030, 10:37 in Berlin.

test.describe("folded list of dates (a browser: the height of the folded block, per band)", {
  tag: MOB_DESK,
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("E5-3 twelve upcoming dates: the list is folded, 'Alle anzeigen' opens it, 'Weniger anzeigen' folds it", async ({
    page,
  }) => {
    await page.goto(PATHS.detailDe("event-12-dates"));
    const block = page
      .getByText(TEXT.upcomingDates, { exact: true })
      .locator("xpath=..");
    await expect(block).toBeVisible();

    // Offsets from the top of the block, not from the viewport: a click may scroll the page first (mobile).
    const offset = async (button: typeof block) => {
      const [b, t] = [await button.boundingBox(), await block.boundingBox()];
      expect(b, "the button has a box").not.toBeNull();
      expect(t, "the block has a box").not.toBeNull();
      return must(b).y - must(t).y;
    };
    const more = block.getByText(TEXT.showAll, { exact: true });
    const folded = await offset(more);
    await more.click();
    const less = block.getByText(TEXT.showLess, { exact: true });
    await expect(less).toBeVisible();
    await expect.poll(() => offset(less)).toBeGreaterThan(folded + 40);

    await less.click();
    await expect(block.getByText(TEXT.showAll, { exact: true })).toBeVisible();
    await expect
      .poll(() => offset(block.getByText(TEXT.showAll, { exact: true })))
      .toBeLessThan(folded + 2);
  });
});

test.describe("two columns of dates (a browser: the alignment of the rows)", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("the times of the list share one right edge, about 30 px right of the dates", async ({
    page,
  }) => {
    await page.goto(PATHS.detailDe("event-complete"));
    const block = page
      .getByText(TEXT.upcomingDates, { exact: true })
      .locator("xpath=..");
    await expect(block).toBeVisible();
    const cells = await block.evaluate((el) => {
      const spans = Array.from(el.querySelectorAll("span"));
      const rect = (s: Element) => s.getBoundingClientRect();
      return spans.map((s, i) => ({
        column: i % 2,
        left: rect(s).left,
        right: rect(s).right,
      }));
    });
    const dates = cells.filter((c) => c.column === 0);
    const times = cells.filter((c) => c.column === 1);
    expect(times).toHaveLength(4);
    const edge = times[0].right;
    for (const t of times)
      expect(Math.abs(t.right - edge)).toBeLessThanOrEqual(1);
    const dateEdge = Math.max(...dates.map((d) => d.right));
    const timeStart = Math.min(...times.map((t) => t.left));
    expect(timeStart - dateEdge).toBeGreaterThanOrEqual(25);
    expect(timeStart - dateEdge).toBeLessThanOrEqual(35);
  });
});

test.describe("event page on the real map and across pages", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("E5-6 three places: the map draws the highlight of the first place only", async ({
    page,
    map,
  }) => {
    const event = recordedEvent("event-3-locations-de");
    await page.goto(PATHS.detailDe("event-3-locations"));
    await map.waitForCanvas();
    await map.waitForMapReady("highlights");
    const drawn = await map.uniqueFeatures("highlights");
    expect(drawn.map((f) => f.properties.id)).toEqual([
      `loc-${event.locations[0].id}`,
    ]);
  });

  test("E4-3 E5-8 the title of a card opens the event page, and the back arrow returns to the list", async ({
    page,
    mock,
  }) => {
    await openList(page, mock);
    await card(page, "Event: today (DE)").click();
    await expect(page).toHaveURL(/\/veranstaltung\/event-today-de$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Event: today (DE)",
        exact: true,
      })
    ).toBeVisible();
    await page
      .getByRole("link", { name: new RegExp(TEXT.back) })
      .first()
      .click();
    await expect(page).toHaveURL(/\/veranstaltungen(\/.*)?$/);
    await expect(card(page, "Event: today (DE)")).toBeVisible();
  });
});

test.describe("export dates as .ics (a browser: focus, Escape and a real download)", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  const count = (text: string, needle: string) => text.split(needle).length - 1;

  test("de: the dialog takes the focus, Escape closes it and returns the focus; a row and the ticked dates download as files", async ({
    page,
  }) => {
    await page.goto(PATHS.detailDe("event-complete"));
    const button = page.getByRole("button", {
      name: "Termin(e) als iCal/ICS exportieren",
    });
    await button.click();
    const dialog = page.getByRole("dialog", {
      name: "Termin(e) in den Kalender exportieren",
    });
    await expect(dialog).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .querySelector("[role=dialog]")
              ?.contains(document.activeElement) === true
        )
      )
      .toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();

    await button.click();
    await expect(dialog).toBeVisible();

    const one = page.waitForEvent("download");
    await dialog
      .getByRole("button", { name: /^30\.3\.2030 .* als \.ics herunterladen$/ })
      .click();
    const single = await one;
    expect(single.suggestedFilename()).toBe("event-complete-de-2030-03-30.ics");
    const singleText = readFileSync(await single.path(), "utf8");
    expect(count(singleText, "BEGIN:VEVENT")).toBe(1);
    expect(singleText.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(singleText.endsWith("END:VCALENDAR\r\n")).toBe(true);

    const all = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "4 Termine exportieren" }).click();
    const several = await all;
    expect(several.suggestedFilename()).toBe("event-complete-de.ics");
    expect(
      count(readFileSync(await several.path(), "utf8"), "BEGIN:VEVENT")
    ).toBe(4);
  });

  test("en: the route twin offers the same export with the English file name and addresses", async ({
    page,
  }) => {
    await page.goto("/en/event/event-complete-en");
    await page
      .getByRole("button", { name: "Export date(s) as iCal/ICS" })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Export date(s) to your calendar",
    });
    await expect(dialog).toBeVisible();
    const download = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Export 4 dates" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("event-complete-en.ics");
    const text = readFileSync(await file.path(), "utf8");
    expect(count(text, "BEGIN:VEVENT")).toBe(4);
    expect(text).toContain("/en/event/event-complete-en/");
  });
});
