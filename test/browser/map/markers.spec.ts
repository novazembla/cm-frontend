import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import {
  POINT_LAYER,
  areFree,
  bringIntoView,
  closeDrawerBelow992,
  declineTracking,
  emptySpot,
  focusPin,
  freePlaced,
  freeSpot,
  geoPin,
  geojsonFeatures,
  hoverOn,
  legCenter,
  legPin,
  legs,
  isTouch,
  openMap,
  popupOf,
  press,
  putAt,
  SAME_A,
  SAME_B,
  spiderfy,
  START,
} from "./helpers";
import { must } from "../../support/must";

// M4 pin -> popup -> page, M5 clusters and spiderfy, M9 popups after a language switch.
// Pins that lead to pages are the seed locations the recorded world knows (location-complete, same address A/B).
// Browser-only: hover, tap and click on the real map. Mouse and touch are different code (primary input): desktop and phone.
// Pinned in jsdom instead (test/map/map-services.test.ts): the popup texts per language, the leg popup's link, the
// clustered view's listeners; their browser twins M4-3, M4-7, M5-4 and M5-5 are dropped.

const COMPLETE = "loc-81"; // "Location: complete"
// SAME_NEXT is five metres from A and B: one cluster with them at every zoom the map has

const titleDe = (id: string) => geoPin(id).properties.title.de;
const arrow = (page: Page) => popupOf(page).locator("a.arrow"); // the popup has no roles
const closeLink = (page: Page) => popupOf(page).locator("a.close");

test.describe("pins with a mouse", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M4-1 pointing at a pin shows its popup, leaving hides it, clicking the pin opens the location", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const at = await focusPin(page, map, COMPLETE, false);

    await hoverOn(page, at);
    await expect(popupOf(page).locator(".title")).toHaveText(titleDe(COMPLETE));
    await expect(popupOf(page)).toHaveCount(1);

    const away = await emptySpot(page, map);
    await page.mouse.move(away.x, away.y, { steps: 4 });
    await expect(popupOf(page)).toHaveCount(0);

    await page.mouse.click(at.x, at.y);
    await expect(page).toHaveURL(/\/ort\/location-complete-de$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: titleDe(COMPLETE),
        exact: true,
      })
    ).toBeVisible();
  });

  test("M4-2 clicking the popup itself opens the location too", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const at = await focusPin(page, map, COMPLETE, false);
    await hoverOn(page, at);
    await expect(popupOf(page).locator(".title")).toHaveText(titleDe(COMPLETE));
    // the mouse travels from the pin to the popup (the whole popup is the link under a mouse), as a visitor's does
    const box = must(await popupOf(page).locator(".title").boundingBox());
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
      steps: 8,
    });
    await expect(popupOf(page)).toHaveCount(1);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page).toHaveURL(/\/ort\/location-complete-de$/);
  });

  test("M4-4 on the English page the popup is in English and opens the English location page", async ({
    page,
    map,
  }) => {
    await openMap(page, map, "/en/map");
    const at = await focusPin(page, map, COMPLETE, false);
    await hoverOn(page, at);
    await expect(popupOf(page).locator(".title")).toHaveText(
      geoPin(COMPLETE).properties.title.en
    );
    await expect(arrow(page)).toHaveText("View location");
    await page.mouse.click(at.x, at.y);
    await expect(page).toHaveURL(/\/en\/location\/location-complete-en$/);
  });

  // the map is built once, with the translation helper of the first page; it must follow a later language switch
  test("M9-1 after the language switch the popup shows the English title and leads to the English page", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await page.getByRole("banner").getByRole("link", { name: /^en$/i }).click();
    await expect(page).toHaveURL(/\/en\/map$/);
    await map.waitForMapReady();
    const at = await focusPin(page, map, COMPLETE, false);
    await hoverOn(page, at);
    await expect(popupOf(page).locator(".title")).toHaveText(
      geoPin(COMPLETE).properties.title.en
    );
    await page.mouse.click(at.x, at.y);
    await expect(page).toHaveURL(/\/en\/location\/location-complete-en$/);
  });
});

test.describe("pins by touch", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M4-5 the first tap shows the popup and stays on the map, a tap on its link opens the location", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await focusPin(page, map, COMPLETE, true);

    await page.touchscreen.tap(at.x, at.y);
    await expect(popupOf(page).locator(".title")).toHaveText(titleDe(COMPLETE));
    await expect(page).toHaveURL(/\/karte$/);

    await arrow(page).tap();
    await expect(page).toHaveURL(/\/ort\/location-complete-de$/);
  });

  test("M4-6 the popup's close link hides it and the map stays where it is", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await focusPin(page, map, COMPLETE, true);
    await page.touchscreen.tap(at.x, at.y);
    await expect(popupOf(page)).toHaveCount(1);
    await closeLink(page).tap();
    await expect(popupOf(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/karte$/);
  });
});

// ---- clusters --------------------------------------------------------------------------------------------------

// the map's tiles round the coordinates of a point a little (about a metre)
const TILE = 1e-5;

