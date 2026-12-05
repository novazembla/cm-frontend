import type { ComponentProps, ComponentType } from "react";
import type { NextRouter } from "next/router";
import type { TermRef } from "~/types/api";
import { readSocialMedia } from "~/utils/apiJson";
import { taxMappingOf } from "../support/taxMapping";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as eventPage from "~/pages/event/[slug]";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import { world } from "../fixtures/world";
import { callsTo, mapCalls, typedCallsTo } from "../pages/mapRecorder";
import { tr } from "../pages/locale";
import { must } from "../support/must";
import { render as renderUi } from "@testing-library/react";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import MyApp from "~/pages/_app";
import nextI18nextConfig from "../../next-i18next.config.js";

// What the event page shows for the recorded events: dates and times, the ticket line, the list of further dates, the
// place cards and the highlight handed to the map, the organiser and the links. (The data functions, the canonical
// address and the shared parts with the location page are in test/locations/event-detail.test.tsx; how the page is
// laid out, and the highlight on the real map, are page tests.)
vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

const eventOf = (slug: string) =>
  must(world.data("frontendSettings+event", { slug }).event);

const render = (slug: string, locale: "de" | "en" = "de") => {
  const event = eventOf(slug);
  const Page = (props: ComponentProps<typeof veranstaltungPage.default>) =>
    locale === "de" ? (
      <veranstaltungPage.default {...props} />
    ) : (
      <eventPage.default {...props} />
    );
  return renderApp({
    Component: Page,
    locale,
    pageProps: { frontendSettings: world.settings, event },
    router: createTestRouter(locale, {
      query: { slug },
      asPath: `${locale === "de" ? "/veranstaltung/" : "/en/event/"}${slug}`,
    }),
  }).then(() => event);
};

/** The value box that follows a label (the labels are plain boxes, not headings). */
const valueBoxOf = (label: string) =>
  screen.getByText(label, { exact: true }).nextElementSibling as HTMLElement;
// no word boundary in front: the first date follows the label without a gap
const DATE_DE = /\d{1,2}\.\d{1,2}\.\d{4}/g;

beforeEach(() => {
  mapCalls.length = 0;
  // Thursday 28 March 2030, 10:37 in Berlin: the day the recorded world is pinned to
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
});
afterEach(() => vi.useRealTimers());

describe("event page: dates and ticket line", () => {
  it("a single date shows its day and times, the ticket line, the place, and no list of further dates", async () => {
    const event = await render("event-1-date-de");
    expect(
      screen.getByRole("heading", { level: 1, name: event.title.de })
    ).toBeTruthy();
    // 4 April 2030, shown as a German date, with the begin and the end of the one date
    expect(screen.getByText(/4\.4\.2030.*\d{2}:\d{2}/)).toBeTruthy();
    expect(valueBoxOf("Tickets").textContent).toBe("keine Angabe");
    expect(screen.queryByText("Weitere Termine")).toBeNull();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: event.locations[0].title.de,
      })
    ).toBeTruthy();
  });

  it.each([
    ["event-free-de", "kostenfrei"],
    ["event-ticket-fee-de", "15 €"],
    [
      "event-price-range-text-de",
      "5–20 € nach Selbsteinschätzung (pay what you can)",
    ],
    ["event-1-date-de", "keine Angabe"],
  ])("the ticket line of %s reads %j", async (slug, expected) => {
    await render(slug);
    expect(valueBoxOf("Tickets").textContent).toBe(expected);
  });

  it("twelve upcoming dates: all are in the list, and 'Alle anzeigen' and 'Weniger anzeigen' switch", async () => {
    await render("event-12-dates-de");
    const block = screen.getByText("Weitere Termine")
      .parentElement as HTMLElement;
    expect(must(block.textContent).match(DATE_DE)).toHaveLength(12);
    fireEvent.click(within(block).getByText("Alle anzeigen"));
    fireEvent.click(within(block).getByText("Weniger anzeigen"));
    expect(within(block).getByText("Alle anzeigen")).toBeTruthy();
  });

  it("a date that began in the past: 'Von … bis …' above, and only the dates still to come in the list", async () => {
    await render("event-past-and-upcoming-de");
    expect(screen.getByText(/Von 14\.3\.2030 bis 11\.4\.2030/)).toBeTruthy();
    const block = screen.getByText("Weitere Termine")
      .parentElement as HTMLElement;
    expect(block.textContent).toContain("11.4.2030");
    expect(block.textContent).not.toContain("14.3.2030");
  });

  it("a past event still shows its day and no list of upcoming dates", async () => {
    const event = await render("event-past-de");
    expect(
      screen.getByRole("heading", { level: 1, name: event.title.de })
    ).toBeTruthy();
    expect(screen.getByText(/26\.2\.2030/)).toBeTruthy();
    expect(screen.queryByText("Weitere Termine")).toBeNull();
  });
});

