import { expect, test } from "../fixtures";
import { declineTracking, openForm } from "./helpers";

// The event suggestion form's text limits. Browser-only reason: real typing and pasting against a native
// `maxLength` (jsdom does not enforce it on typed or pasted text) and the computed colour of the counter. The counter
// text, the 2000/2001 submit and the yup guards are proven in jsdom (test/suggestions/field-limits.test.tsx).

test.describe("event suggestion form limits", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [name, label] of [
    ["organiser", /^Veranstalter/],
    ["address", /^Veranstaltungsort/],
  ] as const) {
    test(`the ${name} field holds at most 500 characters, typed or pasted`, async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await openForm(page, "event", "de");
      const field = page.getByLabel(label);

      await field.click();
      await field.pressSequentially("a".repeat(510));
      await expect(field).toHaveValue("a".repeat(500));

      await field.fill("");
      await page.evaluate((text) => navigator.clipboard.writeText(text), "b".repeat(600));
      await field.click();
      await page.keyboard.press("ControlOrMeta+V");
      await expect(field).toHaveValue("b".repeat(500));
    });
  }

  test("the description is not cut at 2000 characters: 2001 stay in the field and the counter says so", async ({ page }) => {
    await openForm(page, "event", "de");
    const field = page.getByLabel(/^Beschreibung/);
    const counter = page.locator("#description-counter");

    await field.click();
    await field.pressSequentially("a".repeat(2000));
    await expect(field).toHaveValue("a".repeat(2000));
    await expect(counter).toContainText("2000/2000");
    await expect(counter.locator("[data-over-limit='false']")).toHaveCount(1);

    await field.pressSequentially("a");
    await expect(field).toHaveValue("a".repeat(2001));
    await expect(counter).toContainText("2001/2000");
    await expect(counter.locator("[data-over-limit='true']")).toHaveCount(1);
  });

  test("the counter changes its colour above 2000 characters", async ({ page }) => {
    await openForm(page, "event", "de");
    const field = page.getByLabel(/^Beschreibung/);
    const counter = page.locator("#description-counter [data-over-limit]");
    const looks = () =>
      counter.evaluate((el) => {
        const style = getComputedStyle(el);
        return `${style.color} on ${style.backgroundColor}`;
      });

    await field.click();
    await field.pressSequentially("a".repeat(2000));
    await expect(counter).toHaveAttribute("data-over-limit", "false");
    const atLimit = await looks();

    await field.pressSequentially("a");
    await expect(counter).toHaveAttribute("data-over-limit", "true");
    expect(await looks(), "text and background colour of the counter above the limit differ from those at the limit").not.toBe(atLimit);
  });
});
