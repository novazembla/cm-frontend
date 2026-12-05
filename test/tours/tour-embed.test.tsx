import { must } from "../support/must";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestRouter, renderApp } from "../support/renderApp";
import PageRoute from "~/pages/embed/tour/[slug]";
import { world } from "../fixtures/world";
import { callsTo, mapCalls } from "../pages/mapRecorder";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

const complete = must(
  world.data("frontendSettings+tour", { slug: "tour-complete-de" }).tour
);

// The embedded tour without its map layout.
const Embed = (props: ComponentProps<typeof PageRoute>) => (
  <PageRoute {...props} />
);

beforeEach(() => {
  mapCalls.length = 0;
});

describe("embedded tour", () => {
  it("hides the layer of all places and shows the tour's path and stops, as the tour pages do", async () => {
    await renderApp({
      Component: Embed,
      locale: "de",
      pageProps: { frontendSettings: world.settings, tour: complete },
      router: createTestRouter("de", {
        query: { slug: "tour-complete-de" },
        asPath: "/embed/tour/tour-complete-de",
      }),
    });
    // The map may be ready before the page sets its tour: then only this call keeps the places layer off.
    expect(callsTo("hideCurrentView")).toHaveLength(1);
    expect(callsTo("setTourPath")[0][0]).toEqual(complete.path);
    expect(callsTo("fitToCurrentTourBounds")).toHaveLength(1);
    const names = mapCalls.map(([n]) => n);
    expect(names.indexOf("hideCurrentView")).toBeLessThan(
      names.indexOf("setTourStops")
    );
  });
});
