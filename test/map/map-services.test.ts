import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInstance } from "i18next";
import de from "../../public/locales/de/common.json";
import { MapPopup } from "~/services/MapPopup";
import { MapUserLocation } from "~/services/MapUserLocation";
import { MapClusterDetail } from "~/services/MapClusterDetail";
import { MapViewClustered } from "~/services/MapViewClustered";

// The services around the map object, with the map as a recorder (the real map is covered by the page tests).

const rec = vi.hoisted(() => ({
  input: "mouse" as "mouse" | "touch",
  popups: [] as { content: HTMLElement | null }[],
  liveMarkers: 0,
  spiderOptions: null as any,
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
  return { Popup, Marker, LngLatBounds, setWorkerUrl: () => {} };
});

vi.mock("~/services/MapSpiderfier", () => ({
  MapSpiderfier: class {
    constructor(_map: unknown, options: unknown) {
      rec.spiderOptions = options;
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
  await i18n.init({ lng, resources: { [lng]: { translation: de } }, initAsync: false });
  return { t: i18n.t.bind(i18n), i18n, getMultilangValue: (v: any) => v?.[lng] ?? "" };
}

describe("map popup texts", () => {
  it("[BUG] FE-901 the popup's link and close link are German on the German page", async () => {
    const cultureMap: any = { map: {}, tHelper: await helperFor("de"), POPUP_OFFSET_MOUSE: [0, 0], POPUP_OFFSET_TOUCH: [0, 0] };
    cultureMap.map.getZoom = () => 10;
    rec.input = "touch";
    new MapPopup(cultureMap).show([13.5, 52.5], "Titel", "#000", "/ort/x");
    const content = rec.popups[0].content as any;
    expect(content.querySelector("a.arrow").innerText).not.toBe("View location");
    expect(content.querySelector("a.close").innerText).not.toBe("Close popup");
  });
});

describe("map popup position", () => {
  it("[BUG] FE-913 the popup shows the pin that is tapped last, also when two pins have the same position", async () => {
    const cultureMap: any = { map: {}, tHelper: await helperFor("de"), POPUP_OFFSET_MOUSE: [0, 0], POPUP_OFFSET_TOUCH: [0, 0] };
    cultureMap.map.getZoom = () => 10;
    rec.input = "touch";
    const popup = new MapPopup(cultureMap);
    // the legs of a spiderfied cluster all carry the position of the cluster
    popup.show([13.5, 52.5], "Leg A", "#000", "/ort/a");
    popup.show([13.5, 52.5], "Leg B", "#000", "/ort/b");
    const shown = rec.popups[0].content as any;
    expect(shown.querySelector(".title").innerText).toBe("Leg B");
  });
});

describe("user location dot", () => {
  it("[BUG] FE-902 switching the location off and on again at the same position draws the dot again", () => {
    const location = new MapUserLocation({ map: {} } as any);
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
  it("[BUG] FE-903 the popup of a spiderfied leg links to the full location path, as every other pin does", () => {
    const show = vi.fn();
    const cultureMap: any = {
      map: { getZoom: () => 15 },
      config: { colorDark: "#000" },
      tHelper: { i18n: { language: "de" }, getMultilangValue: (v: any) => v?.de },
      popup: { show },
      isAnimating: false,
      clickBlock: false,
      overlayZoomLevel: 0,
      POPUP_OFFSET_MOUSE: [0, 0],
      POPUP_OFFSET_TOUCH: [0, 0],
    };
    new MapClusterDetail(cultureMap).init();
    const pin = document.createElement("div");
    rec.spiderOptions.initializeLeg({
      elements: { pin },
      popupOffset: { bottom: [0, 0] },
      latLng: [13.5, 52.5],
      feature: { title: { de: "Titel" }, slug: { de: "ort-a-de" }, color: "#000" },
    });
    pin.dispatchEvent(new Event("mouseenter"));
    expect(show).toHaveBeenCalledTimes(1);
    expect(show.mock.calls[0][3]).toBe("/ort/ort-a-de");
  });
});

describe("clustered view", () => {
  it("[BUG] FE-904 drawing the clustered view again leaves one click listener per pin layer, not two", () => {
    const live: { type: string; layer: string; fn: unknown }[] = [];
    const map: any = {
      getSource: () => ({}),
      getLayer: () => undefined,
      addLayer: () => {},
      queryRenderedFeatures: () => [],
      on(type: string, a: any, b?: any) {
        live.push(b ? { type, layer: a, fn: b } : { type, layer: "", fn: a });
      },
      off(type: string, a: any, b?: any) {
        const layer = b ? a : "";
        const fn = b ?? a;
        const i = live.findIndex((l) => l.type === type && l.layer === layer && l.fn === fn);
        if (i >= 0) live.splice(i, 1);
      },
    };
    const cultureMap: any = {
      map,
      config: { lng: 13.5, lat: 52.5 },
      removeLayers: () => {},
      toggleLayersVisibility: () => {},
      clusterDetail: { hide: () => {} },
      popup: { hide: () => {}, show: () => {} },
    };
    const view = new MapViewClustered(cultureMap);
    view.render();
    view.render();
    const clicks = live.filter((l) => l.type === "click" && l.layer === "clustered-locations");
    expect(clicks).toHaveLength(1);
  });

  // maplibre warns when a source's maxzoom is not above its clusterMaxZoom. Pins stay clustered up to the map's
  // largest zoom, so only the source's maxzoom moves up.
  it("clusters pins up to the map's largest zoom on a source whose maxzoom lies above it", () => {
    const sources: Record<string, any> = {};
    const map: any = {
      getSource: (id: string) => sources[id],
      addSource: (id: string, options: any) => {
        sources[id] = options;
      },
    };
    const cultureMap: any = {
      map,
      config: { lng: 13.5, lat: 52.5, maxZoom: 20, clusterRadius: 50 },
      geoJsonAllDataWithoutReducedVisibility: { type: "FeatureCollection", features: [] },
      toggleLayersVisibility: () => {},
    };
    new MapViewClustered(cultureMap).setData();
    const options = sources["clustered-locations"];
    expect(options.clusterMaxZoom).toBe(20);
    expect(options.maxzoom).toBeGreaterThan(options.clusterMaxZoom);
  });
});
