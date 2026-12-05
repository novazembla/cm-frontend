import { must } from "../support/must";
import type { EventDetail } from "~/types/api";
import { parsedSettings } from "../support/parsedSettings";
import { taxMappingOf } from "../support/taxMapping";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as eventPage from "~/pages/event/[slug]";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import { world } from "../fixtures/world";
import { callsTo, mapCalls, typedCallsTo } from "../pages/mapRecorder";
import { getLocationColors } from "~/utils";

// The event page with an own place and a full address. The first tests set the fields on a clone of a recorded event
// to try each case; the last two describes read the seed's own-place events and the accessibility event as recorded.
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

const eventOf = (slug: string) =>
  structuredClone(must(world.data("frontendSettings+event", { slug }).event));
// the terms by id, as the page's settings provider builds them
const pageSettings = () =>
  parsedSettings(
    world.settings,
    Object.fromEntries(
      world.settings.taxonomies.flatMap((tax) =>
        tax.terms.map((term) => [term.id, term])
      )
    )
  );
const venueColor = (event: EventDetail) =>
  getLocationColors(event.locations[0], pageSettings()).color;
const ADDRESS = {
  street1: "Karl-Marx-Allee",
  houseNumber: "1",
  postCode: "10178",
  city: "Berlin",
};

const show = async (event: EventDetail, locale: "de" | "en" = "de") => {
  await renderApp({
    Component: (props: ComponentProps<typeof veranstaltungPage.default>) =>
      locale === "de" ? (
        <veranstaltungPage.default {...props} />
      ) : (
        <eventPage.default {...props} />
      ),
    locale,
    pageProps: { frontendSettings: world.settings, event },
    router: createTestRouter(locale, {
      query: { slug: event.slug[locale] },
      asPath: `${locale === "de" ? "/veranstaltung/" : "/en/event/"}${event.slug[locale]}`,
    }),
  });
};
const ownPlace = (over: Record<string, unknown> = {}) => ({
  ...eventOf("event-complete-de"),
  hasOwnPlace: true,
  lat: 52.52,
  lng: 13.4,
  fullAddress: ADDRESS,
  directions: "Ab U-Bahnhof Schillingstraße\nzwei Minuten nach links",
  ...over,
});
const highlights = () =>
  typedCallsTo<[{ [field: string]: unknown }[]]>("setHighlights").map(
    ([list]) => list
  );

beforeEach(() => {
  mapCalls.length = 0;
  baseData.current = null;
  baseData.promise = undefined;
});

