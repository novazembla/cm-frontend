import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import HomeRoute from "~/pages/index";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { must } from "../support/must";
import { highlightsOf, type Highlight } from "../support/homeHighlight";
import { callsTo, mapCalls } from "../pages/mapRecorder";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// The cards of the home page: their links in both languages, the statement in English, and which place the map moves
// to when a card becomes the current one. Layout, scrolling for real and the map itself are page tests
// (test/browser/content/home.spec.ts).

const homepage = must(world.data("homepage+frontendSettings", {}).homepage);
const highlights = highlightsOf(homepage);
const Home = (props: ComponentProps<typeof HomeRoute>) => (
  <HomeRoute {...props} />
);
const NOW = new Date("2030-03-28T10:37:00+01:00");

const render = (locale: "de" | "en" = "de") =>
  renderApp({
    Component: Home,
    locale,
    pageProps: { frontendSettings: world.settings, homepage },
    router: createTestRouter(locale, { asPath: locale === "en" ? "/en" : "/" }),
  });

// the cards that are still current, found by what they are: the card of the event that has no place at all, the
// event with its own place, the tour, and the location the cards end with
const byId = (id: number) =>
  must(
    highlights.find((h) => h.id === id),
    `the highlight ${id}`
  );
const location81 = byId(81);
const location111 = byId(111);
const event93 = byId(93);
const event97 = byId(97);
const tour1 = must(
  highlights.find((h) => h.type === "tour"),
  "the tour highlight"
);
const location59 = byId(59);
const event98 = byId(98);
const cardIndex = (highlight: Highlight) => {
  const index = highlights.filter((h) => h !== event98).indexOf(highlight);
  if (index < 0) throw new Error(`no card for the highlight ${highlight?.id}`);
  return index;
};
const SCHLOSS = { lng: location59.lng, lat: location59.lat };

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

describe.each(["de", "en"] as const)(
  "home page cards, language %s",
  (locale) => {
    beforeEach(() => setViewport("desktop"));

    it("every highlight that is still current is a card with its link; a finished event is left out", async () => {
      await render(locale);
      const prefix =
        locale === "de"
          ? { location: "/ort", event: "/veranstaltung", tour: "/tour" }
          : { location: "/en/location", event: "/en/event", tour: "/en/tour" };
      for (const h of [
        location81,
        location111,
        event93,
        event97,
        tour1,
        location59,
      ]) {
        const link = screen.getByRole("link", { name: h.title[locale] });
        expect(link.getAttribute("href")?.replace(/\/$/, "")).toBe(
          `${prefix[h.type as "location" | "event" | "tour"]}/${h.slug[locale]}`
        );
      }
      expect(
        screen.queryByRole("link", { name: event98.title[locale] })
      ).toBeNull();
    });

    it("shows the mission statement and the heading of the highlights", async () => {
      await render(locale);
      expect(
        screen.getByText(must(homepage.missionStatement)[locale])
      ).toBeTruthy();
      expect(
        screen.getByRole("heading", {
          level: 1,
          name: tr(locale, "homepage.title.highlights"),
        })
      ).toBeTruthy();
    });
  }
);

describe("home page: the close button of the mission statement", () => {
  it("is there below 720 px", async () => {
    setViewport("mobile");
    await render("de");
    expect(
      screen.getByRole("button", { name: tr("de", "mission.statement.close") })
    ).toBeTruthy();
  });

  it("is not there from 720 px, where the statement is part of the drawer", async () => {
    setViewport("desktop");
    await render("de");
    expect(
      screen.queryByRole("button", {
        name: tr("de", "mission.statement.close"),
      })
    ).toBeNull();
  });
});

describe("home page: the map follows the current card", () => {
  const panTargets = () => callsTo("panTo").map(([lng, lat]) => ({ lng, lat }));

  it("the carousel below 720 px brings the place of the card it shows to the map", async () => {
    setViewport("mobile");
    await render("de");
    const group = screen.getByRole("group", {
      name: tr("de", "homepage.title.highlights"),
    });
    // one card is 295 px wide: the card of the location after the tour is the current one
    fireEvent.scroll(group, {
      target: { scrollLeft: cardIndex(location59) * 295 },
    });
    expect(panTargets().at(-1)).toEqual(SCHLOSS);
  });

  /** Renders the page from 720 px with a layout stand-in (jsdom has none) and scrolls the page to the given card. */
  async function scrollPageTo(
    card: number,
    opened: "mobile" | "desktop" = "desktop"
  ) {
    setViewport(opened);
    // the cards are 500 px apart and 480 px high, the first starts at 20 px
    Object.defineProperty(HTMLElement.prototype, "offsetTop", {
      configurable: true,
      get(this: HTMLElement) {
        return (
          20 +
          500 * Array.from(this.parentElement?.children ?? []).indexOf(this)
        );
      },
    });
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get: () => 480,
    });
    try {
      await render("de");
      if (opened !== "desktop") {
        // the window is made wide after the page was opened narrow
        await act(async () => {
          setViewport("desktop");
          window.dispatchEvent(new Event("resize"));
        });
      }
      // the scroll handler counts a card as current when its top is within 100 px of the top of the window
      Object.defineProperty(window, "scrollY", {
        configurable: true,
        value: card * 500 - 100 + 10,
      });
      await act(async () => {
        window.dispatchEvent(new Event("scroll"));
      });
    } finally {
      delete (HTMLElement.prototype as { offsetTop?: number }).offsetTop;
      delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
      delete (window as { scrollY?: number }).scrollY;
    }
  }

  it("the page scroll from 720 px brings the place of the card it shows to the map", async () => {
    await scrollPageTo(cardIndex(location59));
    expect(panTargets().at(-1)).toEqual(SCHLOSS);
  });

  it("the page scroll to the first card brings the first highlight's place to the map", async () => {
    await scrollPageTo(0);
    expect(panTargets().at(-1)).toEqual({
      lng: location81.lng,
      lat: location81.lat,
    });
  });

  it("after the window became wide, scrolling the page moves the map again", async () => {
    await scrollPageTo(0, "mobile");
    expect(panTargets().at(-1)).toEqual({
      lng: location81.lng,
      lat: location81.lat,
    });
  });

  it("the carousel moves the map to a place when another card comes into view", async () => {
    setViewport("mobile");
    await render("de");
    const group = screen.getByRole("group", {
      name: tr("de", "homepage.title.highlights"),
    });
    expect(panTargets()).toEqual([]);
    // the card of the tour (at its first stop) has a place and moves the map; the card of the event without a place does not
    fireEvent.scroll(group, {
      target: { scrollLeft: cardIndex(event93) * 295 },
    });
    expect(panTargets()).toEqual([]);
    fireEvent.scroll(group, {
      target: { scrollLeft: cardIndex(tour1) * 295 },
    });
    expect(panTargets()).toHaveLength(1);
  });
});
