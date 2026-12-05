import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import type { NextRouter } from "next/router";
import type { ReactNode } from "react";
import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  listQueryKey,
  noteDocumentLoad,
  useListRestore,
  writeListEntry,
  type ListEntry,
} from "~/hooks/useListRestore";
import Router from "next/router";
import { createTestRouter } from "../support/renderApp";
import { placeCard, popTo, seedEntry, storedEntry } from "./support";

const STATE = { where: { AND: [{ a: 1 }] }, orderBy: [{ id: "asc" }] };
const QUERY_KEY = listQueryKey(STATE);

const okay = () => Promise.resolve({});
type Handlers = Record<string, (...args: unknown[]) => void>;

function setup(
  options: Partial<Parameters<typeof useListRestore>[0]> = {},
  handlers: Handlers = {}
) {
  const refetch = vi.fn(okay);
  const fetchMore = vi.fn(okay);
  const router = createTestRouter("de", {
    events: {
      on: (name: string, handler: () => void) => {
        handlers[name] = handler;
      },
      off: () => undefined,
      emit: () => undefined,
    },
  } as Partial<NextRouter>);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RouterContext.Provider value={router}>{children}</RouterContext.Provider>
  );
  const view = renderHook(
    () =>
      useListRestore({
        list: "events",
        pageSize: 50,
        enabled: true,
        count: 0,
        totalCount: 0,
        refetch,
        fetchMore,
        ...options,
      }),
    { wrapper }
  );
  return { ...view, refetch, fetchMore };
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState({ key: "fresh" }, "", "/");
  window.scrollTo = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe("when a list is restored", () => {
  it("after a pop to the key of its entry, it loads the pages again and then places the window", async () => {
    seedEntry("k1", {
      list: "events",
      queryKey: QUERY_KEY,
      count: 150,
      scrollY: 900,
    });
    popTo("k1");
    const { result, refetch } = setup();
    expect(result.current.holding).toBe(true);
    let kind = "";
    await act(async () => {
      kind = await result.current.load(STATE);
    });
    expect(kind).toBe("restored");
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(refetch).toHaveBeenCalledWith({
      ...STATE,
      pageIndex: 0,
      pageSize: 150,
    });
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 900,
      behavior: "instant",
    });
    await vi.waitFor(() => expect(result.current.restoring).toBe(false));
  });

  it("a list of 350 items asks again in two requests, one after the other", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 350 });
    popTo("k1");
    const { result, refetch, fetchMore } = setup();
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith({
      ...STATE,
      pageIndex: 0,
      pageSize: 300,
    });
    expect(fetchMore).toHaveBeenCalledWith({
      variables: { ...STATE, pageIndex: 6, pageSize: 50 },
    });
  });

  it("the entry is used once: the next visit to the same key, a reload of the restored list, starts fresh", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 100 });
    popTo("k1");
    const { result } = setup();
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(storedEntry("k1")).toBeNull();
  });
});

describe("when the document was loaded by back or forward", () => {
  const loadedBy = (type: string) => {
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      { type } as unknown as PerformanceEntry,
    ]);
    noteDocumentLoad();
  };

  it("the first list drawn in it is restored from the entry of the key the document was loaded for", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    window.history.replaceState({ key: "k1" }, "", "/");
    loadedBy("back_forward");
    const { result, refetch } = setup();
    expect(result.current.holding).toBe(true);
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith({
      ...STATE,
      pageIndex: 0,
      pageSize: 150,
    });
  });

  it("a browser that does not say how the document was reached restores too, from the key of the entry", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    window.history.replaceState({ key: "k1" }, "", "/");
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([]);
    noteDocumentLoad();
    const { result } = setup();
    expect(result.current.holding).toBe(true);
  });

  it("a reload does not restore", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    window.history.replaceState({ key: "k1" }, "", "/");
    loadedBy("reload");
    const { result } = setup();
    expect(result.current.holding).toBe(false);
  });

  it("a list drawn after a route change of the document is a new visit", () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    window.history.replaceState({ key: "k1" }, "", "/");
    loadedBy("back_forward");
    Router.events.emit("routeChangeStart", "/elsewhere");
    const { result } = setup();
    expect(result.current.holding).toBe(false);
  });
});

