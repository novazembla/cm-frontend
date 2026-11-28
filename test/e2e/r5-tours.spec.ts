import { expect, test } from "./fixtures";
import { expectPath, h1, SEED, TEXT, TOUR_STOPS, type Lang } from "./helpers";

// R5 tours: the list, a tour, and its first stop. The seed's `Tour: complete` has `Location: complete` as its first stop.

const LANGS: Lang[] = ["de", "en"];
const LIST: Record<Lang, string> = { de: "/touren", en: "/en/tours" };

for (const lang of LANGS) {
  test(`R5-1 ${lang}: the list links to the tour, the tour links to a stop, and the stop page names its place`, async ({
    page,
    map,
  }) => {
    const tour = SEED.tour.complete;
    const stop = SEED.location.complete;
    await page.goto(LIST[lang]);
    await expect(h1(page, TEXT[lang].tours)).toBeVisible();
    await map.waitForCanvas();

    await page
      .getByRole("link", { name: tour.title[lang], exact: true })
      .click();
    await expectPath(page, tour.path[lang]);
    await expect(h1(page, tour.title[lang])).toBeVisible();
    await map.waitForCanvas();
    await map.waitForMapReady(TOUR_STOPS);

    await page.locator(`a[href$="${tour.path[lang]}/1"]`).first().click();
    await expectPath(page, `${tour.path[lang]}/1`);
    await expect(h1(page, stop.title[lang])).toBeVisible();
    await expect(
      page.getByText(`${tour.stopPrefix[lang]} 1`, { exact: true })
    ).toBeVisible();
  });
}
