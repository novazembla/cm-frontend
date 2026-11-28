import { expect, test } from "../fixtures";
import {
  declineTracking,
  featureId,
  idsIn,
  openWithMap,
  tourStops,
} from "./helpers";

// T3 the introduction (stop 0) and the stop pages of a tour. Browser-only reasons: the real map (which stop it
// highlights) and real client-side navigation from the tour page through the introduction to a stop. What the pages
// show, their buttons, back arrows and the not-found answer for an unknown stop are in test/tours (tour-contents,
// tour-pages, static-props). The tour stop pages have no next or previous links (backlog, Q49).

const SLUG = "tour-complete-de";
const stops = tourStops(SLUG);
const INTRO = "Einleitung";
const ALL = "Tour ansehen";
const STOP_LAYER = "tourStopsHighlight";

test.describe("tour stop pages", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("T3-1 a stop page highlights exactly its stop on the map, the introduction none", async ({
    page,
    map,
  }) => {
    await openWithMap(page, map, `/tour/${SLUG}/2`, STOP_LAYER);
    expect(await map.hasLayer("tourPath")).toBe(true);
    await expect
      .poll(() => idsIn(map, STOP_LAYER))
      .toEqual([featureId(stops[1].spot)]);
    await openWithMap(page, map, `/tour/${SLUG}/0`, STOP_LAYER);
    expect(await map.hasLayer("tourStops")).toBe(true);
    expect(await idsIn(map, STOP_LAYER)).toEqual([]);
  });

  test("T3-6 the tour page leads to the introduction and to a stop, without a reload", async ({
    page,
    map,
  }) => {
    await openWithMap(page, map, `/tour/${SLUG}`, "tourStops");
    await page.evaluate(() => {
      (window as unknown as { __kept?: boolean }).__kept = true;
    });
    await page.locator(`a[href="/tour/${SLUG}/0"]`).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${SLUG}/0$`));
    await expect(page.getByText(INTRO, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: ALL, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/tour/${SLUG}/?$`));
    await page
      .getByRole("link", { name: stops[2].title.de, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`/tour/${SLUG}/3$`));
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: stops[2].title.de,
        exact: true,
      })
    ).toBeVisible();
    await expect
      .poll(() => idsIn(map, STOP_LAYER))
      .toEqual([featureId(stops[2].spot)]);
    expect(
      await page.evaluate(
        () => (window as unknown as { __kept?: boolean }).__kept
      )
    ).toBe(true);
  });
});
