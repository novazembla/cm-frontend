import { describe, expect, it } from "vitest";
import { createTourStops } from "~/components/modules/tourShared";
import type { FrontendSettings, TourStopDetail } from "~/types/api";
import { world } from "../fixtures/world";
import { must } from "../support/must";
import { parsedSettings } from "../support/parsedSettings";

// What the tour pages hand to the map for the stops of a tour.
const settings = world.settings;
// the map stops of a tour; a list of stops always gives a list
const mapStops = (...args: Parameters<typeof createTourStops>) =>
  must(createTourStops(...args));
const stop = (number: number, locationId: number): TourStopDetail => ({
  id: number,
  number,
  title: { de: `Station ${number}`, en: `Stop ${number}` },
  teaser: null,
  description: null,
  metaDesc: null,
  images: [],
  heroImage: null,
  location: {
    id: locationId,
    title: { de: `Ort ${locationId}`, en: `Place ${locationId}` },
    slug: { de: `ort-${locationId}`, en: `place-${locationId}` },
    description: null,
    status: 1,
    lat: 52 + number / 100,
    lng: 13 + number / 100,
    terms: [],
    primaryTerms: [],
    heroImage: null,
  },
});

describe("createTourStops", () => {
  it("one map stop per tour stop, with its location, number and link", () => {
    const stops = mapStops(
      [stop(1, 10), stop(2, 20)],
      "meine-tour",
      -1,
      parse(settings)
    );
    expect(stops.map((s) => [s.number, s.id, s.slug])).toEqual([
      [1, 10, "/tour/meine-tour/1"],
      [2, 20, "/tour/meine-tour/2"],
    ]);
    expect(stops[0]).toMatchObject({
      lat: 52.01,
      lng: 13.01,
      title: { de: "Station 1" },
    });
  });

  it("highlights nothing for the introduction (index -1)", () => {
    const stops = mapStops(
      [stop(1, 10), stop(2, 20)],
      "t",
      -1,
      parse(settings)
    );
    expect(stops.map((s) => s.highlight)).toEqual([false, false]);
  });

  it("highlights the first stop for index 0, the last for the last index", () => {
    const list = [stop(1, 10), stop(2, 20), stop(3, 30)];
    expect(
      mapStops(list, "t", 0, parse(settings)).map((s) => s.highlight)
    ).toEqual([true, false, false]);
    expect(
      mapStops(list, "t", 2, parse(settings)).map((s) => s.highlight)
    ).toEqual([false, false, true]);
  });

  it("an index past the last stop highlights nothing", () => {
    const stops = mapStops([stop(1, 10), stop(2, 20)], "t", 5, parse(settings));
    expect(stops.every((s) => !s.highlight)).toBe(true);
  });

  it("a tour without stops gives an empty list", () => {
    expect(mapStops([], "t", -1, parse(settings))).toEqual([]);
  });

  it("lists the stops by number", () => {
    const stops = mapStops(
      [stop(3, 30), stop(1, 10), stop(2, 20)],
      "t",
      -1,
      parse(settings)
    );
    expect(stops.map((s) => s.number)).toEqual([1, 2, 3]);
  });

  it("highlights the stop whose number the page shows when the list arrives out of order", () => {
    // the stop page passes number - 1 as the index, here stop 1
    const stops = mapStops(
      [stop(3, 30), stop(1, 10), stop(2, 20)],
      "t",
      0,
      parse(settings)
    );
    expect(stops.filter((s) => s.highlight).map((s) => s.number)).toEqual([1]);
  });
});

// getLocationColors reads the parsed settings (terms by id); the raw API shape is enough for terms-less stops.
const parse = (raw: FrontendSettings) => parsedSettings(raw);
