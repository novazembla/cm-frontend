import { expect, test } from "../fixtures";
import {
  REST_ZOOM,
  SAME_A,
  SAME_AT,
  bringIntoView,
  frames,
  legCenter,
  legs,
  openGroupIds,
  routesSeen,
  watchRoutes,
} from "../map/helpers";
import { NEXT_ORIGIN, declineTracking } from "./helpers";

// EG the embedded map with groups follows the rules of the map: its groups open by themselves at zoom 18, and a click on a leg opens
// the place in a new tab and closes the group, which stays closed. Browser-only: the real map, its legs and a new tab.

test.describe("embedded map with groups", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("EG-1 at 18 the group is open without a click; a leg click opens the place in a new tab and the group stays closed", async ({
    page,
    map,
  }) => {
    await page.goto("/embed/search");
    await map.waitForCanvas();
    await map.waitForMapReady();
    await bringIntoView(page, map, SAME_AT, false, REST_ZOOM);
    await expect(legs(page)).toHaveCount(3);
    await map.waitForMapReady();
    expect(await openGroupIds(map), "the group is drawn as open").toHaveLength(
      1
    );

    await watchRoutes(page);
    const centre = await map.center();
    const leg = await legCenter(page, SAME_A);
    const [tab] = await Promise.all([
      page.waitForEvent("popup"),
      page.mouse.click(leg.x, leg.y),
    ]);
    await expect(tab).toHaveURL(
      `${NEXT_ORIGIN}/ort/location-same-address-a-de`
    );

    // the embed itself stays where it is, and the group is closed and stays closed
    await expect(legs(page)).toHaveCount(0);
    await frames(page, 60);
    await expect(legs(page)).toHaveCount(0);
    expect(await openGroupIds(map), "no group is drawn as open").toEqual([]);
    expect(page.url()).toBe(`${NEXT_ORIGIN}/embed/search`);
    expect(await routesSeen(page), "no navigation in the embed").toEqual([]);
    expect(await map.center(), "the map does not move").toEqual(centre);
  });
});
