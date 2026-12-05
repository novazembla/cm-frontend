import { expect, test } from "../fixtures";
import { MOB_DESK, card, cards, declineTracking, openList } from "./helpers";
import { must } from "../../support/must";

// The event card has two layouts that switch at 720 px (ListedEvent): one phone and one desktop band. What the card
// says (date, time, title, category, place), the count, the empty and the error state and the English twin are
// jsdom tests (test/events/event-list.test.tsx).
test.describe("event card layout (a browser: the placed boxes, switching at 720 px)", {
  tag: MOB_DESK,
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("E4-2 below 720 px the date sits above the title of a card, from 720 px beside it", async ({
    page,
    mock,
  }) => {
    await openList(page, mock);
    const link = card(page, "Event: today (DE)");
    const article = cards(page).filter({ has: link });
    // no closing \b: on the desktop card the time follows the date after a <br>, which adds no text between them
    const dateBox = must(
      await article.getByText(/\b28\.3\.2030/).boundingBox()
    );
    // the heading holds the title (the link inside it is an inline box that reaches above the line)
    const titleBox = must(
      await article.getByRole("heading", { level: 2 }).boundingBox()
    );
    if (must(page.viewportSize()).width >= 720) {
      // two columns: the date is left of the title, on the same row
      expect(dateBox.x + dateBox.width).toBeLessThanOrEqual(titleBox.x + 1);
      expect(Math.abs(dateBox.y - titleBox.y)).toBeLessThan(
        titleBox.height + 8
      );
    } else {
      // one column: the date is above the title, both start at the left edge of the card
      expect(dateBox.y + dateBox.height).toBeLessThanOrEqual(titleBox.y + 1);
      expect(Math.abs(dateBox.x - titleBox.x)).toBeLessThan(4);
    }
  });
});
