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
  const text = readFileSync(
    join(root, "test/browser/fixtures/clock.ts"),
    "utf8"
  );
  const m = /PINNED_NOW\s*=\s*"([^"]+)"/.exec(text);
  if (!m)
    throw new Error("test/browser/fixtures/clock.ts: PINNED_NOW not found");
  return m[1];
}

/** The nav and footer page slugs of config/index.ts, per language, read from the source text. */
export function readNavPageSlugs(root = FRONTEND_ROOT) {
  const text = readFileSync(join(root, "config/index.ts"), "utf8");
  const slugs = { de: new Set(), en: new Set() };
  for (const m of text.matchAll(/(de|en):\s*"\/(?:seite|page)\/([^"/]+)"/g))
    slugs[m[1]].add(m[2]);
  return { de: [...slugs.de], en: [...slugs.en] };
}

const EVENT_LOOK_AHEAD_DAYS = 100; // config/index.ts › eventLookAheadDays

const berlinHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Berlin",
  hour: "2-digit",
  hourCycle: "h23",
});

/**
 * The Berlin midnight `days` calendar days after the pin's day, as the page counts them (calendar days, not 24-hour
 * steps, so a window across a clock change still ends at a midnight). Independent of the process time zone.
 */
export function berlinMidnightAfter(pin, days) {
  const [y, m, d] = pin.slice(0, 10).split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  for (const offset of ["+01:00", "+02:00"]) {
    const at = new Date(`${day}T00:00:00${offset}`);
    if (berlinHour.format(at) === "00") return at;
  }
  throw new Error(`no Berlin midnight on ${day}`);
}

/** The `orderBy` of the event list: first date, title, then the unique id (as `eventsOrderBy` in components/modules/events.tsx). */
export const eventsOrderBy = (lang) => [
  { firstEventDate: "asc" },
  { [`title_${lang}`]: "asc" },
  { id: "asc" },
];

/** The `orderBy` of the location list: title, then the unique id (as `locationsOrderBy` in components/modules/locationsShared.ts). */
export const locationsOrderBy = (lang) => [
  { [`title_${lang}`]: "asc" },
  { id: "asc" },
];

/** `events` variables of ModuleComponentEvents on first load, on the pinned day. */
export function eventsVariables(lang, pageIndex, pin) {
  return {
    where: {
      dates: {
        some: {
          date: {
            lt: berlinMidnightAfter(pin, EVENT_LOOK_AHEAD_DAYS).toISOString(),
          },
        },
      },
    },
    orderBy: eventsOrderBy(lang),
    pageSize: 50,
    pageIndex,
  };
}

/** `locations` variables of ModuleComponentLocations on first load. */
export const locationsVariables = (lang, pageIndex) => ({
  where: {},
  orderBy: locationsOrderBy(lang),
  pageSize: 20,
  pageIndex,
});

/** `locations` and `locationsIds` variables after the quick-search hand-off `/map/s=<term>` (the keyword filter, no terms picked). */
export const locationsSearchWhere = (term) => ({
  AND: [
    { fullText: { contains: term, mode: "insensitive" } },
    { AND: { primaryTerms: { none: { id: { in: [] } } } } },
  ],
});

/**
 * `events` variables of the refetch the page sends when the filter or the look-ahead settles: the filter clauses in
 * the order the page pushes them (terms, date range, keyword), then the look-ahead clause, ordered as the first load
 * of the page in that language (the title in the order is the page language's).
 */
export function eventsRefetchVariables(lang, pin, ...clauses) {
  const base = eventsVariables(lang, 0, pin);
  return {
    where: { AND: [...clauses, base.where] },
    orderBy: base.orderBy,
    pageSize: base.pageSize,
    pageIndex: 0,
  };
}

/** `events` variables after the quick-search hand-off `/veranstaltungen/s=<term>`: the keyword and the look-ahead window. */
export const eventsSearchVariables = (lang, term, pin) =>
  eventsRefetchVariables(lang, pin, {
    fullText: { contains: term, mode: "insensitive" },
  });

/** The date clause of the events filter for the days `from` (included) to `to` (excluded), counted from today's local midnight. */
export function eventsDayWindow(pin, from, to) {
  const at = (days) => berlinMidnightAfter(pin, days).toISOString();
  return {
    dates: {
      some: { AND: [{ date: { gte: at(from) } }, { date: { lt: at(to) } }] },
    },
  };
}

/** The `where` clause of one or more terms, as the location and event filters send it. */
export const termsIn = (ids) => ({ terms: { some: { id: { in: ids } } } });

/** The clause the map page adds when no type of institution is picked (the settings name no reduced-visibility term). */
export const REDUCED_VISIBILITY = {
  AND: { primaryTerms: { none: { id: { in: [] } } } },
};

