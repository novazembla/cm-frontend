import { afterEach, describe, expect, it, vi } from "vitest";
import { MapHighlights } from "~/services/MapHighlights";
import { MapTour } from "~/services/MapTour";
import { MapViewClustered } from "~/services/MapViewClustered";
import type { TourStopsCollection } from "~/services/mapTypes";
import { fakeCultureMap } from "../support/fakeCultureMap";

// The map library is replaced: no WebGL in jsdom.
vi.mock("maplibre-gl", () => {
  class LngLatBounds {
    extend() {
      return this;
    }
  }
  class Plain {}
  return { LngLatBounds, Marker: Plain, Popup: Plain };
});
vi.mock("detect-it", () => ({ primaryInput: "mouse" }));

afterEach(() => {
  vi.restoreAllMocks();
});

const stop = (id: number, lng: number): TourStopsCollection["features"][0] => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lng, 52.5] },
  properties: {
    id: `loc-${id}`,
    color: "#000",
    highlight: false,
    title: { de: `Halt ${id}` },
    slug: `/tour/t/${id}`,
    strokeColor: "transparent",
    radius: 16,
    strokeWidth: 0,
  },
});

describe("tour stops outside the map's bounds", () => {
  it("the warning names the stop that is skipped", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const cultureMap = fakeCultureMap({
      map: { getSource: () => undefined, addSource: () => undefined },
      config: { lng: 13.5, lat: 52.5 },
      inBounds: ([lng]: number[]) => lng < 20,
      tHelper: {
        getMultilangValue: (v: Record<string, string> | undefined) =>
          v?.de ?? "",
      },
    });
    new MapTour(cultureMap).setTourStopsData({
      type: "FeatureCollection",
      features: [stop(1, 13.5), stop(7, 99)],
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("7");
    expect(String(warn.mock.calls[0][0])).toContain("Halt 7");
  });
});

describe("listeners of a layer are taken off again", () => {
  it("highlights: clear takes off every listener it put on", () => {
    const live = new Set<string>();
    const map = {
      getSource: () => ({}),
      getLayer: () => undefined,
      addLayer: () => undefined,
      on: (type: string, a: unknown, b?: unknown) =>
        live.add(b ? `${type}-${String(a)}` : type),
      off: (type: string, a: unknown, b?: unknown) =>
        live.delete(b ? `${type}-${String(a)}` : type),
    };
    const cultureMap = fakeCultureMap({
      map,
      removeLayers: () => undefined,
      clusterDetail: { hideClickOpened: () => undefined },
    });
    const highlights = new MapHighlights(cultureMap);
    highlights.render();
    expect(live.size).toBeGreaterThan(0);
    highlights.clear();
    expect([...live]).toEqual([]);
  });

  it("clustered view: a listener on a layer with a dash in its id is taken off by clear", () => {
    const live = new Set<string>();
    const map = {
      getSource: () => ({}),
      getLayer: () => undefined,
      addLayer: () => undefined,
      queryRenderedFeatures: () => [],
      on: (type: string, a: unknown, b?: unknown) =>
        live.add(b ? `${type}-${String(a)}` : type),
      off: (type: string, a: unknown, b?: unknown) =>
        live.delete(b ? `${type}-${String(a)}` : type),
    };
    const cultureMap = fakeCultureMap({
      map,
      config: { lng: 13.5, lat: 52.5 },
      removeLayers: () => undefined,
      toggleLayersVisibility: () => undefined,
      clusterDetail: { openIds: () => [] },
      popup: {},
    });
    const view = new MapViewClustered(cultureMap);
    view.render();
    expect(live.has("click-clustered-locations")).toBe(true);
    view.clear();
    expect([...live]).toEqual([]);
  });
});
