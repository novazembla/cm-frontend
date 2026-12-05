import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInstance } from "i18next";
import type { Feature } from "geojson";
import type { Map as MapLibreMap } from "maplibre-gl";
import de from "../../public/locales/de/common.json";
import { MapPopup } from "~/services/MapPopup";
import { MapUserLocation } from "~/services/MapUserLocation";
import { MapClusterDetail } from "~/services/MapClusterDetail";
import { MapViewClustered } from "~/services/MapViewClustered";
import type { Translated } from "~/types/api";
import { fakeCultureMap } from "../support/fakeCultureMap";
import { must } from "../support/must";

// The services around the map object, with the map as a recorder (the real map is covered by the page tests).

const rec = vi.hoisted(() => ({
  input: "mouse" as "mouse" | "touch",
  popups: [] as { content: HTMLElement | null }[],
  liveMarkers: 0,
  spiderOptions: null as null | {
    initializeLeg: (leg: unknown) => void;
    onClick: (e: unknown, leg: unknown) => void;
  },
}));

vi.mock("detect-it", () => ({
  get primaryInput() {
    return rec.input;
  },
}));

vi.mock("maplibre-gl", () => {
  class Popup {
    content: HTMLElement | null = null;
    constructor() {
      rec.popups.push(this);
    }
    setOffset() {
      return this;
    }
    setLngLat() {
      return this;
    }
    setDOMContent(el: HTMLElement) {
      this.content = el;
      return this;
    }
    addTo() {
      return this;
    }
    remove() {
      return this;
    }
    getElement() {
      return null;
    }
  }
  class Marker {
    on = false;
    setLngLat() {
      return this;
    }
    addTo() {
      this.on = true;
      rec.liveMarkers++;
      return this;
    }
    remove() {
      if (this.on) rec.liveMarkers--;
      this.on = false;
      return this;
    }
  }
  class LngLatBounds {
    extend() {
      return this;
    }
  }
  return { Popup, Marker, LngLatBounds, setWorkerUrl: () => undefined };
});

vi.mock("~/services/MapSpiderfier", () => ({
  MapSpiderfier: class {
    constructor(_map: unknown, options: typeof rec.spiderOptions) {
      rec.spiderOptions = options;
    }
    spiderfy() {
      return [];
    }
    unspiderfy() {
      // does nothing: a stand-in
    }
  },
}));

beforeEach(() => {
  rec.input = "mouse";
  rec.popups.length = 0;
  rec.liveMarkers = 0;
  rec.spiderOptions = null;
});

async function helperFor(lng: "de") {
  const i18n = createInstance();
  await i18n.init({
    lng,
    resources: { [lng]: { translation: de } },
    initAsync: false,
  });
  return {
    t: i18n.t.bind(i18n),
    i18n,
    getMultilangValue: (v: Translated | null | undefined) => v?.[lng] ?? "",
  };
}

// A pin of a group as the map source hands it out.
const leaf = (id: string): Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [13.5, 52.5] },
  properties: { id },
});

describe("map popup texts", () => {
  it("the popup's link and close link are German on the German page", async () => {
    const cultureMap = fakeCultureMap({
      map: { getZoom: () => 10 },
      tHelper: await helperFor("de"),
      POPUP_OFFSET_MOUSE: [0, 0],
      POPUP_OFFSET_TOUCH: [0, 0],
    });
    rec.input = "touch";
    new MapPopup(cultureMap).show([13.5, 52.5], "Titel", "#000", "/ort/x");
    const content = must(rec.popups[0].content);
    expect(must(content.querySelector("a.arrow")).textContent).not.toBe(
      "View location"
    );
    expect(must(content.querySelector("a.close")).textContent).not.toBe(
      "Close popup"
    );
  });
});

describe("map popup position", () => {
  it("the popup shows the pin that is tapped last, also when two pins have the same position", async () => {
    const cultureMap = fakeCultureMap({
      map: { getZoom: () => 10 },
      tHelper: await helperFor("de"),
      POPUP_OFFSET_MOUSE: [0, 0],
      POPUP_OFFSET_TOUCH: [0, 0],
    });
    rec.input = "touch";
    const popup = new MapPopup(cultureMap);
    // the legs of a spiderfied cluster all carry the position of the cluster
    popup.show([13.5, 52.5], "Leg A", "#000", "/ort/a");
    popup.show([13.5, 52.5], "Leg B", "#000", "/ort/b");
    const shown = must(rec.popups[0].content);
    expect(must(shown.querySelector(".title")).textContent).toBe("Leg B");
  });
});

