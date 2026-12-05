import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import type { BrowserContext, Page, TestInfo } from "@playwright/test";
import { expect } from "../fixtures";
import {
  POINT_LAYER,
  type MapHelper,
  type RenderedFeature,
} from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import { BANDS, type BandName } from "../../support/viewport";
import { swipe } from "../shell/helpers";

export { declineTracking } from "../shell/helpers";
export { POINT_LAYER };

// What the map specs share: the recorded points, real input on the map, and the bookkeeping that brings a
// chosen point to a place where the canvas itself (not the drawer or a button) is the topmost element.

export type { Pt } from "../fixtures/bands";
import type { Pt } from "../fixtures/bands";
export type LngLat = [number, number];

/** The map's limits: `config/index.ts` › `bounds` (the map's `maxBounds`). */
export const LIMITS = {
  west: 12.583801,
  south: 52.154557,
  east: 14.117298,
  north: 52.869959,
};
/** The deepest zoom of the map: `config/index.ts` › `maxZoom`. The map stops there, and the groups of places end there. */
export const REST_ZOOM = 18;

// ---- the recorded world --------------------------------------------------------------------------------------

const RECORDED = join(__dirname, "../../fixtures/world/recorded");

type Geo = {
  geometry: { coordinates: LngLat };
  properties: {
    id: string;
    type?: string;
    color?: string;
    primaryTermId: number | null;
    slug: { de: string; en: string };
    title: { de: string; en: string };
    firstEventDate?: string | null;
    lastEventDate?: string | null;
  };
};

export const geojsonFeatures = (): Geo[] =>
  JSON.parse(readFileSync(join(RECORDED, "geojson.json"), "utf8")).features;

const GEOJSON = "GET /geojson";

/** Holds the answer of the map's own data for the next `times` requests; returns how many requests came before. */
export async function holdMapData(mock: MockApi, times = 1): Promise<number> {
  const seen = (await mock.requests({ key: GEOJSON })).length;
  await mock.override(GEOJSON, {
    body: { type: "FeatureCollection", features: geojsonFeatures() },
    hold: true,
    times,
  });
  return seen;
}

/** Waits until `times` requests for the map's own data came in after `seen`, then lets them through. */
export async function releaseMapData(mock: MockApi, seen: number, times = 1) {
  await expect
    .poll(async () => (await mock.requests({ key: GEOJSON })).length, {
      message: "waiting for the maps to ask for their data",
    })
    .toBeGreaterThanOrEqual(seen + times);
  await mock.release(GEOJSON);
}

/** A place far from every recorded point, where `spiderWorld` puts its many places at one address. */
export const SPIDER_PLACE: LngLat = [13.6, 52.6];
const SPIDER_COUNT = 12;
/** The number of the first added place: a location id the recorded world does not use, so the list's ids can name the places. */
const SPIDER_FIRST_ID = 90001;

/** The ids of the places `spiderWorld` adds (`loc-` and a number above the recorded ones; their titles carry the position). */
export const spiderIds = (count = SPIDER_COUNT) =>
  Array.from({ length: count }, (_v, i) => `loc-${SPIDER_FIRST_ID + i}`);

/**
 * Makes the map's own data hold `SPIDER_COUNT` more places at one address (`SPIDER_PLACE`), for the spiral layout, which starts at
 * 12 legs. Only the test that asks for it sees them: the override is keyed by the test, the shared world keeps its counts.
 * Call it before the page is opened. The new places carry the colour and slug of recorded places (a click on a leg is not tested here).
 */
export async function spiderWorld(mock: MockApi, count = SPIDER_COUNT) {
  const known = geojsonFeatures().filter((f) => f.geometry.coordinates[0] > 1);
  const added = spiderIds(count).map((id, i) => ({
    type: "Feature",
    geometry: { coordinates: SPIDER_PLACE, type: "Point" },
    properties: {
      ...known[i % known.length].properties,
      id,
      title: { de: `Spider ${i + 1}`, en: `Spider ${i + 1}` },
    },
  }));
  await mock.override("GET /geojson", {
    body: {
      type: "FeatureCollection",
      features: [...geojsonFeatures(), ...added],
    },
  });
  // The map draws the places the list's ids name, so the ids answer holds the recorded places and the added ones.
  await mock.override("locationsIds", {
    data: {
      locationIds: {
        ids: locationNumbers(added),
        __typename: "LocationIDsQueryResult",
      },
    },
  });
}

