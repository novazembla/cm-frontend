/**
 * What the dev seed of the monorepo holds and the specs name (packages/api/src/db/seed/dev/README.md): feature records
 * with fixed titles and slugs. No ids, counts or dates: the data is the same every day, its dates move with the run day.
 */
export type Lang = "de" | "en";

export const PREFIX: Record<Lang, string> = { de: "", en: "/en" };

export const SEED = {
  location: {
    complete: {
      title: {
        de: "AAA Location: complete (DE)",
        en: "AAA Location: complete (EN)",
      },
      path: {
        de: "/ort/location-complete-de",
        en: "/en/location/location-complete-en",
      },
    },
    /** A draft: public only through preview. */
    draft: {
      title: {
        de: "AAA Location: draft (DE)",
        en: "AAA Location: draft (EN)",
      },
      path: {
        de: "/ort/location-draft-de",
        en: "/en/location/location-draft-en",
      },
    },
  },
  event: {
    /** The seed's event of the run day. */
    today: {
      title: { de: "Event: today (DE)", en: "Event: today (EN)" },
      path: {
        de: "/veranstaltung/event-today-de",
        en: "/en/event/event-today-en",
      },
    },
  },
  tour: {
    complete: {
      title: { de: "Tour: complete (DE)", en: "Tour: complete (EN)" },
      path: { de: "/tour/tour-complete-de", en: "/en/tour/tour-complete-en" },
      stopPrefix: { de: "Tourstop", en: "Tour stop" },
      /** Its first stop: a filler location with a point of its own, not a feature location. */
      firstStop: {
        title: {
          de: "Erlöserkirche Lichtenberg",
          en: "Church of the Redeemer, Lichtenberg",
        },
      },
    },
  },
  page: {
    published: {
      title: { de: "Page: published (DE)", en: "Page: published (EN)" },
      path: {
        de: "/seite/page-published-de",
        en: "/en/page/page-published-en",
      },
      /** The sentence of its body. */
      text: {
        de: "Diese Seite zeigt: published.",
        en: "This page shows: published.",
      },
    },
  },
} as const;