describe("user location dot", () => {
  it("switching the location off and on again at the same position draws the dot again", () => {
    const location = new MapUserLocation(fakeCultureMap({ map: {} }));
    location.setData(13.4979, 52.5117);
    location.render();
    expect(rec.liveMarkers).toBe(1);
    location.clear();
    expect(rec.liveMarkers).toBe(0);
    location.render();
    expect(rec.liveMarkers).toBe(1);
  });
});

describe("cluster detail legs", () => {
  it("the popup of a spiderfied leg links to the full location path, as every other pin does", () => {
    const show = vi.fn();
    const cultureMap = fakeCultureMap({
      map: { getZoom: () => 15 },
      config: { colorDark: "#000", maxZoom: 18 },
      tHelper: {
        i18n: { language: "de" },
        getMultilangValue: (v: Translated | undefined) => v?.de,
      },
      popup: { show },
      isAnimating: false,
      clickBlock: false,
      overlayZoomLevel: 0,
      POPUP_OFFSET_MOUSE: [0, 0],
      POPUP_OFFSET_TOUCH: [0, 0],
    });
    // each group has its own spiderfier, made when the group opens
    new MapClusterDetail(cultureMap).show(
      7,
      [13.5, 52.5],
      [leaf("loc-1")],
      "click"
    );
    const pin = document.createElement("div");
    must(rec.spiderOptions).initializeLeg({
      elements: { pin },
      popupOffset: { bottom: [0, 0] },
      latLng: [13.5, 52.5],
      feature: {
        title: { de: "Titel" },
        slug: { de: "ort-a-de" },
        color: "#000",
      },
    });
    pin.dispatchEvent(new Event("mouseenter"));
    expect(show).toHaveBeenCalledTimes(1);
    expect(show.mock.calls[0][3]).toBe("/ort/ort-a-de");
  });
});

describe("cluster detail: opening and closing", () => {
  function setup(zoom: { now: number }) {
    const onMapPointNavigate = vi.fn();
    const cultureMap = fakeCultureMap({
      map: { getZoom: () => zoom.now },
      config: { colorDark: "#000", maxZoom: 18 },
      tHelper: {
        i18n: { language: "de" },
        getMultilangValue: (v: Translated | undefined) => v?.de,
      },
      popup: { show: () => undefined, hide: () => undefined },
      isAtMaxZoom: (z: number) => z >= 18 - 1e-6,
      onMapPointNavigate,
      isAnimating: false,
      clickBlock: false,
      overlayZoomLevel: 0,
      POPUP_OFFSET_MOUSE: [0, 0],
      POPUP_OFFSET_TOUCH: [0, 0],
    });
    return { detail: new MapClusterDetail(cultureMap), onMapPointNavigate };
  }
  const leaves = [leaf("loc-1")];

  it("a click on a leg passes no point to move to: the page's highlight moves the map", () => {
    const { detail, onMapPointNavigate } = setup({ now: 18 });
    detail.show(7, [13.5, 52.5], leaves, "auto");
    must(rec.spiderOptions).onClick(
      {},
      { feature: { id: "loc-1", slug: { de: "ort-a-de" } } }
    );
    expect(onMapPointNavigate).toHaveBeenCalledTimes(1);
    expect(onMapPointNavigate.mock.calls[0][0]).toBe("/ort/ort-a-de");
    expect(
      onMapPointNavigate.mock.calls[0][1],
      "no point to fly to"
    ).toBeUndefined();
    expect(
      onMapPointNavigate.mock.calls[0][2],
      "the group and the place of the leg"
    ).toEqual({ clusterId: 7, placeId: "loc-1" });
  });

  it("below 18 the groups that opened by themselves close, whatever the amount, and a group a click opened closes on any change of the zoom", () => {
    vi.useFakeTimers();
    const zoom = { now: 18 };
    const { detail } = setup(zoom);
    detail.show(1, [13.5, 52.5], leaves, "auto");
    detail.show(2, [13.6, 52.5], leaves, "click");
    detail.onZoom(18);
    expect(detail.openIds(), "at 18 nothing closes").toEqual([1, 2]);
    detail.onZoom(17.99);
    expect(
      detail.openIds(),
      "below 18 both close: the one a click opened at 18 was opened at another zoom"
    ).toEqual([]);

    zoom.now = 15;
    detail.show(3, [13.5, 52.5], leaves, "auto");
    detail.show(4, [13.6, 52.5], leaves, "click");
    detail.onZoom(15);
    expect(
      detail.openIds(),
      "the same zoom closes nothing opened by a click"
    ).toContain(4);
    detail.onZoom(15.01);
    expect(detail.openIds(), "the next change of the zoom closes it").toEqual(
      []
    );
    vi.useRealTimers();
  });

  it("a group whose leg was clicked stays closed until the visitor moves the map or clicks the group", () => {
    vi.useFakeTimers();
    const { detail } = setup({ now: 18 });
    detail.show(1, [13.5, 52.5], leaves, "auto");
    detail.closeAfterLegClick(1, "loc-1");
    expect(detail.isOpen(1)).toBe(false);
    expect(
      detail.closedPlaces.has("loc-1"),
      "the place is remembered as closed"
    ).toBe(true);
    detail.liftClosedMarks();
    expect(
      detail.closedPlaces.has("loc-1"),
      "a move of the visitor lifts it"
    ).toBe(false);
    detail.closeAfterLegClick(1, "loc-1");
    detail.liftClosedMark(1, leaves);
    expect(
      detail.closedPlaces.has("loc-1"),
      "a click on the group lifts it"
    ).toBe(false);
    vi.useRealTimers();
  });
});

