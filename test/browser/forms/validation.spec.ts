import { expect, test } from "../fixtures";
import { TEXT, declineTracking, openForm, titleInput } from "./helpers";
import { must } from "../../support/must";

// F1-3 a failed submit scrolls the first invalid field into view. Browser-only reason: a real scroll position (jsdom
// only sees that `scrollIntoView` is called, test/suggestions/location-form.test.tsx). The messages themselves and
// which field is first are proven in jsdom. Title and description are filled in, so the first invalid field is the
// street, well below the top: a page that only scrolled to the top would not pass.

test.describe("failed submit", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("F1-3 the page scrolls from the submit button to the first invalid field and centres it", async ({
    page,
  }) => {
    await openForm(page, "location", "de");
    await titleInput(page).fill("Mural hall");
    await page
      .getByLabel(/^Deutsche Kurzbeschreibung/)
      .fill("Eine Halle mit Wandbildern");
    const street = page.getByLabel(/^Straße/);
    const submit = page.getByRole("button", {
      name: TEXT.de.submit,
      exact: true,
    });
    await submit.scrollIntoViewIfNeeded();
    const scrolled = await page.evaluate(() => window.scrollY);
    await submit.click();

    // the smooth scroll has ended when the position is the same on two reads
    let last = -1;
    await expect
      .poll(
        async () => {
          const now = await page.evaluate(() => window.scrollY);
          const stable = now === last;
          last = now;
          return stable;
        },
        { message: "the scroll position settles" }
      )
      .toBe(true);

    const end = await page.evaluate(() => window.scrollY);
    expect(end, "the page moved up from the submit button").toBeLessThan(
      scrolled
    );
    expect(
      end,
      "the first invalid field is not at the top of the page"
    ).toBeGreaterThan(0);
    const height = must(page.viewportSize()).height;
    const box = must(await street.boundingBox());
    expect(
      Math.abs(box.y + box.height / 2 - height / 2),
      "the street field is in the middle of the screen"
    ).toBeLessThan(8);
  });
});
