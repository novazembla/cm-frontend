import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import {
  BANDS,
  DEFAULT_BAND,
  evaluateMediaQuery,
  setViewport,
  type BandName,
} from "../support/viewport";

type Flags = [boolean, boolean, boolean, boolean, boolean];

// isMobile, isTablet, isTabletWide, isDesktop, isDesktopAndUp
const FLAGS: Record<BandName, Flags> = {
  xs: [true, false, false, false, false],
  mobile: [true, false, false, false, false],
  "mobile-landscape": [true, false, false, false, false],
  "phablet-landscape": [false, true, false, false, false],
  tablet: [false, true, false, false, false],
  "tablet-landscape": [false, true, true, false, false],
  desktop: [false, false, false, true, true],
  "desktop-l": [false, false, false, true, true],
  wide: [false, false, false, false, true],
};

const flagsOf = (r: ReturnType<typeof useIsBreakPoint>): Flags => [
  r.isMobile,
  r.isTablet,
  r.isTabletWide,
  r.isDesktop,
  r.isDesktopAndUp,
];

describe("viewport helper", () => {
  it.each(Object.keys(BANDS) as BandName[])(
    "each band gives the matching useIsBreakPoint flags: %s",
    (band) => {
      setViewport(band);
      const { result } = renderHook(() => useIsBreakPoint());
      expect(flagsOf(result.current)).toEqual(FLAGS[band]);
    }
  );

  it("a band change notifies listeners and re-renders", () => {
    setViewport("mobile");
    const { result } = renderHook(() => useIsBreakPoint());
    expect(result.current.isMobile).toBe(true);
    expect(result.current.isDesktop).toBe(false);

    act(() => setViewport("desktop"));

    expect(result.current.isMobile).toBe(false);
    expect(result.current.isDesktop).toBe(true);
  });

  it("calls change listeners and onchange only for queries that changed", () => {
    const seen: string[] = [];
    const mobile = window.matchMedia("(max-width: 44.9999em)");
    const wide = window.matchMedia("(min-width: 120em)");
    mobile.addEventListener("change", (e) => seen.push(`mobile:${e.matches}`));
    wide.onchange = (e) => seen.push(`wide:${e.matches}`);

    setViewport("desktop");
    expect(seen).toEqual(["mobile:false"]);

    setViewport("wide");
    expect(seen).toEqual(["mobile:false", "wide:true"]);
  });

  it("the default band is mobile", () => {
    expect(DEFAULT_BAND).toBe("mobile");
    expect(window.innerWidth).toBe(BANDS.mobile.width);
    expect(window.innerHeight).toBe(BANDS.mobile.height);
    expect(window.matchMedia("(max-width: 44.9999em)").matches).toBe(true);
  });

  it("evaluates comparisons inclusively, in px, em and rem, with and, or and orientation", () => {
    setViewport({ width: 720, height: 400 });
    expect(evaluateMediaQuery("(min-width: 45em)")).toBe(true);
    expect(evaluateMediaQuery("(max-width: 720px)")).toBe(true);
    expect(evaluateMediaQuery("(max-width: 44.9999em)")).toBe(false);
    expect(
      evaluateMediaQuery("screen and (min-width: 45rem) and (max-height: 25em)")
    ).toBe(true);
    expect(
      evaluateMediaQuery("(max-width: 10em), (orientation: landscape)")
    ).toBe(true);
    expect(evaluateMediaQuery("(orientation: portrait)")).toBe(false);
  });

  it("answers false for features it does not model", () => {
    expect(evaluateMediaQuery("(pointer: coarse)")).toBe(false);
    expect(evaluateMediaQuery("(hover: hover)")).toBe(false);
    expect(evaluateMediaQuery("(prefers-reduced-motion: reduce)")).toBe(false);
  });
});
