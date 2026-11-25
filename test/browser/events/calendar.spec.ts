import { expect, test } from "../fixtures";
import { TEXT, card, dayButton, declineTracking, hasDateWindow, openList, pickRange, settled } from "./helpers";

// The calendar of the date range: the one interaction of the date ranges that needs a browser (clicks on real
// buttons, the drawn width of the table). What the ranges ask for, the clock-change days, the month buttons and the
// texts are jsdom tests (test/events). The page runs on the pinned clock: Thursday 28 March 2030, 10:37 in Berlin.
test.describe("calendar of the own date (a browser: the drawn width, a click on a day)", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("E2-1 'Eigenes Datum wählen' draws the calendar inside the viewport, and a click on a day lists that day's events", async ({ page, mock }) => {
    await openList(page, mock);
    await pickRange(page, TEXT.own);
    await expect(page.getByText(TEXT.month.march, { exact: true })).toBeVisible();

    // the calendar lies inside the viewport, and nothing scrolls sideways
    const box = (await page.getByRole("table").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await dayButton(page, 30).click();
    await settled(page, mock, hasDateWindow);
    await expect(card(page, "Event: this weekend (DE)")).toBeVisible();
    await expect(card(page, "Event: today (DE)")).toHaveCount(0);
    await expect(page).toHaveURL(/\/veranstaltungen\/date=ownDate&customDate=2030-03-30$/);
  });
});
