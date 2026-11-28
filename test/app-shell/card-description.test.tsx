import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { CardEvent } from "~/components/ui/CardEvent";
import { CardLocation } from "~/components/ui/CardLocation";
import { renderApp } from "../support/renderApp";
import { world } from "../fixtures/world";

// The description line of a card is the description of the event or venue as plain text, cut after 200 characters.
// The recorded HTML descriptions have headings, paragraphs, lists and line breaks.

const eventOf = (slug: string) =>
  (world.answer("frontendSettings+event", { slug }) as any).data.event;
const locationOf = (slug: string) =>
  (world.answer("frontendSettings+location", { slug }) as any).data.location;

const renderCard = (Card: any, props: Record<string, unknown>) =>
  renderApp({
    Component: () => <Card {...props} />,
    locale: "de",
    pageProps: { frontendSettings: world.settings },
  });

/** The text of the card without its title, which is a link. */
const cardText = () =>
  (screen.getByRole("article").textContent ?? "").replace(/\s+/g, " ");

describe("card description of an HTML description", () => {
  it("the event card shows the beginning of the description as text, without markup", async () => {
    await renderCard(CardEvent, {
      event: eventOf("event-html-description-de"),
    });
    const text = cardText();
    expect(text).toContain("Über uns");
    expect(text).toContain("gemeinnütziger Verein");
    expect(text).not.toMatch(/<\/?(p|h2|strong)>/);
  });

  it("the venue card shows the beginning of the description as text, without markup", async () => {
    await renderCard(CardLocation, {
      location: locationOf("location-html-description-de"),
    });
    const text = cardText();
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toMatch(/<\/?(p|h2|h3|strong|ul|li)>/);
  });

  it("the event card keeps a space where one paragraph ends and the next block begins", async () => {
    await renderCard(CardEvent, {
      event: eventOf("event-html-description-de"),
    });
    expect(cardText()).toContain("Kulturarbeit. Unsere Angebote");
  });
});
