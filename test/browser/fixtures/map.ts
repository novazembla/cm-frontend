import { expect, type Page } from "@playwright/test";

type Probe = {
  idle: boolean;
  idleCount: number;
  zoom(): number;
  center(): { lng: number; lat: number };
  bounds(): [[number, number], [number, number]];
  renderedFeatures(layerId: string): unknown[];
  screenPoint(lng: number, lat: number): { x: number; y: number };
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
      .poll(() => this.page.evaluate(() => window.cmMapProbe?.idle ?? false), {
        message: "waiting for the map to be idle (window.cmMapProbe.idle)",
      })
      .toBe(true);
  }

  /** Runs `action`, then waits for the next `idle` after it (the probe's idleCount grows). */
  async afterMove<T>(action: () => Promise<T>): Promise<T> {
    const before = await this.page.evaluate(() => window.cmMapProbe?.idleCount ?? 0);
    const result = await action();
    await expect
      .poll(
        () => this.page.evaluate((n) => (window.cmMapProbe?.idleCount ?? 0) > n && !!window.cmMapProbe?.idle, before),
        { message: "waiting for the map to go idle after the action" }
      )
      .toBe(true);
    return result;
  }

  zoom() {
    return this.page.evaluate(() => window.cmMapProbe!.zoom());
  }
  center() {
    return this.page.evaluate(() => window.cmMapProbe!.center());
  }
  bounds() {
    return this.page.evaluate(() => window.cmMapProbe!.bounds());
  }
  renderedFeatures(layerId: string) {
    return this.page.evaluate((id) => window.cmMapProbe!.renderedFeatures(id), layerId);
  }
  screenPoint(lng: number, lat: number) {
    return this.page.evaluate(([x, y]) => window.cmMapProbe!.screenPoint(x, y), [lng, lat] as const);
  }
}