describe("clustered view", () => {
  it("drawing the clustered view again leaves one click listener per pin layer, not two", () => {
    const live: { type: string; layer: string; fn: unknown }[] = [];
    const map = {
      getSource: () => ({}),
      getLayer: () => undefined,
      addLayer: () => undefined,
      queryRenderedFeatures: () => [],
      on(type: string, a: unknown, b?: unknown) {
        live.push(
          b ? { type, layer: String(a), fn: b } : { type, layer: "", fn: a }
        );
      },
      off(type: string, a: unknown, b?: unknown) {
        const layer = b ? String(a) : "";
        const fn = b ?? a;
        const i = live.findIndex(
          (l) => l.type === type && l.layer === layer && l.fn === fn
        );
        if (i >= 0) live.splice(i, 1);
      },
    };
    const cultureMap = fakeCultureMap({
      map,
      config: { lng: 13.5, lat: 52.5 },
      removeLayers: () => undefined,
      toggleLayersVisibility: () => undefined,
      clusterDetail: {
        openIds: () => [],
        reset: () => undefined,
        hideAll: () => undefined,
        hideClickOpened: () => undefined,
      },
      popup: { hide: () => undefined, show: () => undefined },
    });
    const view = new MapViewClustered(cultureMap);
    view.render();
    view.render();
    const clicks = live.filter(
      (l) => l.type === "click" && l.layer === "clustered-locations"
    );
    expect(clicks).toHaveLength(1);
  });

  // maplibre warns when a source's maxzoom is not above its clusterMaxZoom. Pins stay clustered up to the map's
  // largest zoom (18), so only the source's maxzoom moves up.
  it("clusters pins up to the map's largest zoom on a source whose maxzoom lies above it", () => {
    type SourceOptions = { clusterMaxZoom: number; maxzoom: number };
    const sources: Record<string, SourceOptions> = {};
    const map = {
      getSource: (id: string) => sources[id],
      addSource: (id: string, options: SourceOptions) => {
        sources[id] = options;
      },
    };
    const cultureMap = fakeCultureMap({
      map,
      config: { lng: 13.5, lat: 52.5, maxZoom: 18, clusterRadius: 50 },
      geoJsonAllDataWithoutReducedVisibility: {
        type: "FeatureCollection",
        features: [],
      },
      clusterDetail: { reset: () => undefined },
      toggleLayersVisibility: () => undefined,
    });
    new MapViewClustered(cultureMap).setData();
    const options = must(sources["clustered-locations"]);
    expect(options.clusterMaxZoom).toBe(18);
    expect(options.maxzoom).toBeGreaterThan(options.clusterMaxZoom);
  });
});

