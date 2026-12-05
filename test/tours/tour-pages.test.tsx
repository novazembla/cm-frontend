import { must } from "../support/must";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import StopRoute from "~/pages/tour/[slug]/[stop]";
import TourRoute from "~/pages/tour/[slug]";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { callsTo, mapCalls, typedCallsTo } from "../pages/mapRecorder";
import type { TourStopDetail } from "~/types/api";
import type { MapTourType } from "~/services/mapTypes";
import { lastSeo, seoProps } from "../pages/seoRecorder";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

const tourOf = (slug: string) =>
  must(world.data("frontendSettings+tour", { slug }).tour);
const complete = tourOf("tour-complete-de");

// The route pages without their map layout.
const Stop = (props: ComponentProps<typeof StopRoute>) => (
  <StopRoute {...props} />
);
const Tour = (props: ComponentProps<typeof TourRoute>) => (
  <TourRoute {...props} />
);

const renderStop = (
  stop: string,
  locale: "de" | "en" = "de",
  tour = complete,
  tourStop?: TourStopDetail | null
) =>
  renderApp({
    Component: Stop,
    locale,
    pageProps: {
      frontendSettings: world.settings,
      tour,
      tourStop:
        tourStop === undefined
          ? Number(stop) > 0
            ? tour.tourStops[Number(stop) - 1]
            : null
          : tourStop,
    },
    router: createTestRouter(locale, {
      query: { slug: tour.slug[locale], stop },
      asPath: `${locale === "en" ? "/en" : ""}/tour/${tour.slug[locale]}/${stop}`,
    }),
  });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.length = 0;
  seoProps.length = 0;
});

describe("tour stop route: introduction or stop", () => {
  it("stop 0 shows the tour's introduction", async () => {
    await renderStop("0");
    expect(
      screen.getByRole("heading", { level: 1, name: complete.title.de })
    ).toBeTruthy();
    expect(screen.getByText(tr("de", "tour.introduction"))).toBeTruthy();
    expect(
      screen.queryByText(tr("de", "tour.tourStop.meta", { number: 1 }))
    ).toBeNull();
    expect(lastSeo().canonical).toMatch(/\/tour\/tour-complete-de\/0$/);
  });

  it("a route without a stop number shows the introduction as well", async () => {
    await renderApp({
      Component: Stop,
      locale: "de",
      pageProps: {
        frontendSettings: world.settings,
        tour: complete,
        tourStop: null,
      },
      router: createTestRouter("de", { query: { slug: "tour-complete-de" } }),
    });
    expect(screen.getByText(tr("de", "tour.introduction"))).toBeTruthy();
  });

  it.each([
    ["first", "1"],
    ["last", "4"],
  ])(
    "the %s stop shows the stop with its number and title",
    async (_name, stop) => {
      await renderStop(stop);
      const current = complete.tourStops[Number(stop) - 1];
      expect(
        screen.getByRole("heading", { level: 1, name: current.title.de })
      ).toBeTruthy();
      expect(
        screen.getByText(tr("de", "tour.tourStop.meta", { number: stop }))
      ).toBeTruthy();
      expect(screen.queryByText(tr("de", "tour.introduction"))).toBeNull();
      expect(lastSeo().canonical).toMatch(
        new RegExp(`/tour/tour-complete-de/${stop}$`)
      );
    }
  );

  it("in English the stop text is English", async () => {
    await renderStop("2", "en", tourOf("tour-complete-en"));
    expect(
      screen.getByText(tr("en", "tour.tourStop.meta", { number: 2 }))
    ).toBeTruthy();
    expect(lastSeo().canonical).toMatch(/\/en\/tour\/tour-complete-en\/2$/);
  });

  it("hides the general map view and sends the tour's path and stops to the map, highlighting the current stop", async () => {
    await renderStop("2");
    expect(callsTo("hideCurrentView")).toHaveLength(1);
    expect(callsTo("setTourPath")[0][0]).toEqual(complete.path);
    const [stops] = must(typedCallsTo<[MapTourType[]]>("setTourStops")[0]);
    expect(stops.map((s) => s.number)).toEqual([1, 2, 3, 4]);
    expect(stops.filter((s) => s.highlight).map((s) => s.number)).toEqual([2]);
  });

  it("the introduction highlights no stop", async () => {
    await renderStop("0");
    const [stops] = must(typedCallsTo<[MapTourType[]]>("setTourStops")[0]);
    expect(stops.some((s) => s.highlight)).toBe(false);
  });

  it("a tour with 0 stops still shows its introduction", async () => {
    const empty = tourOf("tour-no-stops-de");
    await renderStop("0", "de", empty);
    expect(
      screen.getByRole("heading", { level: 1, name: empty.title.de })
    ).toBeTruthy();
    expect(callsTo("setTourStops")).toHaveLength(0);
  });
});

describe("tour page", () => {
  it("shows the tour with one card per stop", async () => {
    await renderApp({
      Component: Tour,
      locale: "de",
      pageProps: { frontendSettings: world.settings, tour: complete },
      router: createTestRouter("de", {
        query: { slug: "tour-complete-de" },
        asPath: "/tour/tour-complete-de",
      }),
    });
    expect(screen.getAllByText(complete.title.de).length).toBeGreaterThan(0);
    for (const s of complete.tourStops)
      expect(screen.getAllByText(s.title.de).length).toBeGreaterThan(0);
    expect(lastSeo().canonical).toMatch(/\/tour\/tour-complete-de$/);
  });
});

describe("photo credits on the tour pages", () => {
  const photoLine = () =>
    screen.queryAllByText(new RegExp(`^${tr("de", "text.photo.credits")}`));

  it("the introduction shows the credit of the tour's image", async () => {
    await renderStop("0");
    expect(screen.getByText(/Singlespeedfahrer/)).toBeTruthy();
  });

  it("the introduction shows no credit line for an image without credits", async () => {
    const tour = {
      ...structuredClone(complete),
      heroImage: {
        ...must(structuredClone(complete.heroImage)),
        credits: null,
      },
    };
    await renderStop("0", "de", tour);
    expect(photoLine()).toHaveLength(0);
  });

  it("a stop shows the credit of its own image", async () => {
    // the recorded stop image may carry the same credit as the tour's image: give the stop its own, so one match is its
    const tour = structuredClone(complete);
    const stopImage = must(must(tour.tourStops[0]).heroImage);
    stopImage.credits = {
      de: "Bildautor des Stopps",
      en: "Author of the stop image",
    };
    await renderStop("1", "de", tour);
    expect(
      screen.getByText(new RegExp(must(stopImage.credits).de))
    ).toBeTruthy();
  });

  it("a stop that shows its location's image names that image's credit", async () => {
    const stop = structuredClone(must(complete.tourStops[0]));
    const locationImage = must(structuredClone(complete.heroImage));
    locationImage.credits = {
      de: "Bildautorin vom Ort",
      en: "Image author of the place",
    };
    stop.heroImage = null;
    stop.location.heroImage = locationImage;
    await renderStop("1", "de", complete, stop);
    expect(screen.queryByText(/Bildautorin vom Ort/)).not.toBeNull();
  });
});
