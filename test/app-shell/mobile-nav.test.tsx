import { describe, expect, it } from "vitest";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Header } from "~/components/app/Header";
import { MobileNav } from "~/components/app/MobileNav";
import { LoadingBar } from "~/components/app/LoadingBar";
import { renderApp, type Locale } from "../support/renderApp";
import { setViewport, type BandName } from "../support/viewport";
import { createEventRouter, ShellProviders, StateProbe } from "./helpers";
import { must } from "../support/must";

const Page = () => (
  <ShellProviders>
    <StateProbe />
    <LoadingBar color="red" />
    <MobileNav />
  </ShellProviders>
);

const PageWithHeader = () => (
  <ShellProviders>
    <StateProbe />
    <MobileNav />
    <Header />
  </ShellProviders>
);

async function show(locale: Locale, band: BandName, Component = Page) {
  setViewport(band);
  const events = createEventRouter(locale);
  await renderApp({ Component, locale, router: events.router });
  return events;
}

const state = () => screen.getByRole("status").textContent;
// A key press as the browser sends it: the library listens on keydown, the keyup follows.
const pressKey = (key: string) => {
  const target = document.activeElement ?? document.body;
  fireEvent.keyDown(target, { key });
  fireEvent.keyUp(target, { key });
};
// The library mounts the open panel a moment after the click: wait for it.
const panelOpen = () => screen.findByRole("dialog", { name: /^(Menu|Menü)$/ });
const openMenu = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
  await panelOpen();
};