/** The numbers of the `loc-<n>` ids of the recorded points and of `extra` points. */
const locationNumbers = (extra: { properties: { id: string } }[]): number[] =>
  [...geojsonFeatures(), ...extra].flatMap((f) => {
    const m = /^loc-(\d+)$/.exec(f.properties.id);
    return m ? [Number(m[1])] : [];
  });

/**
 * Makes the page a browser without WebGL: a canvas gives no `webgl`, `webgl2` or `experimental-webgl` context (the 2d context
 * stays). Call it before the page is opened.
 */
export async function withoutWebGL(context: BrowserContext) {
  await context.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      if (
        kind === "webgl" ||
        kind === "webgl2" ||
        kind === "experimental-webgl"
      )
        return null;
      return (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
}

export const geoPin = (id: string): Geo => {
  const found = geojsonFeatures().find((f) => f.properties.id === id);
  if (!found) throw new Error(`the recorded geojson has no point ${id}`);
  return found;
};

// ---- event pins ------------------------------------------------------------------------------------------------

/** The colour of the event pins the hand-written features carry: no recorded pin has it. */
export const EVENT_COLOR = "#FF6600";

export type EventPin = {
  id: string;
  at: LngLat;
  slugDe: string;
  slugEn: string;
  first: string;
  last: string;
  dateText: string;
};

/**
 * An event with an own place that stands alone far from the recorded points, at the place `spiderWorld` uses. Its slugs are those of
 * the recorded event without a location, so the page that a click opens does not move the map itself. The dates are in the pinned week:
 * the last one is 00:30 on the 31st in Berlin, 23:30 on the 30th in UTC.
 */
export const EVENT_ALONE: EventPin = {
  id: "evt-9001",
  at: SPIDER_PLACE,
  slugDe: "event-no-location-address-only-de",
  slugEn: "event-no-location-address-only-en",
  first: "2030-03-29T18:00:00.000Z",
  last: "2030-03-30T23:30:00.000Z",
  dateText: "29.03.2030 – 31.03.2030",
};

/** The recorded venue (`loc-81`, "Location: complete", 150 m from its nearest neighbour; its page is recorded) that `EVENT_AT_VENUE` shares its point with. */
export const VENUE_ID = "loc-81";

/** An event at the point of a recorded venue: it and the venue are one cluster, up to the largest zoom. */
export const EVENT_AT_VENUE: EventPin = {
  id: "evt-9002",
  at: geoPin(VENUE_ID).geometry.coordinates,
  slugDe: "event-1-date-de",
  slugEn: "event-1-date-en",
  first: "2030-03-29T08:00:00.000Z",
  last: "2030-03-29T08:00:00.000Z",
  dateText: "29.03.2030",
};

const eventFeature = (e: EventPin, title: string) => ({
  type: "Feature",
  geometry: { coordinates: e.at, type: "Point" },
  properties: {
    id: e.id,
    type: "event",
    color: EVENT_COLOR,
    primaryTermId: null,
    slug: { de: e.slugDe, en: e.slugEn },
    title: { de: title, en: `${title} (EN)` },
    firstEventDate: e.first,
    lastEventDate: e.last,
  },
});

export const EVENT_TITLE = {
  [EVENT_ALONE.id]: "Event Einzeln",
  [EVENT_AT_VENUE.id]: "Event am Ort",
};

/** The map's own data as the API sends it with event pins: the recorded features and the events, in the API's shape. */
export const eventPinFeatures = (
  events: EventPin[] = [EVENT_ALONE, EVENT_AT_VENUE]
) => [
  ...geojsonFeatures(),
  ...events.map((e) =>
    eventFeature(e, EVENT_TITLE[e.id as keyof typeof EVENT_TITLE] ?? e.id)
  ),
];

/**
 * Makes the map's own data hold event pins (by default `EVENT_ALONE` and `EVENT_AT_VENUE`). Only the test that asks for it sees them.
 * Call it before the page is opened. With `times`, the override answers that many requests and the next `eventPinWorld` or the
 * recorded data answers after them.
 */
export async function eventPinWorld(
  mock: MockApi,
  events?: EventPin[],
  times?: number
) {
  await mock.override("GET /geojson", {
    body: { type: "FeatureCollection", features: eventPinFeatures(events) },
    times,
  });
}

const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x as Record<string, unknown>).sort(([a], [b]) =>
            a < b ? -1 : 1
          )
        )
      : x
  );

