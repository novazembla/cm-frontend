import { useState, type ComponentProps, type ComponentType } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import OrtRoute from "~/pages/ort/[slug]";
import LocationRoute from "~/pages/location/[slug]";
import VeranstaltungRoute from "~/pages/veranstaltung/[slug]";
import EventRoute from "~/pages/event/[slug]";
import SeiteRoute from "~/pages/seite/[slug]";
import PageRoute from "~/pages/page/[slug]";
import TourRoute from "~/pages/tour/[slug]";
import StopRoute from "~/pages/tour/[slug]/[stop]";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";
import { seoProps } from "../pages/seoRecorder";
import { Header } from "~/components/app/Header";
import { setViewport } from "../support/viewport";
import { must } from "../support/must";
import { ShellProviders } from "./helpers";
import { detailPath, slugForLanguage, splitAsPath } from "~/utils/detailPath";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

const answer = {
  location: (slug: string) =>
    must(world.data("frontendSettings+location", { slug }).location),
  event: (slug: string) =>
    must(world.data("frontendSettings+event", { slug }).event),
  page: (slug: string) =>
    must(world.data("frontendSettings+page", { slug }).page),
  tour: (slug: string) =>
    must(world.data("frontendSettings+tour", { slug }).tour),
};

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.length = 0;
  seoProps.length = 0;
  setViewport("desktop");
});

type Locale = "de" | "en";

// The header's switch next to a detail route, in the desktop band where it is inline. `asPath` has no "/en" prefix:
// the router leaves the locale out of it.
const renderSwitch = <P extends object>(
  Route: ComponentType<P>,
  locale: Locale,
  pageProps: Partial<P>,
  query: Record<string, string>,
  asPath: string
) =>
  renderApp<P>({
    Component: (props: P) => (
      <ShellProviders>
        <Header />
        <Route {...props} />
      </ShellProviders>
    ),
    locale,
    pageProps: { frontendSettings: world.settings, ...pageProps },
    router: createTestRouter(locale, { query, asPath }),
  });

const switchHref = (to: Locale) =>
  within(screen.getByRole("banner"))
    .getByRole("link", { name: new RegExp(`^${to}$`, "i") })
    .getAttribute("href");

const Ort = (props: ComponentProps<typeof OrtRoute>) => <OrtRoute {...props} />;
const Location = (props: ComponentProps<typeof LocationRoute>) => (
  <LocationRoute {...props} />
);
const Veranstaltung = (props: ComponentProps<typeof VeranstaltungRoute>) => (
  <VeranstaltungRoute {...props} />
);
const Event = (props: ComponentProps<typeof EventRoute>) => (
  <EventRoute {...props} />
);
const Seite = (props: ComponentProps<typeof SeiteRoute>) => (
  <SeiteRoute {...props} />
);
const Page = (props: ComponentProps<typeof PageRoute>) => (
  <PageRoute {...props} />
);
const Tour = (props: ComponentProps<typeof TourRoute>) => (
  <TourRoute {...props} />
);
const Stop = (props: ComponentProps<typeof StopRoute>) => (
  <StopRoute {...props} />
);