describe("MobileNav on a phone", () => {
  it.each<BandName>(["xs", "mobile", "mobile-landscape"])(
    "%s: a bottom toolbar with menu, search and suggest-a-location buttons",
    async (band) => {
      await show("en", band);
      const toolbar = screen.getByRole("navigation", { name: "toolbar" });
      expect(
        within(toolbar)
          .getAllByRole("button")
          .map((b) => b.getAttribute("aria-label"))
          .sort()
      ).toEqual(["Open menu", "Open search", "Suggest a new location"]);
    }
  );

  it("the toolbar is labelled in German", async () => {
    await show("de", "mobile");
    const toolbar = screen.getByRole("navigation", { name: "Werkzeuge" });
    expect(
      within(toolbar).getByRole("button", {
        name: "Kulturellen Ort vorschlagen",
      })
    ).toBeTruthy();
  });

  it("the menu is closed at first: no menu navigation", async () => {
    await show("en", "mobile");
    expect(
      screen.queryByRole("navigation", { name: "primary navigation" })
    ).toBeNull();
    expect(state()).toBe("menu:closed search:closed");
  });

  it("the menu button opens the menu with the links of the language, full width", async () => {
    await show("en", "mobile");
    await openMenu();
    expect(state()).toBe("menu:open search:closed");
    const nav = screen.getByRole("navigation", { name: "primary navigation" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent)
    ).toEqual(["Map", "Tours", "Suggest a location", "About the Map"]);
    const panel = nav.closest('div[style*="position: fixed"]') as HTMLElement;
    expect(panel.style.width).toBe("100vw");
    expect(within(nav).queryByText("Menu")).toBeNull();
  });

  it("the menu in German has the events link", async () => {
    await show("de", "mobile");
    fireEvent.click(
      must(
        document.querySelector(
          'button[aria-controls="menu"][aria-expanded="false"]'
        )
      )
    );
    await panelOpen();
    const nav = screen.getByRole("navigation", { name: "Hauptnavigation" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent)
    ).toContain("Veranstaltungen");
  });

  it("the close button inside the menu closes it", async () => {
    await show("en", "mobile");
    await openMenu();
    const nav = screen.getByRole("navigation", { name: "primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: "Close menu" }));
    expect(state()).toBe("menu:closed search:closed");
  });

  it("the toolbar button closes it again", async () => {
    await show("en", "mobile");
    await openMenu();
    const toolbar = screen.getByRole("navigation", { name: "toolbar" });
    fireEvent.click(
      within(toolbar).getByRole("button", { name: "Close menu" })
    );
    expect(state()).toBe("menu:closed search:closed");
  });

  it("Escape closes the open menu", async () => {
    await show("en", "mobile");
    await openMenu();
    await waitFor(() => {
      pressKey("Escape");
      expect(state()).toBe("menu:closed search:closed");
    });
  });

  it("other keys leave the menu open", async () => {
    await show("en", "mobile");
    await openMenu();
    pressKey("Enter");
    pressKey("a");
    expect(state()).toBe("menu:open search:closed");
  });

  it("Escape with the menu closed changes nothing, and the search state stays", async () => {
    await show("en", "mobile");
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    pressKey("Escape");
    expect(state()).toBe("menu:closed search:open");
  });

  it("a route change closes the menu", async () => {
    const events = await show("en", "mobile");
    await openMenu();
    events.emit("routeChangeStart", "/map");
    expect(state()).toBe("menu:closed search:closed");
  });

  it("a route change closes the open search", async () => {
    const events = await show("en", "mobile");
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    events.emit("routeChangeStart", "/map");
    expect(state()).toBe("menu:closed search:closed");
  });

  it("opening the menu closes the open search", async () => {
    await show("en", "mobile");
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    expect(state()).toBe("menu:closed search:open");
    await openMenu();
    expect(state()).toBe("menu:open search:closed");
  });

  it("the search button toggles the search", async () => {
    await show("en", "mobile");
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    expect(state()).toBe("menu:closed search:open");
    fireEvent.click(screen.getByRole("button", { name: "Close search" }));
    expect(state()).toBe("menu:closed search:closed");
  });

  it.each([
    ["de", "Kulturellen Ort vorschlagen", "/ort-vorschlagen"],
    ["en", "Suggest a new location", "/suggest-a-location"],
  ] as const)(
    "%s: the suggest button goes to %s",
    async (locale, name, path) => {
      const { push } = await show(locale, "mobile");
      fireEvent.click(screen.getByRole("button", { name }));
      expect(push).toHaveBeenCalledWith(path);
    }
  );

  it("the open menu holds the focus (focus trap) and is a labelled navigation", async () => {
    await show("en", "mobile");
    await openMenu();
    // jsdom has no layout, so the trap finds no tabbable entry and holds the focus on the panel itself
    const panel = await panelOpen();
    expect(
      within(panel).getByRole("navigation", { name: "primary navigation" })
    ).toBeTruthy();
    await waitFor(() =>
      expect(panel.contains(document.activeElement)).toBe(true)
    );
  });

  it("the open menu locks the scrolling of the page", async () => {
    await show("en", "mobile");
    await openMenu();
    await waitFor(() =>
      expect(getComputedStyle(document.body).overflow).toBe("hidden")
    );
  });

  it("the open menu has a unique id", async () => {
    await show("en", "mobile");
    await openMenu();
    expect(document.querySelectorAll("#menu").length).toBe(1);
  });
});

describe("MobileNav on a tablet", () => {
  it.each<[BandName, string]>([
    ["phablet-landscape", "80vw"],
    ["tablet", "80vw"],
    ["tablet-landscape", "66.66vw"],
  ])(
    "%s: no toolbar; the opened menu is %s wide and has a title",
    async (band, width) => {
      await show("en", band, PageWithHeader);
      expect(screen.queryByRole("navigation", { name: "toolbar" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
      await panelOpen();
      expect(state()).toBe("menu:open search:closed");
      const nav = screen.getByRole("navigation", {
        name: "primary navigation",
      });
      expect(within(nav).getByText("Menu")).toBeTruthy();
      expect(
        (nav.closest('div[style*="position: fixed"]') as HTMLElement).style
          .width
      ).toBe(width);
    }
  );
});

describe("MobileNav on a desktop", () => {
  it.each<BandName>(["desktop", "desktop-l", "wide"])(
    "%s: no toolbar and no menu",
    async (band) => {
      await show("en", band);
      expect(screen.queryByRole("navigation")).toBeNull();
      expect(screen.queryByRole("button")).toBeNull();
    }
  );
});

describe("MobileNav when the window changes", () => {
  it("the toolbar goes away when the window grows to tablet width", async () => {
    await show("en", "mobile");
    expect(screen.getByRole("navigation", { name: "toolbar" })).toBeTruthy();
    act(() => setViewport("tablet"));
    expect(screen.queryByRole("navigation", { name: "toolbar" })).toBeNull();
  });
});

describe("menu button icon", () => {
  // The burger icon is in view as soon as the page draws, and on a phone it can be the largest thing painted first:
  // a lazy image there delays that paint, and next/image warns about it on `next dev`.
  it.each(["mobile", "tablet"] as const)(
    "loads at once, not lazily (%s)",
    async (band) => {
      await show("en", band, PageWithHeader);
      const icons = screen
        .getAllByRole("button", { name: "Open menu", hidden: true })
        .flatMap((b) => [...b.querySelectorAll("img")]);
      expect(icons.length).toBeGreaterThan(0);
      expect(icons.map((img) => img.getAttribute("loading"))).toEqual(
        icons.map(() => "eager")
      );
    }
  );
});
