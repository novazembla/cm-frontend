import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import OrtRoute from "~/pages/ort/[slug]";
import VeranstaltungRoute from "~/pages/veranstaltung/[slug]";
import StopRoute from "~/pages/tour/[slug]/[stop]";
import SeiteRoute from "~/pages/seite/[slug]";
import TourRoute from "~/pages/tour/[slug]";
import { ImageStatusEnum } from "~/components/ui/ApiImageEnums";
import type {
  ApiImageData,
  EventDetail,
  LocationDetail,
  PageDetail,
  TourStopDetail,
} from "~/types/api";
import { world } from "../fixtures/world";
import {
  callsOf,
  resetApolloCache,
  stubGraphql,
  type GqlCall,
} from "../map/graphqlStub";
import { mapCalls } from "./mapRecorder";
import { seoProps } from "./seoRecorder";
import { tr } from "./locale";
import { must } from "../support/must";
import { setViewport } from "../support/viewport";

// An image that is not ready is not there: in a gallery (location, event and tour stop pages) it has no box and no
// credit line; a hero image (those pages, the tour pages and the content page) draws no frame, no picture and no
// credit, and the page looks as it does without a hero image. An image that is still processing appears with its
// credit once the status poll answers READY; an image in ERROR never does and is never asked for.
vi.mock(
  "~/services/CultureMap",
  async () => (await import("./mapRecorder")).cultureMapModule
);
vi.mock("next-head-seo", async () => (await import("./seoRecorder")).seoModule);

const clone = <T,>(value: T): T => structuredClone(value);
const credit = (name: string) => `${tr("de", "text.photo.credits")} ${name}`;

/** A ready image of the recorded world: its sizes are what the poll answers for the images that turn ready. */
const readyImage = clone(
  must(
    world.data("frontendSettings+location", { slug: "location-complete-de" })
      .location?.images[0]
  )
);
const readyMeta = must(readyImage.meta);

const imageOf = (
  id: number,
  status: ImageStatusEnum,
  name: string
): ApiImageData => ({
  ...clone(readyImage),
  id,
  status,
  // an image on its way has no sizes yet; a failed one keeps its sizes, so only its status keeps the picture away
  meta:
    status === ImageStatusEnum.READY || status === ImageStatusEnum.ERROR
      ? readyMeta
      : null,
  credits: { de: name, en: name },
});

const ERROR_ID = 9001;
const WAITING_ID = 9002;
const READY_ID = 9003;
const errorImage = () =>
  imageOf(ERROR_ID, ImageStatusEnum.ERROR, "Fehlerbild-Autorin");
const waitingImage = (status = ImageStatusEnum.PROCESSING) =>
  imageOf(WAITING_ID, status, "Wartebild-Autorin");
const finishedImage = () =>
  imageOf(READY_ID, ImageStatusEnum.READY, "Fertigbild-Autorin");

let calls: GqlCall[];
const polledIds = () =>
  callsOf(calls, "imageStatus").map((c) => c.variables.id);

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.length = 0;
  seoProps.length = 0;
  await resetApolloCache();
  // the poll answers READY for the waiting image and ERROR for any other, so a poll of the wrong image shows
  calls = stubGraphql({
    imageStatus: (v) => ({
      imageStatus: {
        __typename: "ImageStatus",
        id: v.id,
        status:
          v.id === WAITING_ID ? ImageStatusEnum.READY : ImageStatusEnum.ERROR,
        meta: v.id === WAITING_ID ? readyMeta : null,
      },
    }),
  });
  // Thursday 28 March 2030, 10:37 in Berlin: the day the recorded world is pinned to
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "Date",
    ],
    now: new Date(2030, 2, 28, 10, 37),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const readyUrl = must(readyMeta.availableSizes?.original?.url, "the url");
/** The pictures of the images of the test (they all share the sizes of one ready image). */
const galleryPictures = () =>
  Array.from(document.querySelectorAll("img")).filter(
    (img) => img.getAttribute("src") === readyUrl
  );
const creditLine = (name: string) => screen.queryByText(credit(name));

// ---- the pages ----

const locationOf = () =>
  clone(
    must(
      world.data("frontendSettings+location", { slug: "location-complete-de" })
        .location
    )
  );
const eventOf = () =>
  clone(
    must(
      world.data("frontendSettings+event", { slug: "event-complete-de" }).event
    )
  );
const tourOf = () =>
  clone(
    must(world.data("frontendSettings+tour", { slug: "tour-complete-de" }).tour)
  );
const pageOf = () =>
  clone(must(world.data("frontendSettings+page", { slug: "impressum" }).page));

