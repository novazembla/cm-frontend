// What the recorder records: every GraphQL query the page tests may send, with the variables to send it with.
// Records are named by seed title; the recorder's discovery step turns a title into the slugs of both languages.
// New variable combinations come from the mock's "no recorded answer" message (the variables are printed there),
// are added here with a label, and are recorded again.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FRONTEND_ROOT, sha256 } from "./documents.mjs";

/** The operation keys of every document the app sends (queries and mutations). */
export const EXPECTED_KEYS = [
  "frontendSettings",
  "homepage+frontendSettings",
  "frontendSettings+location",
  "frontendSettings+event",
  "frontendSettings+tour",
  "frontendSettings+page",
  "tours",
  "events",
  "locations",
  "locationsIds",
  "locations:embedSearch",
  "quickSearch",
  "imageStatus",
  "suggestion",
  "eventSuggestion",
];
/** Answered by hand (test/fixtures/world/manual/), never recorded. */
export const MANUAL_KEYS = ["imageStatus", "suggestion", "eventSuggestion"];

export const LANGS = ["de", "en"];
export const PAGE_SIZE_DISCOVERY = 500; // config/index.ts in the API: db.maxPageSize

/** The moment the page tests run at, read from the clock fixture of the page tests (one source of truth). */
export function readPin(root = FRONTEND_ROOT) {
  const text = readFileSync(join(root, "test/browser/fixtures/clock.ts"), "utf8");
  const m = /PINNED_NOW\s*=\s*"([^"]+)"/.exec(text);
  if (!m) throw new Error("test/browser/fixtures/clock.ts: PINNED_NOW not found");
  return m[1];
}

/** The nav and footer page slugs of config/index.ts, per language, read from the source text. */
export function readNavPageSlugs(root = FRONTEND_ROOT) {
  const text = readFileSync(join(root, "config/index.ts"), "utf8");
  const slugs = { de: new Set(), en: new Set() };
  for (const m of text.matchAll(/(de|en):\s*"\/(?:seite|page)\/([^"/]+)"/g)) slugs[m[1]].add(m[2]);
  return { de: [...slugs.de], en: [...slugs.en] };
}

const ONE_DAY = 1000 * 60 * 60 * 24;
const EVENT_LOOK_AHEAD_DAYS = 100; // config/index.ts › eventLookAheadDays

/** `events` variables of ModuleComponentEvents on first load, on the pinned day. */
export function eventsVariables(lang, pageIndex, pin) {
  const midnight = Date.parse(`${pin.slice(0, 10)}T00:00:00${pin.slice(-6)}`);
  return {
    where: { dates: { some: { date: { lt: new Date(midnight + ONE_DAY * EVENT_LOOK_AHEAD_DAYS).toISOString() } } } },
    orderBy: [{ firstEventDate: "asc" }, { [`title_${lang}`]: "asc" }],
    pageSize: 50,
    pageIndex,
  };
}

/** `locations` variables of ModuleComponentLocations on first load. */
export const locationsVariables = (lang, pageIndex) => ({
  where: {},
  orderBy: [{ [`title_${lang}`]: "asc" }],
  pageSize: 20,
  pageIndex,
});

/** `locations` and `locationsIds` variables after the quick-search hand-off `/map/s=<term>` (the keyword filter, no terms picked). */
export const locationsSearchWhere = (term) => ({
  AND: [{ fullText: { contains: term, mode: "insensitive" } }, { AND: { primaryTerms: { none: { id: { in: [] } } } } }],
});

/** `events` variables after the quick-search hand-off `/veranstaltungen/s=<term>`: the keyword and the look-ahead window. */
export function eventsSearchVariables(lang, term, pin) {
  const base = eventsVariables(lang, 0, pin);
  return {
    where: { AND: [{ fullText: { contains: term, mode: "insensitive" } }, base.where] },
    orderBy: [{ firstEventDate: "asc" }],
    pageSize: base.pageSize,
    pageIndex: 0,
  };
}

/** The initial variables of `tours.tsx › initialQueryState`. */
export const toursVariables = () => ({ where: {}, orderBy: [{ orderNumber: "asc" }], pageSize: 100, pageIndex: 0 });

/** The modules `QuickSearchForm` searches in, per language. */
export const quickSearchModules = (lang) => (lang === "de" ? ["location", "page", "tour", "event"] : ["location", "page", "tour"]);

const titles = (kind, list) => list.map((t) => (typeof t === "string" ? { kind, title: t } : { kind, ...t }));

const LOCATIONS = titles("location", [
  "Location: complete", "Location: minimal", "Location: DE only", "Location: EN only", "Location: HTML description",
  "Location: many events", "Location: many images", "Location: image processing failed", "Location: no coordinates",
  "Location: next to another", { title: "Location: Umlaute", prefix: true }, { title: "Location: long title", prefix: true },
  "Location: visible from next week", "Location: visible until yesterday", "Location: used by tour stop",
  { locationOfImported: true, label: "venue of an imported berlin.de event" },
  { title: "Location: draft", expectNotFound: true },
]);

const EVENTS = titles("event", [
  "Event: complete", "Event: 1 date", "Event: 12 dates", "Event: today", "Event: this weekend", "Event: multi-day",
  "Event: past", "Event: past and upcoming", "Event: next year", "Event: free", "Event: ticket fee",
  "Event: price range text", "Event: ends at midnight", "Event: organiser", "Event: no location (address only)",
  "Event: 3 locations", "Event: DE only", "Event: EN only", "Event: HTML description",
  { title: "Event: long title", prefix: true }, "Event: homepage highlight", "Event: imported from berlin.de",
  { csvImported: true, label: "event imported from a CSV file" },
  { title: "Event: draft", expectNotFound: true },
]);

