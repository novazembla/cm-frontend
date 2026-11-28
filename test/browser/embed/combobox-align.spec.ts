import { expect, test } from "../fixtures";
import { declineTracking } from "./helpers";
import { must } from "../../support/must";

// The search box of the select creator is a combobox: typed text opens a list of results under the input. Browser-only
// reason: where the list is drawn is layout. The list is meant to be a dropdown under the input: its left edge on the
// input's, at least as wide, its top right under the input's bottom. The combobox positions the list at the input's width
// with a small gap between the field and the list, so a top within 0 to 12 px below the
// input's bottom allows the gap plus the list's 1 px border and rounding; the horizontal tolerance is 2 px (a border and
// rounding). The search runs after a pause (a timer), so the test runs on the flowing clock.
test.describe("select creator: the result list of the search box", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("the result list lines up with the search input: same left edge, not narrower, right under it", async ({
    page,
  }) => {
    await page.goto("/embed/create/select");
    const input = page.locator("form input").first();
    await input.fill("Location");
    const list = page.getByRole("listbox");
    await expect(page.getByRole("option").first()).toBeVisible();

    const fieldBox = await input.boundingBox();
    const menuBox = await list.boundingBox();
    expect(fieldBox, "the search input has a box").not.toBeNull();
    expect(menuBox, "the result list has a box").not.toBeNull();
    const field = must(fieldBox);
    const menu = must(menuBox);
    expect(
      Math.abs(menu.x - field.x),
      "left edge of the list against the input"
    ).toBeLessThanOrEqual(2);
    expect(
      menu.width,
      "width of the list against the input"
    ).toBeGreaterThanOrEqual(field.width - 2);
    const gap = menu.y - (field.y + field.height);
    expect(
      gap,
      "top of the list below the bottom of the input"
    ).toBeGreaterThanOrEqual(0);
    expect(
      gap,
      "top of the list below the bottom of the input"
    ).toBeLessThanOrEqual(12);
  });

  // Browser-only reason: the announcement is made by a live region after a pause of the library's own, on the real clock.
  test("the result count announced to screen readers is in the language of the page", async ({
    page,
  }) => {
    await page.goto("/embed/create/select");
    await page.locator("form input").first().fill("Location");
    await expect(page.getByRole("option").first()).toBeVisible();
    const status = page.locator('[data-live-announcer][role="status"]');
    await expect(status, "the result count is announced").not.toHaveText("");
    await expect(
      status,
      "the announcement is not English on a German page"
    ).not.toHaveText(/\bresults?\b/i);
  });
});
