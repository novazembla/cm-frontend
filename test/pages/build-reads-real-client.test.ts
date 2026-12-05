import { afterEach, describe, expect, it, vi } from "vitest";
import * as ort from "~/pages/ort/[slug]";
import * as location from "~/pages/location/[slug]";
import * as veranstaltung from "~/pages/veranstaltung/[slug]";
import * as event from "~/pages/event/[slug]";
import * as seite from "~/pages/seite/[slug]";
import * as page from "~/pages/page/[slug]";
import * as tour from "~/pages/tour/[slug]";
import * as tourStop from "~/pages/tour/[slug]/[stop]";
import { CombinedGraphQLErrors, ServerError } from "@apollo/client/errors";
import { stubWorldFetch } from "./worldFetch";
import { staticAnswer } from "../support/staticAnswer";

// The build-time reads (`getStaticProps` of the detail pages) run here through the real Apollo client
// (its RetryLink, ErrorLink and error classes) against the recorded world; only `fetch` is replaced.
afterEach(() => {
  vi.useRealTimers();
});

type Gsp = (context: never) => Promise<unknown>;
type Route = {
  name: string;
  mod: { getStaticProps?: unknown };
  locale: "de" | "en";
  params: Record<string, string>;
  /** The slug of a recorded draft (the API answers it like an unknown slug), if the world has one. */
  draft?: string;
};

const get = (r: Route) => r.mod.getStaticProps as Gsp;
const ctx = (r: Route, slug: string, extra: Record<string, unknown> = {}) => ({
  locale: r.locale,
  params: { ...r.params, slug },
  ...extra,
});

const ROUTES: Route[] = [
  {
    name: "pages/ort/[slug]",
    mod: ort,
    locale: "de",
    params: {},
    draft: "location-draft-de",
  },
  {
    name: "pages/location/[slug]",
    mod: location,
    locale: "en",
    params: {},
    draft: "location-draft-en",
  },
  {
    name: "pages/veranstaltung/[slug]",
    mod: veranstaltung,
    locale: "de",
    params: {},
    draft: "event-draft-de",
  },
  {
    name: "pages/event/[slug]",
    mod: event,
    locale: "en",
    params: {},
    draft: "event-draft-en",
  },
  {
    name: "pages/tour/[slug] (de)",
    mod: tour,
    locale: "de",
    params: {},
    draft: "tour-draft-de",
  },
  {
    name: "pages/tour/[slug] (en)",
    mod: tour,
    locale: "en",
    params: {},
    draft: "tour-draft-en",
  },
  {
    name: "pages/tour/[slug]/[stop] (de)",
    mod: tourStop,
    locale: "de",
    params: { stop: "1" },
    draft: "tour-draft-de",
  },
  {
    name: "pages/tour/[slug]/[stop] (en)",
    mod: tourStop,
    locale: "en",
    params: { stop: "1" },
    draft: "tour-draft-en",
  },
  // no recorded draft page: the unknown slug only
  { name: "pages/seite/[slug]", mod: seite, locale: "de", params: {} },
  { name: "pages/page/[slug]", mod: page, locale: "en", params: {} },
];

describe("a slug the API does not know, through the real client", () => {
  for (const r of ROUTES) {
    it(`${r.name}: the unknown slug gives notFound and a revalidate of 240 seconds, after one request`, async () => {
      const { calls, unmatched, ready } = stubWorldFetch();
      await ready;
      const result = staticAnswer(
        await get(r)(ctx(r, "does-not-exist") as never)
      );
      expect(result.notFound).toBe(true);
      expect(result.revalidate).toBe(240);
      expect(calls).toHaveLength(1);
      expect(calls[0].variables.slug).toBe("does-not-exist");
      expect(unmatched).toEqual([]);
    });

    if (r.draft)
      it(`${r.name}: the draft slug (${r.draft}) answers like an unknown one`, async () => {
        const { calls, unmatched, ready } = stubWorldFetch();
        await ready;
        const result = staticAnswer(
          await get(r)(ctx(r, r.draft as string) as never)
        );
        expect(result.notFound).toBe(true);
        expect(result.revalidate).toBe(240);
        expect(calls).toHaveLength(1);
        expect(calls[0].variables.slug).toBe(r.draft);
        expect(unmatched).toEqual([]);
      });
  }
});

const REFUSED_TOKEN = {
  data: null,
  errors: [
    {
      message: "Unauthenticated",
      extensions: { code: "UNAUTHENTICATED" },
    },
  ],
};

describe("a preview token the API refuses (UNAUTHENTICATED, no data, HTTP 200)", () => {
  const previewRoutes: [string, Route, string][] = [
    ["location", ROUTES[0], "frontendSettings+location"],
    ["location (en)", ROUTES[1], "frontendSettings+location"],
    ["event", ROUTES[2], "frontendSettings+event"],
    ["event (en)", ROUTES[3], "frontendSettings+event"],
  ];
  for (const [label, r, key] of previewRoutes)
    it(`${label}: getStaticProps rejects, so the page answers 500, after one request`, async () => {
      const { calls, unmatched, ready } = stubWorldFetch({
        [key]: () => REFUSED_TOKEN,
      });
      await ready;
      const error: unknown = await get(r)(
        ctx(r, "anything", {
          preview: true,
          previewData: { accessToken: "revoked-token" },
        }) as never
      ).then(
        () => undefined,
        (e: unknown) => e
      );
      expect(CombinedGraphQLErrors.is(error)).toBe(true);
      if (!CombinedGraphQLErrors.is(error)) return;
      expect(error.message).toBe("Unauthenticated");
      expect(error.errors.map((e) => e.extensions?.code)).toEqual([
        "UNAUTHENTICATED",
      ]);
      expect(calls).toHaveLength(1);
      expect(calls[0].headers.authorization).toBe("Bearer revoked-token");
      expect(unmatched).toEqual([]);
    });
});

describe("a non-2xx answer that carries data and errors", () => {
  const bodyOf = (slug: unknown) => ({
    data: {
      location: { id: "1", slug },
    },
    errors: [{ message: "boom" }],
  });

  it("a 400 rejects and is asked once (not retried), although the data is there", async () => {
    const r = ROUTES[0];
    const { calls, unmatched, ready } = stubWorldFetch({
      "frontendSettings+location": (v) => ({
        status: 400,
        body: bodyOf(v.slug),
      }),
    });
    await ready;
    const error: unknown = await get(r)(
      ctx(r, "location-complete-de") as never
    ).then(
      () => undefined,
      (e: unknown) => e
    );
    expect(ServerError.is(error)).toBe(true);
    if (!ServerError.is(error)) return;
    expect(error.statusCode).toBe(400);
    expect(calls).toHaveLength(1);
    expect(unmatched).toEqual([]);
  });

  it("a 500 rejects after three attempts (fake timers for the retry delays)", async () => {
    vi.useFakeTimers();
    const r = ROUTES[0];
    const { calls, unmatched, ready } = stubWorldFetch({
      "frontendSettings+location": (v) => ({
        status: 500,
        body: bodyOf(v.slug),
      }),
    });
    await ready;
    const outcome = get(r)(ctx(r, "location-complete-de") as never).then(
      () => undefined,
      (e: unknown) => e
    );
    await vi.advanceTimersByTimeAsync(60000);
    const error = await outcome;
    expect(ServerError.is(error)).toBe(true);
    if (!ServerError.is(error)) return;
    expect(error.statusCode).toBe(500);
    expect(calls).toHaveLength(3);
    expect(unmatched).toEqual([]);
  });
});
