import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
  type GqlCall,
} from "./graphqlStub";
import KarteFilterPage from "~/pages/karte/[filter]";
import MapFilterPage from "~/pages/map/[filter]";
import { must } from "../support/must";

// The map cannot be drawn in jsdom: the map object is a recorder.
const mapCalls = vi.hoisted(() => ({
  list: [] as [string, unknown[]][],
  // what the fake feed answers with: the ids and, per call, when to answer
  eventIds: [] as string[],
  holdEvents: null as null | ((filter: { s: string }) => Promise<string[]>),
}));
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
      loadEventPinIds = (filter: { s: string }) => {
        mapCalls.list.push(["loadEventPinIds", [filter]]);
        return mapCalls.holdEvents
          ? mapCalls.holdEvents(filter)
          : Promise.resolve(mapCalls.eventIds);
      };
    },
  };
});

// The route pages without their map layout.
const Karte = (props: ComponentProps<typeof KarteFilterPage>) => (
  <KarteFilterPage {...props} />
);
const MapRoute = (props: ComponentProps<typeof MapFilterPage>) => (
  <MapFilterPage {...props} />
);

const REDUCED = { AND: { primaryTerms: { none: { id: { in: [12] } } } } };
const fullText = (s: string) => ({
  fullText: { contains: s, mode: "insensitive" },
});
const termsIn = (ids: number[]) => ({ terms: { some: { id: { in: ids } } } });

let calls: GqlCall[];
const stub = (total = 3) => {
  calls = stubGraphql({
    locations: (v) => ({
      locations: {
        __typename: "LocationList",
        totalCount: total,
        locations: Array.from(
          { length: Math.min(20, total - must(v.pageIndex) * 20) },
          (_, i) => locationRow(must(v.pageIndex) * 20 + i + 1)
        ),
      },
    }),
    locationsIds: () => ({
      locationIds: { __typename: "LocationIds", ids: [1, 2] },
    }),
  });
};
const lastLocations = () => must(callsOf(calls, "locations").at(-1)).variables;

const render = (filter: string, locale: "de" | "en" = "de") =>
  renderApp({
    Component: locale === "de" ? Karte : MapRoute,
    locale,
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  mapCalls.list.length = 0;
  mapCalls.eventIds = [];
  mapCalls.holdEvents = null;
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  vi.spyOn(window.history, "replaceState");
});