/** The ids the recorded `locationsIds` answer holds for these `where` variables. */
export function recordedIds(where: unknown): number[] {
  const file = JSON.parse(
    readFileSync(join(RECORDED, "locationsIds.json"), "utf8")
  );
  const entry = file.entries.find(
    (e: { variables: unknown }) => stable(e.variables) === stable({ where })
  );
  if (!entry)
    throw new Error(`locationsIds is not recorded for where ${stable(where)}`);
  return entry.data.locationIds.ids;
}

/**
 * The ids of the event pins in the recorded `/geojson`. A filtered map asks the feed for the event pins of its filter; the
 * mock answers every such request with the whole recorded feed, so all of these pins are drawn next to the filtered places.
 */
export const recordedEventPinIds = (): string[] =>
  geojsonFeatures()
    .filter((f) => f.properties.type === "event")
    .map((f) => f.properties.id);

/** The id of a term in the recorded settings, by its German name (the ids move when the seed gains a term). */
export function recordedTermId(nameDe: string): number {
  const settings = JSON.parse(
    readFileSync(join(RECORDED, "frontendSettings.json"), "utf8")
  ).entries[0].data.frontendSettings;
  const terms: { id: number; name: { de: string } }[] =
    settings.taxonomies.flatMap(
      (tax: { terms: { id: number; name: { de: string } }[] }) => tax.terms
    );
  const term = terms.find((t) => t.name.de === nameDe);
  if (!term) throw new Error(`the recorded settings have no term ${nameDe}`);
  return term.id;
}

/**
 * Puts the camera where all recorded event pins lie in view together, whatever the camera of a filter's fit. `shiftLng` moves the
 * pins to the right in the picture by that many degrees (the filter drawer covers the left part of a wide screen).
 */
export async function lookAtEventPins(map: MapHelper, zoom = 11, shiftLng = 0) {
  const points = recordedEventPinIds().map(
    (id) => geoPin(id).geometry.coordinates
  );
  const mid = (i: number) =>
    (Math.min(...points.map((p) => p[i])) +
      Math.max(...points.map((p) => p[i]))) /
    2;
  await map.jumpTo(mid(0) - shiftLng, mid(1), zoom);
}

/** `where` of the location filter with institution term 3 ("Erinnerungsorte") and nothing else. */
export const WHERE_TOI_3 = {
  AND: [{ OR: [{ terms: { some: { id: { in: [3] } } } }] }],
};

// ---- band ----------------------------------------------------------------------------------------------------

/** The band of the running project; the visual projects are named `visual-<band>`. */
export const bandOf = (info: TestInfo) =>
  BANDS[info.project.name.replace(/^visual-/, "") as BandName];
export const isTouch = (info: TestInfo) => bandOf(info).touch;

// ---- opening and clearing ------------------------------------------------------------------------------------

/** The camera every map test starts from (the config's centre and zoom): set once the page's own fit is done. */
export const START = { lng: 13.493659, lat: 52.52559, zoom: 13 };

/**
 * Opens the page and waits for the map. "start": the camera is then put at the config's centre and zoom, with no padding on the
 * map, so the centre is the middle of the canvas (under the drawer on a wide screen: `putAt` moves a point to where it can be reached).
 * "fitted": the test looks at what the page's own fit to the bounds did, so it keeps that camera.
 */
