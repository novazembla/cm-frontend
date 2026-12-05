import { expect, test } from "../fixtures";
import {
  POINT_LAYER,
  bandOf,
  closeDrawerBelow992,
  declineTracking,
  geojsonFeatures,
  isTouch,
  openMap,
} from "./helpers";
import { must } from "../../support/must";

// M1 the map loads and its controls per band, M6 the zoom buttons. The flat style: no tiles, the app's own points.
// Browser-only: the real map object and applied layout. The control column switches at 720 px (location button, phones only)
// and at 992 px (search toggle), so M1-2 runs one band on each side of each switch; the rest runs at desktop.

const controls = (page: import("@playwright/test").Page) =>
  page.getByRole("navigation", {
    name: "Schnellsuche und Kartennavigation (wenn sichtbar)",
    includeHidden: true,
  });

test.describe("map loads and controls", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M1-1 the map draws the points of /geojson: every drawn point is one of them, and clusters carry counts", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    expect(await map.hasLayer("clusters")).toBe(true);
    expect(await map.hasLayer(POINT_LAYER)).toBe(true);

    const known = new Set(geojsonFeatures().map((f) => f.properties.id));
    const singles = await map.uniqueFeatures(POINT_LAYER);
    const clusters = await map.uniqueFeatures("clusters");
    expect(singles.length + clusters.length).toBeGreaterThan(0);
    for (const s of singles)
      expect(
        known.has(String(s.properties.id)),
        `drawn point ${s.properties.id}`
      ).toBe(true);
    for (const c of clusters)
      expect(Number(c.properties.point_count)).toBeGreaterThanOrEqual(2);

    // nothing is drawn from outside the map's limits: the point without coordinates sits at 0,0
    for (const f of [...singles, ...clusters]) {
      expect(must(f.coordinates)[0], "longitude").toBeGreaterThan(12);
    }
  });

  test("M6-1 the zoom buttons zoom one level in and out around the centre", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const nav = controls(page);
    const z0 = await map.zoom();
    const c0 = await map.center();

    await map.afterMove(() =>
      nav
        .getByRole("button", { name: "Karte vergrößern", includeHidden: true })
        .click()
    );
    expect(await map.zoom()).toBeCloseTo(z0 + 1, 1);
    const c1 = await map.center();
    expect(c1.lng).toBeCloseTo(c0.lng, 5);
    expect(c1.lat).toBeCloseTo(c0.lat, 5);

    await map.afterMove(() =>
      nav
        .getByRole("button", { name: "Karte verkleinern", includeHidden: true })
        .click()
    );
    expect(await map.zoom()).toBeCloseTo(z0, 1);
    const c2 = await map.center();
    expect(c2.lng).toBeCloseTo(c0.lng, 5);
    expect(c2.lat).toBeCloseTo(c0.lat, 5);
  });
});

test.describe("control column per band", {
  tag: ["@mobile", "@phablet-landscape", "@tablet-landscape"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M1-2 the control column holds zoom buttons on every band, the location button only on touch phones, the search toggle from 992 px", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const nav = controls(page);
    await expect(
      nav.getByRole("button", { name: "Karte vergrößern", includeHidden: true })
    ).toHaveCount(1);
    await expect(
      nav.getByRole("button", {
        name: "Karte verkleinern",
        includeHidden: true,
      })
    ).toHaveCount(1);

    const { width } = bandOf(info);
    const phone = width < 720 && isTouch(info);
    await expect(
      nav.getByRole("button", {
        name: "Mein Standort anzeigen",
        includeHidden: true,
      })
    ).toHaveCount(phone ? 1 : 0);
    // the toggle is drawn twice (one button for each state, cross-faded)
    await expect(nav.locator('button[aria-controls="search"]')).toHaveCount(
      width >= 992 ? 2 : 0
    );
    // the column is visible once the map is loaded and, below 720 px, the drawer is out of the way
    await expect(nav).toHaveCSS("opacity", "1");
  });
});

// FE-907: the geojson request has no error handling, so the map never finishes loading
test.describe("map without points", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M1-3 when /geojson fails, the map is still usable: the control column appears", async ({
    page,
    map,
    mock,
  }, info) => {
    await mock.override("GET /geojson", { status: 500, body: "boom" });
    await page.goto("/karte");
    await map.waitForCanvas();
    await map.waitForIdle();
    await closeDrawerBelow992(page, info);
    await expect(controls(page)).toHaveCSS("opacity", "1");
  });
});
