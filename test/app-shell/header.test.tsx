import { describe, expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { Header } from "~/components/app/Header";
import { renderApp, createTestRouter, type Locale } from "../support/renderApp";
import { setViewport, type BandName } from "../support/viewport";
import { ShellProviders, StateProbe } from "./helpers";
import { must } from "../support/must";

const Page = () => (
  <ShellProviders>
    <StateProbe />
    <Header />
  </ShellProviders>
);

async function show(locale: Locale, band: BandName, asPath = "/") {
  setViewport(band);
  await renderApp({
    Component: Page,
    locale,
    router: createTestRouter(locale, { asPath }),
  });
}

const state = () => screen.getByRole("status").textContent;
const menuButtons = () =>
  document.querySelectorAll('button[aria-controls="menu"]');
const searchButtons = () =>
  document.querySelectorAll('button[aria-controls="search"]');

describe("Header per band", () => {
  it.each<BandName>(["xs", "mobile", "mobile-landscape"])(
    "%s: no inline navigation and no menu or search button (the toolbar of MobileNav does that)",
    async (band) => {
      await show("en", band);
      expect(screen.queryByRole("navigation")).toBeNull();
      expect(menuButtons().length).toBe(0);
      expect(searchButtons().length).toBe(0);
      expect(screen.getByRole("banner")).toBeTruthy();
    }
  );

  it.each<BandName>(["phablet-landscape", "tablet"])(
    "%s: a menu button and a search button, no inline navigation",
    async (band) => {
      await show("en", band);
      expect(screen.queryByRole("navigation")).toBeNull();
      expect(screen.getByRole("button", { name: "Open menu" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Open search" })).toBeTruthy();
    }
  );

  it("tablet-landscape (wide tablet): a menu button but no search button", async () => {
    await show("en", "tablet-landscape");
    expect(screen.getByRole("button", { name: "Open menu" })).toBeTruthy();
    expect(searchButtons().length).toBe(0);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it.each<BandName>(["desktop", "desktop-l", "wide"])(
    "%s: the inline navigation and no menu or search button",
    async (band) => {
      await show("en", band);
      expect(
        screen.getByRole("navigation", { name: "primary navigation" })
      ).toBeTruthy();
      expect(menuButtons().length).toBe(0);
      expect(searchButtons().length).toBe(0);
    }
  );
});

describe("Header navigation", () => {
  it("in German shows all five links, in the order of the configuration", async () => {
    await show("de", "desktop");
    const nav = screen.getByRole("navigation", { name: "Hauptnavigation" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent)
    ).toEqual([
      "Karte",
      "Veranstaltungen",
      "Touren",
      "Inhalte vorschlagen",
      "Über die Karte",
    ]);
  });

  it("in English leaves out the link that has no English path (events)", async () => {
    await show("en", "desktop");
    const nav = screen.getByRole("navigation", { name: "primary navigation" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")])
    ).toEqual([
      ["Map", "/map"],
      ["Tours", "/tours"],
      ["Suggest a location", "/suggest-a-location"],
      ["About the Map", "/page/about-the-culture-map"],
    ]);
  });

  it("marks the link of the current path as active", async () => {
    await show("de", "desktop", "/touren");
    const nav = screen.getByRole("navigation", { name: "Hauptnavigation" });
    const active = within(nav)
      .getAllByRole("link")
      .filter((a) => a.classList.contains("active"));
    expect(active.map((a) => a.textContent)).toEqual(["Touren"]);
  });

  it("offers the other language, not the current one", async () => {
    await show("de", "desktop", "/karte");
    const link = screen.getByRole("link", { name: "en" });
    expect(link.getAttribute("title")).toBe("Change to English version");
    expect(screen.queryByRole("link", { name: "de" })).toBeNull();
  });

  it("in English offers the German version", async () => {
    await show("en", "desktop", "/map");
    const link = screen.getByRole("link", { name: "de" });
    expect(link.getAttribute("title")).toBe("Zur deutschen Version wechseln");
  });
});

describe("Header buttons at tablet width", () => {
  it("the menu button opens the menu; then only the close button is reachable", async () => {
    await show("en", "tablet");
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(state()).toBe("menu:open search:closed");
    expect(screen.queryByRole("button", { name: "Open menu" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    expect(state()).toBe("menu:closed search:closed");
  });

  it("the search button opens the search; then only the close button is reachable", async () => {
    await show("en", "tablet");
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    expect(state()).toBe("menu:closed search:open");
    expect(screen.queryByRole("button", { name: "Open search" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close search" }));
    expect(state()).toBe("menu:closed search:closed");
  });

  it("opening the menu closes the open search", async () => {
    await show("en", "tablet");
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(state()).toBe("menu:open search:closed");
  });

  it("opening the search closes the open menu", async () => {
    await show("en", "tablet");
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    expect(state()).toBe("menu:closed search:open");
  });
});

describe("Header labels", () => {
  it("in German the closed menu button is labelled as opening the menu, not as closing it", async () => {
    await show("de", "tablet");
    const button = document.querySelector(
      'button[aria-controls="menu"][aria-expanded="false"]'
    );
    expect(button).not.toBeNull();
    const label = must(button).getAttribute("aria-label") ?? "";
    expect(label).not.toMatch(/schließen/);
    expect(label).toMatch(/öffnen|anzeigen/);
    const close = document.querySelector(
      'button[aria-controls="menu"][aria-expanded="true"]'
    );
    expect(must(close).getAttribute("aria-label")).toMatch(/schließen/);
  });
});
