import { must } from "../support/must";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { createEventRouter } from "../app-shell/helpers";
import StopRoute from "~/pages/tour/[slug]/[stop]";
import TourRoute from "~/pages/tour/[slug]";
import ToursRoute from "~/pages/tours";
import TourenRoute from "~/pages/touren";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { callsTo, mapCalls, typedCallsTo } from "../pages/mapRecorder";
import type { TourDetail } from "~/types/api";
import type { MapTourType } from "~/services/mapTypes";
import type { NextRouter } from "next/router";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// What the tour pages show: the list, the tour with its facts and stop links, the stop and the introduction with
// their buttons, back arrows and share addresses. The real layout, the real map and real navigation are page tests
// (test/browser/content); the data functions are in static-props.test.ts.

const tourOf = (slug: string) =>
  must(world.data("frontendSettings+tour", { slug }).tour);
const completeDe = tourOf("tour-complete-de");
const completeEn = tourOf("tour-complete-en");
const empty = tourOf("tour-no-stops-de");
const listed = must(
  world.data("tours", {
    where: {},
    orderBy: [{ orderNumber: "asc" }],
    pageSize: 100,
    pageIndex: 0,
  }).tours
).tours;

const Stop = (props: ComponentProps<typeof StopRoute>) => (
  <StopRoute {...props} />
);
const Tour = (props: ComponentProps<typeof TourRoute>) => (
  <TourRoute {...props} />
);
const Tours = (props: ComponentProps<typeof ToursRoute>) => (
  <ToursRoute {...props} />
);
const Touren = (props: ComponentProps<typeof TourenRoute>) => (
  <TourenRoute {...props} />
);

const PREFIX = { de: "", en: "/en" };
const tourOn = (locale: "de" | "en") =>
  locale === "de" ? completeDe : completeEn;

const renderTour = (
  locale: "de" | "en",
  tour: TourDetail = tourOn(locale),
  router = createTestRouter(locale, {
    query: { slug: tour.slug[locale] },
    asPath: `${PREFIX[locale]}/tour/${tour.slug[locale]}`,
  })
) =>
  renderApp({
    Component: Tour,
    locale,
    pageProps: { frontendSettings: world.settings, tour },
    router,
  });

const renderStop = (
  stop: string,
  locale: "de" | "en" = "de",
  router?: NextRouter,
  tour: TourDetail = tourOn(locale)
) =>
  renderApp({
    Component: Stop,
    locale,
    pageProps: {
      frontendSettings: world.settings,
      tour,
      tourStop: Number(stop) > 0 ? tour.tourStops[Number(stop) - 1] : null,
    },
    router:
      router ??
      createTestRouter(locale, {
        query: { slug: tour.slug[locale], stop },
        asPath: `${PREFIX[locale]}/tour/${tour.slug[locale]}/${stop}`,
      }),
  });

// The routes of the real site end in a slash (trailingSlash); the test router adds none, so it is left out here.
const hrefOf = (name: string | RegExp) =>
  screen.getByRole("link", { name }).getAttribute("href")?.replace(/\/$/, "");

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.length = 0;
  setViewport("desktop");
});

describe.each([
  ["touren", "de", Touren, "Touren"],
  ["tours", "en", Tours, "Tours"],
] as const)(
  "tours list on the %s route",
  (_route, locale, Component, heading) => {
    it("shows the heading and a card with its link for every tour", async () => {
      await renderApp({
        Component,
        locale,
        pageProps: {
          frontendSettings: world.settings,
          tours: listed,
          totalCount: listed.length,
        },
      });
      expect(
        screen.getByRole("heading", { level: 1, name: heading })
      ).toBeTruthy();
      const prefix = locale === "de" ? "/tour" : "/en/tour";
      for (const t of listed) {
        const link = screen.getByRole("link", {
          name: t.title[locale] || t.title.de,
        });
        expect(link.getAttribute("href")?.replace(/\/$/, "")).toBe(
          `${prefix}/${t.slug[locale] || t.slug.de}`
        );
      }
    });

    it("a list without tours shows the heading and no card", async () => {
      await renderApp({
        Component,
        locale,
        pageProps: {
          frontendSettings: world.settings,
          tours: [],
          totalCount: 0,
        },
      });
      expect(
        screen.getByRole("heading", { level: 1, name: heading })
      ).toBeTruthy();
      expect(screen.queryAllByRole("article")).toHaveLength(0);
    });
  }
);

