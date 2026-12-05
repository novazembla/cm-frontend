import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { must } from "../../support/must";
import {
  areFree,
  below720,
  declineTracking,
  featureId,
  idsIn,
  openWithMap,
  recordedLocation,
  screenOf,
} from "./helpers";

// L1 the location page. Browser-only reasons: the image that really loads, and the real map (the highlight, and the
// place that is brought clear of the drawer). What the page shows (address, contact, links, events, share icons) is in
// test/locations (location-detail, location-share).

const HIGHLIGHTS = "highlights";
const PATH = "/ort/location-complete-de";
const complete = recordedLocation("location-complete-de");

async function open(
  page: Page,
  map: Parameters<typeof openWithMap>[1],
  path: string
) {
  await openWithMap(page, map, path, HIGHLIGHTS);
}

test.describe("location page: the image", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("L1-2 the hero image loads", async ({ page, map }) => {
    await open(page, map, PATH);
    const hero = page.getByRole("main").getByRole("img").first();
    await expect(hero).toBeVisible();
    await expect
      .poll(() =>
        hero.evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0
        )
      )
      .toBe(true);
  });
});

test.describe("location page: the map", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("L1-5 the map highlights the location in view", async ({
    page,
    map,
  }, info) => {
    await open(page, map, PATH);
    const spot = {
      id: complete.id,
      lng: must(complete.lng),
      lat: must(complete.lat),
    };
    await expect.poll(() => idsIn(map, HIGHLIGHTS)).toEqual([featureId(spot)]);
    const at = await screenOf(map, spot);
    const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(view.w);
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(view.h);
    // from 720 px the drawer covers the left of the map: the place is brought clear of it
    if (!below720(info)) expect((await areFree(page, [at], 10))[0]).toBe(true);
  });
});
