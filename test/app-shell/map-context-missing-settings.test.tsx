import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp } from "../support/renderApp";

// The map library is replaced: no WebGL in jsdom. This file holds one test only, because
// MapContextProvider keeps its map object for the lifetime of the module.
vi.mock("maplibre-gl", () => {
  class Plain {}
  return {
    Map: Plain,
    AttributionControl: Plain,
    Popup: Plain,
    Marker: Plain,
    LngLatBounds: Plain,
    setWorkerUrl: () => undefined,
  };
});
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("~/services/MapSpiderfier", () => ({ MapSpiderfier: class {} }));

describe("MapContextProvider without settings", () => {
  it("FE-402 a page whose props carry no frontendSettings still renders", async () => {
    const Page = () => <p>page content</p>;
    let renderError: unknown;
    try {
      await renderApp({
        Component: Page,
        locale: "de",
        pageProps: { frontendSettings: undefined },
      });
    } catch (error) {
      renderError = error;
    }
    expect(
      renderError instanceof Error ? renderError.message : renderError
    ).toBeUndefined();
    expect(screen.getByText("page content")).toBeTruthy();
  });
});