describe.each(["de", "en"] as const)("tour page, language %s", (locale) => {
  const tour = tourOn(locale);
  const prefix = `${PREFIX[locale]}/tour/${tour.slug[locale]}`;
  const stops = [...tour.tourStops].sort((a, b) => a.number - b.number);

  it("links to the introduction and to every stop by its number", async () => {
    await renderTour(locale);
    expect(
      document.querySelectorAll(`a[href="${prefix}/0"]`).length
    ).toBeGreaterThan(0);
    for (const s of stops)
      expect(hrefOf(s.title[locale])).toBe(`${prefix}/${s.number}`);
  });

  it("the facts card gives the distance and the duration of the tour", async () => {
    await renderTour(locale);
    expect(screen.getByText(must(tour.distance)[locale])).toBeTruthy();
    expect(screen.getByText(must(tour.duration)[locale])).toBeTruthy();
  });
});

describe("tour page: facts and heading", () => {
  it("the facts name the first and the last stop", async () => {
    await renderTour("de");
    const facts = screen
      .getByText(tr("de", "tour.detail.facts"))
      .closest("article") as HTMLElement;
    const start = within(facts).getByText(tr("de", "tour.detail.label.start"))
      .parentElement as HTMLElement;
    const stop = within(facts).getByText(tr("de", "tour.detail.label.stop"))
      .parentElement as HTMLElement;
    expect(
      within(start).getByText(completeDe.tourStops[0].title.de)
    ).toBeTruthy();
    expect(
      within(stop).getByText(
        completeDe.tourStops[completeDe.tourStops.length - 1].title.de
      )
    ).toBeTruthy();
  });

  it("from 720 px the introduction card has the tour's title as the page heading, linking to the introduction", async () => {
    await renderTour("de");
    const heading = screen.getByRole("heading", {
      level: 1,
      name: completeDe.title.de,
    });
    expect(within(heading).getByRole("link").getAttribute("href")).toBe(
      "/tour/tour-complete-de/0"
    );
  });

  it("below 720 px the title is the heading of the page, and the title row holds the back link to the list", async () => {
    setViewport("mobile");
    await renderTour("de");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: completeDe.title.de,
        hidden: false,
      })
    ).toBeTruthy();
    expect(hrefOf(new RegExp(`^${tr("de", "link.back.title")}`, "i"))).toBe(
      "/touren"
    );
  });

  it("in English the back link leads to the English list", async () => {
    await renderTour("en");
    expect(hrefOf(/^back/i)).toBe("/en/tours");
  });

  it("hands the path and the stops of the tour to the map and highlights none", async () => {
    await renderTour("de");
    expect(callsTo("setTourPath")[0][0]).toEqual(completeDe.path);
    const [stops] = must(typedCallsTo<[MapTourType[]]>("setTourStops")[0]);
    expect(stops.map((s) => s.number)).toEqual([1, 2, 3, 4]);
    expect(stops.some((s) => s.highlight)).toBe(false);
  });

  it("a tour without stops still shows its title", async () => {
    await renderTour("de", empty);
    expect(screen.queryAllByText(empty.title.de).length).toBeGreaterThan(0);
  });
});

