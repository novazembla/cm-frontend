import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { ImageStatusEnum } from "~/components/ui/ApiImageEnums";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import type { EventDetail } from "~/types/api";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";
import { tr } from "../pages/locale";
import { must } from "../support/must";

// The gallery of the event page: the images in the order the API sends them, a credit line as on the location page,
// an image in ERROR draws no picture, and an event without gallery images has no gallery block. (That the pictures
// load in a browser is a page test: test/browser/content/images.spec.ts.)
vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

const eventOf = (slug: string): EventDetail =>
  structuredClone(must(world.data("frontendSettings+event", { slug }).event));

const render = (event: EventDetail) =>
  renderApp({
    Component: (props: ComponentProps<typeof veranstaltungPage.default>) => (
      <veranstaltungPage.default {...props} />
    ),
    locale: "de",
    pageProps: { frontendSettings: world.settings, event },
    router: createTestRouter("de", {
      query: { slug: event.slug.de },
      asPath: `/veranstaltung/${event.slug.de}`,
    }),
  });

const originalUrlOf = (image: EventDetail["images"][number]) =>
  must(image.meta?.availableSizes?.original?.url, "the original url");

/** The sources of the pictures on the page that belong to the gallery, in page order. */
const galleryPictures = (event: EventDetail) => {
  const urls = new Set(
    event.images
      .filter((image) => image.meta?.availableSizes?.original)
      .map(originalUrlOf)
  );
  return Array.from(document.querySelectorAll("img"))
    .map((img) => img.getAttribute("src") ?? "")
    .filter((src) => urls.has(src));
};

beforeEach(() => {
  mapCalls.length = 0;
  // Thursday 28 March 2030, 10:37 in Berlin: the day the recorded world is pinned to
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
});
afterEach(() => vi.useRealTimers());

describe("event page: the gallery", () => {
  it("shows the gallery images in the order of the answer", async () => {
    const event = eventOf("event-complete-de");
    expect(event.images.length).toBeGreaterThan(1);
    await render(event);
    expect(galleryPictures(event)).toEqual(event.images.map(originalUrlOf));
  });

  it("shows all ten images of a full gallery", async () => {
    const event = eventOf("event-many-images-de");
    expect(event.images).toHaveLength(10);
    await render(event);
    expect(galleryPictures(event)).toEqual(event.images.map(originalUrlOf));
  });

  it("stands below the last of the further dates and before the share icons", async () => {
    const event = eventOf("event-complete-de");
    await render(event);
    const dates = must(
      screen
        .getByText(tr("de", "event.label.eventDatesMultiple"))
        .closest(".item"),
      "the block of the further dates"
    );
    const everyDateElement = dates.querySelectorAll("*");
    const lastOfDates = everyDateElement[everyDateElement.length - 1];
    const share = screen.getByTitle(tr("de", "share.onFacebook"));
    const first = must(
      document.querySelector(`img[src="${originalUrlOf(event.images[0])}"]`)
    );
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(dates.contains(first)).toBe(false);
    expect(follows(lastOfDates, first)).toBe(true);
    expect(follows(first, share)).toBe(true);
  });

  it("a gallery image's credit is the credit sign and the name, without a colon", async () => {
    const event = eventOf("event-complete-de");
    for (const image of event.images) image.credits = null;
    event.heroImage = event.heroImage && { ...event.heroImage, credits: null };
    event.images[0] = {
      ...event.images[0],
      credits: { de: "Galerie-Autorin" },
    };
    await render(event);
    const line = must(screen.getByText(/Galerie-Autorin/).closest("p"));
    expect(line.textContent).toBe(
      `${tr("de", "text.photo.credits")} Galerie-Autorin`
    );
  });

  it("an image without credits shows no credit line", async () => {
    const event = eventOf("event-complete-de");
    for (const image of event.images) image.credits = null;
    event.heroImage = event.heroImage && { ...event.heroImage, credits: null };
    await render(event);
    expect(
      screen.queryByText(new RegExp(`^${tr("de", "text.photo.credits")}`))
    ).toBeNull();
  });

  it("an image in ERROR draws no picture, no placeholder and no credit line, even with its sizes and credits", async () => {
    // the API no longer sends a failed image to a visitor, so the recorded event has none: the test puts one in, with the
    // sizes of a ready image, so only its status keeps the picture away
    const event = eventOf("event-image-processing-failed-de");
    const ready = eventOf("event-complete-de").images[0];
    event.images = [
      {
        ...ready,
        status: ImageStatusEnum.ERROR,
        credits: { de: "Fehlerbild-Autorin" },
      },
    ];
    expect(event.images[0].status).toBe(ImageStatusEnum.ERROR);
    event.heroImage = null;
    await render(event);
    expect(
      document.querySelector(`img[src="${originalUrlOf(event.images[0])}"]`)
    ).toBeNull();
    expect(screen.queryByText(tr("de", "apiimage.uploaded"))).toBeNull();
    expect(screen.queryByText(/Fehlerbild-Autorin/)).toBeNull();
    expect(
      screen.queryByText(new RegExp(`^${tr("de", "text.photo.credits")}`))
    ).toBeNull();
  });

  it("an event without gallery images has no gallery block", async () => {
    const event = eventOf("event-complete-de");
    event.images = [];
    await render(event);
    const dates = must(
      screen
        .getByText(tr("de", "event.label.eventDatesMultiple"))
        .closest(".item"),
      "the block of the further dates"
    );
    const share = screen.getByTitle(tr("de", "share.onFacebook"));
    // after the dates come the calendar export and then the share icons: no box in between, not even an empty one
    const calendarExport = must(
      dates.nextElementSibling,
      "the calendar export"
    );
    const shareBox = must(calendarExport.nextElementSibling, "the share box");
    expect(shareBox.contains(share)).toBe(true);
  });
});
