import { must } from "../support/must";
import type { GqlVariables } from "../map/graphqlStub";
import type { ComponentProps } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  callsOf,
  eventRow,
  resetApolloCache,
  settingsWithTaxonomies,
} from "../map/graphqlStub";
import { renderApp } from "../support/renderApp";
import Router from "next/router";
import VeranstaltungenFilterPage from "~/pages/veranstaltungen/[filter]";
import { listQueryKey } from "~/hooks/useListRestore";
import {
  holdGraphql,
  placeCard,
  popTo,
  seedEntry,
  storedEntry,
} from "./support";

vi.mock("~/services/CultureMap", () => ({
  CultureMap: class {
    showCurrentView() {
      // the real calendar re-renders its view; the stand-in has nothing to do
    }
  },
}));

const Veranstaltungen = (
  props: ComponentProps<typeof VeranstaltungenFilterPage>
) => <VeranstaltungenFilterPage {...props} />;

const ORDER_DE = [
  { firstEventDate: "asc" },
  { title_de: "asc" },
  { id: "asc" },
];
// 2030-03-28 is a Thursday, three days before the DST change
const PIN = new Date(2030, 2, 28, 10, 37);
// the look-ahead ends at the local midnight 100 calendar days after the pinned day
const lookAheadEnd = () => {
  const day = new Date(PIN);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + 100);
  return day;
};
const LOOK_AHEAD = {
  AND: [
    {
      dates: {
        some: {
          date: {
            lt: lookAheadEnd(),
          },
        },
      },
    },
  ],
};
const QUERY_KEY = listQueryKey({ where: LOOK_AHEAD, orderBy: ORDER_DE });

const answer = (total: number) => (v: GqlVariables) => ({
  events: {
    __typename: "EventList",
    totalCount: total,
    events: Array.from(
      {
        length: Math.max(
          0,
          Math.min(
            Number(v.pageSize),
            total - Number(v.pageIndex) * Number(v.pageSize)
          )
        ),
      },
      (_, i) => eventRow(Number(v.pageIndex) * Number(v.pageSize) + i + 1)
    ),
  },
});

// the requests for the list's own query: the first one, for the initial variables, has no AND
const listCalls = (calls: ReturnType<typeof holdGraphql>["calls"]) =>
  callsOf(calls, "events").filter((c) => must(c.variables.where).AND);
const sizes = (calls: ReturnType<typeof holdGraphql>["calls"]) =>
  listCalls(calls).map((c) => [c.variables.pageIndex, c.variables.pageSize]);

const render = () =>
  renderApp({
    Component: Veranstaltungen,
    locale: "de",
    pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
  });
const ids = () =>
  screen
    .queryAllByRole("article")
    .map((a) => Number(a.getAttribute("data-id")));

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: PIN });
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
  window.sessionStorage.clear();
  await resetApolloCache();
  window.history.replaceState({ key: "fresh" }, "", "/");
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("going back to the event list", () => {
  it("loads 1000 events again in requests of at most 300, draws none until the last has answered, then draws all in order and places the clicked card", async () => {
    const { calls, held } = holdGraphql(
      { events: answer(1000) },
      (c) => !!must(c.variables.where).AND && Number(c.variables.pageSize) > 50
    );
    seedEntry("k1", {
      list: "events",
      queryKey: QUERY_KEY,
      count: 1000,
      anchor: { id: "500", top: 200 },
      scrollY: 99999,
    });
    popTo("k1");
    await render();

    // the first request of the restore goes out; the page of the initial request stays hidden
    await waitFor(() => expect(held).toHaveLength(1));
    expect(ids()).toEqual([]);
    for (const [index, batch] of [
      [0, 300],
      [1, 300],
      [2, 300],
      [9, 100],
    ].entries()) {
      await waitFor(() => expect(held).toHaveLength(index + 1));
      expect(sizes(calls).at(-1)).toEqual(batch);
      expect(ids()).toEqual([]);
      // the clicked card stands 700 px from the top once it is drawn
      placeCard("500", 700);
      await act(async () => held[index].release());
    }

    await waitFor(() => expect(ids()).toHaveLength(1000), { timeout: 20000 });
    expect(sizes(calls)).toEqual([
      [0, 300],
      [1, 300],
      [2, 300],
      [9, 100],
    ]);
    expect(ids()).toEqual(Array.from({ length: 1000 }, (_, i) => i + 1));
    await waitFor(() =>
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 500,
        behavior: "instant",
      })
    );
  }, 60000);

  it("with 150 events restored out of 220, 'load more' asks for page 3 of 50 and the list goes on without a gap", async () => {
    const { calls } = holdGraphql({ events: answer(220) });
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    popTo("k1");
    await render();
    await waitFor(() => expect(ids()).toHaveLength(150));
    expect(sizes(calls)).toEqual([[0, 150]]);

    fireEvent.click(
      screen.getByRole("button", { name: "Weitere Veranstaltungen anzeigen" })
    );
    await waitFor(() => expect(ids()).toHaveLength(200));
    expect(sizes(calls).at(-1)).toEqual([3, 50]);
    expect(ids()).toEqual(Array.from({ length: 200 }, (_, i) => i + 1));
  });

  it("falls back to the first page, removes the entry and shows no placement when a request fails", async () => {
    const { calls, held } = holdGraphql(
      { events: answer(400) },
      (c) =>
        !!must(c.variables.where).AND &&
        (Number(c.variables.pageSize) > 50 || c.variables.pageIndex === 6)
    );
    seedEntry("k1", {
      list: "events",
      queryKey: QUERY_KEY,
      count: 350,
      anchor: { id: "300", top: 100 },
    });
    popTo("k1");
    await render();
    await waitFor(() => expect(held).toHaveLength(1));
    await act(async () => held[0].release());
    await waitFor(() => expect(held).toHaveLength(2));
    await act(async () => held[1].fail());
    await waitFor(() => expect(ids()).toHaveLength(50));
    expect(sizes(calls).at(-1)).toEqual([0, 50]);
    expect(storedEntry("k1")).toBeNull();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("keeps the entry while the batches load, so going back again during the restore comes to the same entry; the list standing again uses it up", async () => {
    const { held } = holdGraphql(
      { events: answer(1000) },
      (c) => !!must(c.variables.where).AND && Number(c.variables.pageSize) > 50
    );
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 1000 });
    const seeded = storedEntry("k1");
    popTo("k1");
    await render();
    await waitFor(() => expect(held).toHaveLength(1));

    // the visitor leaves again before the list stands: nothing is saved over the entry and it is not gone
    act(() => {
      Router.events.emit("routeChangeStart", "/elsewhere");
    });
    expect(storedEntry("k1")).toEqual(seeded);
    for (const index of [0, 1, 2, 3]) {
      await waitFor(() => expect(held).toHaveLength(index + 1));
      // not even the last batch's answer removes it before the list stands
      expect(storedEntry("k1")).toEqual(seeded);
      await act(async () => held[index].release());
    }
    await waitFor(() => expect(ids()).toHaveLength(1000), { timeout: 20000 });
    expect(storedEntry("k1")).toBeNull();
  }, 60000);

  it("a list that is gone while the batches load sends no further batch and keeps the entry", async () => {
    const { calls, held } = holdGraphql(
      { events: answer(1000) },
      (c) => !!must(c.variables.where).AND && Number(c.variables.pageSize) > 50
    );
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 1000 });
    const seeded = storedEntry("k1");
    popTo("k1");
    const { unmount } = await render();
    await waitFor(() => expect(held).toHaveLength(1));

    unmount();
    await act(async () => held[0].release());
    await act(async () => undefined);
    expect(held).toHaveLength(1);
    expect(sizes(calls).filter(([, size]) => Number(size) > 50)).toEqual([
      [0, 300],
    ]);
    expect(storedEntry("k1")).toEqual(seeded);
  });

  it("a filter change while it loads sends no further request of the restore and shows the first page of the new filter", async () => {
    const { calls, held } = holdGraphql(
      { events: answer(1000) },
      (c) => !!must(c.variables.where).AND && Number(c.variables.pageSize) > 50
    );
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 1000 });
    popTo("k1");
    await render();
    await waitFor(() => expect(held).toHaveLength(1));

    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: "jazz" },
    });
    await waitFor(() =>
      expect(
        callsOf(calls, "events").some((c) =>
          JSON.stringify(c.variables.where).includes("jazz")
        )
      ).toBe(true)
    );
    // the held request of the old query answers late
    await act(async () => held[0].release());
    await waitFor(() => expect(ids()).toHaveLength(50));
    expect(
      listCalls(calls).filter((c) => Number(c.variables.pageSize) > 50)
    ).toHaveLength(1);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});