describe("cluster detail: legs wait for the camera to settle", () => {
  // A map that only keeps its listeners and fires events by hand.
  function fakeMap() {
    type Listener = (e?: unknown) => void;
    const listeners: Record<string, Set<Listener>> = {};
    // like the real map, `off` finds a one-time listener by the function that was given to `once`
    const originals = new Map<Listener, Listener>();
    const map = {
      loadedNow: true,
      on(type: string, fn: Listener) {
        const set = listeners[type] ?? new Set();
        listeners[type] = set;
        set.add(fn);
      },
      off(type: string, fn: Listener) {
        listeners[type]?.delete(originals.get(fn) ?? fn);
      },
      once(type: string, fn: Listener) {
        const wrapper: Listener = (e) => {
          listeners[type]?.delete(wrapper);
          fn(e);
        };
        originals.set(fn, wrapper);
        map.on(type, wrapper);
      },
      loaded() {
        return map.loadedNow;
      },
      fire(type: string, e?: unknown) {
        for (const fn of [...(listeners[type] ?? [])]) fn(e);
      },
      count() {
        return Object.values(listeners).reduce((n, set) => n + set.size, 0);
      },
    };
    return map;
  }
  const detail = () => new MapClusterDetail(fakeCultureMap());
  // The recorder keeps listeners and nothing else: it stands in for the map in the two calls the settle wait makes on it.
  const asMap = (fake: ReturnType<typeof fakeMap>) =>
    fake as unknown as MapLibreMap;

  it("opens once, on the moveend that carries its token, not on one that ends another move", () => {
    const map = fakeMap();
    const d = detail();
    const settled = vi.fn();
    const token = d.waitForSettle(asMap(map), settled);
    // the move that was running when the new one started ends first, and a move of another click
    map.fire("moveend", { cmAnimation: true });
    map.fire("moveend", { cmAnimation: true, cmSettle: token + 1 });
    expect(settled).not.toHaveBeenCalled();
    map.fire("moveend", { cmAnimation: true, cmSettle: token });
    expect(settled).toHaveBeenCalledTimes(1);
    map.fire("moveend", { cmAnimation: true, cmSettle: token });
    expect(settled).toHaveBeenCalledTimes(1);
    expect(map.count(), "no listener is left").toBe(0);
  });

  it("waits for idle when the map is still loading at the moveend", () => {
    const map = fakeMap();
    map.loadedNow = false;
    const d = detail();
    const settled = vi.fn();
    const token = d.waitForSettle(asMap(map), settled);
    map.fire("moveend", { cmSettle: token });
    expect(settled).not.toHaveBeenCalled();
    map.fire("idle");
    expect(settled).toHaveBeenCalledTimes(1);
    expect(map.count()).toBe(0);
  });

  it.each(["cancelPending", "hideAll", "hideClickOpened"] as const)(
    "%s before the moveend leaves nothing to open",
    (how) => {
      for (const phase of ["moveend", "idle"] as const) {
        const map = fakeMap();
        map.loadedNow = phase === "moveend";
        const d = detail();
        const settled = vi.fn();
        const token = d.waitForSettle(asMap(map), settled);
        if (phase === "idle") map.fire("moveend", { cmSettle: token });
        d[how]();
        expect(map.count(), `no listener is left (${phase})`).toBe(0);
        map.fire("moveend", { cmSettle: token });
        map.fire("idle");
        expect(settled).not.toHaveBeenCalled();
        expect(d.settleToken, "the token is stale").not.toBe(token);
      }
    }
  );

  it("a second wait makes the first stale", () => {
    const map = fakeMap();
    const d = detail();
    const first = vi.fn();
    const second = vi.fn();
    const t1 = d.waitForSettle(asMap(map), first);
    const t2 = d.waitForSettle(asMap(map), second);
    expect(t2).not.toBe(t1);
    map.fire("moveend", { cmSettle: t1 });
    map.fire("moveend", { cmSettle: t2 });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