export async function openMap(
  page: Page,
  map: MapHelper,
  path = "/karte",
  camera: "start" | "fitted" = "start"
) {
  await page.goto(path);
  await map.waitForCanvas();
  await map.waitForMapReady();
  if (camera === "start") await map.jumpTo(START.lng, START.lat, START.zoom);
}

const drawerOf = (page: Page) => page.locator(".motionDragContainer");

/** Below 992 px the drawer covers the map: a tap on the strip outside it closes it (as a visitor would). */
export async function closeDrawerBelow992(page: Page, info: TestInfo) {
  const { width } = bandOf(info);
  if (width >= 992) return;
  const drawer = drawerOf(page);
  await expect(drawer).toBeVisible();
  const open = must(await drawer.boundingBox()).x;
  await page.touchscreen.tap(width - 8, 300);
  await expect
    .poll(async () => must(await drawer.boundingBox()).x)
    .toBeLessThan(open - 100);
}

export { areFree } from "../fixtures/bands";
import { areFree } from "../fixtures/bands";
import { must } from "../../support/must";

/** The free canvas point nearest to the right half of the viewport. */
export async function freeSpot(page: Page, inset = 90): Promise<Pt> {
  const spot = await page.evaluate((edge) => {
    // the drawer sits on the left: look for room from three quarters of the width, so a drag to the left stays on the map
    const cx = innerWidth * 0.75;
    const cy = innerHeight / 2;
    const candidates: { x: number; y: number }[] = [];
    for (let y = edge; y <= innerHeight - edge; y += 30)
      for (let x = edge; x <= innerWidth - edge; x += 30)
        candidates.push({ x, y });
    candidates.sort(
      (a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)
    );
    return (
      candidates.find((p) =>
        document.elementFromPoint(p.x, p.y)?.matches(".maplibregl-canvas")
      ) ?? null
    );
  }, inset);
  expect(spot, "a free spot on the canvas").not.toBeNull();
  return must(spot);
}

/** A free canvas spot at least `gap` px away from every drawn point and cluster (so a click there hits no feature). */
export async function emptySpot(
  page: Page,
  map: MapHelper,
  gap = 60,
  inset = 90
): Promise<Pt> {
  const drawn = [
    ...(await placed(map, "clusters")),
    ...(await placed(map, POINT_LAYER)),
  ].map((p) => p.at);
  const spot = await page.evaluate(
    ([avoid, edge, far]) => {
      const cx = innerWidth / 2;
      const cy = innerHeight / 2;
      const candidates: { x: number; y: number }[] = [];
      for (let y = edge; y <= innerHeight - edge; y += 20)
        for (let x = edge; x <= innerWidth - edge; x += 20)
          candidates.push({ x, y });
      candidates.sort(
        (a, b) =>
          Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)
      );
      return (
        candidates.find(
          (p) =>
            document
              .elementFromPoint(p.x, p.y)
              ?.matches(".maplibregl-canvas") &&
            avoid.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= far)
        ) ?? null
      );
    },
    [drawn, inset, gap] as const
  );
  expect(spot, "a spot on the canvas with no point near it").not.toBeNull();
  return must(spot);
}

/** The longitude and latitude under a viewport point, from the probe's bounds (the map has no pitch or bearing). */
export async function lngLatAt(
  page: Page,
  map: MapHelper,
  p: Pt
): Promise<LngLat> {
  const box = must(
    await page.locator(".maplibregl-canvas").first().boundingBox()
  );
  const [[west, south], [east, north]] = await map.bounds();
  const merc = (lat: number) =>
    Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const unmerc = (y: number) =>
    ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;
  const fx = (p.x - box.x) / box.width;
  const fy = (p.y - box.y) / box.height;
  return [
    west + (east - west) * fx,
    unmerc(merc(north) + (merc(south) - merc(north)) * fy),
  ];
}

