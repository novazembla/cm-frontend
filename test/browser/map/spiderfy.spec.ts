import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import { SAME_A, SAME_B, SPIDER_PLACE, declineTracking, legCenter, legs, openMap, spiderIds, spiderWorld, spiderfy, type LngLat, type Pt } from "./helpers";

// The geometry of the spiderfy legs: where each leg's pin lies around the cluster's point. Browser-only reason: the legs are
// DOM markers that the real map places (WebGL map, its projection and its marker layer); no jsdom can place them.
// The numbers are today's tuning of the layout (`services/MapClusterDetail.ts` options, `services/MapSpiderfier.ts` defaults);
// they stay the same when the map library changes, so they are the measure for such a change.

const PIN = 32; // the pin's diameter in px (theme/global-css.ts)
const CLUSTER_RADIUS = 24;
const DOT_RADIUS = 16;
const SPIRAL = { switchover: 12, footSeparation: 28, lengthStart: 15, lengthFactor: 4 };
/** What a pin may differ from the model by: the marker's own offset (a pixel or two) and the pixel snap. */
const TOLERANCE = 3;

/** A circle of `count` legs: all at one distance from the cluster's point, evenly around it. */
const circleRadius = (count: number) => CLUSTER_RADIUS + DOT_RADIUS + 12 + (count > 6 ? DOT_RADIUS : 0);

/** The spiral of `count` legs (from 12 on): where leg `index` lies relative to the cluster's point. */
function spiral(count: number): Pt[] {
  let length = SPIRAL.lengthStart;
  let angle = 0;
  return Array.from({ length: count }, (_v, index) => {
    angle += SPIRAL.footSeparation / length + index * 0.0005;
    const at = { x: length * Math.cos(angle), y: length * Math.sin(angle) };
    length += (2 * Math.PI * SPIRAL.lengthFactor) / angle;
    return at;
  });
}

async function openSpider(page: Page, map: MapHelper, mock: MockApi, count: number) {
  await spiderWorld(mock, count);
  await openMap(page, map);
  return settled(map, await spiderfy(page, map, false, SPIDER_PLACE, count));
}

/**
 * Where the legs are anchored: the screen point of the cluster as it was drawn when it was clicked (not the place's exact
 * coordinates: the tiles round them a little). The click also eases the camera in, and from there the pin five metres away
 * joins the cluster, so the legs are measured once the camera has stopped, from the clicked cluster's coordinates.
 */
async function settled(map: MapHelper, cluster: LngLat): Promise<Pt> {
  await map.waitForMapReady();
  return map.screenPoint(cluster[0], cluster[1]);
}

/** Each leg's pin centre relative to the cluster's point, in the order of the ids. */
async function around(page: Page, ids: string[], centre: Pt): Promise<Pt[]> {
  const out: Pt[] = [];
  for (const id of ids) {
    const at = await legCenter(page, id);
    out.push({ x: at.x - centre.x, y: at.y - centre.y });
  }
  return out;
}

const length = (p: Pt) => Math.hypot(p.x, p.y);
const gap = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

test.describe("spiderfy geometry", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("SG-1 two legs lie opposite each other at the circle's distance from the cluster, clear of each other", async ({ page, map }) => {
    await openMap(page, map);
    const centre = await settled(map, await spiderfy(page, map, false));
    const [a, b] = await around(page, [SAME_A, SAME_B], centre);

    expect(Math.abs(length(a) - circleRadius(2)), "leg A's distance off the model").toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(length(b) - circleRadius(2)), "leg B's distance off the model").toBeLessThanOrEqual(TOLERANCE);
    expect(gap(a, { x: -b.x, y: -b.y }), "B lies opposite A").toBeLessThanOrEqual(2 * TOLERANCE);
    expect(gap(a, b), "the pins do not overlap").toBeGreaterThanOrEqual(PIN);
  });

  test("SG-2 eight legs lie evenly on the wider circle, clear of each other", async ({ page, map, mock }) => {
    const centre = await openSpider(page, map, mock, 8);
    const at = await around(page, spiderIds(8), centre);
    const r = circleRadius(8);
    for (const p of at) expect(Math.abs(length(p) - r), `a leg's distance off the model (${r})`).toBeLessThanOrEqual(TOLERANCE);

    const angles = at.map((p) => Math.atan2(p.y, p.x)).sort((x, y) => x - y);
    const step = (2 * Math.PI) / 8;
    for (let i = 0; i < angles.length; i++) {
      const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + 2 * Math.PI;
      expect(Math.abs(next - angles[i] - step), "the angle to the next leg").toBeLessThanOrEqual((2 * TOLERANCE) / r);
    }
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) expect(gap(at[i], at[j])).toBeGreaterThanOrEqual(PIN);
  });

  test("SG-3 twelve legs lie on the spiral, one after the other outwards", async ({ page, map, mock }) => {
    const centre = await openSpider(page, map, mock, 12);
    const at = await around(page, spiderIds(12), centre);
    const model = spiral(12);
    at.forEach((p, i) => expect(gap(p, model[i]), `leg ${i + 1} off its place on the spiral`).toBeLessThanOrEqual(TOLERANCE));
    for (let i = 1; i < at.length; i++) expect(length(at[i]), `leg ${i + 1} is further out than leg ${i}`).toBeGreaterThan(length(at[i - 1]));
    // The foot separation (28) is smaller than the pin (32), so neighbours on the inner turn overlap a little today: pinned as it is.
    for (let i = 1; i < at.length; i++) expect(gap(at[i], at[i - 1]), `legs ${i} and ${i + 1} stay apart`).toBeGreaterThanOrEqual(22);
  });

  test("SG-4 a click on a leg opens that location's page", async ({ page, map }) => {
    await openMap(page, map);
    await spiderfy(page, map, false);
    await expect(legs(page)).toHaveCount(2);
    const a = await legCenter(page, SAME_A);
    await page.mouse.click(a.x, a.y);
    await expect(page).toHaveURL(/\/ort\/location-same-address-a-de$/);
  });
});