const Ort = (props: ComponentProps<typeof OrtRoute>) => <OrtRoute {...props} />;
const Veranstaltung = (props: ComponentProps<typeof VeranstaltungRoute>) => (
  <VeranstaltungRoute {...props} />
);
const Stop = (props: ComponentProps<typeof StopRoute>) => (
  <StopRoute {...props} />
);
const Seite = (props: ComponentProps<typeof SeiteRoute>) => (
  <SeiteRoute {...props} />
);

type Drawn = { unmount: () => void; container: HTMLElement };

type Kind = {
  name: string;
  /** Renders the page with these images as its gallery, and no hero image; null when the page has no gallery. */
  withGallery: ((images: ApiImageData[]) => Promise<Drawn>) | null;
  /** Renders the page with this hero image and no gallery. */
  withHero: (hero: ApiImageData | null) => Promise<Drawn>;
};

const router = (path: string, query: Record<string, string>) =>
  createTestRouter("de", { query, asPath: path });

const renderLocation = (location: LocationDetail) =>
  renderApp({
    Component: Ort,
    locale: "de",
    pageProps: { frontendSettings: world.settings, location },
    router: router(`/ort/${location.slug.de}`, { slug: location.slug.de }),
  });
const renderEvent = (event: EventDetail) =>
  renderApp({
    Component: Veranstaltung,
    locale: "de",
    pageProps: { frontendSettings: world.settings, event },
    router: router(`/veranstaltung/${event.slug.de}`, { slug: event.slug.de }),
  });
const renderStop = (stopNumber: string, tourStop: TourStopDetail | null) => {
  const tour = tourOf();
  return renderApp({
    Component: Stop,
    locale: "de",
    pageProps: { frontendSettings: world.settings, tour, tourStop },
    router: router(`/tour/${tour.slug.de}/${stopNumber}`, {
      slug: tour.slug.de,
      stop: stopNumber,
    }),
  });
};
const renderPage = (page: PageDetail) =>
  renderApp({
    Component: Seite,
    locale: "de",
    pageProps: { frontendSettings: world.settings, page },
    router: router(`/seite/${page.slug.de}`, { slug: page.slug.de }),
  });

const kinds: Kind[] = [
  {
    name: "location page",
    withGallery: (images) => {
      const location = locationOf();
      location.heroImage = null;
      location.images = images;
      return renderLocation(location);
    },
    withHero: (hero) => {
      const location = locationOf();
      location.heroImage = hero;
      location.images = [];
      return renderLocation(location);
    },
  },
  {
    name: "event page",
    withGallery: (images) => {
      const event = eventOf();
      event.heroImage = null;
      event.images = images;
      return renderEvent(event);
    },
    withHero: (hero) => {
      const event = eventOf();
      event.heroImage = hero;
      event.images = [];
      return renderEvent(event);
    },
  },
  {
    name: "tour stop page",
    withGallery: (images) => {
      const tour = tourOf();
      const stop = clone(must(tour.tourStops[0]));
      stop.heroImage = null;
      if (stop.location) stop.location.heroImage = null;
      stop.images = images;
      return renderStop("1", stop);
    },
    withHero: (hero) => {
      const tour = tourOf();
      const stop = clone(must(tour.tourStops[0]));
      stop.heroImage = hero;
      if (stop.location) stop.location.heroImage = null;
      stop.images = [];
      return renderStop("1", stop);
    },
  },
  {
    name: "tour introduction",
    withGallery: null,
    withHero: (hero) => {
      const tour = tourOf();
      tour.heroImage = hero;
      const stopNumber = "0";
      return renderApp({
        Component: Stop,
        locale: "de",
        pageProps: { frontendSettings: world.settings, tour, tourStop: null },
        router: router(`/tour/${tour.slug.de}/${stopNumber}`, {
          slug: tour.slug.de,
          stop: stopNumber,
        }),
      });
    },
  },
  {
    name: "tour page",
    withGallery: null,
    withHero: (hero) => {
      // the credit stands under the picture on a wide screen only
      setViewport("desktop");
      const tour = tourOf();
      tour.heroImage = hero;
      return renderApp({
        Component: (props: ComponentProps<typeof TourRoute>) => (
          <TourRoute {...props} />
        ),
        locale: "de",
        pageProps: { frontendSettings: world.settings, tour },
        router: router(`/tour/${tour.slug.de}`, { slug: tour.slug.de }),
      });
    },
  },
  {
    name: "content page",
    withGallery: null,
    withHero: (hero) => {
      const page = pageOf();
      page.heroImage = hero;
      return renderPage(page);
    },
  },
];

// ---- galleries ----

