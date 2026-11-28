import { expect, test } from "../fixtures";
import { declineTracking, shellReady } from "./helpers";

// S4 language switch on every route pair. The switch keeps the path and changes the locale prefix;
// the cases check the locale, the page and the new language's texts, not the content of the page.
const PAIRS_DE = [
  { route: "/", label: "home" },
  { route: "/karte", label: "map" },
  { route: "/touren", label: "tours" },
  { route: "/ort/location-complete-de", label: "location" },
  { route: "/veranstaltung/event-complete-de", label: "event" },
  { route: "/tour/tour-complete-de", label: "tour" },
  { route: "/seite/impressum", label: "content page" },
  { route: "/ort-vorschlagen", label: "suggest a location" },
  {
    route: "/veranstaltung-vorschlagen",
    label: "suggest an event (no English twin)",
  },
];
const PAIRS_EN = [
  { route: "/en", label: "home" },
  { route: "/en/map", label: "map" },
  { route: "/en/tours", label: "tours" },
  { route: "/en/location/location-complete-en", label: "location" },
  { route: "/en/event/event-complete-en", label: "event" },
  { route: "/en/tour/tour-complete-en", label: "tour" },
  { route: "/en/page/imprint", label: "content page" },
  { route: "/en/suggest-a-location", label: "suggest a location" },
];

// Browser-only reason: real routing across the stack, once per route pair (the switch keeps the path, changes the locale
// prefix, and the server renders the other language). One band: the switch is in the header on every band.
test.describe("language switch", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const { route, label } of PAIRS_DE) {
    test(`S4-1 DE to EN on ${label} (${route}): English locale, same page, English texts`, async ({
      page,
    }) => {
      await page.goto(route);
      await shellReady(page);
      await expect(page.locator("html")).toHaveAttribute("lang", "de");
      const toEnglish = page
        .getByRole("banner")
        .getByRole("link", { name: /^en$/i });
      await expect(toEnglish).toHaveAttribute(
        "title",
        "Change to English version"
      );
      await toEnglish.click();
      await expect(page).toHaveURL(/\/en(\/|$)/);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await shellReady(page);
      // the switch now offers the way back, and the logo is English
      await expect(
        page.getByRole("banner").getByRole("link", { name: /^de$/i })
      ).toHaveAttribute("title", "Zur deutschen Version wechseln");
      await expect(
        page.getByRole("banner").getByRole("link", { name: /CULTURE MAP/ })
      ).toBeVisible();
      // the page itself is not the not-found page
      await expect(
        page.getByRole("heading", {
          name: /Page not found|Seite nicht gefunden/,
        })
      ).toHaveCount(0);
    });
  }

  for (const { route, label } of PAIRS_EN) {
    test(`S4-2 EN to DE on ${label} (${route}): German locale, same page, German texts`, async ({
      page,
    }) => {
      await page.goto(route);
      await shellReady(page);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await page
        .getByRole("banner")
        .getByRole("link", { name: /^de$/i })
        .click();
      await expect(page).not.toHaveURL(/\/en(\/|$)/);
      await expect(page.locator("html")).toHaveAttribute("lang", "de");
      await shellReady(page);
      await expect(
        page.getByRole("banner").getByRole("link", { name: /KULTURKARTE/ })
      ).toBeVisible();
      await expect(
        page.getByRole("heading", {
          name: /Page not found|Seite nicht gefunden/,
        })
      ).toHaveCount(0);
    });
  }

  test("S4-3 the page without an English twin shows English texts and the English form title after the switch", async ({
    page,
  }) => {
    await page.goto("/veranstaltung-vorschlagen");
    await shellReady(page);
    await page.getByRole("banner").getByRole("link", { name: /^en$/i }).click();
    await expect(page).toHaveURL(/\/en\/veranstaltung-vorschlagen$/);
    await expect(
      page.getByRole("heading", { name: "Suggest an event" })
    ).toBeVisible();
  });

  // one case per direction: the form's route pair has the same cause (InlineLanguageButtons)
  for (const [from, to, label] of [["/touren", "/en/tours", "tour list"]]) {
    test(`DE to EN on the ${label}: the switch lands on the English route name`, async ({
      page,
    }) => {
      await page.goto(from);
      await shellReady(page);
      await page
        .getByRole("banner")
        .getByRole("link", { name: /^en$/i })
        .click();
      await expect(page).toHaveURL(new RegExp(`${to}$`));
    });

    test(`EN to DE on the ${label}: the switch lands on the German route name`, async ({
      page,
    }) => {
      await page.goto(to);
      await shellReady(page);
      await page
        .getByRole("banner")
        .getByRole("link", { name: /^de$/i })
        .click();
      await expect(page).toHaveURL(new RegExp(`${from}$`));
    });
  }
});
