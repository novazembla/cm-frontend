import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import HomeRoute from "~/pages/index";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { callsTo, mapCalls } from "../pages/mapRecorder";
import { seoProps, lastSeo } from "../pages/seoRecorder";
import { appConfig } from "~/config";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

const homepage = (world.answer("homepage+frontendSettings", {}) as any).data
  .homepage;
const Home = (props: any) => <HomeRoute {...props} />;

const NOW = new Date("2030-03-28T10:37:00+01:00");

const render = (locale: "de" | "en" = "de", page: any = homepage) =>
  renderApp({
    Component: Home,
    locale,
    pageProps: { frontendSettings: world.settings, homepage: page },
    router: createTestRouter(locale, { asPath: locale === "en" ? "/en" : "/" }),
  });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.length = 0;
  seoProps.length = 0;
  setViewport("desktop");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

describe("home page: highlights", () => {
  it("lists the locations, the events still to come and the tours as cards", async () => {
    await render();
    for (const title of [
      homepage.highlights[0].title.de,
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

  it("shows the highlights on the map: a location by its place, a tour by its first stop, an event by its venue", async () => {
    await render();
    const [highlights] = callsTo("setHighlights").at(-1) as [any[]];
    // location 81, location 111 (no coordinates: left out), event 97 (no venue: left out), tour 1 (first stop is location 81), location 59, event 98 (over: left out)
    expect(highlights.map((h) => h.id)).toEqual([81, 81, 59]);
    expect(highlights[2]).toMatchObject({
      lat: 52.502674,
      slug: { de: "schloss-friedrichsfelde" },
    });
    expect(callsTo("setInitallyFitToBounds").at(-1)).toEqual([false]);
  });

  it("a homepage without highlights highlights nothing on the map", async () => {
    await render("de", { ...homepage, highlights: [] });
    expect(callsTo("setHighlights")).toEqual([]);
    expect(screen.queryByText(homepage.highlights[0].title.de)).toBeNull();
  });

  it("an event whose venue is set is highlighted at the venue until it is over", async () => {
    const byId = (id: number) =>
      homepage.highlights.find((h: any) => h.id === id);
    const venue = byId(59);
    const withVenue = {
      ...homepage,
      highlights: [
        { ...byId(97), location: venue },
        { ...byId(98), location: { ...venue, id: 5 } },
      ],
    };
    await render("de", withVenue);
    const [highlights] = callsTo("setHighlights").at(-1) as [any[]];
    expect(highlights.map((h) => h.id)).toEqual([venue.id]);
  });

  it("an event whose venue has no coordinates is left out of the map", async () => {
    const byId = (id: number) =>
      homepage.highlights.find((h: any) => h.id === id);
    const venue = byId(59);
    await render("de", {
      ...homepage,
      highlights: [
        { ...byId(97), location: { ...venue, lat: null, lng: null } },
      ],
    });
    expect(callsTo("setHighlights")).toEqual([]);
  });

  it("a tour whose first stop has no coordinates is left out of the map", async () => {
    const tour = homepage.highlights.find((h: any) => h.type === "tour");
    const [first, ...rest] = tour.tourStops;
    await render("de", {
      ...homepage,
      highlights: [
        {
          ...tour,
          tourStops: [
            { ...first, location: { ...first.location, lat: null, lng: null } },
            ...rest,
          ],
        },
      ],
    });
    expect(callsTo("setHighlights")).toEqual([]);
  });
});

describe("home page: the mission statement", () => {
  it("shows the statement and a link to its page", async () => {
    await render();
    expect(screen.getByText(homepage.missionStatement.de)).toBeTruthy();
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
    expect(screen.queryByText(homepage.missionStatement.de)).toBeNull();
    expect(container).toBeTruthy();
  });
});

describe("home page: the head", () => {
  it("describes the site with the homepage's description", async () => {
    await render();
    expect(lastSeo().description).toContain(homepage.metaDesc.de);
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