describe("language switch on a location page", () => {
  it("de to en: the English link has the English slug", async () => {
    await renderSwitch(
      Ort,
      "de",
      { location: answer.location("location-complete-de") },
      { slug: "location-complete-de" },
      "/ort/location-complete-de"
    );
    expect(switchHref("en")).toMatch(/\/location\/location-complete-en$/);
  });

  it("en to de: the German link has the German slug", async () => {
    await renderSwitch(
      Location,
      "en",
      { location: answer.location("location-complete-en") },
      { slug: "location-complete-en" },
      "/location/location-complete-en"
    );
    expect(switchHref("de")).toMatch(/\/ort\/location-complete-de$/);
  });

  it("a location with only a German slug keeps it in the English link", async () => {
    await renderSwitch(
      Ort,
      "de",
      { location: answer.location("location-de-only-de") },
      { slug: "location-de-only-de" },
      "/ort/location-de-only-de"
    );
    expect(switchHref("en")).toMatch(/\/location\/location-de-only-de$/);
  });

  it("a location with only an English slug uses it in the German link", async () => {
    await renderSwitch(
      Location,
      "en",
      { location: answer.location("location-en-only-en") },
      { slug: "location-en-only-en" },
      "/location/location-en-only-en"
    );
    expect(switchHref("de")).toMatch(/\/ort\/location-en-only-en$/);
  });

  it("the query string and the hash stay", async () => {
    await renderSwitch(
      Ort,
      "de",
      { location: answer.location("location-complete-de") },
      { slug: "location-complete-de" },
      "/ort/location-complete-de?x=1#a"
    );
    expect(switchHref("en")).toMatch(
      /\/location\/location-complete-en\?x=1#a$/
    );
  });

  it("after the page unmounts the switch swaps the route name again", async () => {
    const location = answer.location("location-complete-de");
    const Toggle = (props: ComponentProps<typeof OrtRoute>) => {
      const [shown, setShown] = useState(true);
      return (
        <ShellProviders>
          <Header />
          <button type="button" onClick={() => setShown(false)}>
            leave
          </button>
          {shown ? <OrtRoute {...props} /> : null}
        </ShellProviders>
      );
    };
    await renderApp({
      Component: Toggle,
      locale: "de",
      pageProps: { frontendSettings: world.settings, location },
      router: createTestRouter("de", {
        query: { slug: "location-complete-de" },
        asPath: "/ort/location-complete-de",
      }),
    });
    expect(switchHref("en")).toMatch(/\/location\/location-complete-en$/);
    fireEvent.click(screen.getByRole("button", { name: "leave" }));
    expect(switchHref("en")).toMatch(/\/location\/location-complete-de$/);
  });
});

describe("language switch on an event page", () => {
  it("de to en: the English link has the English slug", async () => {
    await renderSwitch(
      Veranstaltung,
      "de",
      { event: answer.event("event-complete-de") },
      { slug: "event-complete-de" },
      "/veranstaltung/event-complete-de"
    );
    expect(switchHref("en")).toMatch(/\/event\/event-complete-en$/);
  });

  it("en to de: the German link has the German slug", async () => {
    await renderSwitch(
      Event,
      "en",
      { event: answer.event("event-complete-en") },
      { slug: "event-complete-en" },
      "/event/event-complete-en"
    );
    expect(switchHref("de")).toMatch(/\/veranstaltung\/event-complete-de$/);
  });
});

describe("language switch on a content page", () => {
  it("de to en: the English link has the English slug", async () => {
    await renderSwitch(
      Seite,
      "de",
      { page: answer.page("impressum") },
      { slug: "impressum" },
      "/seite/impressum"
    );
    expect(switchHref("en")).toMatch(/\/page\/imprint$/);
  });

  it("en to de: the German link has the German slug", async () => {
    await renderSwitch(
      Page,
      "en",
      { page: answer.page("imprint") },
      { slug: "imprint" },
      "/page/imprint"
    );
    expect(switchHref("de")).toMatch(/\/seite\/impressum$/);
  });
});

describe("language switch on a tour page", () => {
  it("de to en: the English link has the English slug", async () => {
    await renderSwitch(
      Tour,
      "de",
      { tour: answer.tour("tour-complete-de") },
      { slug: "tour-complete-de" },
      "/tour/tour-complete-de"
    );
    expect(switchHref("en")).toMatch(/\/tour\/tour-complete-en$/);
  });

  it("en to de: the German link has the German slug", async () => {
    await renderSwitch(
      Tour,
      "en",
      { tour: answer.tour("tour-complete-en") },
      { slug: "tour-complete-en" },
      "/tour/tour-complete-en"
    );
    expect(switchHref("de")).toMatch(/\/tour\/tour-complete-de$/);
  });
});