describe("the window after the list is placed", () => {
  // the window as the hook sets it, and the observers of the page's height the test fires
  let y = 0;
  const resizes: (() => void)[] = [];
  beforeEach(() => {
    y = 0;
    resizes.length = 0;
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      get: () => y,
    });
    window.scrollTo = vi.fn((options: ScrollToOptions) => {
      y = options.top ?? 0;
    }) as unknown as typeof window.scrollTo;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resizes.push(callback);
        }
        observe() {
          // nothing is kept per target
        }
        disconnect() {
          // nothing is kept per target
        }
      }
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    // gives the window its own scroll position back
    Reflect.deleteProperty(window, "scrollY");
  });

  const placed = async () => {
    holdGraphql({ events: answer(220) });
    seedEntry("k1", {
      list: "events",
      queryKey: QUERY_KEY,
      count: 150,
      anchor: { id: "100", top: 200 },
    });
    popTo("k1");
    placeCard("100", 700);
    await render();
    await waitFor(() => expect(window.scrollTo).toHaveBeenCalled());
    const calls = () => vi.mocked(window.scrollTo).mock.calls.length;
    const before = calls();
    return { calls, before };
  };
  const heightChanges = () => {
    for (const callback of resizes) callback();
  };

  it("sets the window again when the page changes its height and the visitor has not moved it", async () => {
    const { calls, before } = await placed();
    // the scroll event of the placement itself reports the place the hook set
    window.dispatchEvent(new Event("scroll"));
    heightChanges();
    expect(calls()).toBeGreaterThan(before);
  });

  it("leaves the window alone after a scroll to another place, as the scrollbar, an autoscroll or the find bar make", async () => {
    const { calls, before } = await placed();
    y += 321;
    window.dispatchEvent(new Event("scroll"));
    heightChanges();
    expect(calls()).toBe(before);
  });
});

describe("a new visit to the event list", () => {
  it("starts at the first page, also when the cache holds a longer list and an entry exists under another key", async () => {
    // a first visit loads 150 events into the cache
    const first = holdGraphql({ events: answer(220) });
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    popTo("k1");
    const view = await render();
    await waitFor(() => expect(ids()).toHaveLength(150));
    view.unmount();
    vi.mocked(window.scrollTo).mockClear();
    expect(sizes(first.calls)).toEqual([[0, 150]]);

    // the list is opened again by a link: no pop to its key
    window.history.replaceState({ key: "k2" }, "", "/");
    const second = holdGraphql({ events: answer(220) });
    await render();
    await waitFor(() => expect(sizes(second.calls)).toEqual([[0, 50]]));
    await waitFor(() => expect(ids()).toHaveLength(50));
    expect(ids()).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