const TOURS = titles("tour", [
  "Tour: complete", "Tour: no stops", "Tour: 3 stops", "Tour: 12 stops", "Tour: stops share a location",
  "Tour: long path", "Tour: DE only", { title: "Tour: draft", expectNotFound: true },
]);

const PAGES = titles("page", ["Page: published", "Page: HTML content", "Page: DE only", { title: "Page: long", prefix: true }]);

const label = (e) => e.label ?? e.title ?? "record";

const NOT_FOUND = "does-not-exist";

/**
 * The record set as intents. An intent is `{ key, label, variables }`, or `{ key, label, by, lang }` while the
 * slug is still unknown (the discovery step resolves `by` to `variables: { slug }`).
 * Offline: nothing here needs the API.
 */
export function buildIntents({ pin = readPin(), nav = readNavPageSlugs() } = {}) {
  const out = [];
  const add = (intent) => out.push(intent);

  add({ key: "frontendSettings", label: "settings", variables: {} });
  add({ key: "homepage+frontendSettings", label: "homepage", variables: {} });

  const bySlug = (key, records) => {
    for (const rec of records) for (const lang of LANGS) add({ key, label: `${label(rec)} (${lang})`, by: rec, lang });
    add({ key, label: `${NOT_FOUND}`, variables: { slug: NOT_FOUND } });
  };
  bySlug("frontendSettings+location", LOCATIONS);
  for (const suffix of ["a-de", "a-en", "b-de", "b-en"]) {
    add({ key: "frontendSettings+location", label: `same address ${suffix}`, variables: { slug: `location-same-address-${suffix}` } });
  }
  bySlug("frontendSettings+event", EVENTS);
  bySlug("frontendSettings+tour", TOURS);

  // pages: every nav and footer slug (recorded even when the seed has no such page), then the seed's own pages
  for (const lang of LANGS) {
    for (const slug of nav[lang]) add({ key: "frontendSettings+page", label: `nav ${slug} (${lang})`, variables: { slug } });
  }
  for (const rec of PAGES) for (const lang of LANGS) add({ key: "frontendSettings+page", label: `${label(rec)} (${lang})`, by: rec, lang });
  add({ key: "frontendSettings+page", label: "mission statement page", by: { kind: "page", missionStatement: true }, lang: "de" });
  add({ key: "frontendSettings+page", label: NOT_FOUND, variables: { slug: NOT_FOUND } });

  add({ key: "tours", label: "tours, first load", variables: toursVariables() });

  for (const lang of LANGS) {
    add({ key: "events", label: `events, first load (${lang})`, variables: eventsVariables(lang, 0, pin), pages: "all" });
    add({ key: "locations", label: `locations, first load (${lang})`, variables: locationsVariables(lang, 0), pages: "all" });
  }
  add({ key: "locationsIds", label: "all location ids", variables: { where: {} } });

  // the quick-search hand-offs /map/s=Lichtenberg and /events/s=Lichtenberg (variables as the app sends them)
  for (const lang of LANGS) {
    const where = locationsSearchWhere("Lichtenberg");
    add({ key: "locations", label: `locations, keyword Lichtenberg (${lang})`, variables: { where, orderBy: [{ [`title_${lang}`]: "asc" }], pageSize: 20, pageIndex: 0 } });
  }
  // the keyword search orders by date only, so the German and the English request are the same one
  add({ key: "events", label: "events, keyword Lichtenberg", variables: eventsSearchVariables("de", "Lichtenberg", pin) });
  // the map page as the app sends it: the primary-terms filter is always part of the where
  const unfiltered = { AND: [{ AND: { primaryTerms: { none: { id: { in: [] } } } } }] };
  const byTerm = { AND: [{ OR: [{ terms: { some: { id: { in: [3] } } } }] }] };
  const orderByLang = (lang) => [{ [`title_${lang}`]: "asc" }];
  for (const lang of LANGS) {
    add({ key: "locations", label: `locations, map page (${lang})`, variables: { where: unfiltered, orderBy: orderByLang(lang), pageSize: 20, pageIndex: 0 }, pages: "all" });
    add({ key: "locations", label: `locations, term 3 (${lang})`, variables: { where: byTerm, orderBy: orderByLang(lang), pageSize: 20, pageIndex: 0 } });
  }
  add({ key: "locations", label: "locations, keyword Rathaus (de)", variables: { where: locationsSearchWhere("Rathaus"), orderBy: orderByLang("de"), pageSize: 20, pageIndex: 0 } });
  add({ key: "locationsIds", label: "location ids, map page", variables: { where: unfiltered } });
  add({ key: "locationsIds", label: "location ids, term 3", variables: { where: byTerm } });
  add({ key: "locationsIds", label: "location ids, keyword Rathaus", variables: { where: locationsSearchWhere("Rathaus") } });
  add({ key: "locationsIds", label: "location ids, keyword Lichtenberg", variables: { where: locationsSearchWhere("Lichtenberg") } });

  for (const lang of LANGS) {
    for (const search of ["Location:", "Event:", "Lichtenberg", "zzzz"]) {
      add({ key: "quickSearch", label: `quick search "${search}" (${lang})`, variables: { search, lang, modules: quickSearchModules(lang) } });
    }
  }
  for (const contains of ["Location", "zzzz"]) {
    add({
      key: "locations:embedSearch",
      label: `embed search "${contains}"`,
      variables: { where: { fullText: { contains, mode: "insensitive" } } },
    });
  }
  return out;
}

/** A hash of the record set, stored in recorded/_meta.json, so a changed set is visible. */
export const recordSetHash = (intents = buildIntents()) => sha256(JSON.stringify(intents));

/** Plain `GET /geojson` is recorded too (not a GraphQL operation). */
export const GEOJSON_PATH = "/geojson";
