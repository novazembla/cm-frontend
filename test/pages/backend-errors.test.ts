import { afterEach, describe, expect, it, vi } from "vitest";
import { settingsQuery } from "~/graphql";
import * as ort from "~/pages/ort/[slug]";
import * as location from "~/pages/location/[slug]";
import * as veranstaltung from "~/pages/veranstaltung/[slug]";
import * as event from "~/pages/event/[slug]";
import * as seite from "~/pages/seite/[slug]";
import * as page from "~/pages/page/[slug]";
import * as tour from "~/pages/tour/[slug]";
import * as tourStop from "~/pages/tour/[slug]/[stop]";
import * as embedTour from "~/pages/embed/tour/[slug]";
import * as touren from "~/pages/touren";
import * as tours from "~/pages/tours";
import * as embedCreateTour from "~/pages/embed/create/tour";
import * as home from "~/pages/index";
import * as veranstaltungen from "~/pages/veranstaltungen/index";
import * as veranstaltungenFilter from "~/pages/veranstaltungen/[filter]";
import * as events from "~/pages/events/index";
import * as eventsFilter from "~/pages/events/[filter]";
import * as karte from "~/pages/karte/index";
import * as karteFilter from "~/pages/karte/[filter]";
import * as map from "~/pages/map/index";
import * as mapFilter from "~/pages/map/[filter]";
import * as ortVorschlagen from "~/pages/ort-vorschlagen";
import * as suggestLocation from "~/pages/suggest-a-location";
import * as veranstaltungVorschlagen from "~/pages/veranstaltung-vorschlagen";
import * as embedCreateSearch from "~/pages/embed/create/search";
import * as embedCreateSelect from "~/pages/embed/create/select";
import * as embedSearch from "~/pages/embed/search/index";
import * as embedSearchFilter from "~/pages/embed/search/[filter]";
import * as page404 from "~/pages/404";
import * as page500 from "~/pages/500";
import { getApolloClient, queryForBuild } from "~/services";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { stubFailingClient, type BackendFailure } from "./failingApollo";
import { stubWorldClient } from "./worldApollo";
import { staticAnswer } from "../support/staticAnswer";
import { isRecord } from "~/utils/apiJson";

// While a page renders on the server, the API may answer HTTP 500, answer with GraphQL errors, or not be reachable.
// Next.js answers 500 (and shows pages/500.tsx) when getStaticProps throws; it answers 404 when it returns
// `notFound`; it renders the page with whatever props come back. So the intended behaviour of every
// getStaticProps is: it rejects in each of the three cases. The page tests of the production pass check the
// status and the page for one slug page per type (test/browser/shell/backend-errors.spec.ts).
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Gsp = (context: never) => Promise<unknown>;
type Route = { name: string; get: Gsp; ctx: Record<string, unknown> };

const route = (
  name: string,
  mod: { getStaticProps?: unknown },
  params: Record<string, unknown> = {}
): Route => ({
  name,
  get: mod.getStaticProps as Gsp,
  ctx: { locale: name.startsWith("en:") ? "en" : "de", params },
});

// every route pair of the slug pages, German name and English name
const DETAIL = {
  location: [
    route("pages/ort/[slug]", ort, { slug: "x" }),
    route("en: pages/location/[slug]", location, { slug: "x" }),
  ],
  event: [
    route("pages/veranstaltung/[slug]", veranstaltung, { slug: "x" }),
    route("en: pages/event/[slug]", event, { slug: "x" }),
  ],
  page: [
    route("pages/seite/[slug]", seite, { slug: "x" }),
    route("en: pages/page/[slug]", page, { slug: "x" }),
  ],
  tour: [
    route("pages/tour/[slug]", tour, { slug: "x" }),
    route("pages/touren", touren),
    route("en: pages/tours", tours),
    route("pages/embed/create/tour", embedCreateTour),
    route("pages/tour/[slug]/[stop] (stop 0)", tourStop, {
      slug: "x",
      stop: "0",
    }),
    route("pages/tour/[slug]/[stop] (stop 1)", tourStop, {
      slug: "x",
      stop: "1",
    }),
    route("pages/embed/tour/[slug]", embedTour, { slug: "x" }),
  ],
};