// ---- real input ----------------------------------------------------------------------------------------------

export async function press(page: Page, p: Pt, touch: boolean) {
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

/** Drags the map by `delta`: touch fingers on the touch bands, the mouse button otherwise. */
export async function dragBy(page: Page, from: Pt, delta: Pt, touch: boolean) {
  const to = { x: from.x + delta.x, y: from.y + delta.y };
  if (touch) return swipe(page, from, to, 8);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

/** Two fingers around `center`, from `fromGap` to `toGap` px apart (touch events through the DevTools protocol). */
export async function pinch(
  page: Page,
  center: Pt,
  fromGap: number,
  toGap: number,
  steps = 10
) {
  const cdp = await page.context().newCDPSession(page);
  const at = (gap: number) => [
    { x: center.x - gap / 2, y: center.y },
    { x: center.x + gap / 2, y: center.y },
  ];
  try {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: at(fromGap),
    });
    for (let i = 1; i <= steps; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: at(fromGap + ((toGap - fromGap) * i) / steps),
      });
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } finally {
    await cdp.detach();
  }
}

/** One zoom-in step anchored at `at`: a pinch on touch, the mouse wheel otherwise. Waits for the next idle. */
export async function zoomInAt(
  page: Page,
  map: MapHelper,
  at: Pt,
  touch: boolean
) {
  await map.afterMove(async () => {
    if (touch) await pinch(page, at, 60, 180);
    else {
      await page.mouse.move(at.x, at.y);
      await page.mouse.wheel(0, -400);
    }
  });
}

// ---- features on the screen ----------------------------------------------------------------------------------

export type Placed = { feature: RenderedFeature; at: Pt };

export async function placed(
  map: MapHelper,
  layerId: string
): Promise<Placed[]> {
  const out: Placed[] = [];
  for (const feature of await map.uniqueFeatures(layerId)) {
    if (feature.coordinates)
      out.push({
        feature,
        at: await map.screenPoint(
          feature.coordinates[0],
          feature.coordinates[1]
        ),
      });
  }
  return out;
}

/** Of the rendered features of a layer, those on free canvas. */
export async function freePlaced(
  page: Page,
  map: MapHelper,
  layerId: string,
  inset = 90
): Promise<Placed[]> {
  const all = await placed(map, layerId);
  const free = await areFree(
    page,
    all.map((p) => p.at),
    inset
  );
  return all.filter((_p, i) => free[i]);
}

/**
 * Sets the camera so that the point `c` lies on free canvas (clear of the drawer and the controls) at `zoom`,
 * and returns where it is on the screen. The map is set with `jumpTo`, no dragging: first with the point in the
 * middle, then moved by the distance to the nearest free spot.
 */
export async function bringIntoView(
  page: Page,
  map: MapHelper,
  c: LngLat,
  _touch: boolean,
  zoom?: number
): Promise<Pt> {
  const z = zoom ?? (await map.zoom());
  await map.jumpTo(c[0], c[1], z);
  const at = await map.screenPoint(c[0], c[1]);
  if ((await areFree(page, [at]))[0]) return at;
  const target = await freeSpot(page);
  const [lng, lat] = await lngLatAt(page, map, {
    x: at.x - (target.x - at.x),
    y: at.y - (target.y - at.y),
  });
  await map.jumpTo(lng, lat, z);
  const now = await map.screenPoint(c[0], c[1]);
  expect(
    (await areFree(page, [now]))[0],
    `the point ${c.join(",")} is on free canvas`
  ).toBe(true);
  return now;
}

/**
 * Brings the recorded point to free canvas, zoomed in until it is drawn as a single point of the point layer
 * (17, then 18, the deepest zoom). Returns the point's place on the screen.
 */
