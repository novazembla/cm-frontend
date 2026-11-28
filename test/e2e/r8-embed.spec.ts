import { expect, test } from "./fixtures";
import { POINTS, PREFIX, SEED, TOUR_STOPS, type Lang } from "./helpers";

// R8 the embed pages: only the map, with no header, drawn from the API's data.

const LANGS: Lang[] = ["de", "en"];
const tourSlug = (lang: Lang) => SEED.tour.complete.path[lang].split("/").pop();

for (const lang of LANGS) {
  test(`R8-1 ${lang}: the location search embed draws the points of the API and has no header`, async ({
    page,
    map,
  }) => {
    await page.goto(`${PREFIX[lang]}/embed/search`);
    await map.waitForCanvas();
    await map.waitForMapReady(POINTS);
    await expect
      .poll(
        async () =>
          (await map.uniqueFeatures(POINTS)).length +
          (await map.uniqueFeatures("clusters")).length
      )
      .toBeGreaterThan(0);
    await expect(page.getByRole("banner")).toHaveCount(0);
  });

  test(`R8-2 ${lang}: the tour embed draws the tour's stops and has no header`, async ({
    page,
    map,
  }) => {
    await page.goto(`${PREFIX[lang]}/embed/tour/${tourSlug(lang)}`);
    await map.waitForCanvas();
    await map.waitForMapReady(TOUR_STOPS);
    await expect
      .poll(async () => (await map.uniqueFeatures(TOUR_STOPS)).length)
      .toBeGreaterThan(0);
    await expect(page.getByRole("banner")).toHaveCount(0);
  });
}
