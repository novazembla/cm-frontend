import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** The most items a list loads by itself; from there on the visitor asks for more with the button. */
export const AUTO_LOAD_LIMIT = 500;

// How far below the window the marker may still be when the next page is asked for: about two cards, so the request is
// hidden from the visitor without loading a page while the visitor is far from the end.
const MARKER_MARGIN = "400px";

// the support of the browser does not change while the page is open
const noSubscription = () => () => undefined;

/**
 * Loads the next page when the marker, which sits right after the last card, comes near the window. One request at a
 * time: the next one goes out after the list has grown, when the observer is made anew and reports where the marker
 * stands.
 *
 * A load that fails, or that brings no item although the list is not complete, stops the loading by itself: asking
 * again at once would repeat the same request without end. It goes on when the list has changed (more items, another
 * total, another filter) or when the visitor scrolls the marker out of the zone and back in; the button, which stays visible while it
 * is stopped, loads whenever it is pressed.
 */
export function useAutoLoad({
  count,
  totalCount,
  queryKey,
  enabled,
  onLoadMore,
  limit = AUTO_LOAD_LIMIT,
}: {
  count: number;
  totalCount: number;
  /** What the list shows (its filter and order): a pause holds for one query only. */
  queryKey: string | null;
  enabled: boolean;
  onLoadMore: () => Promise<unknown> | undefined | void;
  limit?: number;
}) {
  // Whether the browser can tell when the marker comes near; known on the client only.
  const supported = useSyncExternalStore(
    noSubscription,
    () => typeof IntersectionObserver !== "undefined",
    () => false
  );
  const [marker, setMarker] = useState<HTMLElement | null>(null);
  const inFlight = useRef(false);
  const latest = useRef(onLoadMore);
  useEffect(() => {
    latest.current = onLoadMore;
  });

  // The list as it stood when an automatic load ended without making it longer; it holds for as long as the list is
  // the same.
  const [stalledAt, setStalledAt] = useState<{
    count: number;
    total: number;
    queryKey: string | null;
  } | null>(null);
  const stalled =
    stalledAt !== null &&
    stalledAt.count === count &&
    stalledAt.total === totalCount &&
    stalledAt.queryKey === queryKey;
  const stalledNow = useRef(stalled);
  // the list as rendered last, for a load that ends after the list has already grown
  const shown = useRef({ count, total: totalCount, queryKey });
  useEffect(() => {
    stalledNow.current = stalled;
    shown.current = { count, total: totalCount, queryKey };
  });

  const active = supported && enabled && count < totalCount && count < limit;
  useEffect(() => {
    if (!active || !marker) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries.at(-1);
        if (!last) return;
        if (!last.isIntersecting) {
          // the visitor scrolled the marker away: the next time it comes near, the list loads again
          if (stalledNow.current) setStalledAt(null);
          return;
        }
        if (inFlight.current || stalledNow.current) return;
        inFlight.current = true;
        const ended = () => {
          inFlight.current = false;
          // at once, not with the next render: an observer made before it must not ask again; but only when the
          // list has not grown meanwhile, or the observer made for the longer list would be silenced for good
          const now = shown.current;
          if (
            now.count === count &&
            now.total === totalCount &&
            now.queryKey === queryKey
          )
            stalledNow.current = true;
          setStalledAt({ count, total: totalCount, queryKey });
        };
        Promise.resolve(latest.current()).then(ended, ended);
      },
      { root: null, rootMargin: `0px 0px ${MARKER_MARGIN} 0px` }
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, [active, count, totalCount, queryKey, marker]);

  return {
    markerRef: setMarker,
    mode:
      supported && count < limit && !stalled
        ? ("auto" as const)
        : ("shown" as const),
  };
}
