import { must } from "../support/must";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import OrtRoute from "~/pages/ort/[slug]";
import LocationRoute from "~/pages/location/[slug]";
import { resetViewport, setViewport } from "../support/viewport";
import { ListedEvent } from "~/components/ui/ListedEvent";
import { CardEvent } from "~/components/ui/CardEvent";
import type { EventListItem, LocationDetail } from "~/types/api";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";

// The place of an event in the event list (full address, else the free text, else the fallback) and the note on a
// venue's event card for an event at another place. The list entries are written by hand; the venue pages at the
// end read the recorded seed (a host location and a regular venue with an own-place event).

const listed = (over: Partial<EventListItem>) => ({
  __typename: "Event",
  id: 7,
  title: { de: "Ein Event", en: "An event" },
  slug: { de: "ein-event", en: "an-event" },
  firstEventDate: "2030-04-20T10:00:00.000Z",
  lastEventDate: "2030-04-20T10:00:00.000Z",
  address: null,
  fullAddress: {},
  terms: [],
  dates: [
    {
      begin: "2030-04-20T10:00:00.000Z",
      end: "2030-04-20T12:00:00.000Z",
      date: "2030-04-20T10:00:00.000Z",
    },
  ],
  ...over,
});

afterEach(() => {
  vi.useRealTimers();
  resetViewport();
});

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

describe.each(["mobile", "desktop"] as const)(
  "event list entry, %s layout",
  (band) => {
    const show = async (
      event: Omit<EventListItem, "fullAddress"> &
        Partial<Pick<EventListItem, "fullAddress">>,
      locale: "de" | "en" = "de"
    ) => {
      setViewport(band);
      await renderApp({
        // an older answer may lack the field the type requires; the card must still show the free text
        Component: () => <ListedEvent event={event as EventListItem} />,
        locale,
      });
      return screen.getByRole("article");
    };

    it("shows the formatted full address, one line each, and not the free text", async () => {
      const card = await show(
        listed({
          address: "<p>Freitext</p>",
          fullAddress: {
            street1: "Karl-Marx-Allee",
            houseNumber: "1",
            postCode: "10178",
            city: "Berlin",
          },
        })
      );
      expect(card.textContent).toContain("Karl-Marx-Allee 1");
      expect(card.textContent).toContain("10178 Berlin");
      expect(card.textContent).not.toContain("Freitext");
    });

    it("an address with a part shows that part", async () => {
      const card = await show(listed({ fullAddress: { city: "Potsdam" } }));
      expect(card.textContent).toContain("Potsdam");
      expect(card.textContent).not.toContain(
        "Wird zu einem späteren Zeitpunkt bekannt gegeben"
      );
    });

    it("an empty full address shows the free text as before", async () => {
      const card = await show(listed({ address: "<p>Freitext</p>" }));
      expect(card.textContent).toContain("Freitext");
    });

    it("without any address it shows the fallback", async () => {
      expect((await show(listed({}))).textContent).toContain(
        "Wird zu einem späteren Zeitpunkt bekannt gegeben"
      );
    });

    it("an answer without the field (an older answer) still shows the free text", async () => {
      const { fullAddress: _unused, ...old } = listed({
        address: "<p>Freitext</p>",
      });
      expect((await show(old)).textContent).toContain("Freitext");
    });
  }
);

describe("venue page: the card of an event at another place", () => {
  const recorded = () =>
    must(
      world.data("frontendSettings+location", {
        slug: "location-complete-de",
      }).location
    ).events[0];
  const card = async (
    hasOwnPlace: boolean | null | undefined,
    locale: "de" | "en" = "de"
  ) => {
    setViewport("desktop");
    // the flag may reach the card as null or missing; Object.assign takes the value without narrowing it
    const event = Object.assign(structuredClone(recorded()), { hasOwnPlace });
    await renderApp({ Component: () => <CardEvent event={event} />, locale });
  };

  it.each([
    ["de", "An einem anderen Ort"],
    ["en", "At another place"],
  ] as const)(
    "an event with an own place carries the note (%s)",
    async (locale, text) => {
      await card(true, locale);
      expect(screen.getByText(text)).toBeTruthy();
    }
  );

  it.each([[false], [null], [undefined]])(
    "an event with hasOwnPlace %s carries no note",
    async (flag) => {
      await card(flag);
      expect(screen.queryByText("An einem anderen Ort")).toBeNull();
    }
  );
});

describe("venue pages of the recorded seed: the note on the cards", () => {
  const locationOf = (slug: string) =>
    must(world.data("frontendSettings+location", { slug }).location);
  const NOTE = { de: "An einem anderen Ort", en: "At another place" };
  const showLocation = async (
    location: LocationDetail,
    locale: "de" | "en"
  ) => {
    setViewport("desktop");
    const Page = (props: ComponentProps<typeof OrtRoute>) =>
      locale === "de" ? <OrtRoute {...props} /> : <LocationRoute {...props} />;
    await renderApp({
      Component: Page,
      locale,
      pageProps: { frontendSettings: world.settings, location },
      router: createTestRouter(locale, {
        query: { slug: location.slug[locale] },
        asPath: `${locale === "en" ? "/en/location" : "/ort"}/${location.slug[locale]}`,
      }),
    });
  };
  const cardOf = (title: string) =>
    screen.getByRole("heading", { level: 2, name: title })
      .parentElement as HTMLElement;

  beforeEach(() => {
    mapCalls.length = 0;
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
  });

  it.each(["de", "en"] as const)(
    "the host location shows its three own-place events, each with the note (%s)",
    async (locale) => {
      const location = locationOf(`location-hosts-own-place-events-${locale}`);
      expect(location.events.map((e) => e.hasOwnPlace)).toEqual([
        true,
        true,
        true,
      ]);
      await showLocation(location, locale);
      expect(screen.getAllByText(NOTE[locale])).toHaveLength(3);
      for (const event of location.events) {
        expect(
          within(cardOf(event.title[locale])).getByText(NOTE[locale])
        ).toBeTruthy();
      }
    }
  );

  it.each(["de", "en"] as const)(
    "the regular venue shows the note only on the own-place event (%s)",
    async (locale) => {
      const location = locationOf("kulturhaus-karlshorst");
      const own = location.events.filter((e) => e.hasOwnPlace === true);
      expect(own.map((e) => e.title.de)).toEqual([
        "Event: own place and venue (DE)",
      ]);
      await showLocation(location, locale);
      expect(screen.getAllByText(NOTE[locale])).toHaveLength(1);
      expect(
        within(cardOf(own[0].title[locale])).getByText(NOTE[locale])
      ).toBeTruthy();
    }
  );
});