describe("when a list starts at its first page", () => {
  const firstPage = { ...STATE, pageIndex: 0, pageSize: 50 };

  it("without a pop (a reload, a link, a menu): the first page, and the entry of this key is removed", async () => {
    seedEntry("fresh", { list: "events", queryKey: QUERY_KEY, count: 150 });
    const { result, refetch } = setup();
    expect(result.current.holding).toBe(false);
    let kind = "";
    await act(async () => {
      kind = await result.current.load(STATE);
    });
    expect(kind).toBe("fresh");
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(refetch).toHaveBeenCalledWith(firstPage);
    expect(storedEntry("fresh")).toBeNull();
  });

  it("after a pop to another key than the one of the entry (a link to the list from the entry)", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    popTo("k2");
    const { result, refetch } = setup();
    expect(result.current.holding).toBe(false);
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith(firstPage);
  });

  it("the entry of another list is not used", async () => {
    seedEntry("k1", { list: "locations", queryKey: QUERY_KEY, count: 150 });
    popTo("k1");
    const { result, refetch } = setup();
    expect(result.current.holding).toBe(false);
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith(firstPage);
  });

  it("an entry for another query (another filter, another day) is removed and not used", async () => {
    seedEntry("k1", { list: "events", queryKey: "other", count: 150 });
    popTo("k1");
    const { result, refetch } = setup();
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith(firstPage);
    expect(storedEntry("k1")).toBeNull();
  });

  it("an entry that cannot be read is no entry", async () => {
    window.sessionStorage.setItem("cm-list:k1", "{not json");
    popTo("k1");
    const { result, refetch } = setup();
    expect(result.current.holding).toBe(false);
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith(firstPage);
  });

  it("a storage that throws is no storage", async () => {
    popTo("k1");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { result, refetch } = setup();
    expect(result.current.holding).toBe(false);
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith(firstPage);
  });

  it("a list that is not the page's own never restores", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 150 });
    popTo("k1");
    const { result, refetch } = setup({ enabled: false });
    expect(result.current.holding).toBe(false);
    await act(async () => {
      await result.current.load(STATE);
    });
    expect(refetch).toHaveBeenCalledWith(firstPage);
  });

  it("a pop is used once: the next mount at the same key starts fresh", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 100 });
    popTo("k1");
    const first = setup();
    await act(async () => {
      await first.result.current.load(STATE);
    });
    first.unmount();
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 100 });
    const second = setup();
    expect(second.result.current.holding).toBe(false);
  });
});

describe("when a restore fails", () => {
  it("a rejected request leads to the first page and the entry is removed", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 350 });
    popTo("k1");
    const { result, refetch, fetchMore } = setup();
    fetchMore.mockRejectedValueOnce(new Error("down"));
    let kind = "";
    await act(async () => {
      kind = await result.current.load(STATE);
    });
    expect(kind).toBe("fresh");
    expect(refetch).toHaveBeenLastCalledWith({
      ...STATE,
      pageIndex: 0,
      pageSize: 50,
    });
    expect(storedEntry("k1")).toBeNull();
    expect(result.current.restoring).toBe(false);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("an answer that carries an error counts as a failure", async () => {
    seedEntry("k1", { list: "events", queryKey: QUERY_KEY, count: 100 });
    popTo("k1");
    const { result, refetch } = setup();
    refetch.mockResolvedValueOnce({ error: new Error("bad") } as never);
    let kind = "";
    await act(async () => {
      kind = await result.current.load(STATE);
    });
    expect(kind).toBe("fresh");
    expect(refetch).toHaveBeenLastCalledWith({
      ...STATE,
      pageIndex: 0,
      pageSize: 50,
    });
  });
});

