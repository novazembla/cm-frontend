import { vi } from "vitest";
import { getApolloClient } from "~/services";
import type {
  EventListItem,
  FrontendSettings,
  ListQueryVars,
  LocationListItem,
  Term,
} from "~/types/api";

export type GqlVariables = ListQueryVars & Record<string, unknown>;
export type GqlCall = { operationName: string; variables: GqlVariables };
export type GqlHandler = (variables: GqlVariables) => unknown;

/**
 * Answers the app's GraphQL requests from inline handlers (by operation name)
 * and records what was sent. The real Apollo client (with its cache policies)
 * stays in use; only `fetch` is replaced.
 */
export function stubGraphql(handlers: Record<string, GqlHandler>): GqlCall[] {
  const calls: GqlCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init: { body: string }) => {
      const body: { operationName?: string; variables: GqlVariables } =
        JSON.parse(init.body);
      calls.push({
        operationName: body.operationName ?? "anonymous",
        variables: body.variables,
      });
      const name = body.operationName ?? "anonymous";
      const handler = handlers[name];
      if (!handler) throw new Error(`no handler for ${name}`);
      return new Response(JSON.stringify({ data: handler(body.variables) }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    })
  );
  return calls;
}

/** The app's Apollo client is a module singleton; every test starts with an empty cache. */
export async function resetApolloCache() {
  await getApolloClient().clearStore();
}

export const callsOf = (calls: GqlCall[], name: string) =>
  calls.filter((c) => c.operationName === name);

const term = (
  id: number,
  taxonomyId: number,
  name: string,
  extra: Partial<Term> = {}
): Term => ({
  id,
  hasReducedVisibility: false,
  iconKey: null,
  name: { de: `${name} de`, en: `${name} en` },
  slug: { de: `t${id}`, en: `t${id}` },
  color: null,
  taxonomyId,
  colorDark: null,
  _count: { locations: 3, events: 2 },
  ...extra,
});

/** Taxonomy ids: 1 institution, 2 organisation, 3 audience, 4 accessibility, 5 event type. */
export const settingsWithTaxonomies: FrontendSettings = {
  centerOfGravity: null,
  mapJsonUrl: null,
  taxMapping: {
    typeOfInstitution: 1,
    typeOfOrganisation: 2,
    targetAudience: 3,
    accessibility: 4,
    eventType: 5,
  },
  suggestionsIntro: null,
  suggestionsIntroEvent: null,
  quickSearchInfo: null,
  suggestionsMetaDesc: null,
  suggestionsTandCInfo: null,
  defaultMetaDesc: null,
  eventPlaceTermId: null,
  taxonomies: [
    {
      id: 1,
      name: { de: "Einrichtung", en: "Institution" },
      slug: { de: "toi", en: "toi" },
      terms: [
        term(10, 1, "Museum", { hasReducedVisibility: false }),
        term(11, 1, "Galerie"),
        term(12, 1, "Versteckt", { hasReducedVisibility: true }),
      ],
    },
    {
      id: 2,
      name: { de: "Organisation", en: "Organisation" },
      slug: { de: "too", en: "too" },
      terms: [term(20, 2, "Verein")],
    },
    {
      id: 3,
      name: { de: "Zielgruppe", en: "Audience" },
      slug: { de: "ta", en: "ta" },
      terms: [term(30, 3, "Kinder")],
    },
    {
      id: 4,
      name: { de: "Barrierefreiheit", en: "Accessibility" },
      slug: { de: "tacc", en: "tacc" },
      terms: [term(40, 4, "Rollstuhl"), term(41, 4, "Induktion")],
    },
    {
      id: 5,
      name: { de: "Veranstaltungsart", en: "Event type" },
      slug: { de: "tet", en: "tet" },
      terms: [term(50, 5, "Konzert"), term(51, 5, "Lesung")],
    },
  ],
};

export const locationRow = (
  id: number
): LocationListItem & { __typename: "Location" } => ({
  __typename: "Location",
  id,
  title: { de: `Ort ${id}`, en: `Place ${id}` },
  slug: { de: `ort-${id}`, en: `place-${id}` },
  description: null,
  primaryTerms: [],
  terms: [],
  heroImage: null,
});

export const eventRow = (
  id: number
): EventListItem & { __typename: "Event" } => ({
  __typename: "Event",
  id,
  title: { de: `Veranstaltung ${id}`, en: `Event ${id}` },
  slug: { de: `veranstaltung-${id}`, en: `event-${id}` },
  firstEventDate: "2030-04-01T00:00:00.000Z",
  lastEventDate: "2030-04-01T00:00:00.000Z",
  address: null,
  fullAddress: {},
  terms: [],
  dates: [],
});