// pages whose getStaticProps reads only the settings (and the homepage)
const SETTINGS_ONLY = {
  homepage: [route("pages/index", home), route("en: pages/index", home)],
  events: [
    route("pages/veranstaltungen/index", veranstaltungen),
    route("pages/veranstaltungen/[filter]", veranstaltungenFilter, {
      filter: "x",
    }),
    route("en: pages/events/index", events),
    route("en: pages/events/[filter]", eventsFilter, { filter: "x" }),
  ],
  map: [
    route("pages/karte/index", karte),
    route("pages/karte/[filter]", karteFilter, { filter: "x" }),
    route("en: pages/map/index", map),
    route("en: pages/map/[filter]", mapFilter, { filter: "x" }),
  ],
  suggestions: [
    route("pages/ort-vorschlagen", ortVorschlagen),
    route("en: pages/suggest-a-location", suggestLocation),
    route("pages/veranstaltung-vorschlagen", veranstaltungVorschlagen),
  ],
  embed: [
    route("pages/embed/create/search", embedCreateSearch),
    route("pages/embed/create/select", embedCreateSelect),
    route("pages/embed/search/index", embedSearch),
    route("pages/embed/search/[filter]", embedSearchFilter, { filter: "x" }),
  ],
  errorPages: [route("pages/404", page404), route("pages/500", page500)],
};

const ALL: Route[] = [
  ...Object.values(DETAIL).flat(),
  ...Object.values(SETTINGS_ONLY).flat(),
];

/** The routes whose getStaticProps does not reject when the API fails in this way. */
async function notRejecting(routes: Route[], failure: BackendFailure) {
  const offenders: string[] = [];
  for (const r of routes) {
    stubFailingClient(failure);
    try {
      const result = await r.get(r.ctx as never);
      offenders.push(
        `${r.name}: ${isRecord(result) && result.notFound ? "notFound (404)" : "props without the API's data"}`
      );
    } catch {
      // rejects: Next.js answers 500
    }
    vi.restoreAllMocks();
  }
  return offenders;
}

