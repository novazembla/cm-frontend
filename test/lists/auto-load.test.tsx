import { must } from "../support/must";
import type { GqlVariables } from "../map/graphqlStub";
import type { ComponentProps } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listQueryKey } from "~/hooks/useListRestore";
import EventsFilterPage from "~/pages/events/[filter]";
import VeranstaltungenFilterPage from "~/pages/veranstaltungen/[filter]";
import {
  callsOf,
  eventRow,
  resetApolloCache,
  settingsWithTaxonomies,
} from "../map/graphqlStub";
import { renderApp } from "../support/renderApp";
import { holdGraphql, popTo, seedEntry } from "./support";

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
const Events = (props: ComponentProps<typeof EventsFilterPage>) => (
  <EventsFilterPage {...props} />
);

// An observer the test fires: the last one that is still watching with the list's margin is the list's (the links of
// Next.js make their own).
class FakeObserver {
  static all: FakeObserver[] = [];
  static fireAtOnce = false;
  options: IntersectionObserverInit | undefined;
  target: Element | null = null;
  watching = true;
  constructor(
    private callback: (entries: { isIntersecting: boolean }[]) => void,
    options?: IntersectionObserverInit
  ) {
    this.options = options;
    FakeObserver.all.push(this);
  }
  get isList() {
    return this.options?.rootMargin === "0px 0px 400px 0px";
  }
  observe(target: Element) {
    this.target = target;
    if (FakeObserver.fireAtOnce && this.isList) this.fire();
  }
  unobserve() {
    // nothing is kept per target
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    this.watching = false;
  }
  fire(isIntersecting = true) {
    this.callback([{ isIntersecting }]);
  }
  static get current() {
    return FakeObserver.all.filter((o) => o.watching && o.isList).at(-1);
  }
}

const PIN = new Date(2030, 2, 28, 10, 37);
// the look-ahead ends at the local midnight 100 calendar days after the pinned day
const lookAheadEnd = () => {
  const day = new Date(PIN);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + 100);
  return day;
};
const ORDER_DE = [
  { firstEventDate: "asc" },
  { title_de: "asc" },
  { id: "asc" },
];
const QUERY_KEY = listQueryKey({
  where: {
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
  },
  orderBy: ORDER_DE,
});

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
const listCalls = (calls: ReturnType<typeof holdGraphql>["calls"]) =>
  callsOf(calls, "events")
    .filter((c) => must(c.variables.where).AND)
    .map((c) => [c.variables.pageIndex, c.variables.pageSize]);
const count = () => screen.queryAllByRole("article").length;
const render = (locale: "de" | "en" = "de") =>
  renderApp({
    Component: locale === "de" ? Veranstaltungen : Events,
    locale,
    pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
  });
let drain: () => void = () => undefined;
const serve = (...args: Parameters<typeof holdGraphql>) => {
  const served = holdGraphql(...args);
  drain = served.drain;
  return served;
};
const MORE = { name: "Weitere Veranstaltungen anzeigen" };

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: PIN });
  FakeObserver.all = [];
  FakeObserver.fireAtOnce = false;
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
  window.sessionStorage.clear();
  await resetApolloCache();
  window.history.replaceState({ key: "fresh" }, "", "/");
});
afterEach(async () => {
  drain();
  await act(async () => undefined);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the list loads its next page by itself", () => {
  it("one request per intersection, with an explicit page size, and none while one is running", async () => {
    const { calls, held } = serve(
      { events: answer(120) },
      (c) => Number(c.variables.pageIndex) > 0
    );
    await render();
    await waitFor(() => expect(count()).toBe(50));
    await waitFor(() => expect(FakeObserver.current).toBeDefined());

    const observer = FakeObserver.current;
    act(() => observer?.fire());
    act(() => observer?.fire());
    await waitFor(() => expect(held).toHaveLength(1));
    expect(listCalls(calls)).toEqual([
      [0, 50],
      [1, 50],
    ]);

    await act(async () => held[0].release());
    await waitFor(() => expect(count()).toBe(100));
    // the observer is made anew for the longer list and asks for the page after it
    await waitFor(() => expect(FakeObserver.current).not.toBe(observer));
    act(() => FakeObserver.current?.fire());
    await waitFor(() => expect(held).toHaveLength(2));
    expect(listCalls(calls).at(-1)).toEqual([2, 50]);
    await act(async () => held[1].release());
    await waitFor(() => expect(count()).toBe(120));
    // everything is loaded: nothing to watch for
    expect(FakeObserver.current).toBeUndefined();
  });

  it("an intersection that reports the marker as out of range loads nothing", async () => {
    const { calls } = serve({ events: answer(120) });
    await render();
    await waitFor(() => expect(FakeObserver.current).toBeDefined());
    act(() => FakeObserver.current?.fire(false));
    expect(listCalls(calls)).toEqual([[0, 50]]);
  });

  it("stops at 500 items: no observer, and the button loads on", async () => {
    const { calls } = serve({ events: answer(700) });
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 500 });
    popTo("k1");
    await render();
    await waitFor(() => expect(count()).toBe(500));
    await waitFor(() => expect(screen.getByRole("button", MORE)).toBeTruthy());
    expect(FakeObserver.current).toBeUndefined();
    const before = listCalls(calls).length;

    fireEvent.click(screen.getByRole("button", MORE));
    await waitFor(() => expect(count()).toBe(550));
    expect(listCalls(calls)).toHaveLength(before + 1);
    expect(listCalls(calls).at(-1)).toEqual([10, 50]);
  });

  it("an observer that fires at once during a restore sends nothing before the window is placed", async () => {
    FakeObserver.fireAtOnce = true;
    const { calls, held } = serve(
      { events: answer(400) },
      (c) => c.variables.pageSize === 150
    );
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    popTo("k1");
    await render();
    await waitFor(() => expect(held).toHaveLength(1));
    // the first page of the initial request has been drawn behind the hold, and no observer exists yet
    expect(FakeObserver.all.filter((o) => o.isList)).toEqual([]);
    expect(listCalls(calls)).toEqual([[0, 150]]);

    await act(async () => held[0].release());
    // placed: now the list may go on by itself, from the end of what was restored
    await waitFor(() =>
      expect(listCalls(calls).length).toBeGreaterThanOrEqual(2)
    );
    expect(listCalls(calls).slice(0, 2)).toEqual([
      [0, 150],
      [3, 50],
    ]);
    expect(window.scrollTo).toHaveBeenCalled();
  });
});

