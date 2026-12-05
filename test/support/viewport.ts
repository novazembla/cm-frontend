/**
 * A controllable `matchMedia` for jsdom, with the named viewport bands that the
 * Playwright projects use too. Pure module: no vitest import and no top-level
 * `window` access, so `playwright.config.ts` can import `BANDS` from it.
 */
export const BASE_FONT_PX = 16;

export const BANDS = {
  xs: { width: 320, height: 640, touch: true },
  mobile: { width: 390, height: 844, touch: true },
  "mobile-landscape": { width: 667, height: 375, touch: true },
  "phablet-landscape": { width: 844, height: 390, touch: true },
  tablet: { width: 768, height: 1024, touch: true },
  "tablet-landscape": { width: 1024, height: 768, touch: true },
  desktop: { width: 1280, height: 800, touch: false },
  "desktop-l": { width: 1440, height: 900, touch: false },
  wide: { width: 1920, height: 1080, touch: false },
} as const;

export type BandName = keyof typeof BANDS;

export const DEFAULT_BAND: BandName = "mobile";

type Size = { width: number; height: number };

const toPx = (value: string): number | null => {
  const m = /^(-?[\d.]+)(px|em|rem)?$/.exec(value.trim());
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2] === "em" || m[2] === "rem" ? n * BASE_FONT_PX : n;
};

const evaluateCondition = (condition: string, size: Size): boolean => {
  const m = /^\(\s*([a-z-]+)\s*(?::\s*([^)]*?))?\s*\)$/.exec(condition.trim());
  if (!m) return false;
  const [, feature, value = ""] = m;
  switch (feature) {
    case "min-width":
    case "max-width":
    case "min-height":
    case "max-height": {
      const px = toPx(value);
      if (px === null) return false;
      const actual = feature.endsWith("width") ? size.width : size.height;
      return feature.startsWith("min") ? actual >= px : actual <= px;
    }
    case "orientation":
      return (
        value.trim() === (size.width > size.height ? "landscape" : "portrait")
      );
    default:
      // pointer, hover, prefers-* and everything else: not supported, so false
      return false;
  }
};

const evaluateWith = (query: string, size: Size): boolean =>
  query.split(",").some((part) => {
    const conditions = part
      .trim()
      .replace(/^(only\s+)?(screen|all)\b\s*(and\s+)?/i, "")
      .split(/\s+and\s+/i)
      .map((c) => c.trim())
      .filter(Boolean);
    if (conditions.length === 0)
      return /^(only\s+)?(screen|all)\b/i.test(part.trim());
    return conditions.every((c) => evaluateCondition(c, size));
  });

const currentSize = (): Size => ({
  width: window.innerWidth,
  height: window.innerHeight,
});

/** Evaluates a media query against the current window size. */
export function evaluateMediaQuery(query: string): boolean {
  return evaluateWith(query, currentSize());
}

type Listener = (event: { matches: boolean; media: string }) => void;

class BandMediaQueryList {
  matches: boolean;
  onchange: Listener | null = null;
  listeners = new Set<Listener>();
  eventListeners = new Set<Listener>();

  constructor(public media: string) {
    this.matches = evaluateMediaQuery(media);
  }

  addListener = (fn: Listener | null) => {
    if (fn) this.listeners.add(fn);
  };
  removeListener = (fn: Listener | null) => {
    if (fn) this.listeners.delete(fn);
  };
  addEventListener = (type: string, fn: Listener | null) => {
    if (type === "change" && fn) this.eventListeners.add(fn);
  };
  removeEventListener = (type: string, fn: Listener | null) => {
    if (type === "change" && fn) this.eventListeners.delete(fn);
  };
  dispatchEvent = () => false;
}

const live = new Set<BandMediaQueryList>();

/** A `window.matchMedia` replacement; the list follows the viewport set by `setViewport`. */
export function matchMedia(query: string): MediaQueryList {
  const mql = new BandMediaQueryList(query);
  live.add(mql);
  return mql as unknown as MediaQueryList;
}

const defineSize = (name: "innerWidth" | "innerHeight", value: number) =>
  Object.defineProperty(window, name, {
    value,
    configurable: true,
    writable: true,
  });

/** Sets the window size, notifies every live media query list that changed, then dispatches `resize`. */
export function setViewport(band: BandName | Size): void {
  const size = typeof band === "string" ? BANDS[band] : band;
  defineSize("innerWidth", size.width);
  defineSize("innerHeight", size.height);

  live.forEach((mql) => {
    const matches = evaluateMediaQuery(mql.media);
    if (matches === mql.matches) return;
    mql.matches = matches;
    const event = { matches, media: mql.media };
    mql.listeners.forEach((fn) => {
      fn(event);
    });
    mql.eventListeners.forEach((fn) => {
      fn(event);
    });
    mql.onchange?.(event);
  });

  window.dispatchEvent(new Event("resize"));
}

/** Forgets every live media query list, then goes back to the default band. */
export function resetViewport(): void {
  live.clear();
  setViewport(DEFAULT_BAND);
}
