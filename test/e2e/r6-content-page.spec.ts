import { expect, test } from "./fixtures";
import { h1, SEED, type Lang } from "./helpers";

// R6 a content page of the seed: its title is the heading and its body text is shown.

const LANGS: Lang[] = ["de", "en"];

for (const lang of LANGS) {
  test(`R6-1 ${lang}: the seed's content page shows its title and its text`, async ({
    page,
    map,
  }) => {
    const content = SEED.page.published;
    await page.goto(content.path[lang]);
    await map.waitForCanvas();
    await expect(h1(page, content.title[lang])).toBeVisible();
    await expect(page.getByRole("main")).toContainText(content.text[lang]);
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });
}