describe("event page: the place", () => {
  it("shows the full address as lines under the label, instead of the free text", async () => {
    await show(ownPlace({ address: "<p>Freitext</p>" }));
    const block = screen.getByText("Veranstaltungsort", { exact: true })
      .nextElementSibling as HTMLElement;
    expect(block.textContent).toContain("Karl-Marx-Allee 1");
    expect(block.textContent).toContain("10178 Berlin");
    expect(block.textContent).not.toContain("Freitext");
  });

  it("without a full address the free text is shown as before", async () => {
    await show({
      ...eventOf("event-complete-de"),
      address: "<p>Freitext</p>",
      fullAddress: {},
    });
    expect(screen.getByText("Freitext")).toBeTruthy();
  });

  it("with neither, the block is not there", async () => {
    await show({
      ...eventOf("event-complete-de"),
      address: "",
      fullAddress: {},
    });
    expect(screen.queryByText("Veranstaltungsort", { exact: true })).toBeNull();
  });

  it.each([
    ["de", "Anfahrt / Wegbeschreibung"],
    ["en", "Directions"],
  ] as const)(
    "an own place shows the directions as text with the line breaks kept (%s)",
    async (locale, label) => {
      await show(ownPlace({ directions: "Zeile eins\nZeile 1 < 2" }), locale);
      const text = screen.getByText(label, { exact: true })
        .nextElementSibling as HTMLElement;
      expect(text.textContent).toBe("Zeile eins\nZeile 1 < 2");
      expect(getComputedStyle(text).whiteSpace).toBe("pre-line");
    }
  );

  describe("directions as HTML", () => {
    const directionsOf = (label = "Anfahrt / Wegbeschreibung") =>
      screen.getByText(label, { exact: true })
        .nextElementSibling as HTMLElement;

    it("draws bold, italic, line breaks, paragraphs and a link from the HTML", async () => {
      await show(
        ownPlace({
          directions:
            '<p>Ab <strong>U-Bahnhof</strong> <em>Schillingstra\u00dfe</em><br>links, dann <a href="https://example.org/weg?a=1&amp;b=2">zur Karte</a></p><p>Zweiter Absatz</p>',
        })
      );
      const box = directionsOf();
      expect(box.querySelectorAll("p")).toHaveLength(2);
      expect(box.querySelector("strong")?.textContent).toBe("U-Bahnhof");
      expect(box.querySelector("em")?.textContent).toBe("Schillingstra\u00dfe");
      expect(box.querySelectorAll("br")).toHaveLength(1);
      const link = screen.getByRole("link", { name: "zur Karte" });
      expect(link.getAttribute("href")).toBe("https://example.org/weg?a=1&b=2");
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer nofollow");
      expect(box.textContent).toContain("Zweiter Absatz");
    });

    it("draws no script, handler, style, frame or unsafe link from hostile HTML, and keeps the text", async () => {
      await show(
        ownPlace({
          directions:
            '<p onclick="alert(1)" style="color:red" class="x" id="evil">Hin</p><script>window.__pwned = 1</script>' +
            '<img src=x onerror="window.__pwned = 2"><svg onload="window.__pwned = 3"></svg>' +
            '<style>p{display:none}</style><iframe src="https://example.org"></iframe>' +
            '<p><a href="javascript:window.__pwned = 4" onclick="x">Falsch</a> <a href="JaVaScRiPt:alert(1)">Falsch 2</a> ' +
            '<a href="data:text/html,x">Falsch 3</a> <a href="&#106;avascript:alert(1)">Falsch 4</a></p>',
        })
      );
      const box = directionsOf();
      expect(box.querySelector("script, style, iframe, img, svg")).toBeNull();
      expect(document.querySelector("script#evil, [id=evil]")).toBeNull();
      for (const el of Array.from(box.querySelectorAll("*"))) {
        expect(
          el
            .getAttributeNames()
            .filter(
              (name) => name !== "href" && name !== "target" && name !== "rel"
            )
        ).toEqual([]);
      }
      expect(box.querySelector("a")).toBeNull();
      expect(box.textContent).toContain("Hin");
      expect(box.textContent).toContain("Falsch 4");
      expect(Reflect.get(window, "__pwned")).toBeUndefined();
    });

    it("keeps the text of a tag it removes and writes a stray < as text", async () => {
      await show(ownPlace({ directions: "<p>Linie <u>5</u> ab 1 < 2</p>" }));
      expect(directionsOf().textContent).toBe("Linie 5 ab 1 < 2");
    });

    it("draws old plain text, also with a lone < or &, with its line breaks", async () => {
      await show(
        ownPlace({ directions: "Zeile eins\nZeile zwei < drei & vier" })
      );
      const box = directionsOf();
      expect(box.textContent).toBe("Zeile eins\nZeile zwei < drei & vier");
      expect(getComputedStyle(box).whiteSpace).toBe("pre-line");
    });

    it.each([
      "<p></p>",
      "<p> </p>",
      "<p><br></p>",
      "<p>&nbsp;</p>",
      "<script>alert(1)</script>",
      "  <p></p>\n",
    ])(
      "HTML that shows nothing (%j) leaves out the directions block",
      async (directions) => {
        await show(ownPlace({ directions }));
        expect(screen.queryByText("Anfahrt / Wegbeschreibung")).toBeNull();
      }
    );
  });

  it("directions that are stored while the own place is off are not shown", async () => {
    await show(ownPlace({ hasOwnPlace: false }));
    expect(screen.queryByText("Anfahrt / Wegbeschreibung")).toBeNull();
    expect(screen.queryByText(/Schillingstraße/)).toBeNull();
  });
});

describe("event page: the venue section", () => {
  it.each([
    ["de", "Veranstaltende Einrichtung"],
    ["en", "Organising institution"],
  ] as const)(
    "with an own place the venue is the organising institution (%s)",
    async (locale, heading) => {
      await show(
        { ...ownPlace(), slug: eventOf(`event-complete-${locale}`).slug },
        locale
      );
      expect(screen.getByText(heading)).toBeTruthy();
    }
  );

  it("without an own place the heading stays 'Ort'", async () => {
    await show(eventOf("event-complete-de"));
    expect(screen.queryByText("Veranstaltende Einrichtung")).toBeNull();
    expect(screen.getByText("Ort", { exact: true })).toBeTruthy();
  });
});

