import { expect, test } from "./fixtures";
import {
  expectPath,
  h1,
  LOCATION_PATH,
  openPanel,
  openWithMap,
  POINTS,
  resultCount,
  SEED,
  seedCard,
  TEXT,
  type Lang,
} from "./helpers";

// R2 the map's filter: one category narrows the list and the address, a card of the filtered list opens its location.

const LANGS: Lang[] = ["de", "en"];
const MAP: Record<Lang, string> = { de: "/karte", en: "/en/map" };

for (const lang of LANGS) {
  test(`R2-1 ${lang}: a category narrows the list, the address follows, and a card opens its location`, async ({
    page,
    map,
  }) => {
    const t = TEXT[lang];
    await openWithMap(page, map, MAP[lang], POINTS);
    const all = await resultCount(page);

    await openPanel(page, t.institution);
    await page.locator("form").getByText(t.memorials, { exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${MAP[lang]}/toi=\\d+$`));
    await expect(
      page.getByRole("checkbox", { name: t.memorials, exact: true })
    ).toBeChecked();
    await expect.poll(() => resultCount(page)).toBeLessThan(all);
    expect(await resultCount(page)).toBeGreaterThan(0);

    // the seed's complete location carries every term, so it is in every category
    const location = SEED.location.complete;
    const card = await seedCard(page, lang, location.title[lang]);
    expect(card.path).toMatch(LOCATION_PATH[lang]);
    await card.link.click();
    await expectPath(page, card.path);
    await expect(h1(page, location.title[lang])).toBeVisible();
  });
}
