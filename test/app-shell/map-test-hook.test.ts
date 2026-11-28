import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The map is created with the options below; the library is replaced so no WebGL is needed.
const jumps: unknown[] = [];
const created: {
  options: Record<string, unknown>;
  listeners: Record<string, () => void>;
}[] = [];

vi.mock("maplibre-gl", () => {
  class FakeMap {
    listeners: Record<string, () => void> = {};
    constructor(public options: Record<string, unknown>) {
      created.push({ options, listeners: this.listeners });
    }
    on(name: string, fn: () => void) {
      this.listeners[name] = fn;
    }
    once() {
      // does nothing: a stand-in
    }
    addControl() {
      // does nothing: a stand-in
    }
    getZoom() {
      return 7;
    }
    jumpTo(options: unknown) {
      jumps.push(options);
    }
    getLayer(id: string) {
      return id === "points" ? {} : undefined;
    }
    queryRenderedFeatures() {
      return [
        {
          id: 1,
          properties: { id: 5 },
          geometry: { type: "Point", coordinates: [13, 52] },
        },
        {
          id: 2,
          properties: {},
          geometry: { type: "Polygon", coordinates: [[[0, 0]]] },
        },
      ];
    }
  }
  class Plain {}
  return {
    Map: FakeMap,
    AttributionControl: Plain,
    Popup: Plain,
    Marker: Plain,
    LngLatBounds: Plain,
    setWorkerUrl: () => undefined,
  };
});
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("~/services/MapSpiderfier", () => ({ MapSpiderfier: class {} }));

const config = {
  lat: 52.5,
  lng: 13.4,
  zoom: 10,
  minZoom: 5,
  maxZoom: 18,
  bounds: [
    [5, 47],
    [15, 55],
  ],
  mapStyleJsonUrl: "http://127.0.0.1:9/style.json",
  apiUrl: "http://127.0.0.1:9",
  colorDark: "#000",
};

async function initMap() {
  const { CultureMap } = await import("~/services/CultureMap");
  const cm = new CultureMap({} as never, {} as never, config as never, []);
  cm.init(document.createElement("div"), () => undefined, false);
  return created[created.length - 1];
}

describe("map test hook", () => {
  beforeEach(() => {
    created.length = 0;
    jumps.length = 0;
    vi.resetModules();
    // init() asks the API for the points; never answered, nothing is contacted
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => undefined))
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    delete (window as { cmMapProbe?: unknown }).cmMapProbe;
  });

  it("without the variable: no fadeDuration, no window property, no listeners", async () => {
    vi.stubEnv("NEXT_PUBLIC_TEST_HOOKS", "");
    const map = await initMap();
    expect("fadeDuration" in map.options).toBe(false);
    expect("cmMapProbe" in window).toBe(false);
    expect(Object.keys(map.listeners)).not.toContain("idle");
  });

  it("with the variable set to anything but 1: nothing changes", async () => {
    vi.stubEnv("NEXT_PUBLIC_TEST_HOOKS", "true");
    const map = await initMap();
    expect("fadeDuration" in map.options).toBe(false);
    expect("cmMapProbe" in window).toBe(false);
  });

  it("with the variable set to 1: fadeDuration is 0 and a frozen probe follows idle and movestart", async () => {
    vi.stubEnv("NEXT_PUBLIC_TEST_HOOKS", "1");
    const map = await initMap();
    expect(map.options.fadeDuration).toBe(0);
    const probe = (window as unknown as { cmMapProbe: Record<string, unknown> })
      .cmMapProbe;
    expect(probe).toBeDefined();
    expect(probe.idle).toBe(false);
    expect(probe.idleCount).toBe(0);
    expect(probe.zoom).toBeTypeOf("function");

    map.listeners.idle();
    expect([probe.idle, probe.idleCount]).toEqual([true, 1]);
    map.listeners.movestart();
    expect(probe.idle).toBe(false);
    map.listeners.idle();
    expect(probe.idleCount).toBe(2);

    expect((probe.zoom as () => number)()).toBe(7);
    expect(
      (probe.renderedFeatures as (id: string) => unknown[])("nope")
    ).toEqual([]);
    const p = probe as unknown as {
      hasLayer(id: string): boolean;
      renderedFeatures(
        id: string
      ): { coordinates?: number[]; geometryType: string }[];
    };
    expect([p.hasLayer("points"), p.hasLayer("nope")]).toEqual([true, false]);
    expect(
      p.renderedFeatures("points").map((f) => [f.geometryType, f.coordinates])
    ).toEqual([
      ["Point", [13, 52]],
      ["Polygon", undefined],
    ]);
    expect(() => {
      "use strict";
      probe.idle = false;
    }).toThrow();
  });

  it("the probe sets the camera in one step with jumpTo", async () => {
    vi.stubEnv("NEXT_PUBLIC_TEST_HOOKS", "1");
    await initMap();
    const probe = (
      window as unknown as {
        cmMapProbe: { jumpTo(lng: number, lat: number, zoom: number): void };
      }
    ).cmMapProbe;
    probe.jumpTo(13.4, 52.5, 15);
    expect(jumps).toEqual([{ center: [13.4, 52.5], zoom: 15 }]);
  });

  it("a second map replaces the probe, so it never reports the first one", async () => {
    vi.stubEnv("NEXT_PUBLIC_TEST_HOOKS", "1");
    const first = await initMap();
    first.listeners.idle();
    const second = await initMap();
    const probe = (window as unknown as { cmMapProbe: { idleCount: number } })
      .cmMapProbe;
    expect(probe.idleCount).toBe(0);
    second.listeners.idle();
    expect(probe.idleCount).toBe(1);
  });
});
