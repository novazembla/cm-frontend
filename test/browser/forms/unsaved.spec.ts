import type { Dialog } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  TEXT,
  declineTracking,
  openForm,
  titleInput,
  type Form,
  type Lang,
} from "./helpers";

// F5 leaving a form with unsaved changes: a confirmation on a route change and the browser's own prompt on closing.
// Browser-only reasons: the real router and its dialog, and `beforeunload`. The blocking rule itself (when it blocks,
// the message in both languages, the form after a submit) is proven in jsdom (test/suggestions/form-navigation-block.test.tsx).
// The location form runs in German and, once for its route pair, in English.

const FORMS: Array<{ form: Form; lang: Lang }> = [
  { form: "location", lang: "de" },
  { form: "location", lang: "en" },
];
const LOGO: Record<Lang, RegExp> = { de: /KULTURKARTE/, en: /CULTURE MAP/ };

test.describe("unsaved changes", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const { form, lang } of FORMS) {
    test(`F5-1 ${form} form (${lang}): a route change asks first; staying keeps the form, leaving goes on`, async ({
      page,
    }) => {
      const dialogs: Array<{ type: string; message: string }> = [];
      let answer: "dismiss" | "accept" = "dismiss";
      page.on("dialog", (d: Dialog) => {
        dialogs.push({ type: d.type(), message: d.message() });
        return answer === "accept" ? d.accept() : d.dismiss();
      });
      await openForm(page, form, lang);
      const start = page.url();
      await titleInput(page).fill("Unsaved venue");
      const logo = page
        .getByRole("banner")
        .getByRole("link", { name: LOGO[lang] })
        .first();

      await logo.click();
      await expect.poll(() => dialogs.length).toBe(1);
      expect(dialogs[0]).toEqual({
        type: "confirm",
        message: TEXT[lang].unsaved,
      });
      await expect(titleInput(page)).toHaveValue("Unsaved venue");
      expect(page.url()).toBe(start);

      answer = "accept";
      await logo.click();
      await expect.poll(() => dialogs.length).toBe(2);
      await expect(page).not.toHaveURL(start);
    });
  }

  test("F5-3 closing the tab of a changed form raises the browser's own prompt", async ({
    page,
  }) => {
    const seen: string[] = [];
    page.on("dialog", (d) => {
      seen.push(d.type());
      return d.dismiss();
    });
    await openForm(page, "location", "de");
    await titleInput(page).fill("Unsaved venue");
    await page.close({ runBeforeUnload: true });
    await expect.poll(() => seen).toEqual(["beforeunload"]);
    expect(page.isClosed()).toBe(false);
  });
});
