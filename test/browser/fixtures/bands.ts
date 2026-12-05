import type { Page, TestInfo } from "@playwright/test";
import { BANDS, type BandName } from "../../support/viewport";

// Small helpers several page-test folders share: the band of the running project, and whether a point on the map is
// free (inside the viewport and the canvas itself on top). The map's own helpers live in test/browser/map/helpers.ts.

export type Pt = { x: number; y: number };

export const bandOf = (info: TestInfo) => BANDS[info.project.name as BandName];
export const isTouch = (info: TestInfo) => bandOf(info).touch;

/** For each point: it lies `inset` px inside the viewport and the canvas itself is the topmost element there. */
export function areFree(
  page: Page,
  points: Pt[],
  inset = 90
): Promise<boolean[]> {
  return page.evaluate(
    ([list, edge]) =>
      list.map(
        (p) =>
          p.x >= edge &&
          p.y >= edge &&
          p.x <= innerWidth - edge &&
          p.y <= innerHeight - edge &&
          !!document.elementFromPoint(p.x, p.y)?.matches(".maplibregl-canvas")
      ),
    [points, inset] as const
  );
}
