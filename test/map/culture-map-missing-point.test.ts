import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CultureMap } from "~/services/CultureMap";

// The map library is replaced: no WebGL in jsdom.
vi.mock("maplibre-gl", () => {
  class Plain {}
  return {
    Map: Plain,
    AttributionControl: Plain,
    Popup: Plain,
    Marker: Plain,
    LngLatBounds: Plain,
    setWorkerUrl: () => undefined,
  };
});
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("~/services/MapSpiderfier", () => ({ MapSpiderfier: class {} }));

const mapSpy = {
  panTo: vi.fn(),
  stop: vi.fn(),
  setPadding: vi.fn(),
};
const highlightsSource = { setData: vi.fn(), render: vi.fn() };

async function makeMap(): Promise<CultureMap> {
  const { CultureMap } = await import("~/services/CultureMap");
  const map = new CultureMap({} as never, {} as never, {} as never, []);
  Object.assign(map, {
    map: mapSpy,
    ready: true,
    highlights: highlightsSource,
  });
  return map;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("CultureMap: a missing point never moves the map", () => {
  it("panTo, moveTo and panOrMoveTo ignore a point that is null or NaN", async () => {
    const map = await makeMap();
    map.panTo(null as never, null as never);
    map.panTo(Number.NaN, 1);
    map.panTo(1, undefined as never);
    map.moveTo(null as never, null as never);
    map.panOrMoveTo(null as never, null as never);
    expect(mapSpy.panTo).not.toHaveBeenCalled();
  });

  it("a missing point does not use up the first jump", async () => {
    const map = await makeMap();
    map.panOrMoveTo(null as never, null as never);
    map.panOrMoveTo(13.5, 52.5);
    expect(mapSpy.panTo).toHaveBeenCalledTimes(1);
    expect(mapSpy.panTo.mock.calls[0][0]).toEqual([13.5, 52.5]);
    expect(mapSpy.panTo.mock.calls[0][1]).toMatchObject({ animate: false });
    map.panOrMoveTo(13.6, 52.6);
    expect(mapSpy.panTo.mock.calls[1][1]).toMatchObject({ animate: true });
  });

  it("a valid point still pans", async () => {
    const map = await makeMap();
    map.panTo(13.5, 52.5);
    expect(mapSpy.panTo).toHaveBeenCalledTimes(1);
    expect(mapSpy.panTo.mock.calls[0][0]).toEqual([13.5, 52.5]);
    expect(mapSpy.panTo.mock.calls[0][1]).toMatchObject({ animate: true });
  });

  it("setHighlights draws only the entries with a point", async () => {
    const map = await makeMap();
    const entry = (id: number, lng: number | null, lat: number | null) =>
      ({ id, lng, lat, title: "t", slug: { de: "t" }, color: "#f00" }) as never;
    map.setHighlights([entry(1, 13.5, 52.5), entry(2, null, null)]);
    await Promise.resolve();
    expect(highlightsSource.setData).toHaveBeenCalledTimes(1);
    const data = highlightsSource.setData.mock.calls[0][0];
    expect(data.features.length).toBe(2);
    for (const f of data.features) {
      expect(f.properties.id).toBe("loc-1");
      expect(f.geometry.coordinates).toEqual([13.5, 52.5]);
    }
  });
});