describe("tour stop page", () => {
  it.each(["de", "en"] as const)(
    "%s: the stop shows its location's card and the button to the whole tour",
    async (locale) => {
      await renderStop("2", locale);
      const tour = tourOn(locale);
      const location = tour.tourStops[1].location;
      expect(hrefOf(location.title[locale])).toBe(
        `${locale === "de" ? "/ort" : "/en/location"}/${location.slug[locale]}`
      );
      expect(
        screen.getByRole("button", {
          name: tr(locale, "tour.button.viewAllTourStops"),
        })
      ).toBeTruthy();
    }
  );

  it("the share addresses name the stop's own page", async () => {
    await renderStop("2", "de");
    const share = screen
      .getByRole("link", { name: tr("de", "share.onFacebook") })
      .getAttribute("href");
    expect(share).toContain(encodeURIComponent("/tour/tour-complete-de/2"));
  });

  it.each(["de", "en"] as const)(
    "%s: after a direct visit the button leads to the whole tour",
    async (locale) => {
      const { router, push, back } = createEventRouter(locale, {
        query: { slug: tourOn(locale).slug[locale], stop: "2" },
        asPath: `${PREFIX[locale]}/tour/${tourOn(locale).slug[locale]}/2`,
      });
      await renderStop("2", locale, router);
      fireEvent.click(
        screen.getByRole("button", {
          name: tr(locale, "tour.button.viewAllTourStops"),
        })
      );
      expect(push).toHaveBeenCalledWith(`/tour/${tourOn(locale).slug[locale]}`);
      expect(back).not.toHaveBeenCalled();
    }
  );

  it("the back arrow of a stop leads to the introduction of the tour", async () => {
    const { router, push } = createEventRouter("de", {
      query: { slug: "tour-complete-de", stop: "2" },
      asPath: "/tour/tour-complete-de/2",
    });
    await renderStop("2", "de", router);
    const back = screen.getByRole("link", {
      name: new RegExp(`^${tr("de", "link.back.title")}`, "i"),
    });
    expect(back.getAttribute("href")).toMatch(/\/tour\/tour-complete-de\/0$/);
    Object.defineProperty(window.history, "length", {
      value: 1,
      configurable: true,
    });
    fireEvent.click(back);
    delete (window.history as { length?: number }).length;
    expect(push).toHaveBeenCalledWith(
      expect.stringMatching(/\/tour\/tour-complete-de\/0$/)
    );
  });
});

describe("tour introduction", () => {
  it.each(["de", "en"] as const)(
    "%s: shows the tour, the button to the whole tour and the introduction's share address",
    async (locale) => {
      await renderStop("0", locale);
      const tour = tourOn(locale);
      expect(
        screen.getByRole("heading", { level: 1, name: tour.title[locale] })
      ).toBeTruthy();
      expect(screen.getByText(tr(locale, "tour.introduction"))).toBeTruthy();
      expect(
        screen.getByRole("button", {
          name: tr(locale, "tour.button.viewAllTourStops"),
        })
      ).toBeTruthy();
      const share = screen
        .getByRole("link", { name: tr(locale, "share.onFacebook") })
        .getAttribute("href");
      expect(share).toContain(
        encodeURIComponent(
          `${locale === "de" ? "/tour" : "/en/tour"}/${tour.slug[locale]}/0`
        )
      );
    }
  );

  it("sends the path and the stops of the tour to the map", async () => {
    await renderStop("0", "de");
    expect(callsTo("setTourPath")[0][0]).toEqual(completeDe.path);
    expect(
      must(typedCallsTo<[MapTourType[]]>("setTourStops")[0])[0].map(
        (s) => s.number
      )
    ).toEqual([1, 2, 3, 4]);
  });

  it("the back arrow of the introduction leads to the tour, not to the introduction itself", async () => {
    await renderStop("0", "de");
    const back = screen.getByRole("link", {
      name: new RegExp(`^${tr("de", "link.back.title")}`, "i"),
    });
    expect(back.getAttribute("href")).toMatch(/\/tour\/tour-complete-de\/?$/);
  });
});