describe("location filter: where sent to the API", () => {
  it("without a filter: the first request asks for 20 locations by title, then the reduced-visibility terms are hidden", async () => {
    stub();
    await render("");
    await waitFor(() => expect(callsOf(calls, "locations").length).toBe(2));
    expect(callsOf(calls, "locations")[0].variables).toEqual({
      where: {},
      orderBy: [{ title_de: "asc" }, { id: "asc" }],
      pageSize: 20,
      pageIndex: 0,
    });
    expect(lastLocations()).toEqual({
      where: { AND: [REDUCED] },
      orderBy: [{ title_de: "asc" }, { id: "asc" }],
      pageIndex: 0,
      pageSize: 20,
    });
  });

  it("keyword and institution terms (or): fullText, one OR group, no reduced-visibility clause", async () => {
    stub();
    await render("s=kunst&toi=10,11");
    await waitFor(() =>
      expect(lastLocations().where).toEqual({
        AND: [fullText("kunst"), { OR: [termsIn([10, 11])] }],
      })
    );
  });

  it("terms of every taxonomy are or-ed in one group; an institution term lifts the reduced-visibility clause", async () => {
    stub();
    await render("toi=10&too=20&ta=30&tacc=40");
    await waitFor(() =>
      expect(lastLocations().where).toEqual({
        AND: [{ OR: [termsIn([10, 20, 30, 40])] }],
      })
    );
  });

  it("with 'and': one clause per term, in an AND group", async () => {
    stub();
    await render("and=1&toi=10&too=20&tacc=40,41");
    await waitFor(() =>
      expect(lastLocations().where).toEqual({
        AND: [
          { AND: [termsIn([10]), termsIn([20]), termsIn([40]), termsIn([41])] },
        ],
      })
    );
  });

  it("a keyword of up to two characters is not sent", async () => {
    stub();
    await render("s=ab");
    await waitFor(() => expect(callsOf(calls, "locations").length).toBe(2));
    expect(lastLocations().where).toEqual({ AND: [REDUCED] });
  });

  it("a keyword of three characters is sent", async () => {
    stub();
    await render("s=abc");
    await waitFor(() =>
      expect(lastLocations().where).toEqual({ AND: [fullText("abc"), REDUCED] })
    );
  });

  it("asks for the ids of the filtered locations and hands them to the map as loc-<id>", async () => {
    stub();
    await render("s=kunst");
    await waitFor(() =>
      expect(mapCalls.list).toContainEqual([
        "setFilteredViewData",
        [["loc-1", "loc-2"]],
      ])
    );
    expect(must(callsOf(calls, "locationsIds").at(-1)).variables).toEqual({
      where: { AND: [fullText("kunst"), REDUCED] },
    });
  });

  it("'cluster=0' switches the map to the unclustered view", async () => {
    stub();
    await render("cluster=0");
    await waitFor(() =>
      expect(mapCalls.list).toContainEqual(["setView", ["unclustered"]])
    );
  });

  it("English page: orders by the English title", async () => {
    stub();
    await render("", "en");
    await waitFor(() => expect(callsOf(calls, "locations").length).toBe(2));
    expect(callsOf(calls, "locations")[0].variables.orderBy).toEqual([
      { title_en: "asc" },
      { id: "asc" },
    ]);
  });
});

const lastReplaced = () => {
  const call = must(vi.mocked(window.history.replaceState).mock.calls.at(-1));
  return {
    state: call[0] as { url: string; as: string },
    url: String(call[2]),
  };
};

describe("location filter: the URL follows the filter", () => {
  it("German: the address bar shows the readable form, the route url the encoded one", async () => {
    stub();
    await render("s=kunst&toi=10,11&and=1&cluster=0&tacc=40");
    await waitFor(() =>
      expect(lastReplaced().state.as).toBe(
        "/karte/s=kunst&and=1&cluster=0&toi=10,11&tacc=40"
      )
    );
    expect(lastReplaced().state.url).toBe(
      "/karte/s=kunst&and=1&cluster=0&toi=10%2C11&tacc=40"
    );
    expect(lastReplaced().url).toBe(
      `${window.location.origin}/karte/s=kunst&and=1&cluster=0&toi=10,11&tacc=40`
    );
  });

  it("English: the same under /en/map", async () => {
    stub();
    await render("s=art&ta=30&too=20", "en");
    await waitFor(() =>
      expect(lastReplaced().state.as).toBe("/en/map/s=art&ta=30&too=20")
    );
    expect(lastReplaced().url).toBe(
      `${window.location.origin}/en/map/s=art&ta=30&too=20`
    );
  });

  it("no filter: the plain page address", async () => {
    stub();
    await render("");
    await waitFor(() => expect(callsOf(calls, "locations").length).toBe(2));
    expect(lastReplaced().url).toBe(`${window.location.origin}/karte`);
  });

  it("a keyword with & survives the trip through the address bar", async () => {
    stub();
    await render("");
    await waitFor(() => expect(callsOf(calls, "locations").length).toBe(2));
    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: "a&b" },
    });
    await waitFor(() => expect(lastReplaced().url).toContain("s="));
    // Next.js decodes the path segment once and hands it to the page as `filter`
    const segment = must(new URL(lastReplaced().url).pathname.split("/").pop());
    expect(new URLSearchParams(decodeURIComponent(segment)).get("s")).toBe(
      "a&b"
    );
  });
});

