import { afterEach, describe, expect, it, vi } from "vitest";
import * as ort from "~/pages/ort/[slug]";
import * as veranstaltung from "~/pages/veranstaltung/[slug]";
import * as seite from "~/pages/seite/[slug]";
import * as tour from "~/pages/tour/[slug]";
import * as touren from "~/pages/touren";
import * as veranstaltungen from "~/pages/veranstaltungen/index";
import * as karteFilter from "~/pages/karte/[filter]";
import * as veranstaltungVorschlagen from "~/pages/veranstaltung-vorschlagen";
import * as embedSearch from "~/pages/embed/search/index";
import * as page500 from "~/pages/500";
import * as page404 from "~/pages/404";
import { stubWorldClient } from "./worldApollo";
import { staticAnswer } from "../support/staticAnswer";

// Every page type hands the translations of the page's language to the app: `_nextI18Next.initialLocale` is the locale
// of the request, and the store carries the texts of that language. A request without a locale gets English. One route
// per page type here; the twins hand over the same way (location, tour and the homepage have their own files).
afterEach(() => vi.restoreAllMocks());

type Gsp = (context: never) => Promise<unknown>;
const ROUTES: [string, Gsp, Record<string, unknown>][] = [
  [
    "location page (ort)",
    ort.getStaticProps as Gsp,
    { slug: "location-complete-de" },
  ],
  [
    "event page (veranstaltung)",
    veranstaltung.getStaticProps as Gsp,
    { slug: "event-today-de" },
  ],
  ["content page (seite)", seite.getStaticProps as Gsp, { slug: "impressum" }],
  ["tour page", tour.getStaticProps as Gsp, { slug: "tour-complete-de" }],
  ["tour list (touren)", touren.getStaticProps as Gsp, {}],
  ["event list (veranstaltungen)", veranstaltungen.getStaticProps as Gsp, {}],
  [
    "map list (karte/[filter])",
    karteFilter.getStaticProps as Gsp,
    { filter: "x" },
  ],
  [
    "suggestion form (veranstaltung-vorschlagen)",
    veranstaltungVorschlagen.getStaticProps as Gsp,
    {},
  ],
  ["embedded map (embed/search)", embedSearch.getStaticProps as Gsp, {}],
  ["not-found page (404)", page404.getStaticProps as Gsp, {}],
  ["error page (500)", page500.getStaticProps as Gsp, {}],
];

describe.each(ROUTES)("getStaticProps of the %s", (_name, get, params) => {
  it.each([
    ["de", "de"],
    ["en", "en"],
    [undefined, "en"],
  ] as const)(
    "for the locale %s it hands over the texts of %s",
    async (locale, expected) => {
      stubWorldClient();
      const result = staticAnswer(await get({ locale, params } as never));

      const i18n = result.props._nextI18Next;
      expect(i18n.initialLocale).toBe(expected);
      expect(Object.keys(i18n.initialI18nStore)).toContain(expected);
      expect(i18n.initialI18nStore[expected].common).toBeTypeOf("object");
      expect(i18n.ns).toContain("common");
    }
  );
});
