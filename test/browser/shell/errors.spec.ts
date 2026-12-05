import { expect, test } from "../fixtures";
import { declineTracking, PATHS, settled, shellReady } from "./helpers";
import { must } from "../../support/must";

// S10 404 and 500. Browser-only reasons: the real status of a server-rendered not-found page, the document title that
// the browser ends up with (the title the page hands to the head is pinned in jsdom, see
// test/app-shell/error-pages.test.tsx; here it must also stay), and real routing of the detail routes.
// The content of both pages in both languages is pinned in test/app-shell/error-pages.test.tsx.
// The title is right in the server's HTML and is lost some time later (under load, later still): read it a few times
// over three seconds, and the first wrong reading fails the test.
async function expectTitleStays(
  page: import("@playwright/test").Page,
  title: RegExp
) {
  for (let i = 0; i < 10; i++) {
    expect(await page.title()).toMatch(title);
    await page.waitForTimeout(300);
  }
}

const ERR = {
  notFound: "Seite nicht gefunden",
  notFoundEn: "Page not found",
  server:
    "Ein interner Fehler verhindert leider die Darstellung dieses Inhaltes",
};

test.describe("error pages", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S10-1 an unknown path answers 404 and shows the not-found page inside the shell", async ({
    page,
  }) => {
    const res = await page.goto(PATHS.notFoundDe);
    expect(must(res).status()).toBe(404);
    await shellReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: ERR.notFound })
    ).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("de: the not-found page sets its own document title", async ({
    page,
    map,
  }) => {
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: ERR.notFound })
    ).toBeVisible();
    // read once after the client has taken over and the map has settled: the server's HTML carries the right title,
    // the loss comes later (under load, after the map's first render)
    await settled(page);
    await map.waitForIdle();
    await expectTitleStays(page, new RegExp(`^${ERR.notFound} - `));
  });

  test("de: the 500 page sets its own document title", async ({
    page,
    map,
  }) => {
    await page.goto("/500");
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: ERR.server })
    ).toBeVisible();
    await settled(page);
    await map.waitForIdle();
    await expectTitleStays(page, new RegExp(`^${ERR.server} - `));
  });

  // the detail routes answer an unknown slug with the not-found page: once per route pair (the German route of each)
  for (const path of [
    "/ort/does-not-exist",
    "/veranstaltung/does-not-exist",
    "/tour/does-not-exist",
    "/seite/does-not-exist",
  ]) {
    test(`S10-3 an unknown slug at ${path} shows the not-found page`, async ({
      page,
    }) => {
      const res = await page.goto(path);
      expect(must(res).status()).toBe(404);
      await shellReady(page);
      await expect(
        page.getByRole("heading", { level: 1, name: ERR.notFound })
      ).toBeVisible();
    });
  }

  // the tour stop route, and the English names of every route pair (the tour has one name for both languages)
  for (const path of ["/tour/does-not-exist/1", "/tour/tour-complete-de/99"]) {
    test(`S10-4 an unknown tour or a stop past the last one at ${path} shows the not-found page`, async ({
      page,
    }) => {
      const res = await page.goto(path);
      expect(must(res).status()).toBe(404);
      await shellReady(page);
      await expect(
        page.getByRole("heading", { level: 1, name: ERR.notFound })
      ).toBeVisible();
    });
  }

  test("S10-5 an unknown path in English answers 404 and shows the English not-found page", async ({
    page,
  }) => {
    const res = await page.goto(PATHS.notFoundEn);
    expect(must(res).status()).toBe(404);
    await shellReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: ERR.notFoundEn })
    ).toBeVisible();
  });

  for (const path of [
    "/en/location/does-not-exist",
    "/en/event/does-not-exist",
    "/en/page/does-not-exist",
    "/en/tour/does-not-exist",
    "/en/tour/does-not-exist/1",
  ]) {
    test(`S10-6 an unknown slug at ${path} shows the English not-found page`, async ({
      page,
    }) => {
      const res = await page.goto(path);
      expect(must(res).status()).toBe(404);
      await shellReady(page);
      await expect(
        page.getByRole("heading", { level: 1, name: ERR.notFoundEn })
      ).toBeVisible();
    });
  }
});
