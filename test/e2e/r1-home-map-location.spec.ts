import { expect, test } from "./fixtures";
import {
  expectPath,
  h1,
  HIGHLIGHTS,
  LOCATION_PATH,
  locationCount,
  openWithMap,
  POINTS,
  PREFIX,
  resultCount,
  SEED,
  seedCard,
  shellReady,
  TEXT,
  type Lang,
} from "./helpers";

// R1 home, then the map, then a location: the whole way a visitor takes, in both languages.
// The home page shows the seed's highlights; the map lists locations; a card opens its location page.

const LANGS: Lang[] = ["de", "en"];

for (const lang of LANGS) {
  test.describe(`R1 ${lang}: home → map → location`, () => {
    test(`R1-1 ${lang}: the home page shows its highlights and the map; the menu leads to the map; a card opens a location`, async ({
      page,
      map,
    }) => {
      const t = TEXT[lang];
      await openWithMap(page, map, PREFIX[lang] || "/", HIGHLIGHTS);
      await shellReady(page);
      await expect(h1(page, t.highlights)).toBeVisible();
      await expect(
        page
          .getByRole("link", {
            name: SEED.location.complete.title[lang],
            exact: true,
          })
          .first()
      ).toBeVisible();

      await page
        .getByRole("banner")
        .getByRole("navigation", { name: t.mainNav })
        .getByRole("link", { name: t.map })
        .click();
      await expectPath(page, lang === "de" ? "/karte" : "/en/map");
      await map.waitForCanvas();
      await map.waitForMapReady(POINTS);
      await expect(locationCount(page)).toBeVisible();
      expect(await resultCount(page)).toBeGreaterThan(0);

      const location = SEED.location.complete;
      const card = await seedCard(page, lang, location.title[lang]);
      expect(card.path).toMatch(LOCATION_PATH[lang]);
      await card.link.click();
      await expectPath(page, card.path);
      await expect(h1(page, location.title[lang])).toBeVisible();
    });

    test(`R1-2 ${lang}: a highlight card on the home page opens its location`, async ({
      page,
      map,
    }) => {
      const location = SEED.location.complete;
      await openWithMap(page, map, PREFIX[lang] || "/", HIGHLIGHTS);
      await page
        .getByRole("link", { name: location.title[lang], exact: true })
        .first()
        .click();
      await expectPath(page, location.path[lang]);
      await expect(h1(page, location.title[lang])).toBeVisible();
    });
  });
}