describe("event page: the map", () => {
  it("an own place is highlighted at its own point as an event, and the map moves there", async () => {
    const event = ownPlace();
    await show(event);
    expect(highlights().at(-1)).toEqual([
      expect.objectContaining({
        id: event.id,
        lat: 52.52,
        lng: 13.4,
        title: event.title,
        slug: event.slug,
        type: "event",
      }),
    ]);
    expect(callsTo("panTo").at(-1)).toEqual([13.4, 52.52, true]);
  });

  it("takes the colour of the event's own pin when the map has it", async () => {
    const event = ownPlace();
    baseData.current = {
      features: [{ properties: { id: `evt-${event.id}`, color: "#123456" } }],
    };
    await show(event);
    expect(must(must(highlights().at(-1))[0]).color).toBe("#123456");
  });

  it("without that pin it takes the venue's colour", async () => {
    baseData.current = {
      features: [{ properties: { id: "evt-999999", color: "#123456" } }],
    };
    const event = ownPlace();
    await show(event);
    expect(must(must(highlights().at(-1))[0]).color).toBe(venueColor(event));
  });

  it("a pin with an empty colour counts as no pin", async () => {
    const event = ownPlace();
    baseData.current = {
      features: [{ properties: { id: `evt-${event.id}`, color: "" } }],
    };
    await show(event);
    expect(must(must(highlights().at(-1))[0]).color).toBe(venueColor(event));
  });

  it("an own place without a venue is highlighted in the default colour, and has no venue section", async () => {
    const event = ownPlace({ locations: [] });
    await show(event);
    expect(highlights().at(-1)).toEqual([
      expect.objectContaining({
        id: event.id,
        lat: 52.52,
        type: "event",
        color: "#660D36",
      }),
    ]);
    expect(screen.queryByText("Veranstaltende Einrichtung")).toBeNull();
    expect(screen.queryByText("Ort", { exact: true })).toBeNull();
  });

  it("when the map's data arrives after the page, the highlight takes the pin's colour, and the map is not moved again", async () => {
    const event = ownPlace();
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    await show(event);
    expect(must(must(highlights().at(-1))[0]).color).toBe(venueColor(event));
    expect(callsTo("panTo")).toHaveLength(1);

    baseData.current = {
      features: [{ properties: { id: `evt-${event.id}`, color: "#123456" } }],
    };
    await act(async () => arrive());
    expect(must(must(highlights().at(-1))[0]).color).toBe("#123456");
    expect(callsTo("panTo")).toHaveLength(1);
  });

  it("when the data arrives with the same colour, nothing is set again", async () => {
    const event = ownPlace();
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    await show(event);
    const before = highlights().length;
    await act(async () => arrive());
    expect(highlights()).toHaveLength(before);
  });

  it("a venue-only event is untouched by the map's data", async () => {
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    const event = eventOf("event-complete-de");
    await show(event);
    const before = highlights().length;
    baseData.current = {
      features: [{ properties: { id: `evt-${event.id}`, color: "#123456" } }],
    };
    await act(async () => arrive());
    expect(highlights()).toHaveLength(before);
    expect(must(must(highlights().at(-1))[0]).id).toBe(event.locations[0].id);
  });

  it("an event with the flag off is shown at its venue, whatever lat and lng are stored", async () => {
    const event = ownPlace({ hasOwnPlace: false });
    await show(event);
    expect(highlights().at(-1)).toEqual([
      expect.objectContaining({
        id: event.locations[0].id,
        lat: event.locations[0].lat,
      }),
    ]);
    expect(must(must(highlights().at(-1))[0]).type).toBeUndefined();
  });

  it("0 and 0 is not a point: the venue is shown", async () => {
    const event = ownPlace({ lat: 0, lng: 0 });
    await show(event);
    expect(must(must(highlights().at(-1))[0]).id).toBe(event.locations[0].id);
  });
});

