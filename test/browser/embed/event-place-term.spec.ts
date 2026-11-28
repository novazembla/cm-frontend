import { expect, test } from "../fixtures";
import {
  POINT_LAYER,
  drawnTotal,
  lookAtEventPins,
  recordedEventPinIds,
  recordedTermId,
} from "../map/helpers";
import { declineTracking } from "./helpers";

// The embedded search map filtered by the "Veranstaltungsort" term, as the search creator writes the address
// (`/embed/search/toi=<id>`): the own-place event pins and no location. Browser-only: the real map and its pins. The mock answers
// every `/geojson` request with the whole recorded feed, so the five recorded own-place events are the answer to the filter.

const EVENT_PINS = recordedEventPinIds();
const EVENT_PLACE_TERM = recordedTermId("Veranstaltungsort");

test.describe("the embedded search map filtered by the event place term", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("X2-8 it draws the five own-place event pins and no location", async ({
    page,
    map,
  }) => {
    await page.goto(`/embed/search/toi=${EVENT_PLACE_TERM}`);
    await map.waitForCanvas();
    await map.waitForMapReady();
    // the filter's own fit may still move the camera: each look puts all five points in view first
    await expect
      .poll(
        async () => {
          await lookAtEventPins(map);
          return drawnTotal(map);
        },
        { message: "points drawn after the filter" }
      )
      .toBe(EVENT_PINS.length);
    const singles = (await map.uniqueFeatures(POINT_LAYER)).map((f) =>
      String(f.properties.id)
    );
    expect(singles.filter((id) => !EVENT_PINS.includes(id))).toEqual([]);
  });
});
