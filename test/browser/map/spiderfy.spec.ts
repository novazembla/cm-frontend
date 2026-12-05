import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import {
  SAME_A,
  SAME_B,
  SAME_NEXT,
  SPIDER_PLACE,
  closeDrawerBelow992,
  declineTracking,
  isTouch,
  legCenter,
  legs,
  openMap,
  placed,
  spiderIds,
  spiderWorld,
  spiderfy,
  type LngLat,
  type Pt,
} from "./helpers";

// The geometry of the spiderfy legs: where each leg's pin lies around the cluster's point. Browser-only reason: the legs are
// DOM markers that the real map places (WebGL map, its projection and its marker layer); no jsdom can place them.
// The numbers are today's tuning of the layout (`services/MapClusterDetail.ts` options, `services/MapSpiderfier.ts` defaults);
// they stay the same when the map library changes, so they are the measure for such a change.

const PIN = 32; // the pin's diameter in px (theme/global-css.ts)
const CLUSTER_RADIUS = 24;
const DOT_RADIUS = 16;
const SPIRAL = {
  switchover: 12,
  footSeparation: 36,
  lengthStart: CLUSTER_RADIUS + DOT_RADIUS + 8,
  lengthFactor: 3,
};
/** What a pin may differ from the model by: the marker's own offset (a pixel or two) and the pixel snap. */
const TOLERANCE = 3;

/** A circle of `count` legs: all at one distance from the cluster's point, evenly around it. */
const circleRadius = (count: number) =>
  CLUSTER_RADIUS + DOT_RADIUS + 12 + (count > 6 ? DOT_RADIUS : 0);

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

async function openSpider(
  page: Page,
  map: MapHelper,
  mock: MockApi,
  count: number
) {
  await spiderWorld(mock, count);
  await openMap(page, map);
  return settled(
    map,
    await spiderfy(page, map, false, SPIDER_PLACE, count, count)
  );
}

/**
 * Where the legs are anchored: the bubble that shows once the camera has stopped (`spiderfy` returns its coordinates). The click
 * eases the camera, and from there the pin five metres away joins the cluster, so the legs are measured after the camera stops.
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

  test("SG-1 three legs lie evenly at the circle's distance from the cluster, clear of each other", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const centre = await settled(map, await spiderfy(page, map, false));
    const at = await around(page, [SAME_A, SAME_B, SAME_NEXT], centre);

    // the two same-address places and the one five metres away are one cluster at the zoom the click comes to rest at
    for (const p of at)
      expect(
        Math.abs(length(p) - circleRadius(3)),
        "a leg's distance off the model"
      ).toBeLessThanOrEqual(TOLERANCE);
    const angles = at.map((p) => Math.atan2(p.y, p.x)).sort((x, y) => x - y);
    for (let i = 0; i < angles.length; i++) {
      const next =
        i + 1 < angles.length ? angles[i + 1] : angles[0] + 2 * Math.PI;
      expect(
        Math.abs(next - angles[i] - (2 * Math.PI) / 3),
        "the angle to the next leg"
      ).toBeLessThanOrEqual((2 * TOLERANCE) / circleRadius(3));
    }
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++)
        expect(
          gap(at[i], at[j]),
          "the pins do not overlap"
        ).toBeGreaterThanOrEqual(PIN);
  });

  test("SG-2 eight legs lie evenly on the wider circle, clear of each other", async ({
    page,
    map,
    mock,
  }) => {
    const centre = await openSpider(page, map, mock, 8);
    const at = await around(page, spiderIds(8), centre);
    const r = circleRadius(8);
    for (const p of at)
      expect(
        Math.abs(length(p) - r),
        `a leg's distance off the model (${r})`
      ).toBeLessThanOrEqual(TOLERANCE);

    const angles = at.map((p) => Math.atan2(p.y, p.x)).sort((x, y) => x - y);
    const step = (2 * Math.PI) / 8;
    for (let i = 0; i < angles.length; i++) {
      const next =
        i + 1 < angles.length ? angles[i + 1] : angles[0] + 2 * Math.PI;
      expect(
        Math.abs(next - angles[i] - step),
        "the angle to the next leg"
      ).toBeLessThanOrEqual((2 * TOLERANCE) / r);
    }
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++)
        expect(gap(at[i], at[j])).toBeGreaterThanOrEqual(PIN);
  });

  test("SG-3 twelve legs lie on the spiral, one after the other outwards", async ({
    page,
    map,
    mock,
  }) => {
    const centre = await openSpider(page, map, mock, 12);
    const at = await around(page, spiderIds(12), centre);
    const model = spiral(12);
    at.forEach((p, i) => {
      expect(
        gap(p, model[i]),
        `leg ${i + 1} off its place on the spiral`
      ).toBeLessThanOrEqual(TOLERANCE);
    });
    for (let i = 1; i < at.length; i++)
      expect(
        length(at[i]),
        `leg ${i + 1} is further out than leg ${i}`
      ).toBeGreaterThan(length(at[i - 1]));
    for (let i = 1; i < at.length; i++)
      expect(
        gap(at[i], at[i - 1]),
        `legs ${i} and ${i + 1} stay apart`
      ).toBeGreaterThanOrEqual(PIN);
  });

  test("SG-5 the legs of a spiral keep clear of the bubble and of each other", async ({
    page,
    map,
    mock,
  }) => {
    const centre = await openSpider(page, map, mock, 12);
    const at = await around(page, spiderIds(12), centre);
    for (let i = 0; i < at.length; i++)
      expect(
        length(at[i]),
        `leg ${i + 1} clear of the bubble`
      ).toBeGreaterThanOrEqual(CLUSTER_RADIUS + DOT_RADIUS);
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++)
        expect(
          gap(at[i], at[j]),
          `legs ${i + 1} and ${j + 1} do not overlap`
        ).toBeGreaterThanOrEqual(PIN);
  });

  test("SG-4 a click on a leg opens that location's page", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await spiderfy(page, map, false);
    await expect(legs(page)).toHaveCount(3);
    const a = await legCenter(page, SAME_A);
    await page.mouse.click(a.x, a.y);
    await expect(page).toHaveURL(/\/ort\/location-same-address-a-de$/);
  });
});

test.describe("spiderfy around its bubble", {
  tag: ["@desktop", "@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("SG-6 the legs are centred on the bubble that shows, and its count is the number of legs", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await spiderfy(page, map, isTouch(info));
    await map.waitForMapReady();
    const at = await around(page, [SAME_A, SAME_B, SAME_NEXT], { x: 0, y: 0 });
    const centre = {
      x: (at[0].x + at[1].x + at[2].x) / 3,
      y: (at[0].y + at[1].y + at[2].y) / 3,
    };
    // the bubbles drawn now, once the camera has stopped: the one nearest to the middle of the legs is the one they surround
    const bubbles = await placed(map, "clusters");
    bubbles.sort((a, b) => gap(a.at, centre) - gap(b.at, centre));
    expect(bubbles.length, "a bubble is drawn under the legs").toBeGreaterThan(
      0
    );
    expect(
      gap(bubbles[0].at, centre),
      "the legs' middle is off the bubble's centre"
    ).toBeLessThanOrEqual(TOLERANCE);
    expect(
      Number(bubbles[0].feature.properties.point_count),
      "the bubble's count against the legs shown"
    ).toBe(at.length);
  });
});
