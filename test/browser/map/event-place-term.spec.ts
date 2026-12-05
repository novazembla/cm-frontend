import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import {
  POINT_LAYER,
  declineTracking,
  drawnTotal,
  lookAtEventPins,
  openMap,
  recordedEventPinIds,
} from "./helpers";

// The "Veranstaltungsort" term of the Einrichtungsart taxonomy: no location carries it, every event with an own place counts as
// having it. Filtering the map by it leaves exactly the own-place event pins. Browser-only: the real map and its pins.
// The mock answers every `/geojson` request with the whole recorded feed, so the five recorded own-place events are the
// answer to the filter; what the website asks the feed for is pinned in jsdom (test/map/event-pin-load.test.ts).

const EVENT_PINS = recordedEventPinIds();

/** The ids of the single points the map draws, and how many points it draws in all (a cluster counts its points). */
async function drawn(map: MapHelper) {
  const singles = (await map.uniqueFeatures(POINT_LAYER)).map((f) =>
    String(f.properties.id)
  );
  return { singles, total: await drawnTotal(map) };
}

test.describe("the event place term as a map filter", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [lang, path, section, term] of [
    ["de", "/karte", "Einrichtungsart", "Veranstaltungsort"],
    ["en", "/en/map", "Type of institution", "Event location"],
  ] as const) {
    test(`${lang}: the filter panel lists the term and picking it draws the five own-place event pins and no location`, async ({
      page,
      map,
    }) => {
      await openMap(page, map, path);
      const header = page.getByRole("button", { name: section, exact: true });
      if ((await header.getAttribute("aria-expanded")) !== "true")
        await header.click();
      const box = page.getByRole("checkbox", { name: term });
      await expect(box, "the term is in the panel").toBeVisible();

      await page.locator("form").getByText(term, { exact: true }).click();
      await expect(box).toBeChecked();
      await map.waitForMapReady();
      // the filter's own fit may still move the camera: each look puts all five points in view first
      await expect
        .poll(
          async () => {
            await lookAtEventPins(map);
            return (await drawn(map)).total;
          },
          { message: "points drawn after the filter" }
        )
        .toBe(EVENT_PINS.length);
      const { singles } = await drawn(map);
      expect(singles.filter((id) => !EVENT_PINS.includes(id))).toEqual([]);
    });
  }
});
