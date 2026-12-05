import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { CardEvent } from "~/components/ui/CardEvent";
import { CardLocation } from "~/components/ui/CardLocation";
import { CardTour } from "~/components/ui/CardTour";
import { CardTourStop } from "~/components/ui/CardTourStop";
import { renderApp } from "../support/renderApp";
import { world } from "../fixtures/world";
import { must } from "../support/must";

// The description line of a card is the description of the event or venue as plain text, cut after 200 characters.
// The recorded HTML descriptions have headings, paragraphs, lists and line breaks.

const eventOf = (slug: string) =>
  must(world.data("frontendSettings+event", { slug }).event);
const locationOf = (slug: string) =>
  must(world.data("frontendSettings+location", { slug }).location);

const renderCard = <P extends object>(Card: ComponentType<P>, props: P) =>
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

// Every card joins the paragraphs of its description with one space, whatever the content type. The description
// is read from the card's own description element, not from the text of the whole card.
const tourOf = (slug: string) =>
  must(world.data("frontendSettings+tour", { slug }).tour);

const FIRST =
  "Seit vielen Jahren gehört Schloss Friedrichsfelde zu den festen Adressen der Lichtenberger Kulturlandschaft.";
const SECOND =
  "Das ist ein zweiter Paragraph der als Highlight nur mit einem Leerzeichen getrennt angezeigt werden sollte.";
const html = (de: string) => ({ de, en: de });

/** The description line is the longest single text node of the card outside its title link; the meta line and button labels are short. */
const descriptionOf = (container: HTMLElement) => {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let longest = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest("a")) continue;
    const data = n.nodeValue ?? "";
    if (data.length > longest.length) longest = data;
  }
  return longest;
};

describe("card description joins paragraphs with one space", () => {
  const twoParagraphs = html(`<p>${FIRST}</p><p>${SECOND}</p>`);
  const cards: [string, () => Promise<{ container: HTMLElement }>][] = [
    [
      "venue",
      () =>
        renderCard(CardLocation, {
          location: {
            ...locationOf("location-html-description-de"),
            description: twoParagraphs,
          },
        }),
    ],
    [
      "event",
      () =>
        renderCard(CardEvent, {
          event: {
            ...eventOf("event-html-description-de"),
            description: twoParagraphs,
          },
        }),
    ],
    [
      "tour",
      () =>
        renderCard(CardTour, {
          tour: { ...tourOf("tour-complete-de"), teaser: twoParagraphs },
        }),
    ],
    [
      "tour stop",
      () => {
        const tour = tourOf("tour-complete-de");
        return renderCard(CardTourStop, {
          tour,
          tourStop: { ...tour.tourStops[0], description: twoParagraphs },
        });
      },
    ],
  ];

  it.each(cards)("the %s card", async (_name, render) => {
    const { container } = await render();
    const text = descriptionOf(container);
    expect(text).toContain("Kulturlandschaft. Das ist ein zweiter Paragraph");
    expect(text).not.toContain("Kulturlandschaft.Das");
    expect(text).not.toMatch(/[<>]/);
  });

  it("the venue card puts a space for a line break between two sentences", async () => {
    const { container } = await renderCard(CardLocation, {
      location: {
        ...locationOf("location-html-description-de"),
        description: html("<p>Erster Satz.<br>Zweiter Satz.</p>"),
      },
    });
    expect(descriptionOf(container)).toBe("Erster Satz. Zweiter Satz.");
  });

  it("the venue card puts a space between a paragraph and the first list item", async () => {
    const { container } = await renderCard(CardLocation, {
      location: {
        ...locationOf("location-html-description-de"),
        description: html(
          "<p>Das Programm:</p><ul><li>Führung</li><li>Konzert</li></ul>"
        ),
      },
    });
    const text = descriptionOf(container);
    expect(text).toContain("Das Programm: Führung");
    expect(text).not.toContain("Programm:Führung");
    expect(text).not.toMatch(/[<>]/);
  });
});
