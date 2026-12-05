import { expect, test } from "../fixtures";
import {
  declineTracking,
  holdMapData,
  openMap,
  releaseMapData,
} from "./helpers";

// The map's text labels: the number on a cluster and the numbers on a tour's stops. Browser-only reason: a label is drawn from
// glyphs that the map loads from the style's glyph server, so only the real style (the `cm-map` container) can show whether
// they draw; the flat style loads no glyphs. A symbol layer returns rendered features only for labels that were placed.

test.describe("map labels, real style", { tag: ["@desktop"] }, () => {
  test.use({ mapStyle: "real" });
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("L-1 the clusters carry their counts: the count layer draws labels", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await expect
      .poll(async () => (await map.uniqueFeatures("cluster-count")).length, {
        message: "labels of the count layer in view",
      })
      .toBeGreaterThan(0);
    const labels = await map.uniqueFeatures("cluster-count");
    for (const label of labels)
      expect(
        Number(label.properties.point_count),
        "the cluster behind the label"
      ).toBeGreaterThan(1);
  });

  test("L-2 the stops of a tour carry their numbers: the number layer draws labels", async ({
    page,
    map,
    mock,
  }) => {
    const seen = await holdMapData(mock);
    await page.goto("/tour/tour-complete-de");
    await map.waitForCanvas();
    await releaseMapData(mock, seen);
    await map.waitForMapReady("tourStops");
    await expect
      .poll(async () => (await map.uniqueFeatures("tourStopNumbers")).length, {
        message: "labels of the stop number layer in view",
      })
      .toBeGreaterThan(0);
    for (const label of await map.uniqueFeatures("tourStopNumbers"))
      expect(
        Number(label.properties.number),
        "a stop's number"
      ).toBeGreaterThanOrEqual(1);
  });
});
