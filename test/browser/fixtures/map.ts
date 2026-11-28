import { expect, type Page } from "@playwright/test";

export type RenderedFeature = {
  id?: string | number;
  properties: Record<string, unknown>;
  geometryType: string;
  /** [lng, lat] for a point, otherwise undefined */
  coordinates?: [number, number];
};

/** The layer that holds the clustered points; the app adds it once the data is rendered. */
export const POINT_LAYER = "clustered-locations";

type Probe = {
  idle: boolean;
  idleCount: number;
  zoom(): number;
  center(): { lng: number; lat: number };
  bounds(): [[number, number], [number, number]];
  hasLayer(layerId: string): boolean;
  renderedFeatures(layerId: string): RenderedFeature[];
  screenPoint(lng: number, lat: number): { x: number; y: number };
  /** Sets the camera without animation (needs the test hook's `jumpTo`). */
  jumpTo(lng: number, lat: number, zoom: number): void;
};

declare global {
  interface Window {
    cmMapProbe?: Probe;
  }
}

/**
 * Waiting for and reading the map. `waitForCanvas` needs nothing from the app. Everything else
 * reads `window.cmMapProbe`, which the app exposes when NEXT_PUBLIC_TEST_HOOKS is "1".
 */
export class MapHelper {
  constructor(private readonly page: Page) {}

  async waitForCanvas() {
    await expect(this.page.locator(".maplibregl-canvas").first()).toBeVisible();
  }

  async waitForIdle() {
    await expect
      .poll(
        () =>
          this.page
            .evaluate(() => window.cmMapProbe?.idle ?? false)
            // a reload or navigation during the wait: the next look asks the new document
            .catch((e: Error) =>
              /Execution context was destroyed/.test(e.message)
                ? false
                : Promise.reject(e)
            ),
        { message: "waiting for the map to be idle (window.cmMapProbe.idle)" }
      )
      .toBe(true);
  }

  /**
   * Waits until the app has rendered its point layer and the map has settled: `idle` is true and
   * `idleCount` did not change since the last look. The first `idle` of the flat style can come
   * before the data and the first fit to the bounds; the layer is added in the same step that
   * starts that move, so the layer plus a following `idle` means the move is done.
   */
  async waitForMapReady(layerId: string = POINT_LAYER) {
    let last = -1;
    await expect
      .poll(
        async () => {
          const { ready, count } = await this.page.evaluate((id) => {
            const p = window.cmMapProbe;
            return {
              ready: !!p && p.hasLayer(id) && p.idle,
              count: p?.idleCount ?? -1,
            };
          }, layerId);
          const stable = ready && count === last;
          last = ready ? count : -1;
          return stable;
        },
        {
          message: `waiting for the map to be ready (layer ${layerId}, then settled)`,
        }
      )
      .toBe(true);
  }

  /** Runs `action`, then waits for the next `idle` after it (the probe's idleCount grows). */
  async afterMove<T>(action: () => Promise<T>): Promise<T> {
    const before = await this.page.evaluate(
      () => window.cmMapProbe?.idleCount ?? 0
    );
    const result = await action();
    await expect
      .poll(
        () =>
          this.page.evaluate(
            (n) =>
              (window.cmMapProbe?.idleCount ?? 0) > n &&
              !!window.cmMapProbe?.idle,
            before
          ),
        { message: "waiting for the map to go idle after the action" }
      )
      .toBe(true);
    return result;
  }

  zoom() {
    return this.page.evaluate(() => {
      const probe = window.cmMapProbe;
      if (!probe) throw new Error("the map probe is missing");
      return probe.zoom();
    });
  }
  center() {
    return this.page.evaluate(() => {
      const probe = window.cmMapProbe;
      if (!probe) throw new Error("the map probe is missing");
      return probe.center();
    });
  }
  bounds() {
    return this.page.evaluate(() => {
      const probe = window.cmMapProbe;
      if (!probe) throw new Error("the map probe is missing");
      return probe.bounds();
    });
  }
  hasLayer(layerId: string) {
    return this.page.evaluate((id) => {
      const probe = window.cmMapProbe;
      if (!probe) throw new Error("the map probe is missing");
      return probe.hasLayer(id);
    }, layerId);
  }
  /** The rendered features of a layer, one per point: a point near a tile edge can come twice. */
  async uniqueFeatures(layerId: string) {
    const seen = new Map<string, RenderedFeature>();
    for (const f of await this.renderedFeatures(layerId)) {
      const key = `${f.properties.cluster_id ?? f.properties.id ?? JSON.stringify(f.coordinates)}`;
      if (!seen.has(key)) seen.set(key, f);
    }
    return Array.from(seen.values());
  }
  renderedFeatures(layerId: string) {
    return this.page.evaluate((id) => {
      const probe = window.cmMapProbe;
      if (!probe) throw new Error("the map probe is missing");
      return probe.renderedFeatures(id);
    }, layerId);
  }
  /** Puts the camera at `lng`, `lat`, `zoom` in one step and waits for the map to settle. */
  async jumpTo(lng: number, lat: number, zoom: number) {
    await this.afterMove(() =>
      this.page.evaluate(
        ([x, y, z]) => {
          const probe = window.cmMapProbe;
          if (!probe) throw new Error("the map probe is missing");
          return probe.jumpTo(x, y, z);
        },
        [lng, lat, zoom] as const
      )
    );
  }
  screenPoint(lng: number, lat: number) {
    return this.page.evaluate(
      ([x, y]) => {
        const probe = window.cmMapProbe;
        if (!probe) throw new Error("the map probe is missing");
        return probe.screenPoint(x, y);
      },
      [lng, lat] as const
    );
  }
}
