import { expect, test } from "../fixtures";
import { declineTracking, openForm } from "./helpers";
import { must } from "../../support/must";

// The event suggestion form's text limits. Browser-only reason: real typing and pasting against a native
// `maxLength` (jsdom does not enforce it on typed or pasted text) and the computed colour of the counter. The counter
// text, the 2000/2001 submit and the yup guards are proven in jsdom (test/suggestions/field-limits.test.tsx).

test.describe("event suggestion form limits", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [name, label] of [["organiser", /^Veranstalter/]] as const) {
    test(`the ${name} field holds at most 500 characters, typed or pasted`, async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await openForm(page, "event", "de");
      const field = page.getByLabel(label);

      await field.click();
      await field.pressSequentially("a".repeat(510));
      await expect(field).toHaveValue("a".repeat(500));

      await field.fill("");
      await page.evaluate(
        (text) => navigator.clipboard.writeText(text),
        "b".repeat(600)
      );
      await field.click();
      await page.keyboard.press("ControlOrMeta+V");
      await expect(field).toHaveValue("b".repeat(500));
    });
  }

  test("the description is not cut at 2000 characters: 2001 stay in the field and the counter says so", async ({
    page,
  }) => {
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

  test("the counter stays visible while the field has the focus", async ({
    page,
  }) => {
    await openForm(page, "event", "de");
    const field = page.getByLabel(/^Beschreibung/);
    const counter = page.locator("#description-counter");
    await field.click();
    await field.pressSequentially("abc");
    await expect(field).toBeFocused();
    // the counter takes no pointer events, so the topmost element at its centre is either the counter (it is on top) or the field
    const onTop = await counter.evaluate((el) => {
      el.style.pointerEvents = "auto";
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2
      );
      el.style.pointerEvents = "";
      return !!hit && el.contains(hit);
    });
    expect(onTop, "the counter is drawn above the focused field").toBe(true);
  });

  test("the last line of a long text ends above the counter", async ({
    page,
  }) => {
    await openForm(page, "event", "de");
    const field = page.getByLabel(/^Beschreibung/);
    const counter = page.locator("#description-counter");
    await field.fill("asfdadf ".repeat(300));
    await field.evaluate((el) => (el.scrollTop = el.scrollHeight));
    const room = await field.evaluate(
      (el, counterEl) => {
        const box = el.getBoundingClientRect();
        const c = (counterEl as HTMLElement).getBoundingClientRect();
        // the text's last line ends where the content box ends: the bottom border and padding stay free
        const style = getComputedStyle(el);
        const textBottom =
          box.bottom -
          parseFloat(style.borderBottomWidth) -
          parseFloat(style.paddingBottom);
        return { textBottom, counterTop: c.top };
      },
      await counter.elementHandle()
    );
    expect(
      room.textBottom,
      "the text ends above the counter's top"
    ).toBeLessThanOrEqual(room.counterTop);
  });

  test("above the limit the counter has the colour of the error text", async ({
    page,
  }) => {
    await openForm(page, "event", "de");
    const field = page.getByLabel(/^Beschreibung/);
    await field.fill("a".repeat(2001));
    await field.blur();
    // the error text is the first element the field points to (the counter is the last)
    await expect(field).toHaveAttribute("aria-invalid", "true");
    const errorId = must(await field.getAttribute("aria-describedby")).split(
      " "
    )[0];
    const error = page.locator(`[id="${errorId}"]`);
    await expect(error).toBeVisible();
    const errorColour = await error.evaluate(
      (el) => getComputedStyle(el).color
    );
    const counterColour = await page
      .locator("#description-counter [data-over-limit='true']")
      .evaluate((el) => getComputedStyle(el).color);
    expect(counterColour).toBe(errorColour);
  });

  test("the counter changes its colour above 2000 characters", async ({
    page,
  }) => {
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
    expect(
      await looks(),
      "text and background colour of the counter above the limit differ from those at the limit"
    ).not.toBe(atLimit);
  });
});