export async function focusPin(
  page: Page,
  map: MapHelper,
  id: string,
  touch: boolean
): Promise<Pt> {
  const c = geoPin(id).geometry.coordinates;
  for (const zoom of [17, REST_ZOOM]) {
    await bringIntoView(page, map, c, touch, zoom);
    const drawn = [
      ...(await placed(map, POINT_LAYER)),
      ...(await placed(map, "clusters")),
    ];
    const mine = drawn.find((p) => p.feature.properties.id === id);
    // alone on the screen: no other pin or cluster within 40 px, so a hover or a click can only mean this pin
    if (
      mine &&
      drawn.every(
        (p) =>
          p === mine || Math.hypot(p.at.x - mine.at.x, p.at.y - mine.at.y) > 40
      )
    )
      return mine.at;
  }
  throw new Error(`${id} is not drawn alone at zoom ${REST_ZOOM}`);
}

/** Brings the event to free canvas, zoomed in until it is the only thing drawn near it; returns where it is on the screen. */
export async function focusEvent(
  page: Page,
  map: MapHelper,
  event: EventPin,
  touch: boolean
): Promise<Pt> {
  for (const zoom of [17, REST_ZOOM]) {
    await bringIntoView(page, map, event.at, touch, zoom);
    const drawn = [
      ...(await placed(map, POINT_LAYER)),
      ...(await placed(map, "clusters")),
    ];
    const mine = drawn.find((p) => p.feature.properties.id === event.id);
    if (
      mine &&
      drawn.every(
        (p) =>
          p === mine || Math.hypot(p.at.x - mine.at.x, p.at.y - mine.at.y) > 40
      )
    )
      return mine.at;
  }
  throw new Error(`${event.id} is not drawn alone at zoom ${REST_ZOOM}`);
}

/** Moves the mouse onto a point the way a visitor does: from beside it, so the layer's mouseenter fires. */
export async function hoverOn(page: Page, at: Pt) {
  await page.mouse.move(at.x - 40, at.y - 40);
  await page.mouse.move(at.x, at.y, { steps: 6 });
}

export const popupOf = (page: Page) => page.locator(".maplibregl-popup");

/** Number of `routeChangeStart` events of the Next.js router since `watchRoutes`. */
export async function watchRoutes(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as {
      __routes?: string[];
      next: {
        router: { events: { on(e: string, f: (u: string) => void): void } };
      };
    };
    const routes: string[] = [];
    w.__routes = routes;
    w.next.router.events.on("routeChangeStart", (url) => routes.push(url));
  });
}
export const routesSeen = (page: Page) =>
  page.evaluate(() => (window as unknown as { __routes: string[] }).__routes);

/** "97 Orte gefunden" / "1 Ort gefunden" / "12 locations found": the number in the result line of the list. */
export async function resultCount(page: Page): Promise<number> {
  const line = page.getByText(/^\d+ (Orte?|locations?) (gefunden|found)$/);
  await expect(line).toBeVisible();
  return Number(must((await line.innerText()).match(/^\d+/))[0]);
}

/** The sum of what the map draws in view: single points count one, a cluster its `point_count`. */
export async function drawnTotal(map: MapHelper): Promise<number> {
  const singles = (await map.uniqueFeatures(POINT_LAYER)).length;
  const clusters = (await map.uniqueFeatures("clusters")).reduce(
    (n, f) => n + Number(f.properties.point_count ?? 0),
    0
  );
  return singles + clusters;
}

// ---- spiderfy ------------------------------------------------------------------------------------------------

/** The recorded same-address pins: two places at one address, and a third five metres away. */
// the ids follow the seed's insertion order, so they are looked up by the seed title (the seed puts "AAA " before it)
const pinIdOf = (title: string): string => {
  const found = geojsonFeatures().find(
    (f) => f.properties.title?.de === `AAA ${title}`
  );
  if (!found)
    throw new Error(`the recorded geojson has no point titled ${title}`);
  return found.properties.id;
};
export const SAME_A = pinIdOf("Location: same address A (DE)");
export const SAME_B = pinIdOf("Location: same address B (DE)");
export const SAME_NEXT = pinIdOf("Location: next to another (DE)");
export const SAME_AT: LngLat = geoPin(SAME_A).geometry.coordinates;

