import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { resetViewport, setViewport } from "../support/viewport";
import { ListedEvent } from "~/components/ui/ListedEvent";
import { CardEvent } from "~/components/ui/CardEvent";
import { world } from "../fixtures/world";

// The place of an event in the event list (full address, else the free text, else the fallback) and the note on a
// venue's event card for an event at another place. The data is written by hand: no recorded event has a full
// address or an own place.

const listed = (over: Record<string, unknown>) => ({
  __typename: "Event",
  id: 7,
  title: { de: "Ein Event", en: "An event" },
  slug: { de: "ein-event", en: "an-event" },
  firstEventDate: "2030-04-20T10:00:00.000Z",
  lastEventDate: "2030-04-20T10:00:00.000Z",
  address: null,
  fullAddress: {},
  terms: [],
  dates: [{ begin: "2030-04-20T10:00:00.000Z", end: "2030-04-20T12:00:00.000Z" }],
  ...over,
});

afterEach(() => {
  vi.useRealTimers();
  resetViewport();
});

describe.each(["mobile", "desktop"] as const)("event list entry, %s layout", (band) => {
  const show = async (event: any, locale: "de" | "en" = "de") => {
    setViewport(band);
    await renderApp({ Component: () => <ListedEvent event={event} />, locale });
    return screen.getByRole("article");
  };

  it("shows the formatted full address, one line each, and not the free text", async () => {
    const card = await show(
      listed({
        address: "<p>Freitext</p>",
        fullAddress: { street1: "Karl-Marx-Allee", houseNumber: "1", postCode: "10178", city: "Berlin" },
      })
    );
    expect(card.textContent).toContain("Karl-Marx-Allee 1");
    expect(card.textContent).toContain("10178 Berlin");
    expect(card.textContent).not.toContain("Freitext");
  });

  it("an address with a part shows that part", async () => {
    const card = await show(listed({ fullAddress: { city: "Potsdam" } }));
    expect(card.textContent).toContain("Potsdam");
    expect(card.textContent).not.toContain("Wird zu einem späteren Zeitpunkt bekannt gegeben");
  });

  it("an empty full address shows the free text as before", async () => {
    const card = await show(listed({ address: "<p>Freitext</p>" }));
    expect(card.textContent).toContain("Freitext");
  });

  it("without any address it shows the fallback", async () => {
    expect((await show(listed({}))).textContent).toContain("Wird zu einem späteren Zeitpunkt bekannt gegeben");
  });

  it("an answer without the field (an older answer) still shows the free text", async () => {
    const { fullAddress: _unused, ...old } = listed({ address: "<p>Freitext</p>" });
    expect((await show(old)).textContent).toContain("Freitext");
  });
});

describe("venue page: the card of an event at another place", () => {
  const recorded = () =>
    (world.answer("frontendSettings+location", { slug: "location-complete-de" }) as any).data.location.events[0];
  const card = async (hasOwnPlace: unknown, locale: "de" | "en" = "de") => {
    setViewport("desktop");
    const event = { ...structuredClone(recorded()), hasOwnPlace };
    await renderApp({ Component: () => <CardEvent event={event} />, locale });
  };

  it.each([
    ["de", "An einem anderen Ort"],
    ["en", "At another place"],
  ] as const)("an event with an own place carries the note (%s)", async (locale, text) => {
    await card(true, locale);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it.each([[false], [null], [undefined]])("an event with hasOwnPlace %s carries no note", async (flag) => {
    await card(flag);
    expect(screen.queryByText("An einem anderen Ort")).toBeNull();
  });
});
