// The smoke scenario: hand-written, just enough for the harness smoke tests.
// Dates derive from CM_CLOCK_PIN (an ISO string with an explicit offset).
const pin = process.env.CM_CLOCK_PIN;
if (!pin) throw new Error("smoke scenario: CM_CLOCK_PIN is not set");

const pinMatch = /^(\d{4})-(\d{2})-(\d{2})T[\d:.]+([+-]\d{2}:\d{2})$/.exec(pin);
if (!pinMatch)
  throw new Error(`smoke scenario: CM_CLOCK_PIN needs an offset: ${pin}`);
const [, year, month, day, offset] = pinMatch;

/** The pin's calendar day shifted by whole days, as YYYY-MM-DD. */
const dayShifted = (delta) =>
  new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + delta))
    .toISOString()
    .slice(0, 10);

// The two days next to the pin lie on the same side of the DST change, so the pin's offset holds.
const eventDate = (delta) => {
  const d = dayShifted(delta);
  return {
    __typename: "EventDate",
    date: new Date(`${d}T00:00:00${offset}`).toISOString(),
    begin: new Date(`${d}T18:00:00${offset}`).toISOString(),
    end: new Date(`${d}T20:00:00${offset}`).toISOString(),
  };
};

const frontendSettings = {
  __typename: "FrontendSettings",
  centerOfGravity: null,
  mapJsonUrl: null,
  taxMapping: {},
  suggestionsIntro: null,
  suggestionsIntroEvent: null,
  quickSearchInfo: null,
  suggestionsMetaDesc: null,
  suggestionsTandCInfo: null,
  defaultMetaDesc: null,
  taxonomies: [],
};

const dates = [eventDate(-1), eventDate(1)];

const smokeEvent = {
  __typename: "Event",
  id: 1,
  title: { de: "Smoke-Veranstaltung", en: "Smoke event" },
  slug: { de: "smoke-event", en: "smoke-event" },
  address: "Smokestraße 1, Berlin",
  organiser: "Smoke Organiser",
  socialMedia: null,
  isFree: true,
  ticketFee: "",
  description: {
    de: "<p>Beschreibung der Smoke-Veranstaltung.</p>",
    en: "<p>Description of the smoke event.</p>",
  },
  metaDesc: null,
  firstEventDate: dates[0].begin,
  lastEventDate: dates[1].end,
  terms: [],
  locations: [],
  dates,
  heroImage: null,
};

const point = (id, lng, lat, title) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lng, lat] },
  properties: {
    id: `loc-${id}`,
    title: { de: title, en: title },
    slug: { de: `smoke-${id}`, en: `smoke-${id}` },
    color: "#2a6f97",
    primaryTermId: 0,
  },
});

export default {
  graphql: {
    frontendSettings: { frontendSettings },
    "frontendSettings+event": (variables) => ({
      frontendSettings,
      event: variables?.slug === "smoke-event" ? smokeEvent : null,
    }),
    events: {
      events: { __typename: "EventQueryResult", totalCount: 0, events: [] },
    },
    locations: {
      locations: {
        __typename: "LocationQueryResult",
        totalCount: 0,
        locations: [],
      },
    },
    locationsIds: {
      locationIds: { __typename: "LocationIDsQueryResult", ids: [1, 2, 3] },
    },
  },
  geojson: {
    type: "FeatureCollection",
    features: [
      // the first two are a few metres apart and cluster at zoom 13
      point(1, 13.493659, 52.52559, "Smoke A"),
      point(2, 13.49368, 52.52561, "Smoke B"),
      point(3, 13.5, 52.53, "Smoke C"),
    ],
  },
  sitemaps: {},
  suggestionImage: { id: 1, claimKey: "claim-key-1" },
};
