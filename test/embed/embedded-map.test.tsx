import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import SearchFilter from "~/pages/embed/search/[filter]";
import SearchIndex from "~/pages/embed/search/index";
import { world } from "../fixtures/world";
import {
  callsOf,
  resetApolloCache,
  stubGraphql,
  type GqlCall,
} from "../map/graphqlStub";
import { callsTo, mapCalls } from "../pages/mapRecorder";

// The recorder, with an answer for the event pins: the feed's ids are what `feed.ids` holds.
const feed = vi.hoisted(() => ({ ids: [] as string[] }));
vi.mock("~/services/CultureMap", async () => {
  const { cultureMapModule, mapCalls: recorded } = await import(
    "../pages/mapRecorder"
  );
  const Recorder = cultureMapModule.CultureMap;
  return {
    CultureMap: class {
      constructor() {
        const recorder = new Recorder();
        return new Proxy(recorder, {
          get: (target, prop) =>
            prop === "loadEventPinIds"
              ? (...args: unknown[]) => {
                  recorded.push(["loadEventPinIds", args]);
                  return Promise.resolve(feed.ids);
                }
              : Reflect.get(target, prop),
        });
      }
    },
  };
});

// The embedded map without its layout: what its filter segment asks the API for, and what it tells the map.
const Filter = (props: ComponentProps<typeof SearchFilter>) => (
  <SearchFilter {...props} />
);
// the route takes no props; the test still hands it the filter segment the router would give
const Index = (_props: Partial<ComponentProps<typeof SearchFilter>>) => (
  <SearchIndex />
);

let calls: GqlCall[];

const render = (filter: string) =>
  renderApp({
    Component: Filter,
    locale: "de",
    pageProps: { frontendSettings: world.settings, filter },
    router: createTestRouter("de", { asPath: `/embed/search/${filter}` }),
  });

/** The `where` sent for the id lookup, once the page has asked. */
const askedWhere = async () => {
  await waitFor(() =>
    expect(callsOf(calls, "locationsIds").length).toBeGreaterThan(0)
  );
  return callsOf(calls, "locationsIds")[0].variables.where;
};
const termsIn = (ids: number[]) => ({ terms: { some: { id: { in: ids } } } });
const fullText = (s: string) => ({
  fullText: { contains: s, mode: "insensitive" },
});

beforeEach(async () => {
  mapCalls.length = 0;
  feed.ids = [];
  await resetApolloCache();
  calls = stubGraphql({
    locationsIds: () => ({
      locationIds: { __typename: "LocationIds", ids: [3, 5] },
    }),
  });
});

describe("embedded map: the filter segment", () => {
  it("no filter shows every location and asks the API for nothing", async () => {
    await render("");
    await waitFor(() => expect(callsTo("renderCurrentView").length).toBe(1));
    expect(callsOf(calls, "locationsIds")).toHaveLength(0);
    expect(callsTo("setView")).toEqual([["clustered"]]);
    expect(callsTo("setCurrentViewData")).toEqual([[undefined, true]]);
  });

  it("the page without any filter segment behaves the same", async () => {
    await renderApp({
      Component: Index,
      locale: "de",
      pageProps: { frontendSettings: world.settings, filter: "" },
    });
    await waitFor(() => expect(callsTo("renderCurrentView").length).toBe(1));
    expect(callsOf(calls, "locationsIds")).toHaveLength(0);
  });

  it("cluster=0 draws the unclustered view", async () => {
    await render("cluster=0");
    await waitFor(() => expect(callsTo("setView")).toEqual([["unclustered"]]));
  });

  it("a keyword of three characters asks for a full-text match", async () => {
    await render("s=kunst");
    expect(await askedWhere()).toEqual({ AND: [fullText("kunst")] });
  });

  it("a hand-written keyword with blanks around it is trimmed before the match and the length check", async () => {
    await render("s=%20%20kunst%20%20");
    expect(await askedWhere()).toEqual({ AND: [fullText("kunst")] });
  });

  it("a keyword that is only two characters between blanks is ignored", async () => {
    await render("s=%20ku%20");
    await waitFor(() => expect(callsTo("renderCurrentView").length).toBe(1));
    expect(callsOf(calls, "locationsIds")).toHaveLength(0);
  });

  it("a keyword of two characters is ignored", async () => {
    await render("s=ku");
    await waitFor(() => expect(callsTo("renderCurrentView").length).toBe(1));
    expect(callsOf(calls, "locationsIds")).toHaveLength(0);
  });

  it("terms of the three taxonomies match any of them by default", async () => {
    await render("toi=1,2&too=17&ta=12");
    expect(await askedWhere()).toEqual({
      AND: [{ OR: [termsIn([1, 2, 17, 12])] }],
    });
  });

  it("and=1 asks for every term, one condition each", async () => {
    await render("toi=1,2&ta=12&and=1");
    expect(await askedWhere()).toEqual({
      AND: [{ AND: [termsIn([1]), termsIn([2]), termsIn([12])] }],
    });
  });

  it("ids list the locations to show", async () => {
    await render("ids=3,5");
    expect(await askedWhere()).toEqual({ AND: [{ id: { in: [3, 5] } }] });
  });

  it("the ids the API returns are what the map shows, fitted to their bounds", async () => {
    await render("ids=3,5");
    await waitFor(() => expect(callsTo("setFilteredViewData").length).toBe(1));
    expect(callsTo("setFilteredViewData")[0]).toEqual([["loc-3", "loc-5"]]);
    expect(callsTo("fitToCurrentViewBounds").length).toBeGreaterThan(0);
  });

  it("an answer without ids shows an empty map", async () => {
    calls = stubGraphql({
      locationsIds: () => ({
        locationIds: { __typename: "LocationIds", ids: [] },
      }),
    });
    await render("s=zzzzzz");
    await waitFor(() => expect(callsTo("setFilteredViewData")).toEqual([[[]]]));
  });

  it("an empty ids list asks the API for no location: no request, or an id list that is empty", async () => {
    calls = stubGraphql({
      locationsIds: () => ({
        locationIds: { __typename: "LocationIds", ids: [] },
      }),
    });
    await render("ids=");
    const where = await askedWhereOrNone();
    if (where !== null) expect(where).toEqual({ AND: [{ id: { in: [] } }] });
    // either way the map shows no place: not the whole map
    await waitFor(() => expect(callsTo("setFilteredViewData")).toEqual([[[]]]));
    expect(
      callsTo("setCurrentViewData").filter(([data]) => data === undefined)
    ).toEqual([]);
  });

  it("the accessibility filter of the search is applied (tacc)", async () => {
    await render("tacc=43,44");
    const where = JSON.stringify(await askedWhereOrNone());
    expect(where).toContain("43");
  });
});

