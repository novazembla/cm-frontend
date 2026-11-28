import { expect, test } from "./fixtures";
import {
  expectPath,
  h1,
  PREFIX,
  SEED,
  shellReady,
  TEXT,
  type Lang,
} from "./helpers";

// R4 quick search: type a seed title, the result links to the location, and a click opens it and closes the search.
// The map's own button opens the search at desktop width; it needs the map to be loaded first.

const LANGS: Lang[] = ["de", "en"];

for (const lang of LANGS) {
  test(`R4-1 ${lang}: a search for a seed location finds it, and the result opens its page`, async ({
    page,
    map,
  }) => {
    const location = SEED.location.complete;
    await page.goto(PREFIX[lang] || "/");
    await shellReady(page);
    await map.waitForCanvas();
    await map.waitForIdle();

    await page
      .locator('button[aria-controls="search"][aria-expanded="false"]')
      .click();
    const box = page.getByRole("textbox", { name: TEXT[lang].search });
    await expect(box).toBeVisible();
    await box.fill("Location: complete");

    // inside the search: the home page behind it links to the same location (a highlight card)
    const result = page
      .locator("#search")
      .locator(`a[href^="${location.path[lang]}"]`);
    await expect(result.first()).toBeVisible();
    await result.first().click();
    await expectPath(page, location.path[lang]);
    await expect(h1(page, location.title[lang])).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: TEXT[lang].search })
    ).toHaveCount(0);
  });
}
