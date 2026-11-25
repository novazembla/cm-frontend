import { expect, test } from "../fixtures";
import { declineTracking, PATHS, shellReady } from "./helpers";

// S10 404 and 500, both languages.
const ERR = {
  de: { notFound: "Seite nicht gefunden", server: "Ein interner Fehler verhindert leider die Darstellung dieses Inhaltes" },
  en: { notFound: "Page not found", server: "Oops, an error happened on our server" },
};

test.describe("error pages", { tag: ["@mobile", "@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const lang of ["de", "en"] as const) {
    test(`S10-1 ${lang}: an unknown path answers 404 and shows the not-found page inside the shell`, async ({ page }) => {
      const res = await page.goto(lang === "de" ? PATHS.notFoundDe : PATHS.notFoundEn);
      expect(res!.status()).toBe(404);
      await shellReady(page);
      await expect(page.getByRole("heading", { level: 1, name: ERR[lang].notFound })).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
    });

    test(`[BUG] FE-802 ${lang}: the not-found page sets its own document title`, async ({ page }) => {
      await page.goto(lang === "de" ? PATHS.notFoundDe : PATHS.notFoundEn);
      await shellReady(page);
      await expect(page.getByRole("heading", { level: 1, name: ERR[lang].notFound })).toBeVisible();
      await expect(page).toHaveTitle(new RegExp(`^${ERR[lang].notFound} - `));
    });

    test(`[BUG] FE-802 ${lang}: the 500 page sets its own document title`, async ({ page }) => {
      await page.goto(lang === "de" ? "/500" : "/en/500");
      await shellReady(page);
      await expect(page.getByRole("heading", { level: 1, name: ERR[lang].server })).toBeVisible();
      await expect(page).toHaveTitle(new RegExp(`^${ERR[lang].server} - `));
    });

    test(`S10-2 ${lang}: the 500 page shows its message inside the shell`, async ({ page }) => {
      await page.goto(lang === "de" ? "/500" : "/en/500");
      await shellReady(page);
      await expect(page.getByRole("heading", { level: 1, name: ERR[lang].server })).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
    });
  }

  // the detail routes answer an unknown slug with the not-found page, in both route twins
  for (const path of [
    "/ort/does-not-exist",
    "/en/location/does-not-exist",
    "/veranstaltung/does-not-exist",
    "/en/event/does-not-exist",
    "/tour/does-not-exist",
    "/en/tour/does-not-exist",
    "/seite/does-not-exist",
    "/en/page/does-not-exist",
  ]) {
    test(`S10-3 an unknown slug at ${path} shows the not-found page`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res!.status()).toBe(404);
      await shellReady(page);
      await expect(page.getByRole("heading", { level: 1, name: path.startsWith("/en") ? ERR.en.notFound : ERR.de.notFound })).toBeVisible();
    });
  }
});
