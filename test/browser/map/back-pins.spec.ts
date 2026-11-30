import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import {
  declineTracking,
  goBackToList,
  openList,
  LOCATIONS_DE,
  LOCATIONS_EN,
  settled,
  type ListCase,
} from "../lists/helpers";
import { drawnTotal } from "./helpers";

// The camera the pins are counted under: the number drawn depends on what the window shows, and the map's camera
// differs a little after a visit to another page.
const CAMERA = { lng: 13.4625, lat: 52.525, zoom: 13 } as const;

/** The pins drawn with the camera at `CAMERA`. */
async function pinsInView(map: MapHelper): Promise<number> {
  await map.jumpTo(CAMERA.lng, CAMERA.lat, CAMERA.zoom);
  return drawnTotal(map);
}

// The map's pins when the visitor comes back to the map page from a place's page (back button, the back link of the
// place's page, and forward in the history). The list and its scroll position are tested in lists/back-restore.spec.ts.

/** Opens the first card of the list and waits until the place's page stands. */
async function openFirstCard(page: Page, list: ListCase) {
  const link = page.locator("article[data-id] a").first();
  const href = await link.getAttribute("href");
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.locator("article[data-id]")).not.toHaveCount(20);
  await settled(page);
}

async function expectPins(map: MapHelper, shown: number) {
  // the camera the visitor gets back shows pins too, before it is moved to the counting camera
  await expect
    .poll(() => drawnTotal(map), {
      message: "the map shows pins where it stands",
    })
    .toBeGreaterThan(0);
  await expect
    .poll(() => pinsInView(map), { message: "the map draws its pins again" })
    .toBe(shown);
}

for (const list of [LOCATIONS_EN, LOCATIONS_DE]) {
  test.describe(`pins of the map after leaving it (${list.path})`, {
    tag: ["@desktop"],
  }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test("going back shows the pins again", async ({ page, map, mock }) => {
      await openList(page, map, list);
      const shown = await pinsInView(map);
      expect(shown).toBeGreaterThan(0);
      await openFirstCard(page, list);
      await goBackToList(page, mock, list);
      await expectPins(map, shown);
    });

    test("going back and forward and back again shows the pins", async ({
      page,
      map,
      mock,
    }) => {
      await openList(page, map, list);
      const shown = await pinsInView(map);
      expect(shown).toBeGreaterThan(0);
      await openFirstCard(page, list);
      await goBackToList(page, mock, list);
      await expectPins(map, shown);
      await page.goForward();
      await settled(page);
      await goBackToList(page, mock, list);
      await expectPins(map, shown);
    });

    test("going forward onto the map shows the pins", async ({ page, map }) => {
      await openList(page, map, list);
      const shown = await pinsInView(map);
      expect(shown).toBeGreaterThan(0);
      await openFirstCard(page, list);
      // to the map by its link (a new entry), back to the place's page, then forward onto the map
      await page.getByRole("link", { name: list.headerLink }).first().click();
      await expect(page).toHaveURL(list.settledUrl);
      await expect(page.locator("article[data-id]").first()).toBeVisible();
      await settled(page);
      await expectPins(map, shown);
      await page.goBack();
      await expect(page).not.toHaveURL(list.settledUrl);
      await page.goForward();
      await expect(page).toHaveURL(list.settledUrl);
      await expect(page.locator("article[data-id]").first()).toBeVisible();
      await settled(page);
      await expectPins(map, shown);
    });

    test("the back link of the place's page shows the pins", async ({
      page,
      map,
      mock,
    }) => {
      await openList(page, map, list);
      const shown = await pinsInView(map);
      expect(shown).toBeGreaterThan(0);
      await openFirstCard(page, list);
      const before = (await mock.requests({ key: list.kind })).length;
      await page
        .getByRole("link", { name: /back|zurück/i })
        .first()
        .click();
      await expect(page).toHaveURL(list.settledUrl);
      await expect
        .poll(async () => (await mock.requests({ key: list.kind })).length)
        .toBeGreaterThan(before);
      await settled(page);
      await expectPins(map, shown);
    });
  });
}
