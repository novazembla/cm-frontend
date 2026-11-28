import { expect, test } from "../fixtures";
import type { MockApi } from "../fixtures/mock-api";
import { MOCK_ORIGIN } from "../fixtures/ports";
import {
  declineTracking,
  openWithMap,
  recordedData,
  recordedPage,
} from "../content/helpers";

// C1 content pages (`/seite/<slug>`): the links inside the content. Browser-only reasons: real client-side routing
// without a reload, and links that open a new tab. The seed holds no page with an internal link or a link to a
// reachable address, so the content of the page is replaced; the page's data is read on the server (getStaticProps),
// which a test of the parallel main pass cannot override. Therefore this file lives in smoke/ (dev pass, serial).

const POINTS = "clustered-locations";
const PATH = "/seite/impressum";

const LINKS = {
  internalRelative: "intern relativ",
  externalTarget: "extern neuer Tab",
  externalPlain: "extern ohne Ziel",
};
const HEALTH = `${MOCK_ORIGIN}/__health`; // another origin than the site, and reachable for the page tests
const HTML = [
  `<p><a href="/seite/nutzungshinweise">${LINKS.internalRelative}</a></p>`,
  `<p><a href="${HEALTH}" target="_blank">${LINKS.externalTarget}</a></p>`,
  `<p><a href="${HEALTH}">${LINKS.externalPlain}</a></p>`,
].join("");

// The first request gets the replaced content; the later ones (a click that leads to another page) the recorded answers.
async function withLinks(mock: MockApi) {
  const data = recordedData(
    "frontendSettings+page",
    (v) => v.slug === "impressum"
  );
  data.page.content = { de: HTML, en: HTML };
  await mock.override("frontendSettings+page", { data, times: 1 });
}

test.describe("content page: links in the content", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("C1-6 internalRelative: an internal link is followed inside the app, without a reload", async ({
    page,
    map,
    mock,
  }) => {
    await withLinks(mock);
    await openWithMap(page, map, PATH, POINTS);
    await page.evaluate(() => {
      (window as unknown as { __kept?: boolean }).__kept = true;
    });
    await page
      .getByRole("link", { name: LINKS.internalRelative, exact: true })
      .click();
    await expect(page).toHaveURL(/\/seite\/nutzungshinweise$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: recordedPage("nutzungshinweise").page.title.de,
        exact: true,
      })
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as unknown as { __kept?: boolean }).__kept
      )
    ).toBe(true);
  });

  for (const key of ["externalTarget", "externalPlain"] as const) {
    test(`C1-7 ${key}: an external link opens a new tab and leaves the page where it is`, async ({
      page,
      map,
      mock,
    }) => {
      await withLinks(mock);
      await openWithMap(page, map, PATH, POINTS);
      const opened = page.waitForEvent("popup");
      await page.getByRole("link", { name: LINKS[key], exact: true }).click();
      const tab = await opened;
      await expect(tab).toHaveURL(HEALTH);
      await tab.close();
      await expect(page).toHaveURL(new RegExp(`${PATH}$`));
    });
  }
});