describe("embedded map: event pins", () => {
  it("a filtered embed adds the event ids of the feed to the locations", async () => {
    feed.ids = ["evt-7"];
    await render("s=kunst&toi=1,2&and=1");
    await waitFor(() =>
      expect(callsTo("setFilteredViewData")).toEqual([
        [["loc-3", "loc-5", "evt-7"]],
      ])
    );
    expect(callsTo("loadEventPinIds")).toEqual([
      [{ s: "kunst", terms: [1, 2], and: true, hideReducedVisibility: false }],
    ]);
  });

  it("hand-picked locations (ids) add no events and the feed is not asked", async () => {
    feed.ids = ["evt-7"];
    await render("ids=3,5");
    await waitFor(() =>
      expect(callsTo("setFilteredViewData")).toEqual([[["loc-3", "loc-5"]]])
    );
    expect(callsTo("loadEventPinIds")).toEqual([]);
  });

  it("an empty ids list stays empty", async () => {
    feed.ids = ["evt-7"];
    await render("ids=");
    await waitFor(() => expect(callsTo("setFilteredViewData")).toEqual([[[]]]));
    expect(callsTo("loadEventPinIds")).toEqual([]);
  });

  it("without a filter the feed is not asked: the base data has the events", async () => {
    await render("");
    await waitFor(() => expect(callsTo("renderCurrentView").length).toBe(1));
    expect(callsTo("loadEventPinIds")).toEqual([]);
  });
});

describe("embedded map: the view after a filter", () => {
  /** Index of the last recorded call to `name` (-1 when none). */
  const lastIndexOf = (name: string) =>
    mapCalls.map(([n]) => n).lastIndexOf(name);

  for (const filter of ["toi=1", "toi=1&cluster=0"]) {
    it(`the filtered places are drawn after the view is chosen, and the map is fitted to them last (${filter})`, async () => {
      await render(filter);
      await waitFor(() =>
        expect(callsTo("fitToCurrentViewBounds").length).toBe(1)
      );
      const names = mapCalls.map(([n]) => n);
      const filtered = lastIndexOf("setFilteredViewData");
      expect(callsTo("setFilteredViewData")).toEqual([[["loc-3", "loc-5"]]]);
      // a later setView or unfiltered data would draw every place again
      expect(lastIndexOf("setView")).toBeGreaterThanOrEqual(0);
      expect(lastIndexOf("setView")).toBeLessThan(filtered);
      expect(names.slice(filtered)).not.toContain("setCurrentViewData");
      expect(lastIndexOf("fitToCurrentViewBounds")).toBeGreaterThan(filtered);
    });
  }
});

async function askedWhereOrNone() {
  await waitFor(() =>
    expect(
      callsTo("renderCurrentView").length +
        callsOf(calls, "locationsIds").length
    ).toBeGreaterThan(0)
  );
  return callsOf(calls, "locationsIds")[0]?.variables.where ?? null;
}