describe.each(kinds.filter((k) => k.withGallery))(
  "the gallery on the $name",
  ({ withGallery }) => {
    const render = (images: ApiImageData[]) =>
      must(withGallery, "the gallery renderer")(images);

    /** The block that holds the gallery images: the closest grid above the ready image's picture. */
    const gridOf = (img: Element): HTMLElement => {
      let node: HTMLElement | null = img.parentElement;
      while (node && getComputedStyle(node).display !== "grid")
        node = node.parentElement;
      return must(node, "the grid of the gallery");
    };

    it("takes no room and shows no credit for an image in ERROR or still processing", async () => {
      await render([errorImage(), waitingImage(), finishedImage()]);
      const img = must(galleryPictures()[0]);
      expect(galleryPictures()).toHaveLength(1);
      expect(creditLine("Fertigbild-Autorin")).toBeTruthy();
      expect(creditLine("Fehlerbild-Autorin")).toBeNull();
      expect(creditLine("Wartebild-Autorin")).toBeNull();
      // no box for the two: the grid holds the ready image alone
      expect(gridOf(img).children).toHaveLength(1);
    });

    it("shows a processing image with its credit once the poll answers READY, and never polls an image in ERROR", async () => {
      await render([errorImage(), waitingImage(), finishedImage()]);
      const grid = gridOf(must(galleryPictures()[0]));
      expect(polledIds()).toEqual([]);

      await advance(5000);
      expect(creditLine("Wartebild-Autorin")).toBeTruthy();
      expect(galleryPictures()).toHaveLength(2);
      expect(grid.children).toHaveLength(2);
      expect(creditLine("Fehlerbild-Autorin")).toBeNull();

      await advance(20000);
      expect(polledIds()).toEqual([WAITING_ID]);
    });

    it("draws no grid at all while every image is not ready, and the grid appears once the poll answers READY", async () => {
      // the place of the grid in the page, found with a ready image in it
      const first = await render([finishedImage()]);
      const path: number[] = [];
      for (
        let node: Element | null = gridOf(must(galleryPictures()[0]));
        node && node !== first.container;
        node = node.parentElement
      )
        path.unshift(
          Array.from(must(node.parentElement).children).indexOf(node)
        );
      first.unmount();

      const second = await render([errorImage(), waitingImage()]);
      let grid: Element = second.container;
      for (const index of path) grid = must(grid.children[index]);
      expect(grid.children).toHaveLength(0);
      expect(getComputedStyle(grid).display).toBe("none");

      await advance(5000);
      expect(grid.children).toHaveLength(1);
      expect(getComputedStyle(grid).display).toBe("grid");
    });

    it.each([
      ["UPLOADED", ImageStatusEnum.UPLOADED],
      ["FAILEDRETRY", ImageStatusEnum.FAILEDRETRY],
    ])("keeps polling an image in %s", async (_name, status) => {
      await render([waitingImage(status), finishedImage()]);
      expect(creditLine("Wartebild-Autorin")).toBeNull();
      await advance(5000);
      expect(creditLine("Wartebild-Autorin")).toBeTruthy();
    });
  }
);

// ---- hero images ----

describe.each(kinds)("the hero image on the $name", ({ withHero }) => {
  let current: Drawn;
  /** The page as it is drawn without a hero image (ids that React makes up are left out). */
  const pageWithoutHero = async () => {
    const { unmount, container } = await withHero(null);
    const html = container.innerHTML.replace(
      / (?:id|data-ownedby|aria-[a-z]*by|for)="[^"]*"/g,
      ""
    );
    unmount();
    return html;
  };
  const pageNow = () =>
    current.container.innerHTML.replace(
      / (?:id|data-ownedby|aria-[a-z]*by|for)="[^"]*"/g,
      ""
    );

  it("shows its credit with its picture when it is ready", async () => {
    await withHero(finishedImage());
    expect(creditLine("Fertigbild-Autorin")).toBeTruthy();
  });

  it("an image in ERROR leaves the page as it is without a hero image, and is never asked for", async () => {
    const without = await pageWithoutHero();
    current = await withHero(errorImage());
    expect(pageNow()).toBe(without);
    await advance(20000);
    expect(galleryPictures()).toHaveLength(0);
    expect(creditLine("Fehlerbild-Autorin")).toBeNull();
    expect(polledIds()).toEqual([]);
  });

  it("a processing image leaves the page as it is without a hero image, then shows the hero with its credit once the poll answers READY", async () => {
    const without = await pageWithoutHero();
    current = await withHero(waitingImage());
    expect(pageNow()).toBe(without);
    expect(creditLine("Wartebild-Autorin")).toBeNull();
    await advance(5000);
    expect(pageNow()).not.toBe(without);
    expect(galleryPictures()).toHaveLength(1);
    expect(creditLine("Wartebild-Autorin")).toBeTruthy();
  });
});
