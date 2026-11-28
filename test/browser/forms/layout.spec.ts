import { expect, test } from "../fixtures";
import { bandOf, declineTracking, openForm, type Form } from "./helpers";
import { must } from "../../support/must";

// F6 the two-column rows of the forms per band. A row is two columns from 768 px (the `md` break of the theme) and
// one column below; nothing sticks out of the screen in either case. Browser-only reason: applied layout at a
// breakpoint. One band on each side of the switch: the phone (390 px) below it, the tablet (768 px, the first width
// above it) from it.

const BANDS = ["@mobile", "@tablet"];

test.describe("form layout per band", { tag: BANDS }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("F6-1 street and house number, post code and city share a row from 768 px and stack below", async ({
    page,
  }, info) => {
    const { width } = bandOf(info);
    await openForm(page, "location", "de");
    const box = async (name: RegExp) =>
      must(await page.getByLabel(name).boundingBox());
    for (const [a, b] of [
      [/^Straße/, /^Hausnummer/],
      [/^Postleitzahl/, /^Stadt/],
    ] as const) {
      const [first, second] = [await box(a), await box(b)];
      if (width >= 768) {
        expect(
          Math.abs(first.y - second.y),
          `${a} and ${b} on one line`
        ).toBeLessThan(2);
        expect(second.x).toBeGreaterThan(first.x + first.width - 1);
      } else {
        expect(second.y, `${b} below ${a}`).toBeGreaterThan(
          first.y + first.height - 1
        );
        expect(Math.abs(second.x - first.x)).toBeLessThan(2);
      }
      for (const b of [first, second]) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(width);
      }
    }
  });

  test("F6-2 the dates table has its column heads from 768 px; below, each row labels its own cells", async ({
    page,
  }, info) => {
    const { width } = bandOf(info);
    await openForm(page, "event" satisfies Form, "de");
    const head = page.getByRole("columnheader", { name: "Datum" });
    if (width >= 768) await expect(head).toBeVisible();
    else await expect(head).toHaveCount(0);
    const row = page.locator("tbody tr").first();
    await expect(
      row.getByText("Datum", { exact: true }).first()
    ).toBeAttached();
    for (const input of await row.locator("input").all()) {
      const b = must(await input.boundingBox());
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
  });
});
