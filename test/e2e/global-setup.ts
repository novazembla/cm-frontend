import { NEXT_ORIGIN } from "./env";
import { SEED } from "./seed";

/** Routes the specs open. Compiled once here, so no test pays for a cold `next dev` compile. */
const ROUTES = [
  "/",
  "/karte",
  "/veranstaltungen",
  "/touren",
  "/ort-vorschlagen",
  "/embed/search",
  SEED.location.complete.path.de,
  SEED.event.today.path.de,
  SEED.tour.complete.path.de,
  `${SEED.tour.complete.path.de}/1`,
  `/embed/tour/${SEED.tour.complete.path.de.split("/").pop()}`,
  SEED.page.published.path.de,
  "/api/preview",
  "/en",
  "/en/map",
  "/en/events",
  "/en/tours",
  "/en/suggest-a-location",
  "/en/embed/search",
  SEED.location.complete.path.en,
  SEED.event.today.path.en,
  SEED.tour.complete.path.en,
  `${SEED.tour.complete.path.en}/1`,
  SEED.page.published.path.en,
];

export default async function globalSetup() {
  for (const route of ROUTES) {
    const started = Date.now();
    const res = await fetch(`${NEXT_ORIGIN}${route}`, {
      signal: AbortSignal.timeout(180_000),
    });
    await res.arrayBuffer(); // the status does not matter; the compile does
    if (process.env.CM_TEST_VERBOSE)
      console.log(`warm-up ${route}: ${res.status} ${Date.now() - started} ms`);
  }
}