describe("location filter: keyword", () => {
  it("the keyword is sent trimmed, as the address bar shows it", async () => {
    stub();
    await render("");
    await waitFor(() => expect(callsOf(calls, "locations").length).toBe(2));
    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: " kunst " },
    });
    await waitFor(() =>
      expect(must(must(lastLocations().where).AND)[0]).toHaveProperty(
        "fullText"
      )
    );
    expect(must(must(lastLocations().where).AND)[0]).toEqual(fullText("kunst"));
  });
});

describe("location filter: event pins", () => {
  const lastFilterAsked = () =>
    mapCalls.list.filter(([name]) => name === "loadEventPinIds").at(-1)?.[1][0];
  const filteredCalls = () =>
    mapCalls.list.filter(([name]) => name === "setFilteredViewData");

  it("the event ids of the feed follow the location ids, in one list", async () => {
    stub();
    mapCalls.eventIds = ["evt-9"];
    await render("s=kunst");
    await waitFor(() =>
      expect(mapCalls.list).toContainEqual([
        "setFilteredViewData",
        [["loc-1", "loc-2", "evt-9"]],
      ])
    );
  });

  it("the map is asked once, after both answers are in", async () => {
    stub();
    let answer!: (ids: string[]) => void;
    mapCalls.holdEvents = () =>
      new Promise<string[]>((resolve) => (answer = resolve));
    await render("s=kunst");
    await waitFor(() =>
      expect(callsOf(calls, "locationsIds").length).toBeGreaterThan(0)
    );
    await waitFor(() => expect(callsOf(calls, "locations").length).toBe(2));
    expect(filteredCalls()).toEqual([]);
    await act(async () => answer(["evt-9"]));
    await waitFor(() =>
      expect(filteredCalls()).toEqual([
        ["setFilteredViewData", [["loc-1", "loc-2", "evt-9"]]],
      ])
    );
  });

  it("the filter is asked as the list asks: trimmed text, every term of every group, the switch, no reduced-visibility drop with an institution type", async () => {
    stub();
    await render("s=%20kunst%20&toi=10&too=20&ta=30&tacc=40&and=1");
    await waitFor(() =>
      expect(lastFilterAsked()).toEqual({
        s: "kunst",
        terms: [10, 20, 30, 40],
        and: true,
        hideReducedVisibility: false,
      })
    );
  });

  it("without an institution type the reduced-visibility events are to be hidden", async () => {
    stub();
    await render("ta=30");
    await waitFor(() =>
      expect(lastFilterAsked()).toEqual({
        s: "",
        terms: [30],
        and: false,
        hideReducedVisibility: true,
      })
    );
  });

  it("an answer for an older filter is ignored", async () => {
    stub();
    const pending: Record<string, (ids: string[]) => void> = {};
    mapCalls.holdEvents = (filter) =>
      new Promise<string[]>((resolve) => (pending[filter.s] = resolve));
    await render("s=kunst");
    await waitFor(() => expect(pending.kunst).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: "musik" },
    });
    await waitFor(() => expect(pending.musik).toBeTruthy());
    await act(async () => pending.kunst(["evt-old"]));
    expect(filteredCalls()).toEqual([]);
    await act(async () => pending.musik(["evt-new"]));
    await waitFor(() => expect(filteredCalls().length).toBeGreaterThan(0));
    expect(JSON.stringify(filteredCalls())).not.toContain("evt-old");
    expect(filteredCalls().at(-1)).toEqual([
      "setFilteredViewData",
      [["loc-1", "loc-2", "evt-new"]],
    ]);
  });

  it("after a reset the filter has no text and no terms, so the events come from the base data", async () => {
    stub();
    await render("s=kunst&toi=10&and=1");
    const reset = screen.getByRole("button", { name: "Filter zurücksetzen" });
    await waitFor(() =>
      expect((reset as HTMLButtonElement).disabled).toBe(false)
    );
    fireEvent.click(reset);
    await waitFor(() =>
      expect(lastFilterAsked()).toEqual({
        s: "",
        terms: [],
        and: false,
        hideReducedVisibility: true,
      })
    );
  });
});

