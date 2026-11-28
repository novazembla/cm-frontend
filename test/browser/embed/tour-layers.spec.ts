import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import { POINT_LAYER, declineTracking, geojsonFeatures } from "../map/helpers";

// X4 the layers under a tour: the embedded tour shows the same layers as the tour page. Both pages clear the map's queued jobs
// when their tour is set, so whether the map draws every place under the tour depends on whether the map was ready before
// that. The test forces the map to be late (its own data is held until the page has set the tour), the order a visitor gets on a
// cold load; the other order (map ready first) needs a late page and cannot be forced from outside. Browser-only reason: the real map.

const SLUG = "tour-complete-de";

/** Loads `path` with the map's own data held until the page is up, then releases it, and tells whether the places layer is there. */
async function placesLayerUnderTour(
  page: Page,
  map: MapHelper,
  mock: MockApi,
  path: string
): Promise<boolean> {
  await mock.override("GET /geojson", {
    body: { type: "FeatureCollection", features: geojsonFeatures() },
    hold: true,
    times: 1,
  });
  await page.goto(path);
  await map.waitForCanvas();
  await mock.waitForRequest(
    "GET /geojson",
    (row) => row.status === null || row.status === 200
  );
  await mock.release("GET /geojson");
  await map.waitForMapReady("tourStops");
  return map.hasLayer(POINT_LAYER);
}

test.describe("layers under a tour", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("X4-1 the embedded tour draws the places layer under its stops exactly when the tour page does, the map being late", async ({
    page,
    map,
    mock,
  }) => {
    const onTourPage = await placesLayerUnderTour(
      page,
      map,
      mock,
      `/tour/${SLUG}`
    );
    const embedded = await placesLayerUnderTour(
      page,
      map,
      mock,
      `/embed/tour/${SLUG}`
    );
    expect(
      embedded,
      "the places layer under the embedded tour, as on the tour page"
    ).toBe(onTourPage);
  });
});