describe("language switch on a tour stop", () => {
  const stopProps = (slug: string, stop: number) => {
    const tour = answer.tour(slug);
    return { tour, tourStop: tour.tourStops[stop - 1] };
  };

  it("de to en: the English link has the English slug and the stop", async () => {
    await renderSwitch(
      Stop,
      "de",
      stopProps("tour-complete-de", 2),
      { slug: "tour-complete-de", stop: "2" },
      "/tour/tour-complete-de/2"
    );
    expect(switchHref("en")).toMatch(/\/tour\/tour-complete-en\/2$/);
  });

  it("en to de: the German link has the German slug and the stop", async () => {
    await renderSwitch(
      Stop,
      "en",
      stopProps("tour-complete-en", 2),
      { slug: "tour-complete-en", stop: "2" },
      "/tour/tour-complete-en/2"
    );
    expect(switchHref("de")).toMatch(/\/tour\/tour-complete-de\/2$/);
  });

  it("the query string and the hash stay", async () => {
    await renderSwitch(
      Stop,
      "de",
      stopProps("tour-complete-de", 2),
      { slug: "tour-complete-de", stop: "2" },
      "/tour/tour-complete-de/2?x=1#a"
    );
    expect(switchHref("en")).toMatch(/\/tour\/tour-complete-en\/2\?x=1#a$/);
  });
});

describe("language switch on a tour introduction", () => {
  const introProps = (slug: string) => ({
    tour: answer.tour(slug),
    tourStop: null,
  });

  it("de to en: the English link has the English slug and stop 0", async () => {
    await renderSwitch(
      Stop,
      "de",
      introProps("tour-complete-de"),
      { slug: "tour-complete-de", stop: "0" },
      "/tour/tour-complete-de/0"
    );
    expect(switchHref("en")).toMatch(/\/tour\/tour-complete-en\/0$/);
  });

  it("en to de: the German link has the German slug and stop 0", async () => {
    await renderSwitch(
      Stop,
      "en",
      introProps("tour-complete-en"),
      { slug: "tour-complete-en", stop: "0" },
      "/tour/tour-complete-en/0"
    );
    expect(switchHref("de")).toMatch(/\/tour\/tour-complete-de\/0$/);
  });
});

describe("detailPath", () => {
  it.each([
    ["page", "x", "de", undefined, "/seite/x"],
    ["page", "x", "en", undefined, "/page/x"],
    ["tour", "x", "de", undefined, "/tour/x"],
    ["tour", "x", "en", undefined, "/tour/x"],
    ["tour", "x", "de", 0, "/tour/x/0"],
    ["tour", "x", "en", 3, "/tour/x/3"],
    ["location", "x", "en", 3, "/location/x"],
    ["event", "x", "de", 0, "/veranstaltung/x"],
  ] as const)(
    "%s %s in %s with stop %s is %s",
    (kind, slug, lang, stop, out) => {
      expect(detailPath(kind, slug, lang, stop)).toBe(out);
    }
  );
});

describe("slugForLanguage", () => {
  it("takes the slug of the language", () => {
    expect(slugForLanguage({ de: "a", en: "b" }, "en")).toBe("b");
  });
  it("falls back to the default language, then to any other", () => {
    expect(slugForLanguage({ de: "a", en: "" }, "en")).toBe("a");
    expect(slugForLanguage({ de: " ", en: "b" }, "de")).toBe("b");
    expect(slugForLanguage({ de: "", fr: "c" }, "en")).toBe("c");
  });
  it("is empty when no language has a slug", () => {
    expect(slugForLanguage({ de: "", en: " " }, "en")).toBe("");
  });
});

describe("splitAsPath", () => {
  it.each([
    ["/a/b", "/a/b", ""],
    ["/a/b?x=1", "/a/b", "?x=1"],
    ["/a/b#h", "/a/b", "#h"],
    ["/a/b?x=1#h", "/a/b", "?x=1#h"],
    ["/a/b#h?x", "/a/b", "#h?x"],
  ])("%s", (asPath, path, suffix) => {
    expect(splitAsPath(asPath)).toEqual({ path, suffix });
  });
});
