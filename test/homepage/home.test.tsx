import { must } from "../support/must";
import { parsedSettings } from "../support/parsedSettings";
import { highlightsOf } from "../support/homeHighlight";
import type { Homepage } from "~/types/api";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import HomeRoute from "~/pages/index";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { callsTo, mapCalls } from "../pages/mapRecorder";
import { seoProps, lastSeo } from "../pages/seoRecorder";
import { appConfig } from "~/config";
import { getLocationColors } from "~/utils";

// The map stand-in is the recorder with a base data the test can set.
const baseData: {
  current: unknown;
  promise: Promise<void> | undefined;
} = vi.hoisted(() => ({
  current: null,
  promise: undefined,
}));
vi.mock("~/services/CultureMap", async () => {
  const { cultureMapModule } = await import("../pages/mapRecorder");
  const Recorder = cultureMapModule.CultureMap;
  class WithData extends Recorder {
    constructor() {
      super();
      return new Proxy(this, {
        get: (target, prop, receiver) =>
          prop === "geoJsonAllData"
            ? baseData.current
            : prop === "baseData"
              ? baseData.promise
              : Reflect.get(target, prop, receiver),
      });
    }
  }
  return { CultureMap: WithData };
});
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

const homepage = must(world.data("homepage+frontendSettings", {}).homepage);
const highlights = highlightsOf(homepage);

// what the recorder keeps of the highlights the page hands to the map
type MapHighlight = {
  id: number;
  type?: string;
  lat?: number | null;
  color?: string;
  slug?: unknown;
};
const highlightsOnMap = () =>
  callsTo("setHighlights").at(-1)?.[0] as MapHighlight[] | undefined;
const Home = (props: ComponentProps<typeof HomeRoute>) => (
  <HomeRoute {...props} />
);

const NOW = new Date("2030-03-28T10:37:00+01:00");

const render = (locale: "de" | "en" = "de", page: Homepage | null = homepage) =>
  renderApp({
    Component: Home,
    locale,
    pageProps: { frontendSettings: world.settings, homepage: page },
    router: createTestRouter(locale, { asPath: locale === "en" ? "/en" : "/" }),
  });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.length = 0;
  baseData.current = null;
  baseData.promise = undefined;
  seoProps.length = 0;
  setViewport("desktop");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

describe("home page: highlights", () => {
  it("lists the locations, the events still to come and the tours as cards", async () => {
    await render();
    for (const title of [
      must(highlights[0]).title.de,
      "Event: homepage highlight (DE)",
      "Tour: complete (DE)",
      "Schloss Friedrichsfelde",
    ]) {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    }
  });

  it("leaves out an event that is over", async () => {
    await render();
    expect(
      screen.queryByText("Event: expired homepage highlight (DE)")
    ).toBeNull();
  });

  it("shows the highlights on the map: a location by its place, a tour by its first stop, an event by its own place or its venue", async () => {
    await render();
    const shown = must(highlightsOnMap());
    // location 81, location 111, event 93 (no own place and no venue: left out), event 97 (own place), tour 1 (first stop's location), location 59, event 98 (over: left out)
    const tour = must(highlights.find((h) => h.tourStops));
    const firstStop = must(tour.tourStops?.find((s) => s.number === 1));
    expect(shown.map((h) => h.id)).toEqual([
      81,
      111,
      97,
      must(firstStop.location).id,
      59,
    ]);
    expect(shown[4]).toMatchObject({
      lat: 52.502674,
      slug: { de: "schloss-friedrichsfelde" },
    });
    expect(callsTo("setInitallyFitToBounds").at(-1)).toEqual([false]);
  });

  it("a homepage without highlights highlights nothing on the map", async () => {
    await render("de", { ...homepage, highlights: [] });
    expect(callsTo("setHighlights")).toEqual([]);
    expect(screen.queryByText(must(highlights[0]).title.de)).toBeNull();
  });

  it("an event whose venue is set is highlighted at the venue until it is over", async () => {
    const byId = (id: number) => must(highlights.find((h) => h.id === id));
    const venue = byId(59);
    const withVenue = {
      ...homepage,
      highlights: [
        { ...byId(93), location: venue },
        { ...byId(98), location: { ...venue, id: 5 } },
      ],
    };
    await render("de", withVenue);
    const shown = must(highlightsOnMap());
    expect(shown.map((h) => h.id)).toEqual([venue.id]);
  });

  it("an event whose venue has no coordinates is left out of the map", async () => {
    const byId = (id: number) => must(highlights.find((h) => h.id === id));
    const venue = byId(59);
    await render("de", {
      ...homepage,
      highlights: [
        { ...byId(93), location: { ...venue, lat: null, lng: null } },
      ],
    });
    expect(callsTo("setHighlights")).toEqual([]);
  });

  it("a tour whose first stop has no coordinates is left out of the map", async () => {
    const tour = must(highlights.find((h) => h.type === "tour"));
    const [first, ...rest] = must(tour.tourStops);
    await render("de", {
      ...homepage,
      highlights: [
        {
          ...tour,
          tourStops: [
            {
              ...first,
              location: { ...first?.location, lat: null, lng: null },
            },
            ...rest,
          ],
        },
      ],
    });
    expect(callsTo("setHighlights")).toEqual([]);
  });
});