describe("the real Apollo client under API failures (what getStaticProps sees)", () => {
  const ask = () => queryForBuild({ query: settingsQuery });

  it("a GraphQL errors answer resolves without data, the errors in `error`: the build read throws it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ data: null, errors: [{ message: "boom" }] }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
      )
    );
    const result = await getApolloClient().query({ query: settingsQuery });
    expect(result.data).toBeFalsy();
    expect(CombinedGraphQLErrors.is(result.error)).toBe(true);
    if (!CombinedGraphQLErrors.is(result.error)) return;
    expect(result.error.errors[0].message).toBe("boom");
    await expect(queryForBuild({ query: settingsQuery })).rejects.toThrow(
      "boom"
    );
  });

  it("an HTTP 500 is retried 3 times, then rejects", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(
      async () =>
        new Response("{}", {
          status: 500,
          headers: { "content-type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);
    const settled = ask().then(
      () => "resolved",
      (e) => e
    );
    await vi.advanceTimersByTimeAsync(120_000);
    const outcome: unknown = await settled;
    expect(outcome).not.toBe("resolved");
    expect(
      (isRecord(outcome) && isRecord(outcome.networkError)
        ? outcome.networkError.statusCode
        : undefined) ?? (isRecord(outcome) ? outcome.statusCode : undefined)
    ).toBe(500);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("an unreachable API is retried 3 times, then rejects", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    vi.stubGlobal("fetch", fetchMock);
    const settled = ask().then(
      () => "resolved",
      (e) => e
    );
    await vi.advanceTimersByTimeAsync(120_000);
    expect(await settled).not.toBe("resolved");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe.each(["http500", "unreachable"] as const)(
  "API failure %s: every getStaticProps rejects, so Next.js answers 500",
  (failure) => {
    it.each(ALL.map((r) => [r.name, r] as const))("%s", async (_name, r) => {
      stubFailingClient(failure);
      await expect(r.get(r.ctx as never)).rejects.toThrow(
        /status code 500|fetch failed/
      );
    });
  }
);

describe("a GraphQL errors answer: the detail routes answer 500, not 404", () => {
  it("FE-1301 a GraphQL error while a location page renders answers 500, not a (cached) 404", async () => {
    expect(await notRejecting(DETAIL.location, "graphql")).toEqual([]);
  });
  it("FE-1302 a GraphQL error while an event page renders answers 500, not a (cached) 404", async () => {
    expect(await notRejecting(DETAIL.event, "graphql")).toEqual([]);
  });
  it("FE-1303 a GraphQL error while a content page renders answers 500, not a (cached) 404", async () => {
    expect(await notRejecting(DETAIL.page, "graphql")).toEqual([]);
  });
  it("FE-1304 a GraphQL error while a tour, a tour stop or the tour list renders answers 500, not a (cached) 404", async () => {
    expect(await notRejecting(DETAIL.tour, "graphql")).toEqual([]);
  });
});

describe("a GraphQL errors answer: pages that need only the settings answer 500, not a page without settings", () => {
  it("FE-1306 a GraphQL error while the homepage renders answers 500, not a page without its data", async () => {
    expect(await notRejecting(SETTINGS_ONLY.homepage, "graphql")).toEqual([]);
  });
  it("FE-1307 a GraphQL error while an event list page renders answers 500, not a page without settings", async () => {
    expect(await notRejecting(SETTINGS_ONLY.events, "graphql")).toEqual([]);
  });
  it("FE-1308 a GraphQL error while a map page renders answers 500, not a page without settings", async () => {
    expect(await notRejecting(SETTINGS_ONLY.map, "graphql")).toEqual([]);
  });
  it("FE-1309 a GraphQL error while a suggestion form page renders answers 500, not a page without settings", async () => {
    expect(await notRejecting(SETTINGS_ONLY.suggestions, "graphql")).toEqual(
      []
    );
  });
  it("FE-1310 a GraphQL error while an embed page renders answers 500, not a page without settings", async () => {
    expect(await notRejecting(SETTINGS_ONLY.embed, "graphql")).toEqual([]);
  });
  it("FE-1311 a GraphQL error while the 404 or 500 page renders fails the render, not a page without settings", async () => {
    expect(await notRejecting(SETTINGS_ONLY.errorPages, "graphql")).toEqual([]);
  });
});

describe("a NOT_FOUND answer is a 404, any other GraphQL error is a 500", () => {
  it.each([
    ["location", route("pages/ort/[slug]", ort, { slug: "does-not-exist" })],
    [
      "event",
      route("pages/veranstaltung/[slug]", veranstaltung, {
        slug: "does-not-exist",
      }),
    ],
    ["page", route("pages/seite/[slug]", seite, { slug: "does-not-exist" })],
    ["tour", route("pages/tour/[slug]", tour, { slug: "does-not-exist" })],
    [
      "tour stop",
      route("pages/tour/[slug]/[stop]", tourStop, {
        slug: "does-not-exist",
        stop: "0",
      }),
    ],
  ])(
    "the recorded answer for an unknown %s is notFound, looked at again after 240 seconds",
    async (_name, r) => {
      stubWorldClient();
      const result = staticAnswer(await r.get(r.ctx as never));
      expect(result.notFound).toBe(true);
      expect(result.revalidate).toBe(240);
    }
  );

  it("an error with another code throws, also next to a NOT_FOUND one", async () => {
    const errors = [
      [{ message: "boom", extensions: { code: "INTERNAL_SERVER_ERROR" } }],
      [
        { message: "Not found", extensions: { code: "NOT_FOUND" } },
        { message: "boom", extensions: { code: "INTERNAL_SERVER_ERROR" } },
      ],
    ];
    for (const list of errors) {
      vi.spyOn(getApolloClient(), "query").mockResolvedValue({
        data: null,
        error: new CombinedGraphQLErrors({ data: null, errors: list }),
      } as never);
      await expect(location_get()).rejects.toThrow("boom");
      vi.restoreAllMocks();
    }
  });
});

const location_get = () =>
  (ort.getStaticProps as Gsp)({ locale: "de", params: { slug: "x" } } as never);