describe("event page: places", () => {
  it("three places: three cards in the order of the answer, linked to their pages, and the map highlights the first only", async () => {
    const event = await render("event-3-locations-de");
    expect(screen.getByText("Ort", { exact: true })).toBeTruthy();
    const titles = screen
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(
      titles.filter((t) => event.locations.some((l) => l.title.de === t))
    ).toEqual(event.locations.map((l) => l.title.de));
    for (const l of event.locations) {
      const link = screen.getByRole("link", { name: l.title.de });
      expect(link.getAttribute("href")).toMatch(
        new RegExp(`^/ort/${l.slug.de}/?$`)
      );
    }
    const highlights = typedCallsTo<[{ [field: string]: unknown }[]]>(
      "setHighlights"
    ).map(([list]) => list);
    expect(highlights.at(-1)).toHaveLength(1);
    expect(must(highlights.at(-1))[0]).toMatchObject({
      id: event.locations[0].id,
      lat: event.locations[0].lat,
      lng: event.locations[0].lng,
    });
  });

  it("an event with an address and no place shows the address, no place card and no highlight", async () => {
    await render("event-no-location-address-only-de");
    expect(valueBoxOf("Veranstaltungsort").textContent).toContain("Treffpunkt");
    expect(screen.queryByText("Ort", { exact: true })).toBeNull();
    expect(callsTo("setHighlights")).toHaveLength(0);
  });
});

describe("event page: English twin", () => {
  it("the complete event: website, organiser, fee, category, four dates, three places, English addresses", async () => {
    const event = await render("event-complete-en", "en");
    expect(
      screen.getByRole("heading", { level: 1, name: event.title.en })
    ).toBeTruthy();

    const website = readSocialMedia(event.socialMedia).website;
    const site = screen.getByRole("link", { name: website });
    expect(site.getAttribute("href")).toBe(website);
    expect(site.getAttribute("target")).toBe("_blank");
    expect(valueBoxOf("Addmission Fee").textContent).toBe(event.ticketFee);
    expect(screen.getByText("Event Organiser", { exact: true })).toBeTruthy();
    expect(screen.getByText("Category", { exact: true })).toBeTruthy();

    const block = screen.getByText("Upcoming dates")
      .parentElement as HTMLElement;
    expect(must(block.textContent).match(/\d{2}\/\d{2}\/\d{4}/g)).toHaveLength(
      event.dates.length
    );
    for (const l of event.locations) {
      const link = screen.getByRole("link", { name: l.title.en });
      expect(link.getAttribute("href")).toMatch(
        new RegExp(`^/en/location/${l.slug.en}/?$`)
      );
    }
    expect(
      screen
        .getAllByRole("link")
        .some((a) => a.getAttribute("href") === "/en/events")
    ).toBe(true);
  });
});

describe("event page: plain-text values", () => {
  it("markup in the ticket fee and in the website address is shown as text and never becomes an element", async () => {
    const event = structuredClone(eventOf("event-complete-en"));
    event.ticketFee = '<b id="injected-bold">5 EUR</b>';
    event.isFree = false;
    event.socialMedia = {
      ...readSocialMedia(event.socialMedia),
      website: 'https://x.example/"><i id="injected-italic">x</i>',
    };
    const website = readSocialMedia(event.socialMedia).website;
    await renderApp({
      Component: (props: ComponentProps<typeof eventPage.default>) => (
        <eventPage.default {...props} />
      ),
      locale: "en",
      pageProps: { frontendSettings: world.settings, event },
      router: createTestRouter("en", {
        query: { slug: event.slug.en },
        asPath: `/en/event/${event.slug.en}`,
      }),
    });
    expect(document.getElementById("injected-bold")).toBeNull();
    expect(document.getElementById("injected-italic")).toBeNull();
    expect(valueBoxOf("Addmission Fee").textContent).toBe(event.ticketFee);
    expect(
      screen.getByRole("link", { name: website }).getAttribute("href")
    ).toBe(website);
  });
});

