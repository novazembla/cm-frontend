import { expect, test } from "../fixtures";
import { MOB_DESK, PATHS, TEXT, card, declineTracking, openList, recordedEvent } from "./helpers";

// The event page needs a browser for the folded list of dates (a height that changes with a click, and a start height
// that depends on the band), the highlight on the real map, and the way from the list to an event and back. What the
// page shows (dates, times, ticket lines, places, the English twin) is a jsdom test (test/events/event-detail-page).
// The page runs on the pinned clock: Thursday 28 March 2030, 10:37 in Berlin.

test.describe("folded list of dates (a browser: the height of the folded block, per band)", { tag: MOB_DESK }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("E5-3 twelve upcoming dates: the list is folded, 'Alle anzeigen' opens it, 'Weniger anzeigen' folds it", async ({ page }) => {
    await page.goto(PATHS.detailDe("event-12-dates"));
    const block = page.getByText(TEXT.upcomingDates, { exact: true }).locator("xpath=..");
    await expect(block).toBeVisible();

    // Offsets from the top of the block, not from the viewport: a click may scroll the page first (mobile).
    const offset = async (button: typeof block) => {
      const [b, t] = [await button.boundingBox(), await block.boundingBox()];
      expect(b, "the button has a box").not.toBeNull();
      expect(t, "the block has a box").not.toBeNull();
      return b!.y - t!.y;
    };
    const more = block.getByText(TEXT.showAll, { exact: true });
    const folded = await offset(more);
    await more.click();
    const less = block.getByText(TEXT.showLess, { exact: true });
    await expect(less).toBeVisible();
    await expect.poll(() => offset(less)).toBeGreaterThan(folded + 40);

    await less.click();
    await expect(block.getByText(TEXT.showAll, { exact: true })).toBeVisible();
    await expect.poll(() => offset(block.getByText(TEXT.showAll, { exact: true }))).toBeLessThan(folded + 2);
  });
});

test.describe("event page on the real map and across pages", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("E5-6 three places: the map draws the highlight of the first place only", async ({ page, map }) => {
    const event = recordedEvent("event-3-locations-de");
    await page.goto(PATHS.detailDe("event-3-locations"));
    await map.waitForCanvas();
    await map.waitForMapReady("highlights");
    const drawn = await map.uniqueFeatures("highlights");
    expect(drawn.map((f) => f.properties.id)).toEqual([`loc-${event.locations[0].id}`]);
  });

  test("E4-3 E5-8 the title of a card opens the event page, and the back arrow returns to the list", async ({ page, mock }) => {
    await openList(page, mock);
    await card(page, "Event: today (DE)").click();
    await expect(page).toHaveURL(/\/veranstaltung\/event-today-de$/);
    await expect(page.getByRole("heading", { level: 1, name: "Event: today (DE)", exact: true })).toBeVisible();
    await page.getByRole("link", { name: new RegExp(TEXT.back) }).first().click();
    await expect(page).toHaveURL(/\/veranstaltungen(\/.*)?$/);
    await expect(card(page, "Event: today (DE)")).toBeVisible();
  });
});
