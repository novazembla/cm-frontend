import { expect, test } from "./fixtures";
import {
  expectPath,
  h1,
  openPanel,
  PREFIX,
  SEED,
  TEXT,
  type Lang,
} from "./helpers";

// R3 the event list with "today": the seed's event of the run day is listed, and its title opens the event page.
// The API runs on the real clock and the seed moves its dates to the run day, so "today" always holds this event.

const LANGS: Lang[] = ["de", "en"];
const LIST: Record<Lang, string> = { de: "/veranstaltungen", en: "/en/events" };

for (const lang of LANGS) {
  test(`R3-1 ${lang}: the range "today" lists the seed's event of the day and its title opens the event`, async ({
    page,
  }) => {
    const t = TEXT[lang];
    const today = SEED.event.today;
    await page.goto(LIST[lang]);
    await expect(h1(page, t.events)).toBeVisible();
    await expect(
      page.getByText(
        lang === "de" ? /^\d+ Events? gefunden$/ : /^\d+ events? found$/
      )
    ).toBeVisible();

    await openPanel(page, t.dateRange);
    await page.locator("form").getByText(t.today, { exact: true }).click();
    await expect(
      page.getByRole("radio", { name: t.today, exact: true })
    ).toBeChecked();
    await expect(page).toHaveURL(
      new RegExp(`${PREFIX[lang]}/(events|veranstaltungen)/.*date=today$`)
    );

    const link = page.getByRole("link", {
      name: today.title[lang],
      exact: true,
    });
    await expect(link).toBeVisible();
    await link.click();
    await expectPath(page, today.path[lang]);
    await expect(h1(page, today.title[lang])).toBeVisible();
  });
}
