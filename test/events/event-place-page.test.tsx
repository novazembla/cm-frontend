import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as eventPage from "~/pages/event/[slug]";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import { world } from "../fixtures/world";
import { callsTo, mapCalls } from "../pages/mapRecorder";
import { getLocationColors } from "~/utils";

// The event page with an own place and a full address. No recorded event has them: the events are clones of recorded
// ones with the fields set. The map stand-in is the recorder with a base data the test can set.
const baseData: { current: any; promise: any } = vi.hoisted(() => ({ current: null, promise: undefined }));
vi.mock("~/services/CultureMap", async () => {
  const { cultureMapModule } = await import("../pages/mapRecorder");
  const Recorder = cultureMapModule.CultureMap as any;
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

const eventOf = (slug: string) => structuredClone((world.answer("frontendSettings+event", { slug }) as any).data.event);
// the terms by id, as the page's settings provider builds them
const pageSettings = () => ({
  terms: Object.fromEntries(world.settings.taxonomies.flatMap((tax: any) => tax.terms.map((term: any) => [term.id, term]))),
});
const venueColor = (event: any) => getLocationColors(event.locations[0], pageSettings()).color;
const ADDRESS = { street1: "Karl-Marx-Allee", houseNumber: "1", postCode: "10178", city: "Berlin" };

const show = async (event: any, locale: "de" | "en" = "de") => {
  await renderApp({
    Component: (props: any) => (locale === "de" ? <veranstaltungPage.default {...props} /> : <eventPage.default {...props} />),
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
const highlights = () => callsTo("setHighlights").map(([list]: any) => list);

beforeEach(() => {
  mapCalls.length = 0;
  baseData.current = null;
  baseData.promise = undefined;
});

describe("event page: the place", () => {
  it("shows the full address as lines under the label, instead of the free text", async () => {
    await show(ownPlace({ address: "<p>Freitext</p>" }));
    const block = screen.getByText("Veranstaltungsort", { exact: true }).nextElementSibling as HTMLElement;
    expect(block.textContent).toContain("Karl-Marx-Allee 1");
    expect(block.textContent).toContain("10178 Berlin");
    expect(block.textContent).not.toContain("Freitext");
  });

  it("without a full address the free text is shown as before", async () => {
    await show({ ...eventOf("event-complete-de"), address: "<p>Freitext</p>", fullAddress: {} });
    expect(screen.getByText("Freitext")).toBeTruthy();
  });

  it("with neither, the block is not there", async () => {
    await show({ ...eventOf("event-complete-de"), address: "", fullAddress: {} });
    expect(screen.queryByText("Veranstaltungsort", { exact: true })).toBeNull();
  });

  it.each([
    ["de", "Anfahrt / Wegbeschreibung"],
    ["en", "Directions"],
  ] as const)("an own place shows the directions as text with the line breaks kept (%s)", async (locale, label) => {
    await show(ownPlace({ directions: "Zeile eins\nZeile <b id=\"x\">zwei</b>" }), locale);
    const text = screen.getByText(label, { exact: true }).nextElementSibling as HTMLElement;
    expect(text.textContent).toBe('Zeile eins\nZeile <b id="x">zwei</b>');
    expect(document.getElementById("x")).toBeNull();
    expect(getComputedStyle(text).whiteSpace).toBe("pre-line");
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
  ] as const)("with an own place the venue is the organising institution (%s)", async (locale, heading) => {
    await show({ ...ownPlace(), slug: eventOf(`event-complete-${locale}`).slug }, locale);
    expect(screen.getByText(heading)).toBeTruthy();
  });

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
      expect.objectContaining({ id: event.id, lat: 52.52, lng: 13.4, title: event.title, slug: event.slug, type: "event" }),
    ]);
    expect(callsTo("panTo").at(-1)).toEqual([13.4, 52.52, true]);
  });

  it("takes the colour of the event's own pin when the map has it", async () => {
    const event = ownPlace();
    baseData.current = { features: [{ properties: { id: `evt-${event.id}`, color: "#123456" } }] };
    await show(event);
    expect(highlights().at(-1)[0].color).toBe("#123456");
  });

  it("without that pin it takes the venue's colour", async () => {
    baseData.current = { features: [{ properties: { id: "evt-999999", color: "#123456" } }] };
    const event = ownPlace();
    await show(event);
    expect(highlights().at(-1)[0].color).toBe(venueColor(event));
  });

  it("a pin with an empty colour counts as no pin", async () => {
    const event = ownPlace();
    baseData.current = { features: [{ properties: { id: `evt-${event.id}`, color: "" } }] };
    await show(event);
    expect(highlights().at(-1)[0].color).toBe(venueColor(event));
  });

  it("an own place without a venue is highlighted in the default colour, and has no venue section", async () => {
    const event = ownPlace({ locations: [] });
    await show(event);
    expect(highlights().at(-1)).toEqual([expect.objectContaining({ id: event.id, lat: 52.52, type: "event", color: "#660D36" })]);
    expect(screen.queryByText("Veranstaltende Einrichtung")).toBeNull();
    expect(screen.queryByText("Ort", { exact: true })).toBeNull();
  });

  it("when the map's data arrives after the page, the highlight takes the pin's colour, and the map is not moved again", async () => {
    const event = ownPlace();
    let arrive!: () => void;
    baseData.promise = new Promise<void>((resolve) => (arrive = resolve));
    await show(event);
    expect(highlights().at(-1)[0].color).toBe(venueColor(event));
    expect(callsTo("panTo")).toHaveLength(1);

    baseData.current = { features: [{ properties: { id: `evt-${event.id}`, color: "#123456" } }] };
    await act(async () => arrive());
    expect(highlights().at(-1)[0].color).toBe("#123456");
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
    baseData.current = { features: [{ properties: { id: `evt-${event.id}`, color: "#123456" } }] };
    await act(async () => arrive());
    expect(highlights()).toHaveLength(before);
    expect(highlights().at(-1)[0].id).toBe(event.locations[0].id);
  });

  it("an event with the flag off is shown at its venue, whatever lat and lng are stored", async () => {
    const event = ownPlace({ hasOwnPlace: false });
    await show(event);
    expect(highlights().at(-1)).toEqual([expect.objectContaining({ id: event.locations[0].id, lat: event.locations[0].lat })]);
    expect(highlights().at(-1)[0].type).toBeUndefined();
  });

  it("0 and 0 is not a point: the venue is shown", async () => {
    const event = ownPlace({ lat: 0, lng: 0 });
    await show(event);
    expect(highlights().at(-1)[0].id).toBe(event.locations[0].id);
  });
});
