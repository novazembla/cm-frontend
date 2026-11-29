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
  return { Popup, setWorkerUrl: vi.fn() };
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

async function showPopup(
  kind: "event" | "location",
  options: {
    leg?: { clusterId: number; placeId: string };
    embed?: boolean;
  } = {}
) {
  const { MapPopup } = await import("~/services/MapPopup");
  // in an embed the real navigation runs, so the new window is what is counted
  let onMapPointNavigate = vi.fn();
  const cultureMap: Record<string, unknown> = {
    map: { getZoom: () => 12 },
    tHelper: { t: (_key: string, fallback: string) => fallback },
    overlayZoomLevel: 0,
  };
  if (options.embed) {
    const { CultureMap } = await import("~/services/CultureMap");
    Object.assign(cultureMap, {
      isEmbed: true,
      config: { baseUrl: "https://culturemap.test" },
      popup: { hide: vi.fn() },
      clusterDetail: { closeAfterLegClick: vi.fn() },
    });
    onMapPointNavigate = vi.fn(
      CultureMap.prototype.onMapPointNavigate.bind(cultureMap)
    );
    cultureMap.onMapPointNavigate = onMapPointNavigate;
  } else cultureMap.onMapPointNavigate = onMapPointNavigate;
  const popup = new MapPopup(cultureMap as never);
  content.node = null;
  popup.show(
    POINT,
    "A title",
    "#7A4FD6",
    kind === "event" ? "/veranstaltung/a" : "/ort/a",
    undefined,
    kind,
    null,
    options.leg
  );
  // the page link is the last link of the popup (after "Close popup" on touch screens)
  const node = content.node as HTMLElement | null;
  const links = [...(node?.querySelectorAll("a") ?? [])];
  const arrow = links[links.length - 1];
  return {
    arrow,
    onMapPointNavigate,
    box: node?.querySelector(".popup") ?? node,
  };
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
  it("a click on the popup's link with a mouse opens the page once", async () => {
    input.primaryInput = "mouse";
    const { arrow, onMapPointNavigate } = await showPopup("event");
    expect(arrow).toBeDefined();
    arrow?.click();
    expect(onMapPointNavigate).toHaveBeenCalledTimes(1);
  });

  it("a click on the box beside the link opens the page once", async () => {
    input.primaryInput = "mouse";
    const { box, onMapPointNavigate } = await showPopup("event");
    (box as HTMLElement).click();
    expect(onMapPointNavigate).toHaveBeenCalledTimes(1);
    expect(onMapPointNavigate).toHaveBeenCalledWith("/veranstaltung/a", POINT);
  });

  it("the link of a spider leg's popup opens the place once, naming its group", async () => {
    input.primaryInput = "mouse";
    const leg = { clusterId: 7, placeId: "p1" };
    const { arrow, onMapPointNavigate } = await showPopup("location", { leg });
    arrow?.click();
    expect(onMapPointNavigate).toHaveBeenCalledTimes(1);
    expect(onMapPointNavigate).toHaveBeenCalledWith("/ort/a", undefined, leg);
  });

  it("in an embed one click on the link opens one new window", async () => {
    input.primaryInput = "mouse";
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { arrow } = await showPopup("event", { embed: true });
    arrow?.click();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(
      "https://culturemap.test/veranstaltung/a",
      "_blank"
    );
  });
});