describe("event page: the recorded own-place events", () => {
  const recorded = (name: string, locale: "de" | "en") =>
    eventOf(`event-own-place-${name}-${locale}`);

  it.each([
    [
      "de",
      "Veranstaltende Einrichtung",
      "Anfahrt / Wegbeschreibung",
      "Veranstaltungsort",
    ],
    ["en", "Organising institution", "Directions", "Event Location"],
  ] as const)(
    "host 1 shows the full address, the directions and the host as organising institution (%s)",
    async (locale, heading, directions, place) => {
      const event = recorded("host-1", locale);
      await show(event, locale);
      const address = must(event.fullAddress);
      const block = screen.getByText(place, { exact: true })
        .nextElementSibling as HTMLElement;
      expect(block.textContent).toContain(
        `${address.street1} ${address.houseNumber}`
      );
      expect(block.textContent).toContain(
        `${address.postCode} ${address.city}`
      );
      const text = screen.getByText(directions, { exact: true })
        .nextElementSibling as HTMLElement;
      // the seed stores the directions as HTML: the box shows its text, with the bold part drawn as an element
      const plain = Object.assign(document.createElement("div"), {
        innerHTML: event.directions,
      }).textContent;
      expect(text.textContent).toBe(plain);
      expect(text.querySelector("strong")?.textContent).toBe(
        "der Eingang liegt im Hof links"
      );
      expect(screen.getByText(heading)).toBeTruthy();
      expect(
        screen.getByRole("heading", {
          level: 2,
          name: event.locations[0].title[locale],
        })
      ).toBeTruthy();
    }
  );

  it("host 2 has no directions, so no directions block", async () => {
    // every recorded own-place event has directions now: this one has them taken away
    await show({ ...recorded("host-2", "de"), directions: "" });
    expect(screen.queryByText("Anfahrt / Wegbeschreibung")).toBeNull();
    expect(screen.getByText("Veranstaltende Einrichtung")).toBeTruthy();
  });

  it.each(["de", "en"] as const)(
    "an own place without a venue shows no venue section (%s)",
    async (locale) => {
      const event = recorded("no-venue", locale);
      expect(event.locations).toEqual([]);
      await show(event, locale);
      expect(screen.queryByText("Veranstaltende Einrichtung")).toBeNull();
      expect(screen.queryByText("Organising institution")).toBeNull();
      expect(screen.queryByText("Ort", { exact: true })).toBeNull();
      expect(screen.queryByText("Location", { exact: true })).toBeNull();
      expect(
        screen.getByText(must(must(event.fullAddress).street1), {
          exact: false,
        })
      ).toBeTruthy();
    }
  );

  it("an own place with a regular venue names that venue as the organising institution", async () => {
    const event = recorded("and-venue", "de");
    await show(event);
    expect(screen.getByText("Veranstaltende Einrichtung")).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: event.locations[0].title.de,
      })
    ).toBeTruthy();
  });
});

describe("event page: the accessibility terms of the venue, as recorded", () => {
  it.each(["de", "en"] as const)(
    "an event without terms of its own shows the nine accessibility terms of its venue (%s)",
    async (locale) => {
      const event = eventOf(`event-accessibility-from-venue-${locale}`);
      const accessibility = Number(taxMappingOf(world.settings).accessibility);
      expect(event.terms.filter((t) => t.taxonomyId === accessibility)).toEqual(
        []
      );
      const keys = event.locations[0].terms
        .filter((t) => t.taxonomyId === accessibility)
        .map((t) => t.iconKey);
      expect(keys).toHaveLength(9);
      await show(event, locale);
      const sources = screen
        .queryAllByRole("img")
        .map((i) => i.getAttribute("src"))
        .filter((src) => src?.startsWith("/accessibility/"));
      expect(sources).toEqual(keys.map((k) => `/accessibility/${k}`));
    }
  );
});

describe("event page: accessibility terms and the own place, as recorded", () => {
  const accessibility = () =>
    Number(taxMappingOf(world.settings).accessibility);
  const shownIcons = () =>
    screen
      .queryAllByRole("img")
      .map((i) => i.getAttribute("src"))
      .filter((src) => src?.startsWith("/accessibility/"));
  const venueKeys = (event: EventDetail) =>
    event.locations.flatMap((l) =>
      l.terms
        .filter((t) => t.taxonomyId === accessibility())
        .map((t) => t.iconKey)
    );

  it("an event with its own place and a venue shows none of the venue's accessibility terms", async () => {
    const event = eventOf("event-own-place-and-venue-de");
    expect(event.hasOwnPlace).toBe(true);
    expect(event.terms.filter((t) => t.taxonomyId === accessibility())).toEqual(
      []
    );
    expect(venueKeys(event).length).toBeGreaterThan(0);
    await show(event);
    expect(shownIcons()).toEqual([]);
    expect(screen.queryByText("Accessibility Information")).toBeNull();
  });

  it("an event with its own place and a host shows none of the host's accessibility terms", async () => {
    const event = eventOf("event-own-place-host-2-de");
    expect(event.hasOwnPlace).toBe(true);
    expect(event.terms.filter((t) => t.taxonomyId === accessibility())).toEqual(
      []
    );
    expect(venueKeys(event).length).toBeGreaterThan(0);
    await show(event);
    expect(shownIcons()).toEqual([]);
  });

  it("English twin: an event with its own place and a venue shows none of the venue's accessibility terms", async () => {
    const event = eventOf("event-own-place-and-venue-en");
    expect(event.hasOwnPlace).toBe(true);
    expect(event.terms.filter((t) => t.taxonomyId === accessibility())).toEqual(
      []
    );
    expect(venueKeys(event).length).toBeGreaterThan(0);
    await show(event, "en");
    expect(shownIcons()).toEqual([]);
  });

  it("an event without an own place and without terms of its own still shows its venue's accessibility terms", async () => {
    const event = eventOf("event-accessibility-from-venue-de");
    expect(event.hasOwnPlace).toBeFalsy();
    await show(event);
    expect(shownIcons()).toEqual(
      venueKeys(event).map((k) => `/accessibility/${k}`)
    );
  });
});
