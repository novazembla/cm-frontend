import { afterEach, describe, expect, it, vi } from "vitest";
import type { CultureMap } from "~/services/CultureMap";
import { createTestRouter } from "../support/renderApp";

// The map library is replaced: no WebGL in jsdom. Only `loadEventPinIds` is called, with `fetch` stubbed.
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

const API = "https://api.example";
const REDUCED = 12;

const feature = (id: string, primaryTermId: number | null = null) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [13.4, 52.5] },
  properties: { id, primaryTermId },
});
const collection = (...features: unknown[]) => ({
  type: "FeatureCollection",
  features,
});
const reply = (body: unknown, ok = true) =>
  Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

const filter = (
  over: Partial<{
    s: string;
    terms: number[];
    and: boolean;
    hideReducedVisibility: boolean;
  }> = {}
) => ({
  s: "",
  terms: [] as number[],
  and: false,
  hideReducedVisibility: true,
  ...over,
});

async function makeMap() {
  const { CultureMap } = await import("~/services/CultureMap");
  const map = new CultureMap(
    createTestRouter("de"),
    { i18n: { language: "de" } } as never,
    { apiUrl: API } as never,
    [REDUCED]
  );
  return map;
}
const baseIsThere = (map: CultureMap, data: unknown) => {
  Object.assign(map, { geoJsonAllData: data });
  // the resolver is private: the feed answer of `init` calls it
  const resolve: unknown = Reflect.get(map, "resolveBaseData");
  if (typeof resolve !== "function") throw new Error("no base data resolver");
  resolve();
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CultureMap.loadEventPinIds: the URLs asked for", () => {
  it("text and terms: one request each, both with the api address, then the intersection", async () => {
    const fetchMock = vi.fn((url: string) =>
      reply(
        url.includes("?s=")
          ? collection(feature("evt-1"), feature("evt-2"), feature("loc-9"))
          : collection(feature("evt-2"), feature("evt-3"))
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const map = await makeMap();
    const ids = await map.loadEventPinIds(
      filter({ s: "kunst", terms: [4, 5] })
    );
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${API}/geojson?s=kunst`,
      `${API}/geojson?terms=4,5`,
    ]);
    expect(ids).toEqual(["evt-2"]);
  });

  it("every term with a text: one request with and=1", async () => {
    const fetchMock = vi.fn((_url: string) =>
      reply(collection(feature("evt-1")))
    );
    vi.stubGlobal("fetch", fetchMock);
    const map = await makeMap();
    const ids = await map.loadEventPinIds(
      filter({ s: "kunst", terms: [4, 5], and: true })
    );
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${API}/geojson?s=kunst&terms=4,5&and=1`,
    ]);
    expect(ids).toEqual(["evt-1"]);
  });

  it("the reduced-visibility rule is applied to the answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        reply(collection(feature("evt-1", REDUCED), feature("evt-2", 3)))
      )
    );
    const map = await makeMap();
    expect(await map.loadEventPinIds(filter({ s: "kunst" }))).toEqual([
      "evt-2",
    ]);
    expect(
      await map.loadEventPinIds(
        filter({ s: "kunst", hideReducedVisibility: false })
      )
    ).toEqual(["evt-1", "evt-2"]);
  });
});

describe("CultureMap.loadEventPinIds: no request", () => {
  it("without text and terms the events of the base data are used, once it is there", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const map = await makeMap();
    let answered: string[] | null = null;
    const pending = map
      .loadEventPinIds(filter())
      .then((ids) => (answered = ids));
    await Promise.resolve();
    await Promise.resolve();
    expect(answered).toBeNull();

    baseIsThere(
      map,
      collection(
        feature("loc-1"),
        feature("evt-1"),
        feature("evt-2", REDUCED),
        feature("evt-3")
      )
    );
    await pending;
    expect(answered).toEqual(["evt-1", "evt-3"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a text of two characters is not a filter", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const map = await makeMap();
    baseIsThere(map, collection(feature("evt-1")));
    expect(await map.loadEventPinIds(filter({ s: "ab" }))).toEqual(["evt-1"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("CultureMap.loadEventPinIds: failures give no events", () => {
  it("an answer that is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => reply({}, false))
    );
    expect(
      await (await makeMap()).loadEventPinIds(filter({ s: "kunst" }))
    ).toEqual([]);
  });

  it("an answer of the wrong shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => reply({ features: "no" }))
    );
    expect(
      await (await makeMap()).loadEventPinIds(filter({ s: "kunst" }))
    ).toEqual([]);
  });

  it("a rejected request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline")))
    );
    expect(
      await (await makeMap()).loadEventPinIds(filter({ terms: [4] }))
    ).toEqual([]);
  });

  it("one failing request of two", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("?s=")
          ? reply(collection(feature("evt-1")))
          : reply({}, false)
      )
    );
    expect(
      await (await makeMap()).loadEventPinIds(
        filter({ s: "kunst", terms: [4] })
      )
    ).toEqual([]);
  });
});

describe("CultureMap.hasEventPins: the event place term is listed only while the map has an own-place event", () => {
  const typed = (id: string, type: string) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [13.4, 52.5] },
    properties: { id, type },
  });

  it("is true when the base data holds an event feature", async () => {
    const map = await makeMap();
    baseIsThere(
      map,
      collection(typed("loc-1", "location"), typed("evt-1", "event"))
    );
    expect(await map.hasEventPins()).toBe(true);
  });

  it("is false for locations only, and for an empty or failed feed", async () => {
    const map = await makeMap();
    baseIsThere(map, collection(typed("loc-1", "location"), feature("loc-2")));
    expect(await map.hasEventPins()).toBe(false);
    const empty = await makeMap();
    baseIsThere(empty, collection());
    expect(await empty.hasEventPins()).toBe(false);
  });

  it("does not answer before the feed has", async () => {
    const map = await makeMap();
    const answer = vi.fn();
    map.hasEventPins().then(answer);
    await Promise.resolve();
    await Promise.resolve();
    expect(answer).not.toHaveBeenCalled();
    baseIsThere(map, collection(typed("evt-1", "event")));
    await vi.waitFor(() => expect(answer).toHaveBeenCalledWith(true));
  });
});