describe("a load by itself that brings nothing", () => {
  const observers = () => FakeObserver.all.filter((o) => o.isList).length;

  it("a request that fails is not repeated at once; the button shows and loads on demand", async () => {
    const { calls, held } = serve(
      { events: answer(120) },
      (c) => Number(c.variables.pageIndex) > 0
    );
    await render();
    await waitFor(() => expect(FakeObserver.current).toBeDefined());
    act(() => FakeObserver.current?.fire());
    await waitFor(() => expect(held).toHaveLength(1));

    // every observer made from now on reports the marker as near, as it would at the end of a short list
    FakeObserver.fireAtOnce = true;
    const made = observers();
    await act(async () => held[0].fail());
    await waitFor(() => expect(observers()).toBeGreaterThan(made));
    await act(async () => undefined);
    // an observer made after the failure reports the marker at once
    act(() => FakeObserver.current?.fire());
    expect(held).toHaveLength(1);
    expect(listCalls(calls)).toEqual([
      [0, 50],
      [1, 50],
    ]);

    // the button is drawn, not hidden
    const button = screen.getByRole("button", MORE);
    expect(getComputedStyle(button.parentElement as Element).position).not.toBe(
      "absolute"
    );
    fireEvent.click(button);
    await waitFor(() => expect(held).toHaveLength(2));
    await act(async () => held[1].release());
    await waitFor(() => expect(count()).toBe(100));
  });

  it("a request that fails is tried again when the marker leaves the zone and comes back", async () => {
    const { held } = serve(
      { events: answer(120) },
      (c) => Number(c.variables.pageIndex) > 0
    );
    await render();
    await waitFor(() => expect(FakeObserver.current).toBeDefined());
    act(() => FakeObserver.current?.fire());
    await waitFor(() => expect(held).toHaveLength(1));
    const made = observers();
    await act(async () => held[0].fail());
    await waitFor(() => expect(observers()).toBeGreaterThan(made));

    // the new observer reports the marker near: nothing is sent; the visitor scrolls away and back
    act(() => FakeObserver.current?.fire());
    expect(held).toHaveLength(1);
    act(() => FakeObserver.current?.fire(false));
    act(() => FakeObserver.current?.fire());
    await waitFor(() => expect(held).toHaveLength(2));
    await act(async () => held[1].release());
    await waitFor(() => expect(count()).toBe(100));
  });

  it("a page that adds no items is not asked for again at once", async () => {
    const { calls } = serve({
      events: (v: GqlVariables) =>
        Number(v.pageIndex) > 0
          ? {
              events: {
                __typename: "EventList",
                totalCount: 120,
                events: [],
              },
            }
          : answer(120)(v),
    });
    await render();
    await waitFor(() => expect(FakeObserver.current).toBeDefined());
    FakeObserver.fireAtOnce = true;
    const made = observers();
    act(() => FakeObserver.current?.fire());
    await waitFor(() => expect(listCalls(calls)).toHaveLength(2));
    await waitFor(() => expect(observers()).toBeGreaterThan(made));
    await act(async () => undefined);
    // an observer made after the answer reports the marker at once
    act(() => FakeObserver.current?.fire());
    await act(async () => undefined);
    expect(listCalls(calls)).toEqual([
      [0, 50],
      [1, 50],
    ]);
    expect(count()).toBe(50);
    expect(screen.getByRole("button", MORE)).toBeTruthy();
  });
});

describe("the button while the list loads by itself", () => {
  it("is in the accessibility tree with the observer, and with none", async () => {
    serve({ events: answer(120) });
    await render();
    await waitFor(() => expect(FakeObserver.current).toBeDefined());
    expect(screen.getByRole("button", MORE)).toBeTruthy();
  });

  it("is hidden on screen only while the observer works, and shows with the keyboard focus", async () => {
    serve({ events: answer(120) });
    await render();
    await waitFor(() => expect(FakeObserver.current).toBeDefined());
    const wrapper = screen.getByRole("button", MORE).parentElement as Element;
    expect(getComputedStyle(wrapper).position).toBe("absolute");
    expect(getComputedStyle(wrapper).overflow).toBe("hidden");
    // the button takes the focus: the wrapper is drawn as before
    (screen.getByRole("button", MORE) as HTMLElement).focus();
    expect(getComputedStyle(wrapper).position).not.toBe("absolute");
  });
});

describe("the message for screen readers", () => {
  it.each([
    ["de", "100 von 120 angezeigt"],
    ["en", "100 of 120 shown"],
  ] as const)(
    "%s: tells how many items are shown after a page was added",
    async (locale, text) => {
      serve({ events: answer(120) });
      await render(locale);
      await waitFor(() => expect(FakeObserver.current).toBeDefined());
      expect(screen.getByRole("status").textContent).toBe("");
      act(() => FakeObserver.current?.fire());
      await waitFor(() => expect(count()).toBe(100));
      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toBe(text)
      );
    }
  );
});
