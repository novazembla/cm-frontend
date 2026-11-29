import { afterEach, describe, expect, it, vi } from "vitest";

// The map library is replaced: no WebGL in jsdom. The popup only needs to hand over its content.
const content: { node: HTMLElement | null } = { node: null };
vi.mock("maplibre-gl", () => {
  class Popup {
    setLngLat() {
      return this;
    }
    setOffset() {
      return this;
    }
    setDOMContent(node: HTMLElement) {
      content.node = node;
      return this;
    }
    addTo() {
      return this;
    }
    remove() {
      return this;
    }
    isOpen() {
      return true;
    }
    // the popup's hide timer reads the element; it can fire after the test ended
    getElement() {
      return content.node;
    }
  }
  return { Popup };
});
const input = vi.hoisted(() => ({
  primaryInput: "touch" as "touch" | "mouse",
}));
vi.mock("detect-it", () => ({
  get primaryInput() {
    return input.primaryInput;
  },
}));

const POINT: [number, number] = [13.4, 52.52];

async function showPopup(kind: "event" | "location") {
  const { MapPopup } = await import("~/services/MapPopup");
  const onMapPointNavigate = vi.fn();
  const cultureMap = {
    map: { getZoom: () => 12 },
    tHelper: { t: (_key: string, fallback: string) => fallback },
    onMapPointNavigate,
    overlayZoomLevel: 0,
  };
  const popup = new MapPopup(cultureMap as never);
  content.node = null;
  popup.show(
    POINT,
    "A title",
    "#7A4FD6",
    kind === "event" ? "/veranstaltung/a" : "/ort/a",
    undefined,
    kind,
    null
  );
  // the page link is the last link of the popup (after "Close popup" on touch screens)
  const node = content.node as HTMLElement | null;
  const links = [...(node?.querySelectorAll("a") ?? [])];
  const arrow = links[links.length - 1];
  return { arrow, onMapPointNavigate };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("map popup: opening the page", () => {
  for (const primary of ["touch", "mouse"] as const) {
    it(`an event popup's link moves the map to the event's point (${primary})`, async () => {
      input.primaryInput = primary;
      const { arrow, onMapPointNavigate } = await showPopup("event");
      expect(arrow).toBeDefined();
      arrow?.click();
      expect(onMapPointNavigate).toHaveBeenCalledWith(
        "/veranstaltung/a",
        POINT
      );
    });

    it(`a location popup's link opens the page without moving the map (${primary})`, async () => {
      input.primaryInput = primary;
      const { arrow, onMapPointNavigate } = await showPopup("location");
      arrow?.click();
      expect(onMapPointNavigate).toHaveBeenCalledWith("/ort/a", undefined);
    });
  }
});

describe("map popup: one click, one navigation", () => {
  it("[BUG] FE-5801 a click on the popup's link with a mouse opens the page once", async () => {
    input.primaryInput = "mouse";
    const { arrow, onMapPointNavigate } = await showPopup("event");
    expect(arrow).toBeDefined();
    arrow?.click();
    expect(onMapPointNavigate).toHaveBeenCalledTimes(1);
  });
});