/** The initial variables of `tours.tsx › initialQueryState`. */
export const toursVariables = () => ({
  where: {},
  orderBy: [{ orderNumber: "asc" }],
  pageSize: 100,
  pageIndex: 0,
});

/** The modules `QuickSearchForm` searches in, per language. */
export const quickSearchModules = (lang) =>
  lang === "de"
    ? ["location", "page", "tour", "event"]
    : ["location", "page", "tour"];

/** The term ids of the seed's taxonomies (the ids the recorded settings list; `taxMapping` names the taxonomies). */
const TERMS = {
  typeOfInstitution: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  targetAudience: [13, 14, 15, 16, 17],
  typeOfOrganisation: [18, 19, 20],
  accessibility: [44, 45, 46, 47, 48, 49, 50, 51, 52],
  eventType: [
    21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39,
    40, 41, 42, 43,
  ],
};

const titles = (kind, list) =>
  list.map((t) =>
    typeof t === "string" ? { kind, title: t } : { kind, ...t }
  );

/** The seed puts "AAA " before the title of every feature location (so they lead the A-Z list); records stay named without it. */
const SEED_LOCATION_PREFIX = "AAA ";
const seedLocationTitles = (list) =>
  titles("location", list).map((rec) =>
    rec.title && !rec.expectNotFound
      ? {
          ...rec,
          label: rec.label ?? rec.title,
          title: SEED_LOCATION_PREFIX + rec.title,
        }
      : rec
  );

const LOCATIONS = seedLocationTitles([
  "Location: complete",
  "Location: minimal",
  "Location: DE only",
  "Location: EN only",
  "Location: HTML description",
  "Location: many events",
  "Location: many images",
  "Location: image processing failed",
  "Location: no coordinates",
  "Location: next to another",
  "Location: hosts own-place events",
  { title: "Location: Umlaute", prefix: true },
  { title: "Location: long title", prefix: true },
  "Location: visible from next week",
  "Location: visible until yesterday",
  "Location: used by tour stop",
  { locationOfImported: true, label: "venue of an imported berlin.de event" },
  { title: "Location: draft", expectNotFound: true },
]);

const EVENTS = titles("event", [
  "Event: complete",
  "Event: many images",
  "Event: image processing failed",
  "Event: 1 date",
  "Event: 12 dates",
  "Event: today",
  "Event: this weekend",
  "Event: multi-day",
  { title: "Event: past", direct: true },
  "Event: past and upcoming",
  "Event: next year",
  "Event: free",
  "Event: ticket fee",
  "Event: price range text",
  "Event: ends at midnight",
  "Event: organiser",
  "Event: no location (address only)",
  "Event: 3 locations",
  "Event: own place, host 1",
  "Event: own place, host 2",
  "Event: own place, host 3",
  "Event: own place, no venue",
  "Event: own place and venue",
  "Event: accessibility from venue",
  "Event: DE only",
  "Event: EN only",
  "Event: HTML description",
  { title: "Event: long title", prefix: true },
  "Event: homepage highlight",
  "Event: imported from berlin.de",
  { csvImported: true, label: "event imported from a CSV file" },
  { title: "Event: draft", expectNotFound: true },
]);

const TOURS = titles("tour", [
  "Tour: complete",
  "Tour: no stops",
  "Tour: 3 stops",
  "Tour: 12 stops",
  "Tour: stops share a location",
  "Tour: long path",
  "Tour: DE only",
  { title: "Tour: draft", expectNotFound: true },
]);

const PAGES = titles("page", [
  "Page: published",
  "Page: HTML content",
  "Page: DE only",
  { title: "Page: long", prefix: true },
]);

const label = (e) => e.label ?? e.title ?? "record";

const NOT_FOUND = "does-not-exist";

/**
 * The record set as intents. An intent is `{ key, label, variables }`, or `{ key, label, by, lang }` while the
 * slug is still unknown (the discovery step resolves `by` to `variables: { slug }`).
 * Offline: nothing here needs the API.
 */
