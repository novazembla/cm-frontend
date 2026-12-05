import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { Map as MapControl } from "~/components/app/Map";
import { renderApp, type Locale } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { ShellProviders, StateProbe } from "./helpers";
import { must } from "../support/must";

// The map object itself is not needed here, only the buttons around it.
vi.mock("~/provider/MapContextProvider", () => ({
  MapContextProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("~/provider/MapContext", () => ({
  useMapContext: () => null,
}));

const Page = () => (
  <ShellProviders>
    <StateProbe />
    <MapControl layout="full" />
  </ShellProviders>
);

async function show(locale: Locale) {
  setViewport("tablet-landscape");
  await renderApp({ Component: Page, locale });
}

const state = () => screen.getByRole("status").textContent;
// the controls are faded out and inert here (no map), so the buttons are found with `hidden`
const searchButtons = () =>
  screen
    .getAllByRole("button", { hidden: true })
    .filter((b) => b.getAttribute("aria-controls") === "search");
const reachable = () =>
  searchButtons().filter((b) => b.getAttribute("aria-hidden") !== "true");

describe("Map search button", () => {
  it("the reachable search button is labelled as opening the search while it is closed, as closing it while it is open", async () => {
    await show("en");
    expect(reachable().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Open search",
    ]);
    fireEvent.click(reachable()[0]);
    expect(state()).toBe("menu:closed search:open");
    expect(reachable().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Close search",
    ]);
  });

  it("the map controls are not hidden from assistive technology while they hold focusable buttons", async () => {
    await show("en");
    const nav = must(reachable()[0].closest("nav"));
    expect(nav.getAttribute("aria-hidden")).not.toBe("true");
  });

  // the map never loads here (no map object), so the controls stay faded out: they must be out of reach as well
  it("while the controls are faded out, they are neither announced nor focusable (inert)", async () => {
    await show("en");
    const nav = must(reachable()[0].closest("nav"));
    expect(nav.hasAttribute("inert")).toBe(true);
  });
});
