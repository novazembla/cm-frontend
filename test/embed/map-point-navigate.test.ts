import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestRouter } from "../support/renderApp";

// The map library is replaced: no WebGL in jsdom. Only `onMapPointNavigate` is called.
vi.mock("maplibre-gl", () => {
  class Plain {}
  return {
    Map: Plain, AttributionControl: Plain, Popup: Plain, Marker: Plain, LngLatBounds: Plain, setWorkerUrl: () => {},
  };
});
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("~/services/MapSpiderfier", () => ({ MapSpiderfier: class {} }));

const BASE = "https://culturemap.example";

async function makeMap(locale: "de" | "en", isEmbed: boolean) {
  const { CultureMap } = await import("~/services/CultureMap");
  const router = createTestRouter(locale);
  const push = vi.spyOn(router, "push");
  const map = new CultureMap(router, { i18n: { language: locale } } as never, { baseUrl: BASE } as never, []);
  map.isEmbed = isEmbed;
  return { map, push };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CultureMap.onMapPointNavigate", () => {
  it("on the site the page is opened by the router", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { map, push } = await makeMap("en", false);
    map.onMapPointNavigate("/location/place-one");
    expect(push).toHaveBeenCalledWith("/location/place-one");
    expect(open).not.toHaveBeenCalled();
  });

  it("does nothing without an address", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { map, push } = await makeMap("de", true);
    expect(map.onMapPointNavigate(undefined)).toBeNull();
    expect(open).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("in a German embed the page opens at its German address of the site", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { map, push } = await makeMap("de", true);
    map.onMapPointNavigate("/ort/ort-eins");
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][0]).toBe(`${BASE}/ort/ort-eins`);
    expect(push).not.toHaveBeenCalled();
  });

  it("in an English embed a place opens at the address of the site without /en (embeds are German only)", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { map } = await makeMap("en", true);
    map.onMapPointNavigate("/location/place-one");
    expect(open.mock.calls[0][0]).toBe(`${BASE}/location/place-one`);
  });

  it("in an English embed a tour stop opens at the address of the site without /en (embeds are German only)", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { map } = await makeMap("en", true);
    map.onMapPointNavigate("/tour/tour-complete-en/1");
    expect(open.mock.calls[0][0]).toBe(`${BASE}/tour/tour-complete-en/1`);
  });
});
