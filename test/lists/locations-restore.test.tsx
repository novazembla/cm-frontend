import { must } from "../support/must";
import type { GqlVariables } from "../map/graphqlStub";
import type { ComponentProps } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listQueryKey } from "~/hooks/useListRestore";
import EmbedSearchPage from "~/pages/embed/create/search";
import KarteFilterPage from "~/pages/karte/[filter]";
import {
  callsOf,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
} from "../map/graphqlStub";
import { renderApp } from "../support/renderApp";
import {
  holdGraphql,
  placeCard,
  popTo,
  seedEntry,
  storedEntry,
} from "./support";

// The map cannot be drawn in jsdom: the map object is a recorder.
const mapCalls = vi.hoisted(() => ({ list: [] as [string, unknown[]][] }));
vi.mock("~/services/CultureMap", () => {
  const rec =
    (name: string) =>
    (...args: unknown[]) => {
      mapCalls.list.push([name, args]);
    };
  return {
    CultureMap: class {
      setView = rec("setView");
      showCurrentView = rec("showCurrentView");
      setCurrentViewData = rec("setCurrentViewData");
      setFilteredViewData = rec("setFilteredViewData");
      fitToCurrentViewBounds = rec("fitToCurrentViewBounds");
      hasEventPins = () => Promise.resolve(false);
      loadEventPinIds = (filter: unknown) => {
        mapCalls.list.push(["loadEventPinIds", [filter]]);
        return Promise.resolve(["evt-9"]);
      };
    },
  };
});

const Karte = (props: ComponentProps<typeof KarteFilterPage>) => (
  <KarteFilterPage {...props} />
);
const Embed = (props: ComponentProps<typeof EmbedSearchPage>) => (
  <EmbedSearchPage {...props} />
);

const ORDER = [{ title_de: "asc" }, { id: "asc" }];
const REDUCED = { AND: { primaryTerms: { none: { id: { in: [12] } } } } };
const UNFILTERED = { AND: [REDUCED] };
const MUSEUM = {
  AND: [{ OR: [{ terms: { some: { id: { in: [10] } } } }] }],
};

const answer = (total: number) => ({
  locations: (v: GqlVariables) => ({
    locations: {
      __typename: "LocationList",
      totalCount: total,
      locations: Array.from(
        {
          length: Math.max(
            0,
            Math.min(
              Number(v.pageSize),
              total - Number(v.pageIndex) * Number(v.pageSize)
            )
          ),
        },
        (_, i) => locationRow(Number(v.pageIndex) * Number(v.pageSize) + i + 1)
      ),
    },
  }),
  locationsIds: () => ({
    locationIds: { __typename: "LocationIds", ids: [1, 2] },
  }),
});

type Calls = ReturnType<typeof holdGraphql>["calls"];
const locationCalls = (calls: Calls) =>
  callsOf(calls, "locations").filter((c) => must(c.variables.where).AND);
const sizes = (calls: Calls) =>
  locationCalls(calls).map((c) => [
    c.variables.pageIndex,
    c.variables.pageSize,
  ]);
const ids = () =>
  document.querySelectorAll("article[data-id]").length === 0
    ? []
    : [...document.querySelectorAll("article[data-id]")].map((a) =>
        Number(a.getAttribute("data-id"))
      );

const render = (filter: string, Component = Karte) =>
  renderApp({
    Component,
    locale: "de",
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
  mapCalls.list.length = 0;
  window.sessionStorage.clear();
  await resetApolloCache();
  window.history.replaceState({ key: "fresh" }, "", "/");
});

describe("going back to the map's location list", () => {
  it("loads the pages again in one request, draws them together, places the clicked card and goes on with the next page", async () => {
    const { calls, held } = holdGraphql(
      answer(130),
      (c) => c.operationName === "locations" && c.variables.pageSize === 60
    );
    seedEntry("k1", {
      list: "locations",
      queryKey: listQueryKey({ where: UNFILTERED, orderBy: ORDER }),
      count: 60,
      anchor: { id: "50", top: 150 },
    });
    popTo("k1");
    await render("");
    await waitFor(() => expect(held).toHaveLength(1));
    expect(ids()).toEqual([]);
    placeCard("50", 650);
    held[0].release();
    await waitFor(() => expect(ids()).toHaveLength(60));
    expect(ids()).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    expect(sizes(calls)).toEqual([[0, 60]]);
    await waitFor(() =>
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 500,
        behavior: "instant",
      })
    );

    fireEvent.click(screen.getByRole("button", { name: "Weitere Orte laden" }));
    await waitFor(() => expect(ids()).toHaveLength(80));
    expect(sizes(calls).at(-1)).toEqual([3, 20]);
    expect(ids()).toEqual(Array.from({ length: 80 }, (_, i) => i + 1));
  });

  it("a filtered map is filtered again: the ids are asked for with the same where, the event pins are loaded and the map is told", async () => {
    const { calls } = holdGraphql(answer(35));
    seedEntry("k1", {
      list: "locations",
      queryKey: listQueryKey({ where: MUSEUM, orderBy: ORDER }),
      count: 35,
    });
    popTo("k1");
    await render("toi=10");
    await waitFor(() => expect(ids()).toHaveLength(35));
    expect(sizes(calls)).toEqual([[0, 40]]);
    await waitFor(() =>
      expect(callsOf(calls, "locationsIds").at(-1)?.variables).toEqual({
        where: MUSEUM,
      })
    );
    await waitFor(() =>
      expect(mapCalls.list).toContainEqual([
        "setFilteredViewData",
        [["loc-1", "loc-2", "evt-9"]],
      ])
    );
    expect(mapCalls.list.map(([name]) => name)).toContain("loadEventPinIds");
  });

  it("a failed request leads to the first page and removes the entry", async () => {
    const { calls, held } = holdGraphql(
      answer(130),
      (c) => c.operationName === "locations" && c.variables.pageSize === 60
    );
    seedEntry("k1", {
      list: "locations",
      queryKey: listQueryKey({ where: UNFILTERED, orderBy: ORDER }),
      count: 60,
    });
    popTo("k1");
    await render("");
    await waitFor(() => expect(held).toHaveLength(1));
    held[0].fail();
    await waitFor(() => expect(ids()).toHaveLength(20));
    expect(sizes(calls).at(-1)).toEqual([0, 20]);
    expect(storedEntry("k1")).toBeNull();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});

describe("a new visit to the map's location list", () => {
  it("starts at the first page when no pop leads to the entry", async () => {
    const { calls } = holdGraphql(answer(130));
    seedEntry("fresh", {
      list: "locations",
      queryKey: listQueryKey({ where: UNFILTERED, orderBy: ORDER }),
      count: 60,
    });
    await render("");
    await waitFor(() => expect(ids()).toHaveLength(20));
    expect(sizes(calls)).toEqual([[0, 20]]);
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(storedEntry("fresh")).toBeNull();
  });
});

describe("the search of the embed code", () => {
  it("never restores, whatever the history holds", async () => {
    const { calls } = holdGraphql(answer(130));
    seedEntry("k1", {
      list: "locations",
      queryKey: listQueryKey({ where: UNFILTERED, orderBy: ORDER }),
      count: 60,
    });
    popTo("k1");
    await render("", Embed);
    await waitFor(() => expect(sizes(calls)).toEqual([[0, 20]]));
    expect(storedEntry("k1")).not.toBeNull();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
