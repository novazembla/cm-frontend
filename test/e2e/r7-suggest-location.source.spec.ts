import { expect, test } from "./fixtures";
import { h1, type Lang } from "./helpers";

// R7 suggest a location. It writes a suggestion into the API's database, so it runs only in source mode
// (`*.source.spec.ts` is ignored by the config otherwise): that database is thrown away with the run.

const LANGS: Lang[] = ["de", "en"];
const PAGE: Record<
  Lang,
  { path: string; title: string; terms: RegExp; submit: string; thanks: string }
> = {
  de: {
    path: "/ort-vorschlagen",
    title: "Kulturellen Ort vorschlagen",
    terms: /Datenverarbeitung/,
    submit: "Vorschlag abschicken",
    thanks: "Vielen Dank! Ihr Ortsvorschlag wurde gespeichert",
  },
  en: {
    path: "/en/suggest-a-location",
    title: "Suggest a location",
    terms: /I accept the terms and conditions/,
    submit: "Submit suggestion",
    thanks: "Thank you! Your suggestion has been successfully submitted",
  },
};

for (const lang of LANGS) {
  test(`R7-1 ${lang}: a filled-in suggestion is accepted and the page says thank you`, async ({
    page,
    map,
  }) => {
    const p = PAGE[lang];
    await page.goto(p.path);
    await map.waitForCanvas();
    await expect(h1(page, p.title)).toBeVisible();

    // the fields have their own ids (the title input shares its id with the heading, so it is found by its name)
    await page
      .locator('input[name="title"]')
      .fill(`E2E suggestion ${lang} ${Date.now()}`);
    await page
      .locator("#description")
      .fill("A short description written by an end-to-end test.");
    await page.locator("#street1").fill("Siegfriedstr.");
    await page.locator("#houseNumber").fill("11");
    await page.locator("#postCode").fill("10365");
    await page.locator("#suggestionSubmittersName").fill("E2E Tester");
    await page
      .locator("#suggestionSubmittersEmail")
      .fill("e2e-tester@example.com");
    await page.getByText(p.terms).click();

    await page.getByRole("button", { name: p.submit, exact: true }).click();
    await expect(page.getByText(p.thanks, { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: p.submit, exact: true })
    ).toHaveCount(0);
  });
}
