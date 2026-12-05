import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { setViewport, BANDS, type BandName } from "../support/viewport";

// Bands of the hook, in CSS pixels at 16 px per em:
// mobile < 720, tablet 720-1199, tabletWide 992-1199, desktop 1200-1919, desktopAndUp >= 1200.
const flags = (width: number) => {
  setViewport({ width, height: 800 });
  const { result } = renderHook(() => useIsBreakPoint());
  return result.current;
};

describe("useIsBreakPoint", () => {
  const perBand: [BandName, Record<string, boolean>][] = [
    [
      "xs",
      {
        isMobile: true,
        isTablet: false,
        isTabletWide: false,
        isDesktop: false,
        isDesktopAndUp: false,
      },
    ],
    [
      "mobile",
      {
        isMobile: true,
        isTablet: false,
        isTabletWide: false,
        isDesktop: false,
        isDesktopAndUp: false,
      },
    ],
    [
      "mobile-landscape",
      {
        isMobile: true,
        isTablet: false,
        isTabletWide: false,
        isDesktop: false,
        isDesktopAndUp: false,
      },
    ],
    [
      "phablet-landscape",
      {
        isMobile: false,
        isTablet: true,
        isTabletWide: false,
        isDesktop: false,
        isDesktopAndUp: false,
      },
    ],
    [
      "tablet",
      {
        isMobile: false,
        isTablet: true,
        isTabletWide: false,
        isDesktop: false,
        isDesktopAndUp: false,
      },
    ],
    [
      "tablet-landscape",
      {
        isMobile: false,
        isTablet: true,
        isTabletWide: true,
        isDesktop: false,
        isDesktopAndUp: false,
      },
    ],
    [
      "desktop",
      {
        isMobile: false,
        isTablet: false,
        isTabletWide: false,
        isDesktop: true,
        isDesktopAndUp: true,
      },
    ],
    [
      "desktop-l",
      {
        isMobile: false,
        isTablet: false,
        isTabletWide: false,
        isDesktop: true,
        isDesktopAndUp: true,
      },
    ],
    [
      "wide",
      {
        isMobile: false,
        isTablet: false,
        isTabletWide: false,
        isDesktop: false,
        isDesktopAndUp: true,
      },
    ],
  ];

  it.each(perBand)("band %s", (band, expected) => {
    expect(BANDS[band]).toBeDefined();
    expect(flags(BANDS[band].width)).toEqual(expected);
  });

  it.each([
    [719, "isMobile", true],
    [720, "isMobile", false],
    [720, "isTablet", true],
    [991, "isTabletWide", false],
    [992, "isTabletWide", true],
    [1199, "isTablet", true],
    [1199, "isDesktopAndUp", false],
    [1200, "isTablet", false],
    [1200, "isDesktop", true],
    [1919, "isDesktop", true],
    [1920, "isDesktop", false],
    [1920, "isDesktopAndUp", true],
  ] as const)("at %i px %s is %s", (width, flag, expected) => {
    expect(flags(width)[flag]).toBe(expected);
  });

  it("follows the window when the band changes while mounted", () => {
    setViewport("mobile");
    const { result } = renderHook(() => useIsBreakPoint());
    expect(result.current.isMobile).toBe(true);

    act(() => setViewport("desktop"));
    expect(result.current).toMatchObject({
      isMobile: false,
      isDesktopAndUp: true,
    });

    act(() => setViewport("tablet"));
    expect(result.current).toMatchObject({
      isMobile: false,
      isTablet: true,
      isDesktopAndUp: false,
    });
  });
});
