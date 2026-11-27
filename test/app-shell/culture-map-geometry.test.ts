import { describe, expect, it, vi } from "vitest";
import type { CultureMap } from "~/services/CultureMap";
import { BANDS, setViewport, type BandName } from "../support/viewport";

// The map library is replaced: no WebGL in jsdom. Only the two geometry methods are called.
vi.mock("maplibre-gl", () => {
  class Plain {}
  return {
    Map: Plain, AttributionControl: Plain, Popup: Plain, Marker: Plain, LngLatBounds: Plain, setWorkerUrl: () => {},
  };
});
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("~/services/MapSpiderfier", () => ({ MapSpiderfier: class {} }));

async function makeMap(): Promise<CultureMap> {
  const { CultureMap } = await import("~/services/CultureMap");
  return new CultureMap({} as never, {} as never, {} as never, []);
}

const widthOf = (band: BandName) => BANDS[band].width;
const heightOf = (band: BandName) => BANDS[band].height;

describe("CultureMap.getCenterOffset", () => {
  it.each<BandName>(["xs", "mobile", "mobile-landscape"])(
    "%s: with the drawer 40 % of the width to the side, with the vertical scroller up by a quarter of the height, else just 30 down",
    async (band) => {
      const map = await makeMap();
      setViewport(band);
      expect(map.getCenterOffset(true)).toEqual([widthOf(band) * 0.4, 30]);
      expect(map.getCenterOffset(false, true)).toEqual([0, -(heightOf(band) * 0.25)]);
      expect(map.getCenterOffset()).toEqual([0, 30]);
      expect(map.getCenterOffset(true, true)).toEqual([widthOf(band) * 0.4, 30]);
    }
  );

  it.each<BandName>(["phablet-landscape", "tablet"])("%s: the drawer shifts by 40 %% of the width", async (band) => {
    const map = await makeMap();
    setViewport(band);
    expect(map.getCenterOffset(true)).toEqual([widthOf(band) * 0.4, 30]);
    expect(map.getCenterOffset()).toEqual([0, 30]);
    expect(map.getCenterOffset(false, true)).toEqual([0, 30]);
  });

  it("wide tablet: always a third of the width", async () => {
    const map = await makeMap();
    setViewport("tablet-landscape");
    const expected = [1024 * 0.3333, 30];
    expect(map.getCenterOffset(true)).toEqual(expected);
    expect(map.getCenterOffset()).toEqual(expected);
  });

  it.each<[BandName]>([["desktop"], ["desktop-l"]])("%s: centres between the left edge and the 725 px panel", async (band) => {
    const map = await makeMap();
    setViewport(band);
    expect(map.getCenterOffset(true)).toEqual([(widthOf(band) - 725) / 2, 40]);
    expect(map.getCenterOffset()).toEqual([(widthOf(band) - 725) / 2, 40]);
  });

  it("wide screens (1920 and up): the panel grows with the width", async () => {
    const map = await makeMap();
    setViewport("wide");
    expect(map.getCenterOffset()).toEqual([(695 + (1920 * 0.08 - 55)) / 2, 40]);
  });

  it.each([
    [719, [0, 30]],
    [720, [0, 30]],
    [991, [0, 30]],
    [992, [992 * 0.3333, 30]],
    [1199, [1199 * 0.3333, 30]],
    [1200, [(1200 - 725) / 2, 40]],
    [1919, [(1919 - 725) / 2, 40]],
    [1920, [(695 + (1920 * 0.08 - 55)) / 2, 40]],
  ])("at %i px without drawer: %j", async (width, expected) => {
    const map = await makeMap();
    setViewport({ width, height: 800 });
    expect(map.getCenterOffset()).toEqual(expected);
  });
});

describe("CultureMap.getBoundsPadding", () => {
  const phone = { top: 80, right: 40, bottom: 100, left: 80 };

  it.each<BandName>(["xs", "mobile", "mobile-landscape"])("%s: phone padding", async (band) => {
    const map = await makeMap();
    setViewport(band);
    expect(map.getBoundsPadding()).toEqual(phone);
  });

  it.each<BandName>(["phablet-landscape", "tablet"])("%s: tablet padding", async (band) => {
    const map = await makeMap();
    setViewport(band);
    expect(map.getBoundsPadding()).toEqual({ top: 80, right: 40, bottom: 40, left: 120 });
  });

  it("wide tablet: more room on the left", async () => {
    const map = await makeMap();
    setViewport("tablet-landscape");
    expect(map.getBoundsPadding()).toEqual({ top: 80, right: 40, bottom: 40, left: 160 });
  });

  it.each<BandName>(["desktop", "desktop-l"])("%s: 400 px on the left", async (band) => {
    const map = await makeMap();
    setViewport(band);
    expect(map.getBoundsPadding()).toEqual({ top: 80, right: 40, bottom: 100, left: 400 });
  });

  it("wide screens: the left padding follows the width", async () => {
    const map = await makeMap();
    setViewport("wide");
    const left = map.getBoundsPadding().left;
    expect(left).toBeCloseTo(695 + (1920 * 0.08 - 55) + 40, 5);
  });

  it.each([
    [719, 80],
    [720, 120],
    [991, 120],
    [992, 160],
    [1199, 160],
    [1200, 400],
    [1919, 400],
  ])("at %i px the left padding is %i", async (width, left) => {
    const map = await makeMap();
    setViewport({ width, height: 800 });
    expect(map.getBoundsPadding().left).toBe(left);
  });
});