describe("event page: the list of dates in two columns", () => {
  /** The rows of the list: the elements that hold a day and a time as two cells. */
  const rowsOf = (label: string) =>
    Array.from(
      (screen.getByText(label).parentElement as HTMLElement).querySelectorAll(
        "span"
      )
    )
      .map((span) => span.parentElement as HTMLElement)
      .filter((row, i, all) => all.indexOf(row) === i);

  it("German: each date is a row of the day, then the time (end included) in a cell of its own", async () => {
    const event = await render("event-complete-de");
    const rows = rowsOf("Weitere Termine");
    expect(rows).toHaveLength(event.dates.length);
    expect(
      Array.from(rows[0].children).map((cell) => cell.textContent)
    ).toEqual(["30.3.2030", "18:00 — 21:00"]);
    expect(
      Array.from(rows[3].children).map((cell) => cell.textContent)
    ).toEqual(["20.4.2030", "11:00 — 14:00"]);
    // the row still reads as "<day> <time>"
    expect(rows[0].textContent).toBe("30.3.2030 18:00 — 21:00");
  });

  it("English: the same two cells, with the English date format", async () => {
    await render("event-complete-en", "en");
    const rows = rowsOf("Upcoming dates");
    expect(rows).toHaveLength(4);
    expect(
      Array.from(rows[0].children).map((cell) => cell.textContent)
    ).toEqual(["30/03/2030", "18:00 — 21:00"]);
  });
});

describe("event page: the accessibility section", () => {
  const accessibilityIcons = () =>
    screen
      .queryAllByRole("img")
      .filter((i) => i.getAttribute("src")?.startsWith("/accessibility/"));

  it("shows the icons of the terms of the accessibility taxonomy that have an icon", async () => {
    const event = await render("event-complete-de");
    const keys = event.terms.flatMap((t) => (t.iconKey ? [t.iconKey] : []));
    expect(keys.length).toBeGreaterThan(0);
    expect(
      screen.getByText(tr("de", "location.title.accessibilityInformation"))
    ).toBeTruthy();
    expect(accessibilityIcons().map((i) => i.getAttribute("src"))).toEqual(
      keys.map((k) => `/accessibility/${k}`)
    );
  });

  it("an event without such terms and without a venue has no accessibility section", async () => {
    await render("event-no-location-address-only-de");
    expect(
      screen.queryByText(tr("de", "location.title.accessibilityInformation"))
    ).toBeNull();
    expect(accessibilityIcons()).toHaveLength(0);
  });

  it("a recorded event without such terms shows the icons of its venue", async () => {
    await render("event-1-date-de");
    expect(
      screen.getByText(tr("de", "location.title.accessibilityInformation"))
    ).toBeTruthy();
    expect(accessibilityIcons().length).toBeGreaterThan(0);
  });
  describe("an event without terms of its own takes the accessibility terms of its venue", () => {
    const accessibilityId = () =>
      Number(taxMappingOf(world.settings).accessibility);
    const venueTerm = (
      id: number,
      iconKey: string | null,
      taxonomyId = accessibilityId()
    ) => ({
      id,
      taxonomyId,
      iconKey,
      name: { de: `Venue ${id}`, en: `Venue ${id}` },
      slug: { de: `venue-${id}`, en: `venue-${id}` },
    });

    // the recorded venue may not carry terms with an icon yet: the test brings its own, in the shape the query asks for
    const renderWith = async (
      venueTerms: TermRef[],
      locale: "de" | "en" = "de"
    ) => {
      const event = structuredClone(eventOf(`event-1-date-${locale}`));
      event.terms = event.terms.filter(
        (t) => t.taxonomyId !== accessibilityId()
      );
      event.locations[0].terms = venueTerms;
      const Page = (props: ComponentProps<typeof veranstaltungPage.default>) =>
        locale === "de" ? (
          <veranstaltungPage.default {...props} />
        ) : (
          <eventPage.default {...props} />
        );
      await renderApp({
        Component: Page,
        locale,
        pageProps: { frontendSettings: world.settings, event },
        router: createTestRouter(locale, {
          query: { slug: event.slug[locale] },
          asPath: `${locale === "de" ? "/veranstaltung/" : "/en/event/"}${event.slug[locale]}`,
        }),
      });
    };

    it.each(["de", "en"] as const)(
      "shows the venue's icons, once each (%s)",
      async (locale) => {
        await renderWith(
          [
            venueTerm(9001, "a.png"),
            venueTerm(9002, "b.png"),
            venueTerm(9003, "other.png", accessibilityId() + 1000),
          ],
          locale
        );
        expect(
          screen.getAllByText(
            tr(locale, "location.title.accessibilityInformation")
          ).length
        ).toBeGreaterThan(0);
        expect(accessibilityIcons().map((i) => i.getAttribute("src"))).toEqual([
          "/accessibility/a.png",
          "/accessibility/b.png",
        ]);
      }
    );

    it("shows nothing when the venue's terms are of other taxonomies or have no icon", async () => {
      await renderWith([
        venueTerm(9001, null),
        venueTerm(9002, "x.png", accessibilityId() + 1000),
      ]);
      expect(
        screen.queryByText(tr("de", "location.title.accessibilityInformation"))
      ).toBeNull();
      expect(accessibilityIcons()).toHaveLength(0);
    });

    it("an event with accessibility terms of its own keeps them and shows none of the venue's", async () => {
      const event = structuredClone(eventOf("event-complete-de"));
      event.locations[0].terms = [venueTerm(9001, "from-venue.png")];
      const keys = event.terms.flatMap((t) => (t.iconKey ? [t.iconKey] : []));
      await renderApp({
        Component: (
          props: ComponentProps<typeof veranstaltungPage.default>
        ) => <veranstaltungPage.default {...props} />,
        locale: "de",
        pageProps: { frontendSettings: world.settings, event },
        router: createTestRouter("de", {
          query: { slug: event.slug.de },
          asPath: `/veranstaltung/${event.slug.de}`,
        }),
      });
      expect(accessibilityIcons().map((i) => i.getAttribute("src"))).toEqual(
        keys.map((k) => `/accessibility/${k}`)
      );
    });
  });
});