/** A cluster on free canvas that holds 2 to 6 points at different places, with the geo coordinates of those points. */
async function splittableCluster(page: Page, map: MapHelper) {
  const geo = geojsonFeatures().filter((f) => f.geometry.coordinates[0] > 1);
  const screen = await page.evaluate(
    (list) => {
      const probe = window.cmMapProbe;
      if (!probe) throw new Error("the map probe is missing");
      return list.map((c) => probe.screenPoint(c[0], c[1]));
    },
    geo.map((f) => f.geometry.coordinates)
  );
  for (const cluster of await freePlaced(page, map, "clusters")) {
    const count = Number(cluster.feature.properties.point_count);
    if (count < 2 || count > 6) continue;
    const members = geo.filter(
      (_f, i) =>
        Math.hypot(screen[i].x - cluster.at.x, screen[i].y - cluster.at.y) <= 36
    );
    const places = new Set(members.map((m) => m.geometry.coordinates.join()));
    if (members.length === count && places.size > 1)
      return { cluster, members: members.map((m) => m.geometry.coordinates) };
  }
  throw new Error(
    "no cluster of 2 to 6 points at different places is on free canvas"
  );
}

test.describe("clusters", { tag: ["@mobile", "@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M5-1 a cluster click zooms in on the cluster, splits it, and leaves it clear of the drawer", async ({
    page,
    map,
  }, info) => {
    const touch = isTouch(info);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    // no padding stays on the map: the start camera's centre is the middle of the canvas, which the drawer covers on a wide screen
    await putAt(
      page,
      map,
      [START.lng, START.lat],
      START.zoom,
      await freeSpot(page)
    );
    const { cluster, members } = await splittableCluster(page, map);
    const z0 = await map.zoom();
    const [lng, lat] = must(cluster.feature.coordinates);

    await map.afterMove(() => press(page, cluster.at, touch));
    // the cluster's answer from the data worker can come after the first idle; wait until the map has settled
    await map.waitForMapReady();

    expect(await map.zoom()).toBeGreaterThan(z0 + 0.5);
    const west = Math.min(...members.map((m) => m[0]));
    const east = Math.max(...members.map((m) => m[0]));
    const south = Math.min(...members.map((m) => m[1]));
    const north = Math.max(...members.map((m) => m[1]));
    const inside = [
      ...(await map.uniqueFeatures("clusters")),
      ...(await map.uniqueFeatures(POINT_LAYER)),
    ].filter(
      (f) =>
        f.coordinates &&
        f.coordinates[0] >= west - TILE &&
        f.coordinates[0] <= east + TILE &&
        f.coordinates[1] >= south - TILE &&
        f.coordinates[1] <= north + TILE
    );
    expect(
      inside.length,
      "what the cluster's points are drawn as after the click"
    ).toBeGreaterThanOrEqual(2);

    const now = await map.screenPoint(lng, lat);
    expect(
      (await areFree(page, [now], 40))[0],
      "the cluster's place is on free canvas"
    ).toBe(true);
  });
});

// ---- spiderfy --------------------------------------------------------------------------------------------------

for (const [name, tags, touch] of [
  ["mouse", ["@desktop"], false],
  ["touch", ["@mobile"], true],
] as const) {
  test.describe(`spiderfy with ${name}`, { tag: [...tags] }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`M5-2 ${name}: clicking a deep cluster spreads its two points as legs, each with its popup`, async ({
      page,
      map,
    }, info) => {
      await openMap(page, map);
      await closeDrawerBelow992(page, info);
      await spiderfy(page, map, touch);
      for (const id of [SAME_A, SAME_B])
        await expect(legPin(page, id)).toBeVisible();

      const a = await legCenter(page, SAME_A);
      if (touch) await page.touchscreen.tap(a.x, a.y);
      else await hoverOn(page, a);
      await expect(popupOf(page).locator(".title")).toHaveText(titleDe(SAME_A));
    });
  });
}

test.describe("spiderfy legs by mouse", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M5-6 clicking a leg opens that location's page", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await spiderfy(page, map, false);
    const b = await legCenter(page, SAME_B);
    await page.mouse.click(b.x, b.y);
    await expect(page).toHaveURL(/\/ort\/location-same-address-b-de$/);
  });
});

// the cluster of three pins within metres of each other (the two same-address pins and the one next to them)
test.describe("cluster of pins that cannot split", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("clicking a cluster of three pins within metres opens its legs", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const target = geoPin(SAME_A).geometry.coordinates;
    // below zoom 18 the three pins are one cluster that never splits: the click opens its legs (at once, or after an ease to zoom 18,
    // where they open by themselves)
    await bringIntoView(page, map, target, false, 17);
    const cluster = (await freePlaced(page, map, "clusters")).find(
      (c) =>
        Math.abs(must(c.feature.coordinates)[0] - target[0]) < 3e-4 &&
        Math.abs(must(c.feature.coordinates)[1] - target[1]) < 3e-4
    );
    expect(
      Number(cluster?.feature.properties.point_count),
      "the cluster of the three pins"
    ).toBe(3);
    await map.afterMove(() => press(page, must(cluster).at, false));
    await expect(legs(page)).toHaveCount(3);
  });
});
