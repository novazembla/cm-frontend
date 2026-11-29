import { expect, test } from "../fixtures";
import { must } from "../../support/must";
import {
  declineTracking,
  featureId,
  idsIn,
  near,
  openWithMap,
  screenOf,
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

// T3-7 .. T3-9 the view on the stop pages: a stop page centres on its stop, the introduction leaves the view as it is (the rule
// in docs/rules/site.md, "The first view of a tour map"). Browser-only reason: the real map's camera. The code branches on the width,
// so both bands run: from 720 px the drawer is at the side, below it a vertical scroller is under the map.
for (const [tag, narrow] of [
  ["@desktop", false],
  ["@mobile", true],
] as const) {
  test.describe(`tour stop pages: the view ${tag}`, { tag: [tag] }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test("T3-7 a stop page rests centred on its stop, opened from the tour page", async ({
      page,
      map,
    }) => {
      await openWithMap(page, map, `/tour/${SLUG}`, "tourStops");
      await page
        .getByRole("link", { name: stops[2].title.de, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`/tour/${SLUG}/3$`));
      const view = await page.evaluate(() => ({
        w: innerWidth,
        h: innerHeight,
      }));
      const canvas = must(
        await page.locator(".maplibregl-canvas").first().boundingBox()
      );
      // The stop rests in the part the content leaves free: from 720 px beside the drawer. Below 720 px the stop page
      // takes the drawer's offset only when it has no previous path, as here (the tour page was the first page of the
      // visit); after a client navigation to the tour page it takes the tour page's offset instead (not pinned here).
      const want = narrow
        ? { x: canvas.width / 2 + view.w * 0.4, y: canvas.height / 2 + 30 }
        : {
            x: canvas.width / 2 + (view.w - 725) / 2,
            y: canvas.height / 2 + 40,
          };
      await expect
        .poll(async () => near(await screenOf(map, stops[2].spot), want), {
          message: "the stop rests where the page puts it",
        })
        .toBeLessThan(4);
    });

    test("T3-8 the introduction leaves the view as it is", async ({
      page,
      map,
    }) => {
      await openWithMap(page, map, `/tour/${SLUG}`, "tourStops");
      // the tour page's own pan has ended when the first stop rests at its place
      const view = await page.evaluate(() => ({
        w: innerWidth,
        h: innerHeight,
      }));
      const canvas = must(
        await page.locator(".maplibregl-canvas").first().boundingBox()
      );
      const want = narrow
        ? { x: canvas.width / 2, y: canvas.height / 2 - view.h * 0.25 }
        : {
            x: canvas.width / 2 + (view.w - 725) / 2,
            y: canvas.height / 2 + 40,
          };
      await expect
        .poll(async () => near(await screenOf(map, stops[0].spot), want), {
          message: "the tour page's pan has ended",
        })
        .toBeLessThan(4);
      await map.waitForMapReady("tourStops");
      const zoom = await map.zoom();
      const centre = await map.center();
      const before = await map.screenPoint(centre.lng, centre.lat);
      await page.locator(`a[href="/tour/${SLUG}/0"]`).click();
      await expect(page).toHaveURL(new RegExp(`/tour/${SLUG}/0$`));
      await expect(page.getByText(INTRO, { exact: true })).toBeVisible();
      await map.waitForMapReady("tourStops");
      expect(await map.zoom()).toBeCloseTo(zoom, 5);
      expect(
        near(await map.screenPoint(centre.lng, centre.lat), before)
      ).toBeLessThan(2);
    });
  });
}
