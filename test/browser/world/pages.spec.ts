import { expect, test } from "../fixtures";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { declineTracking } from "./helpers";

// The gate of the recorded world: each page of the seed renders with the seed's title, the map is ready where the
// page has one, and the mock saw no request it could not answer (the fixture's teardown fails on one).
// Presence and title only; what the pages show beyond that is the subject of the steps that own them.

// The seed titles come from the recorded answers, so a re-recording cannot leave this file behind.
// (Not through test/fixtures/world/index.ts: Playwright loads TypeScript as CommonJS, and that file reads ES modules.)
const RECORDED = join(__dirname, "../../fixtures/world/recorded");
function title(
  type: "location" | "event" | "tour" | "page",
  slug: string,
  lang: "de" | "en"
): string {
  const file = JSON.parse(
    readFileSync(join(RECORDED, `frontendSettings+${type}.json`), "utf8")
  );
  const entry = file.entries.find(
    (e: { variables: { slug?: string } }) => e.variables.slug === slug
  );
  const found = entry?.data?.[type]?.title?.[lang];
  if (!found)
    throw new Error(`recorded ${type} "${slug}" has no ${lang} title`);
  return found;
}

type Heading = { level: 1 | 2; name: () => string };
/** `layer`: the layer whose presence means the map has drawn this page's data; absent for pages without a map. */
type Case = { path: string; heading: Heading; layer?: string };

/** The title of the location of a tour's stop, from the recorded tour answer. */
function stopTitle(
  tourSlug: string,
  stopIndex: number,
  lang: "de" | "en"
): string {
  const file = JSON.parse(
    readFileSync(join(RECORDED, "frontendSettings+tour.json"), "utf8")
  );
  const entry = file.entries.find(
    (e: { variables: { slug?: string } }) => e.variables.slug === tourSlug
  );
  const found =
    entry?.data?.tour?.tourStops?.[stopIndex]?.location?.title?.[lang];
  if (!found)
    throw new Error(
      `recorded tour "${tourSlug}" has no stop ${stopIndex} with a ${lang} location title`
    );
  return found;
}

const h1 = (name: () => string): Heading => ({ level: 1, name });
const CLUSTERED = "clustered-locations";
const TOUR = "tourStops";

// The home page and the map pages have no seed title to show: their heading is a translated text (the map
// pages have only the filter's headings), so those cases look for that text.
const PAGES: Case[] = [
  { path: "/", heading: h1(() => "Highlights"), layer: CLUSTERED },
  {
    path: "/karte",
    heading: { level: 2, name: () => "Nach Stichwort suchen" },
    layer: CLUSTERED,
  },
  {
    path: "/en/map",
    heading: { level: 2, name: () => "Search by keyword" },
    layer: CLUSTERED,
  },
  {
    path: "/ort/location-complete-de",
    heading: h1(() => title("location", "location-complete-de", "de")),
    layer: CLUSTERED,
  },
  {
    path: "/en/location/location-complete-en",
    heading: h1(() => title("location", "location-complete-en", "en")),
    layer: CLUSTERED,
  },
  {
    path: "/veranstaltung/event-complete-de",
    heading: h1(() => title("event", "event-complete-de", "de")),
  },
  {
    path: "/en/event/event-complete-en",
    heading: h1(() => title("event", "event-complete-en", "en")),
  },
  {
    path: "/tour/tour-complete-de",
    heading: h1(() => title("tour", "tour-complete-de", "de")),
    layer: TOUR,
  },
  {
    path: "/en/tour/tour-complete-en",
    heading: h1(() => title("tour", "tour-complete-en", "en")),
    layer: TOUR,
  },
  // the stop page's heading is the title of the stop's location, read from the recorded tour
  {
    path: "/tour/tour-complete-de/1",
    heading: h1(() => stopTitle("tour-complete-de", 0, "de")),
    layer: TOUR,
  },
  {
    path: "/seite/impressum",
    heading: h1(() => title("page", "impressum", "de")),
  },
];

test.describe("the recorded world renders its pages", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const c of PAGES) {
    test(`${c.path} shows its heading${c.layer ? " and a ready map" : ""}`, async ({
      page,
      map,
    }) => {
      await page.goto(c.path);
      await expect(
        page.getByRole("heading", {
          level: c.heading.level,
          name: c.heading.name(),
          exact: true,
        })
      ).toBeVisible();
      if (c.layer) await map.waitForMapReady(c.layer);
    });
  }
});