describe("home page: an event highlight at its own place", () => {
  const byId = (id: number) => must(highlights.find((h) => h.id === id));
  const venue = () => byId(59);
  const pageSettings = () =>
    parsedSettings(
      world.settings,
      Object.fromEntries(
        world.settings.taxonomies.flatMap((tax) =>
          tax.terms.map((term) => [term.id, term])
        )
      )
    );
  const venueColor = () => getLocationColors(venue(), pageSettings()).color;
  const eventWith = (over: Record<string, unknown> = {}) => ({
    ...byId(97),
    location: venue(),
    hasOwnPlace: true,
    lat: 52.52,
    lng: 13.4,
    ...over,
  });
  const pageOf = (event: Record<string, unknown>) => ({
    ...homepage,
    highlights: [event],
  });
  const lastHighlights = () => highlightsOnMap();
  const pinOf = (id: number, color: string) => ({
    features: [{ properties: { id: `evt-${id}`, color } }],
  });

  it("is highlighted at its own point as an event, not at the venue", async () => {
    await render("de", pageOf(eventWith()));
    expect(lastHighlights()).toEqual([
      expect.objectContaining({
        id: 97,
        type: "event",
        lat: 52.52,
        lng: 13.4,
        title: byId(97).title,
        slug: byId(97).slug,
      }),
    ]);
  });

  it("with the flag off the venue is used, whatever lat and lng are stored", async () => {
    await render("de", pageOf(eventWith({ hasOwnPlace: false })));
    const [highlight] = must(lastHighlights());
    expect(highlight.id).toBe(venue().id);
    expect(highlight.type).toBeUndefined();
    expect(highlight.lat).toBe(venue().lat);
  });

  it("an own place at 0 and 0 is not a point: the venue is used", async () => {
    await render("de", pageOf(eventWith({ lat: 0, lng: 0 })));
    expect(must(lastHighlights())[0].id).toBe(venue().id);
  });

  it("an own place at 0 and 0 without a venue is left out", async () => {
    await render("de", pageOf(eventWith({ lat: 0, lng: 0, location: null })));
    expect(callsTo("setHighlights")).toEqual([]);
  });

  it("an own place without a venue is highlighted in the default colour", async () => {
    await render("de", pageOf(eventWith({ location: null })));
    expect(lastHighlights()).toEqual([
      expect.objectContaining({ id: 97, type: "event", color: "#660D36" }),
    ]);
  });

  it("an own place that is over is left out", async () => {
    await render(
      "de",
      pageOf(eventWith({ lastEventDate: byId(98).lastEventDate }))
    );
    expect(callsTo("setHighlights")).toEqual([]);
  });

  it("takes the colour of the event's own pin when the map has it", async () => {
    baseData.current = pinOf(97, "#123456");
    await render("de", pageOf(eventWith()));
    expect(must(lastHighlights())[0].color).toBe("#123456");
  });

  it("without that pin it takes the venue's colour", async () => {
    baseData.current = pinOf(999999, "#123456");
    await render("de", pageOf(eventWith()));
    expect(must(lastHighlights())[0].color).toBe(venueColor());
  });

  it("scrolling to its card moves the map to the own point", async () => {
    // jsdom has no layout: the card starts at 20 px and is 480 px high, so it is the one in the window at scroll 0
    const proto = HTMLElement.prototype;
    const original = {
      offsetTop: Object.getOwnPropertyDescriptor(proto, "offsetTop"),
      offsetHeight: Object.getOwnPropertyDescriptor(proto, "offsetHeight"),
      scrollY: Object.getOwnPropertyDescriptor(window, "scrollY"),
    };
    Object.defineProperty(proto, "offsetTop", {
      configurable: true,
      get: () => 20,
    });
    Object.defineProperty(proto, "offsetHeight", {
      configurable: true,
      get: () => 480,
    });
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
    try {
      await render("de", pageOf(eventWith()));
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });
      expect(callsTo("panTo").at(-1)?.slice(0, 2)).toEqual([13.4, 52.52]);
    } finally {
      // put jsdom's own properties back, a delete would take them away
      for (const [name, target] of [
        ["offsetTop", proto],
        ["offsetHeight", proto],
        ["scrollY", window],
      ] as const) {
        const descriptor = original[name];
        if (descriptor) Object.defineProperty(target, name, descriptor);
        else delete (target as unknown as Record<string, unknown>)[name];
      }
    }
  });

  it("when the map's data arrives after the page, the highlight takes the pin's colour, and the map is not moved again", async () => {
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    await render("de", pageOf(eventWith()));
    expect(must(lastHighlights())[0].color).toBe(venueColor());
    const panned = callsTo("panTo").length;
    const moved = callsTo("panOrMoveTo").length;

    baseData.current = pinOf(97, "#123456");
    await act(async () => arrive());
    expect(must(lastHighlights())[0].color).toBe("#123456");
    expect(must(lastHighlights())[0].id).toBe(97);
    expect(callsTo("panTo")).toHaveLength(panned);
    expect(callsTo("panOrMoveTo")).toHaveLength(moved);
  });

  it("when the data arrives with the same colour, nothing is set again", async () => {
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    await render("de", pageOf(eventWith()));
    const before = callsTo("setHighlights").length;
    await act(async () => arrive());
    expect(callsTo("setHighlights")).toHaveLength(before);
  });

  it("a venue-only event is untouched by the map's data", async () => {
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    await render("de", pageOf(eventWith({ hasOwnPlace: false })));
    const before = callsTo("setHighlights").length;
    baseData.current = pinOf(97, "#123456");
    await act(async () => arrive());
    expect(callsTo("setHighlights")).toHaveLength(before);
  });

  it("data that arrives after the page is gone sets nothing", async () => {
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    const { unmount } = await render("de", pageOf(eventWith()));
    unmount();
    const before = callsTo("setHighlights").length;
    baseData.current = pinOf(97, "#123456");
    await act(async () => arrive());
    expect(callsTo("setHighlights")).toHaveLength(before);
  });
});

