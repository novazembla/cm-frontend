import Router, { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { planBatches } from "~/utils/listBatches";
import { useIsomorphicLayoutEffect } from "./useIsomorphicLayoutEffect";

// A list that the visitor leaves and comes back to with the browser's back or forward button shows the items it had and
// stands where it stood. What a list needs for that is kept per history entry in the session storage; the entry of the
// history is told apart by the key that Next.js gives it.

export type ListKind = "events" | "locations";
type Anchor = { id: string; top: number };
type Phase = "loading" | "placing" | "idle";
type QueryState = Record<string, unknown>;
type Settled = { error?: unknown } | undefined | null | void;

export type ListEntry = {
  v: 1;
  list: ListKind;
  queryKey: string;
  count: number;
  anchor: Anchor | null;
  scrollY: number;
  savedAt: number;
};

const PREFIX = "cm-list:";
const MAX_ENTRIES = 30;
const SETTLE_MS = 6000;

// ---- the history entry the visitor came back to -------------------------------------------------------------------

// The key of the entry the browser popped to last, and the key the entry had that a document was loaded for by back or
// forward (Next.js gives that document a new key before any list is drawn).
let lastPoppedKey: string | null = null;
let documentBackKey: string | null = null;

const historyKey = (): string | null => {
  try {
    const key = window.history.state?.key;
    return typeof key === "string" ? key : null;
  } catch {
    return null;
  }
};

/** How the document was reached ("reload", "back_forward", "navigate"), when the browser tells. */
const navigationType = (): string | undefined => {
  try {
    const entry = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (entry?.type) return entry.type;
    return undefined;
  } catch {
    return undefined;
  }
};

/**
 * Notes the history entry a document was loaded for when it already had one (the visitor came back with the browser's
 * back or forward button); a list drawn first in that document comes back to that entry. A reload starts afresh.
 */
export function noteDocumentLoad() {
  documentBackKey = navigationType() === "reload" ? null : historyKey();
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    lastPoppedKey = historyKey();
    documentBackKey = null;
  });
  noteDocumentLoad();
  // a later route change means the list is not the page the document was loaded for
  Router.events.on("routeChangeStart", () => {
    documentBackKey = null;
  });
}

/** The key of the history entry the visitor has just come back to, or null for a new visit. */
function backKey(): string | null {
  const key = historyKey();
  if (key && key === lastPoppedKey) return key;
  return documentBackKey;
}

// ---- the session storage -------------------------------------------------------------------------------------------

export function readListEntry(key: string): ListEntry | null {
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (
      entry?.v === 1 &&
      (entry.list === "events" || entry.list === "locations") &&
      typeof entry.queryKey === "string" &&
      Number.isFinite(entry.count) &&
      entry.count > 0 &&
      Number.isFinite(entry.scrollY)
    )
      return entry as ListEntry;
  } catch {
    // an entry that cannot be read is no entry
  }
  return null;
}

const removeEntry = (key: string) => {
  try {
    window.sessionStorage.removeItem(PREFIX + key);
  } catch {
    // the storage is not there: nothing to remove
  }
};

export function writeListEntry(key: string, entry: ListEntry) {
  try {
    const storage = window.sessionStorage;
    storage.setItem(PREFIX + key, JSON.stringify(entry));
    const saved: { name: string; at: number }[] = [];
    for (let i = 0; i < storage.length; i++) {
      const name = storage.key(i);
      if (!name?.startsWith(PREFIX)) continue;
      let at = 0;
      try {
        at = JSON.parse(storage.getItem(name) ?? "{}")?.savedAt ?? 0;
      } catch {
        // a broken entry counts as the oldest
      }
      saved.push({ name, at });
    }
    saved.sort((a, b) => a.at - b.at);
    for (const old of saved.slice(0, Math.max(0, saved.length - MAX_ENTRIES)))
      storage.removeItem(old.name);
  } catch {
    // the storage is full or not there: the list starts at its first page next time
  }
}

/** What the list shows, as one string: a list is restored only to the query it was saved for. */
export const listQueryKey = (state: QueryState): string =>
  JSON.stringify({ where: state.where, orderBy: state.orderBy });