describe("event page: the folded list of dates", () => {
  it("the 'show all' control can be reached with the keyboard", async () => {
    await render("event-12-dates-de");
    const control = screen
      .getByText(tr("de", "button.showMore"), { exact: true })
      .closest("a, button") as HTMLElement;
    // a button, or a link with an address: both are in the Tab order and answer Enter
    const reachable =
      control.tagName === "BUTTON" ||
      (control.tagName === "A" && control.hasAttribute("href"));
    expect(reachable).toBe(true);
  });
});

describe("event page: the highlight on the map after a change of the address only", () => {
  it("an address change with the same event leaves the event highlighted", async () => {
    const event = eventOf("event-complete-de");
    const translations = await serverSideTranslations("de", undefined, {
      ...nextI18nextConfig,
      initAsync: false,
    });
    // appWithTranslation's type wants Next's Router; the test passes a NextRouter stand-in (as renderApp does)
    const App = MyApp as unknown as ComponentType<{
      Component: ComponentType<
        ComponentProps<typeof veranstaltungPage.default>
      >;
      pageProps: Record<string, unknown>;
      router: NextRouter;
    }>;
    const Page = (props: ComponentProps<typeof veranstaltungPage.default>) => (
      <veranstaltungPage.default {...props} />
    );
    const ui = (asPath: string) => {
      const router = createTestRouter("de", {
        query: { slug: event.slug.de },
        asPath,
      });
      return (
        <RouterContext.Provider value={router}>
          <App
            Component={Page}
            pageProps={{
              ...translations,
              frontendSettings: world.settings,
              event,
            }}
            router={router}
          />
        </RouterContext.Provider>
      );
    };
    const { rerender } = renderUi(ui(`/veranstaltung/${event.slug.de}`));
    expect(callsTo("setHighlights").length).toBeGreaterThan(0);
    rerender(ui(`/veranstaltung/${event.slug.de}#termine`));
    const highlightCalls = mapCalls
      .map(([name]) => name)
      .filter((name) => name === "setHighlights" || name === "clearHighlights");
    expect(highlightCalls.at(-1)).toBe("setHighlights");
  });
});