export function buildIntents({
  pin = readPin(),
  nav = readNavPageSlugs(),
} = {}) {
  const out = [];
  const add = (intent) => out.push(intent);

  add({ key: "frontendSettings", label: "settings", variables: {} });
  add({ key: "homepage+frontendSettings", label: "homepage", variables: {} });

  const bySlug = (key, records) => {
    for (const rec of records)
      for (const lang of LANGS)
        add({ key, label: `${label(rec)} (${lang})`, by: rec, lang });
    add({ key, label: `${NOT_FOUND}`, variables: { slug: NOT_FOUND } });
  };
  bySlug("frontendSettings+location", LOCATIONS);
  // an imported venue with the same slug in both languages: one request serves both
  add({
    key: "frontendSettings+location",
    label: "Kulturhaus Karlshorst (venue of an own-place event)",
    by: { kind: "location", title: "Kulturhaus Karlshorst" },
    lang: "de",
  });
  for (const suffix of ["a-de", "a-en", "b-de", "b-en"]) {
    add({
      key: "frontendSettings+location",
      label: `same address ${suffix}`,
      variables: { slug: `location-same-address-${suffix}` },
    });
  }
  bySlug("frontendSettings+event", EVENTS);
  bySlug("frontendSettings+tour", TOURS);

  // pages: every nav and footer slug (recorded even when the seed has no such page), then the seed's own pages
  for (const lang of LANGS) {
    for (const slug of nav[lang])
      add({
        key: "frontendSettings+page",
        label: `nav ${slug} (${lang})`,
        variables: { slug },
      });
  }
  for (const rec of PAGES)
    for (const lang of LANGS)
      add({
        key: "frontendSettings+page",
        label: `${label(rec)} (${lang})`,
        by: rec,
        lang,
      });
  add({
    key: "frontendSettings+page",
    label: "mission statement page",
    by: { kind: "page", missionStatement: true },
    lang: "de",
  });
  add({
    key: "frontendSettings+page",
    label: NOT_FOUND,
    variables: { slug: NOT_FOUND },
  });

  add({
    key: "tours",
    label: "tours, first load",
    variables: toursVariables(),
  });

  for (const lang of LANGS) {
    add({
      key: "events",
      label: `events, first load (${lang})`,
      variables: eventsVariables(lang, 0, pin),
      pages: "all",
    });
    add({
      key: "locations",
      label: `locations, first load (${lang})`,
      variables: locationsVariables(lang, 0),
      pages: "all",
    });
  }
  add({
    key: "locationsIds",
    label: "all location ids",
    variables: { where: {} },
  });

  // the quick-search hand-offs /map/s=Lichtenberg and /events/s=Lichtenberg (variables as the app sends them)
  for (const lang of LANGS) {
    const where = locationsSearchWhere("Lichtenberg");
    add({
      key: "locations",
      label: `locations, keyword Lichtenberg (${lang})`,
      variables: {
        where,
        orderBy: locationsOrderBy(lang),
        pageSize: 20,
        pageIndex: 0,
      },
    });
  }
  // the keyword search orders by the page language's title, so each language sends its own request
  for (const lang of LANGS) {
    add({
      key: "events",
      label:
        lang === "de"
          ? "events, keyword Lichtenberg"
          : `events, keyword Lichtenberg (${lang})`,
      variables: eventsSearchVariables(lang, "Lichtenberg", pin),
    });
  }
  // the map page as the app sends it: the primary-terms filter is always part of the where
  const unfiltered = {
    AND: [{ AND: { primaryTerms: { none: { id: { in: [] } } } } }],
  };
  const orderByLang = locationsOrderBy;
  const listOf = (where, lang) => ({
    where,
    orderBy: orderByLang(lang),
    pageSize: 20,
    pageIndex: 0,
  });
  for (const lang of LANGS) {
    add({
      key: "locations",
      label: `locations, map page (${lang})`,
      variables: listOf(unfiltered, lang),
      pages: "all",
    });
  }

  // each taxonomy filter term on its own (the map's `where`: the term group, plus the reduced-visibility clause
  // unless a type of institution is picked); the list in German, and in English for the first term of each taxonomy
  const single = (id, isInstitution) => ({
    AND: [
      { OR: [termsIn([id])] },
      ...(isInstitution ? [] : [REDUCED_VISIBILITY]),
    ],
  });
  const englishToo = new Set([1, 3, 12, 13, 18, 44]);
  for (const [name, ids] of Object.entries(TERMS)) {
    if (name === "eventType") continue;
    for (const id of ids) {
      const where = single(id, name === "typeOfInstitution");
      add({
        key: "locations",
        label: `locations, ${name} term ${id} (de)`,
        variables: listOf(where, "de"),
      });
      if (englishToo.has(id))
        add({
          key: "locations",
          label: `locations, ${name} term ${id} (en)`,
          variables: listOf(where, "en"),
        });
      add({
        key: "locationsIds",
        label: `location ids, ${name} term ${id}`,
        variables: { where },
      });
    }
  }
  // "load more" on a filtered list: page 2 (pageIndex 1) of the institution type with the most locations
  add({
    key: "locations",
    label: "locations, typeOfInstitution term 6 (de) page 1",
    variables: { ...listOf(single(6, true), "de"), pageIndex: 1 },
  });
  // the restore after back: the pages loaded before come again in one request (pageIndex 0, a multiple of the page size);
  // the sizes 80 and 100 cover a page the scroll loaded before the click
  for (const lang of LANGS) {
    for (const size of [60, 80, 100])
      add({
        key: "locations",
        label: `locations, map page, restore of ${size / 20} pages (${lang})`,
        variables: { ...listOf(unfiltered, lang), pageSize: size },
      });
  }
  add({
    key: "locations",
    label: "locations, typeOfInstitution term 6, restore of 2 pages (de)",
    variables: { ...listOf(single(6, true), "de"), pageSize: 40 },
  });
  // two terms of different taxonomies (an institution type and a target audience): all of them (and=1), any of them (and=0)
  const andOf = { AND: [{ AND: [termsIn([6]), termsIn([13])] }] };
  const orOf = { AND: [{ OR: [termsIn([6, 13])] }] };
  add({
    key: "locations",
    label: "locations, terms 6 and 13 together (de)",
    variables: listOf(andOf, "de"),
  });
  add({
    key: "locationsIds",
    label: "location ids, terms 6 and 13 together",
    variables: { where: andOf },
  });
  add({
    key: "locations",
    label: "locations, terms 6 or 13 (de)",
    variables: listOf(orOf, "de"),
  });
  add({
    key: "locationsIds",
    label: "location ids, terms 6 or 13",
    variables: { where: orOf },
  });
  add({
    key: "locations",
    label: "locations, keyword Rathaus (de)",
    variables: {
      where: locationsSearchWhere("Rathaus"),
      orderBy: orderByLang("de"),
      pageSize: 20,
      pageIndex: 0,
    },
  });
  add({
    key: "locationsIds",
    label: "location ids, map page",
    variables: { where: unfiltered },
  });
  add({
    key: "locationsIds",
    label: "location ids, keyword Rathaus",
    variables: { where: locationsSearchWhere("Rathaus") },
  });
  add({
    key: "locationsIds",
    label: "location ids, keyword Lichtenberg",
    variables: { where: locationsSearchWhere("Lichtenberg") },
  });

  // the embedded map (`/embed/search/<filter>`) asks only for ids, and adds no reduced-visibility clause; `toi=3` sends the
  // same request as the map page's term 3. `ids=1,2` picks locations; an empty `ids=` sends `id: { in: 0 }` (a number, not a list).
  add({
    key: "locationsIds",
    label: "embed, type of organisation 18 (too=18)",
    variables: { where: { AND: [{ OR: [termsIn([18])] }] } },
  });
  add({
    key: "locationsIds",
    label: "embed, ids=1,2",
    variables: { where: { AND: [{ id: { in: [1, 2] } }] } },
  });
  add({
    key: "locationsIds",
    label: "embed, empty ids=",
    variables: { where: { AND: [{ id: { in: 0 } }] } },
  });

  // the event list's refetches: the look-ahead alone, the date ranges (Thursday pin: weekend is Saturday and Sunday) and each
  // event type, in both languages (the title in the order is the page language's). The look-ahead alone differs from the
  // first load (its where is wrapped in AND); the page sends it on load, so "load more" continues it and "all" records the
  // following pages too.
  for (const lang of LANGS) {
    const tag = lang === "de" ? "" : ` (${lang})`;
    add({
      key: "events",
      label: `events, look-ahead only${tag}`,
      variables: eventsRefetchVariables(lang, pin),
      pages: "all",
    });
    add({
      key: "events",
      label: `events, restore of 3 pages${tag}`,
      variables: { ...eventsRefetchVariables(lang, pin), pageSize: 150 },
    });
    for (const [name, from, to] of [
      ["today", 0, 1],
      ["tomorrow", 1, 2],
      ["weekend", 2, 4],
      ["next 7 days", 0, 7],
      ["own date 30 March", 2, 3],
    ]) {
      add({
        key: "events",
        label: `events, ${name}${tag}`,
        variables: eventsRefetchVariables(
          lang,
          pin,
          eventsDayWindow(pin, from, to)
        ),
      });
    }
    for (const id of TERMS.eventType)
      add({
        key: "events",
        label: `events, event type ${id}${tag}`,
        variables: eventsRefetchVariables(lang, pin, termsIn([id])),
      });
  }

  // quick search with titles of the seed's own records
  for (const [search, langs] of [
    ["Stasi", LANGS],
    ["Konzert", ["de"]],
  ]) {
    for (const lang of langs)
      add({
        key: "quickSearch",
        label: `quick search "${search}" (${lang})`,
        variables: { search, lang, modules: quickSearchModules(lang) },
      });
  }

  for (const lang of LANGS) {
    for (const search of ["Location:", "Event:", "Lichtenberg", "zzzz"]) {
      add({
        key: "quickSearch",
        label: `quick search "${search}" (${lang})`,
        variables: { search, lang, modules: quickSearchModules(lang) },
      });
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
export const recordSetHash = (intents = buildIntents()) =>
  sha256(JSON.stringify(intents));

/** Plain `GET /geojson` is recorded too (not a GraphQL operation). */
export const GEOJSON_PATH = "/geojson";