// ---- the hook -------------------------------------------------------------------------------------------------------

const cardOf = (root: HTMLElement | null, id: string): Element | null => {
  if (!root) return null;
  for (const card of root.querySelectorAll("[data-id]"))
    if (card.getAttribute("data-id") === id) return card;
  return null;
};

/** Sets the window as it stood: the clicked card at its old distance from the top, else the old scroll position. */
function placeWindow(entry: ListEntry, root: HTMLElement | null) {
  let top = entry.scrollY;
  const card = entry.anchor ? cardOf(root, entry.anchor.id) : null;
  if (card && entry.anchor)
    top = window.scrollY + card.getBoundingClientRect().top - entry.anchor.top;
  window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
}

export function useListRestore(o: {
  list: ListKind;
  pageSize: number;
  /** False for a list that is not the page's own (the embed search): it never restores or saves. */
  enabled: boolean;
  count: number;
  totalCount: number;
  refetch: (variables: QueryState) => Promise<Settled>;
  fetchMore: (options: { variables: QueryState }) => Promise<Settled>;
}) {
  const router = useRouter();
  const { enabled, list } = o;
  // Whether this mount comes back to an entry that holds this list: the cards stay hidden from the first draw on.
  const [phase, setPhase] = useState<Phase>(() => {
    if (typeof window === "undefined" || !enabled) return "idle";
    const key = backKey();
    return key && readListEntry(key)?.list === list ? "loading" : "idle";
  });
  const phaseRef = useRef<Phase>(phase);
  const go = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  // what the stable callbacks below read
  const latest = useRef(o);
  useIsomorphicLayoutEffect(() => {
    latest.current = o;
  });

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const listElement = useRef<HTMLElement | null>(null);
  const listRef = useCallback((element: HTMLElement | null) => {
    listElement.current = element;
  }, []);

  // the last clicked card, and the key of the history entry the list is in
  const anchor = useRef<Anchor | null>(null);
  const entryKey = useRef<string | null>(null);
  const shownQuery = useRef<string | null>(null);
  // the same as a value, for what the page shows about the query
  const [queryKey, setQueryKey] = useState<string | null>(null);
  const generation = useRef(0);
  const consumed = useRef(false);
  const placing = useRef<ListEntry | null>(null);

  const onClickCapture = useCallback((event: React.MouseEvent) => {
    const card = (event.target as Element | null)?.closest?.("[data-id]");
    const id = card?.getAttribute("data-id");
    if (card && id)
      anchor.current = { id, top: card.getBoundingClientRect().top };
    entryKey.current = historyKey() ?? entryKey.current;
  }, []);

  // `history.state` belongs to the target already when the visitor leaves by back or forward, so the key is read
  // while the list stands
  const { count: shownCount } = o;
  useEffect(() => {
    if (shownCount > 0) entryKey.current = historyKey() ?? entryKey.current;
  }, [shownCount]);

  useEffect(() => {
    if (!enabled) return;
    const save = () => {
      const key = entryKey.current;
      const { count } = latest.current;
      if (phaseRef.current !== "idle" || !key || count <= 0) return;
      if (shownQuery.current === null) return;
      let at = anchor.current;
      if (at) {
        const card = cardOf(listElement.current, at.id);
        if (card) at = { id: at.id, top: card.getBoundingClientRect().top };
      }
      writeListEntry(key, {
        v: 1,
        list,
        queryKey: shownQuery.current,
        count,
        anchor: at,
        scrollY: window.scrollY,
        savedAt: Date.now(),
      });
    };
    router.events.on("routeChangeStart", save);
    return () => router.events.off("routeChangeStart", save);
  }, [enabled, list, router.events]);

  // How long after the window was set it is set again when the page changes its height (late fonts and images move the
  // card), as long as the visitor has not scrolled.
  const settleWatch = useRef<(() => void) | null>(null);
  useEffect(() => () => settleWatch.current?.(), []);

  useIsomorphicLayoutEffect(() => {
    if (phase !== "placing") return;
    const entry = placing.current;
    if (!entry) {
      go("idle");
      return;
    }
    placeWindow(entry, listElement.current);
    settleWatch.current?.();
    let scrolled = false;
    // where the window stands after the last time this code set it: a scroll to any other place is the visitor's
    let setTo = window.scrollY;
    const mark = () => {
      scrolled = true;
      stop();
    };
    const onScroll = () => {
      if (window.scrollY !== setTo) mark();
    };
    const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    for (const name of events)
      window.addEventListener(name, mark, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    const resize =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            if (scrolled || !mounted.current) return;
            placeWindow(entry, listElement.current);
            setTo = window.scrollY;
          });
    resize?.observe(document.body);
    if (listElement.current) resize?.observe(listElement.current);
    const timer = setTimeout(() => stop(), SETTLE_MS);
    function stop() {
      clearTimeout(timer);
      resize?.disconnect();
      for (const name of events) window.removeEventListener(name, mark);
      window.removeEventListener("scroll", onScroll);
      if (settleWatch.current === stop) settleWatch.current = null;
    }
    settleWatch.current = stop;
    // the list may load by itself from the next frame on
    requestAnimationFrame(() => {
      if (mounted.current) go("idle");
    });
  }, [phase, go]);

  const load = useCallback(
    (state: QueryState): Promise<"fresh" | "restored" | "stale"> => {
      const mine = ++generation.current;
      const { refetch, fetchMore, pageSize, list, enabled } = latest.current;
      const queryKey = listQueryKey(state);
      shownQuery.current = queryKey;
      setQueryKey(queryKey);
      const firstPage = () =>
        refetch({ ...state, pageIndex: 0, pageSize }).then(
          () => "fresh" as const
        );

      // the entry is looked at once, when the list is drawn for the first time
      let entry: ListEntry | null = null;
      let key: string | null = null;
      if (enabled && !consumed.current) {
        consumed.current = true;
        key = backKey();
        entry = key ? readListEntry(key) : null;
        if (entry && entry.list !== list) entry = null;
        lastPoppedKey = null;
        documentBackKey = null;
        if (!entry || entry.queryKey !== queryKey) {
          entry = null;
          // a new visit: what an older visit to this entry left is no longer wanted
          for (const stale of new Set([key, historyKey()]))
            if (stale) removeEntry(stale);
        }
      }
      if (!entry || !key) {
        if (phaseRef.current !== "idle") go("idle");
        return firstPage();
      }

      const restoring = entry;
      const restoringKey = key;
      // The entry stays until the list stands again (or the restore has failed or is no longer wanted): a visitor who goes
      // back or forward while the batches are still loading comes to the same entry again. It is used once: going back
      // again, and a reload, start from what the visitor leaves next.
      const batches = planBatches(restoring.count, pageSize);
      if (phaseRef.current !== "loading") go("loading");
      return (async () => {
        try {
          for (const [index, batch] of batches.entries()) {
            const variables = { ...state, ...batch };
            const result =
              index === 0
                ? await refetch(variables)
                : await fetchMore({ variables });
            // a list that is gone sends no further batch and keeps the entry; another query that took over does not
            // want it any more
            if (!mounted.current) return "stale" as const;
            if (generation.current !== mine) {
              removeEntry(restoringKey);
              return "stale" as const;
            }
            if (result?.error) throw result.error;
          }
        } catch {
          if (!mounted.current) return "stale" as const;
          removeEntry(restoringKey);
          if (generation.current !== mine) return "stale" as const;
          go("idle");
          try {
            await firstPage();
          } catch {
            // the list shows its error as it does for any first page
          }
          return "fresh" as const;
        }
        removeEntry(restoringKey);
        placing.current = restoring;
        go("placing");
        return "restored" as const;
      })();
    },
    [go]
  );

  return {
    /** What the list shows (its filter and order), as a string; null before the first load. */
    queryKey,
    /** The items are being loaded again: no cards. */
    holding: phase === "loading",
    /** The list is not at rest yet: it is being loaded again or placed; no button and no loading by itself. */
    restoring: phase !== "idle",
    /** What the element that holds the cards takes, to find the clicked card and to place the window. */
    listProps: { ref: listRef, onClickCapture },
    load,
  };
}