describe("location filter: reset", () => {
  it("clears keyword, terms and switches, asks for the unfiltered list and shows the plain address", async () => {
    stub();
    await render("s=kunst&toi=10&too=20&ta=30&tacc=40&and=1&cluster=0");
    const reset = screen.getByRole("button", { name: "Filter zurücksetzen" });
    await waitFor(() =>
      expect((reset as HTMLButtonElement).disabled).toBe(false)
    );
    fireEvent.click(reset);
    await waitFor(() =>
      expect(lastLocations().where).toEqual({ AND: [REDUCED] })
    );
    expect(
      (screen.getByPlaceholderText("Stichwort") as HTMLInputElement).value
    ).toBe("");
    // the boxes' own flags follow the state a moment later
    await waitFor(() =>
      expect(
        (
          document.querySelectorAll(
            "input[name=typeOfInstitution]:checked, input[name=typeOfOrganisation]:checked, input[name=targetAudience]:checked, input[name=accessibility]:checked"
          ) as NodeListOf<HTMLInputElement>
        ).length
      ).toBe(0)
    );
    await waitFor(() =>
      expect(lastReplaced().url).toBe(`${window.location.origin}/karte`)
    );
    expect(mapCalls.list).toContainEqual(["setView", ["clustered"]]);
  });
});

describe("location filter: accordion", () => {
  const expanded = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-expanded");

  it("the panels of the filtered fields start open", async () => {
    stub();
    await render("s=kunst&toi=10");
    await waitFor(() => expect(expanded("Nach Stichwort suchen")).toBe("true"));
    expect(expanded("Einrichtungsart")).toBe("true");
    expect(expanded("Angebote für")).toBe("false");
  });

  it("a link with 'and=1' opens the panel with the 'and' switch, not the accessibility panel", async () => {
    stub();
    await render("and=1");
    await waitFor(() => expect(expanded("Weitere Einstellungen")).toBe("true"));
    expect(expanded("Informationen zur Barrierefreiheit")).toBe("false");
  });
});

describe("location list: load more", () => {
  it("asks for the next page and appends it; the button goes when everything is shown", async () => {
    stub(45);
    await render("");
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(20));
    fireEvent.click(screen.getByRole("button", { name: "Weitere Orte laden" }));
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(40));
    expect(lastLocations()).toEqual({
      where: { AND: [REDUCED] },
      orderBy: [{ title_de: "asc" }, { id: "asc" }],
      pageIndex: 1,
      pageSize: 20,
    });
    fireEvent.click(screen.getByRole("button", { name: "Weitere Orte laden" }));
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(45));
    expect(lastLocations().pageIndex).toBe(2);
    expect(
      screen.queryByRole("button", { name: "Weitere Orte laden" })
    ).toBeNull();
    const ids = screen
      .getAllByRole("article")
      .map((a) => a.getAttribute("data-id"));
    expect(ids).toEqual(Array.from({ length: 45 }, (_, i) => String(i + 1)));
  });

  it("English: the button is 'Load more locations'", async () => {
    stub(45);
    await render("", "en");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Load more locations" })
      ).toBeTruthy()
    );
  });

  it("a filter change starts over at page 0 with the new where", async () => {
    stub(45);
    await render("");
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(20));
    fireEvent.click(screen.getByRole("button", { name: "Weitere Orte laden" }));
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(40));
    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: "abc" },
    });
    await waitFor(() =>
      expect(lastLocations()).toEqual({
        where: { AND: [fullText("abc"), REDUCED] },
        orderBy: [{ title_de: "asc" }, { id: "asc" }],
        pageIndex: 0,
        pageSize: 20,
      })
    );
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(20));
  });
});