describe("what is saved when the visitor leaves", () => {
  function Cards({
    options,
  }: {
    options: { count: number; refetch?: () => Promise<{ error?: unknown }> };
  }) {
    const restore = useListRestore({
      list: "events",
      pageSize: 50,
      enabled: true,
      totalCount: 200,
      fetchMore: vi.fn(okay),
      ...options,
      refetch: options.refetch ?? vi.fn(okay),
    });
    return (
      <div {...restore.listProps}>
        <button type="button" onClick={() => restore.load(STATE)}>
          load
        </button>
        {Array.from({ length: options.count }, (_, n) => n + 1).map((i) => (
          <article key={i} data-id={String(i)}>
            <a href={`/e/${i}`} onClick={(e) => e.preventDefault()}>
              card {i}
            </a>
          </article>
        ))}
      </div>
    );
  }
  const renderCards = (
    count: number,
    handlers: Handlers,
    refetch?: () => Promise<{ error?: unknown }>
  ) =>
    render(
      <RouterContext.Provider
        value={createTestRouter("de", {
          events: {
            on: (name: string, handler: () => void) => {
              handlers[name] = handler;
            },
            off: () => undefined,
            emit: () => undefined,
          },
        } as Partial<NextRouter>)}
      >
        <Cards options={{ count, refetch }} />
      </RouterContext.Provider>
    );

  it("the number of cards, the clicked card with its distance from the top, the scroll position and the query", async () => {
    const handlers: Handlers = {};
    window.history.replaceState({ key: "k7" }, "", "/");
    const { getByText } = renderCards(100, handlers);
    fireEvent.click(getByText("load"));
    placeCard("60", 240);
    fireEvent.click(getByText("card 60"));
    Object.defineProperty(window, "scrollY", {
      value: 5000,
      configurable: true,
    });
    placeCard("60", 180);
    handlers.routeChangeStart();
    expect(storedEntry("k7")).toMatchObject({
      v: 1,
      list: "events",
      queryKey: QUERY_KEY,
      count: 100,
      anchor: { id: "60", top: 180 },
      scrollY: 5000,
    });
  });

  it("the key is the one of the entry the list stood in, also when the history has moved on", () => {
    const handlers: Handlers = {};
    window.history.replaceState({ key: "k7" }, "", "/");
    const { getByText } = renderCards(60, handlers);
    fireEvent.click(getByText("load"));
    // a pop away from the list: the history state already belongs to the target
    window.history.replaceState({ key: "k8" }, "", "/");
    handlers.routeChangeStart();
    expect(storedEntry("k7")).not.toBeNull();
    expect(storedEntry("k8")).toBeNull();
  });

  it("without a clicked card, the scroll position is what is kept", () => {
    const handlers: Handlers = {};
    window.history.replaceState({ key: "k7" }, "", "/");
    const { getByText } = renderCards(60, handlers);
    fireEvent.click(getByText("load"));
    handlers.routeChangeStart();
    expect(storedEntry("k7")).toMatchObject({ anchor: null, count: 60 });
  });

  it("nothing is saved while a restore is still loading, and the entry stays as it was", () => {
    const handlers: Handlers = {};
    seedEntry("k7", {
      list: "events",
      queryKey: QUERY_KEY,
      count: 150,
      scrollY: 700,
    });
    popTo("k7");
    // a request that does not answer: the list holds the pages of the entry, of which only a part is drawn
    const { getByText } = renderCards(
      50,
      handlers,
      () => new Promise(() => undefined)
    );
    fireEvent.click(getByText("load"));
    handlers.routeChangeStart();
    // nothing new is saved: the entry the visitor came back to is the one it was
    expect(storedEntry("k7")).toMatchObject({ count: 150, scrollY: 700 });
  });
});

describe("how many entries are kept", () => {
  it("the oldest are dropped when there are more than 30", () => {
    const entry = (savedAt: number): ListEntry => ({
      v: 1,
      list: "events",
      queryKey: "q",
      count: 50,
      anchor: null,
      scrollY: 0,
      savedAt,
    });
    for (let i = 0; i < 35; i++) writeListEntry(`k${i}`, entry(1000 + i));
    const kept = Object.keys(window.sessionStorage).filter((k) =>
      k.startsWith("cm-list:")
    );
    expect(kept).toHaveLength(30);
    expect(storedEntry("k0")).toBeNull();
    expect(storedEntry("k4")).toBeNull();
    expect(storedEntry("k5")).not.toBeNull();
    expect(storedEntry("k34")).not.toBeNull();
  });
});