describe("home page: the mission statement", () => {
  it("shows the statement and a link to its page", async () => {
    await render();
    expect(screen.getByText(must(homepage.missionStatement).de)).toBeTruthy();
    expect(screen.getByTitle(tr("de", "mission.statement.read"))).toBeTruthy();
  });

  it("the link leads to the page under its language's route name (seite, not page)", async () => {
    await render("de");
    const link = screen
      .getByTitle(tr("de", "mission.statement.read"))
      .closest("a[href]");
    expect(link?.getAttribute("href")).toMatch(
      /^\/seite\/kultur-in-lichtenberg\/?$/
    );
  });

  it("without a statement page there is no link", async () => {
    await render("de", { ...homepage, missionStatementPage: null });
    expect(screen.queryByTitle(tr("de", "mission.statement.read"))).toBeNull();
  });

  it("without a homepage the page is empty", async () => {
    const { container } = await render("de", null);
    expect(screen.queryByText(must(homepage.missionStatement).de)).toBeNull();
    expect(container).toBeTruthy();
  });
});

describe("home page: the head", () => {
  it("describes the site with the homepage's description", async () => {
    await render();
    expect(lastSeo().description).toContain(must(homepage.metaDesc).de);
  });

  it("names the site's root as the canonical address in German", async () => {
    await render("de");
    expect(lastSeo().canonical).toBe(`${appConfig.baseUrl}/`);
  });

  it("names the English home page as the canonical address in English", async () => {
    await render("en");
    expect(lastSeo().canonical).toBe(`${appConfig.baseUrl}/en`);
  });
});