export const legs = (page: Page) => page.locator(".spider-leg-container");
export const legPin = (page: Page, id: string) =>
  page.locator(`.spider-leg-container[data-id="${id}"] .spider-leg-pin`);

/** The middle of a leg's pin in the viewport. */
export async function legCenter(page: Page, id: string): Promise<Pt> {
  const box = must(await legPin(page, id).boundingBox());
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Brings the cluster of the same-address pins to free canvas at the deepest zoom (18), where every group opens its legs by itself,
 * and waits for them. By default the cluster of the two recorded same-address pins with the pin five metres away (`SAME_A`, three
 * legs); `at` names another one. `count` is the points of that cluster and `legCount` the legs that open (by default the same).
 * Returns the coordinates of the bubble the legs surround.
 */
export async function spiderfy(
  page: Page,
  map: MapHelper,
  touch: boolean,
  at: LngLat = SAME_AT,
  count = 3,
  legCount = count
) {
  await bringIntoView(page, map, at, touch, REST_ZOOM);
  const near = (await freePlaced(page, map, "clusters")).filter(
    (c) =>
      Math.abs(must(c.feature.coordinates)[0] - at[0]) < 3e-5 &&
      Math.abs(must(c.feature.coordinates)[1] - at[1]) < 3e-5
  );
  expect(near.length, "a cluster at the same-address pins").toBe(1);
  expect(
    near[0].feature.properties.point_count,
    "the points of that cluster"
  ).toBe(count);
  // the group opens by itself once the map rests, and the legs are drawn when its leaves come back from the data worker
  await expect(legs(page)).toHaveCount(legCount);
  await map.waitForMapReady();
  return must(near[0].feature.coordinates);
}

// ---- groups and their legs at the deepest zoom ---------------------------------------------------------------

/** Waits for `n` frames of the page (a bounded wait for something that must not happen, with no timer). */
export const frames = (page: Page, n = 30) =>
  page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count;
        const tick = () =>
          --left <= 0 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      }),
    n
  );

/** The ids of the groups drawn on the screen, and of those drawn as open (the layer of the open groups' bubbles). */
export const drawnGroupIds = async (map: MapHelper) =>
  (await map.uniqueFeatures("clusters"))
    .map((f) => Number(f.properties.cluster_id))
    .sort((a, b) => a - b);
export const openGroupIds = async (map: MapHelper) =>
  (await map.uniqueFeatures("clusters-open"))
    .map((f) => Number(f.properties.cluster_id))
    .sort((a, b) => a - b);

/** Metres a pixel covers at `zoom` and `lat` (512 px tiles). */
const metresPerPx = (lat: number, zoom: number) =>
  (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);

/** The point `dx` px to the right and `dy` px down of `from` on a screen at `zoom`. */
export function offsetByPx(
  from: LngLat,
  dx: number,
  dy: number,
  zoom = REST_ZOOM
): LngLat {
  const mpp = metresPerPx(from[1], zoom);
  return [
    from[0] + (dx * mpp) / (111320 * Math.cos((from[1] * Math.PI) / 180)),
    from[1] - (dy * mpp) / 110574,
  ];
}

/** The number of the first place `placesWorld` adds, above the recorded ids and those of `spiderWorld`. */
const PLACES_FIRST_ID = 91001;

export type PlaceSpec = {
  at: LngLat /** the recorded place whose colour, slug and kind the new place carries (its page is the one a click opens) */;
  like?: string;
};

/** The ids of the places `placesWorld` adds, in order. */
export const placeIds = (count: number) =>
  Array.from({ length: count }, (_v, i) => `loc-${PLACES_FIRST_ID + i}`);

/**
 * Makes the map's own data hold the given places (`placeIds` names them in order) next to the recorded ones: for several groups
 * at the deepest zoom, or a place a leg lies over. Each new place carries the properties of the recorded place `like` (by default the
 * recorded points in turn), so a click on it opens a page that exists. The answer to the list's ids names the recorded places and
 * the new ones; `listed` false leaves the new ones out, and a list of location numbers names exactly those (as a filter does). Only the
 * test that asks for it sees them. Call it before the page is opened.
 */
