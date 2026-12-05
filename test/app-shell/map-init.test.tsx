import { describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";
import { Map as MapControl } from "~/components/app/Map";
import { renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { ShellProviders } from "./helpers";

// The map object is a stand-in here: what the component hands to it and what it does with the answers.
const init = vi.fn();
const fake = { init, clearUserLocation: vi.fn() };

vi.mock("~/provider/MapContextProvider", () => ({
  MapContextProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("~/provider/MapContext", () => ({
  useMapContext: () => fake,
}));

const Page = ({ layout = "full" }: { layout?: string }) => (
  <ShellProviders>
    <MapControl layout={layout} />
  </ShellProviders>
);

const nav = () => document.querySelector("nav") as HTMLElement;

describe("Map start", () => {
  it("starts the map once in its container, full layout, and the controls appear when the map reports loaded", async () => {
    init.mockClear();
    setViewport("desktop");
    await renderApp({ Component: Page, locale: "en" });
    expect(init).toHaveBeenCalledTimes(1);
    const [container, onLoaded, light] = init.mock.calls[0];
    expect(container).toBeInstanceOf(HTMLElement);
    expect(light).toBe(false);
    expect(nav().hasAttribute("inert")).toBe(true);
    act(() => onLoaded(true));
    expect(nav().hasAttribute("inert")).toBe(false);
  });

  it("the light layout starts the light map", async () => {
    init.mockClear();
    setViewport("desktop");
    await renderApp({ Component: () => <Page layout="light" />, locale: "en" });
    expect(init.mock.calls[0][2]).toBe(true);
  });

  it("an answer that comes after the page is gone changes nothing and raises no error", async () => {
    init.mockClear();
    setViewport("desktop");
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const view = await renderApp({ Component: Page, locale: "en" });
    const onLoaded = init.mock.calls[0][1];
    view.unmount();
    act(() => onLoaded(true));
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