export async function placesWorld(
  mock: MockApi,
  places: PlaceSpec[],
  listed: boolean | number[] = true
) {
  const known = geojsonFeatures().filter(
    (f) => f.geometry.coordinates[0] > 1 && f.properties.type !== "event"
  );
  const ids = placeIds(places.length);
  const added = places.map((place, i) => ({
    type: "Feature",
    geometry: { coordinates: place.at, type: "Point" },
    properties: {
      ...(place.like ? geoPin(place.like) : known[i % known.length]).properties,
      id: ids[i],
      title: { de: `Platz ${i + 1}`, en: `Place ${i + 1}` },
    },
  }));
  await mock.override("GET /geojson", {
    body: {
      type: "FeatureCollection",
      features: [...geojsonFeatures(), ...added],
    },
  });
  const named = Array.isArray(listed)
    ? listed
    : locationNumbers(listed ? added : []);
  await mock.override("locationsIds", {
    data: { locationIds: { ids: named, __typename: "LocationIDsQueryResult" } },
  });
  return ids;
}

/** `count` places at one point. */
export const groupOf = (
  at: LngLat,
  count: number,
  like?: string
): PlaceSpec[] => Array.from({ length: count }, () => ({ at, like }));

/**
 * Puts the camera so that the point `c` stands at `target` on the screen at `zoom` (a jump, no animation). Returns where it is.
 */
export async function putAt(
  page: Page,
  map: MapHelper,
  c: LngLat,
  zoom: number,
  target: Pt
): Promise<Pt> {
  await map.jumpTo(c[0], c[1], zoom);
  const at = await map.screenPoint(c[0], c[1]);
  const [lng, lat] = await lngLatAt(page, map, {
    x: at.x - (target.x - at.x),
    y: at.y - (target.y - at.y),
  });
  await map.jumpTo(lng, lat, zoom);
  return map.screenPoint(c[0], c[1]);
}

/** The colour of the screen pixel at `p` (CSS pixels): the middle of the pixel's square on a screen with a higher density. */
export async function pixelAt(
  page: Page,
  p: Pt
): Promise<[number, number, number]> {
  const png = await page.screenshot({
    clip: { x: Math.round(p.x), y: Math.round(p.y), width: 1, height: 1 },
  });
  const { width, height, bytesPerPixel, data } = decodePng(png);
  const at =
    (Math.floor(height / 2) * width + Math.floor(width / 2)) * bytesPerPixel;
  return [data[at], data[at + 1], data[at + 2]];
}

/** The pixels of an 8 bit RGB or RGBA PNG without interlacing, which is what a screenshot is. */
function decodePng(png: Buffer) {
  let width = 0;
  let height = 0;
  let colorType = 0;
  const parts: Buffer[] = [];
  for (let pos = 8; pos < png.length; ) {
    const length = png.readUInt32BE(pos);
    const type = png.toString("ascii", pos + 4, pos + 8);
    const body = png.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      colorType = body[9];
    } else if (type === "IDAT") parts.push(body);
    pos += 12 + length;
  }
  if (colorType !== 2 && colorType !== 6)
    throw new Error(`a screenshot with colour type ${colorType} is not read`);
  const bytesPerPixel = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * bytesPerPixel;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left =
        x >= bytesPerPixel ? data[y * stride + x - bytesPerPixel] : 0;
      const up = y > 0 ? data[(y - 1) * stride + x] : 0;
      const upLeft =
        y > 0 && x >= bytesPerPixel
          ? data[(y - 1) * stride + x - bytesPerPixel]
          : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const estimate = left + up - upLeft;
        const dl = Math.abs(estimate - left);
        const du = Math.abs(estimate - up);
        const dul = Math.abs(estimate - upLeft);
        predicted = dl <= du && dl <= dul ? left : du <= dul ? up : upLeft;
      }
      data[y * stride + x] = (value + predicted) & 255;
    }
  }
  return { width, height, bytesPerPixel, data };
}
