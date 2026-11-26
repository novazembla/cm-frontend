import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import { SAME_A, SPIDER_PLACE, closeDrawerBelow992, declineTracking, hoverOn, isTouch, legCenter, openMap, popupOf, spiderIds, spiderWorld, spiderfy } from "../map/helpers";
import { SHOT_TIMEOUT } from "./helpers";

// Visual baselines of the spiderfy: the circle of the two same-address places, the spiral of twelve places at one address, and a
// leg's popup open on the circle. Browser-only reason: the legs are DOM markers on the real map (WebGL). The flat style, the clock
// fixed. Each state exists twice: with the canvas (what a visitor sees; a new renderer changes its antialiasing) and with the
// canvas hidden (only the legs, pins and popup: where they sit must not change with the map library), at phone and desktop.

const HIDE_CANVAS = join(__dirname, "hide-canvas.css");
const HIDE_DEV_TOOLS = join(__dirname, "hide-dev-tools.css");

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

type State = "circle" | "spiral" | "popup";

async function stage(page: Page, map: MapHelper, mock: MockApi, info: TestInfo, state: State) {
  const touch = isTouch(info);
  if (state === "spiral") await spiderWorld(mock);
  await openMap(page, map);
  await closeDrawerBelow992(page, info);
  if (state === "spiral") await spiderfy(page, map, touch, SPIDER_PLACE, 12);
  else await spiderfy(page, map, touch);
  await map.waitForMapReady(); // the click also eases the camera in
  await expect(page.locator(".spider-leg-container.fadeIn")).toHaveCount(state === "spiral" ? spiderIds().length : 2);
  if (state === "popup") {
    const leg = await legCenter(page, SAME_A);
    if (touch) await page.touchscreen.tap(leg.x, leg.y);
    else await hoverOn(page, leg); // the pointer stays on the leg: the popup closes when it leaves
    await expect(page.locator(".maplibregl-popup .popup.fadeIn")).toHaveCount(1);
    await expect(popupOf(page)).toHaveCount(1);
  } else {
    await page.mouse.move(-1, -1);
  }
  await page.evaluate(() => document.fonts.ready);
}

for (const [name, hideCanvas] of [
  ["with the canvas", false],
  ["without the canvas", true],
] as const) {
  const suffix = hideCanvas ? "-nocanvas" : "";
  test.describe(`visual: spiderfy ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    for (const [state, file] of [
      ["circle", "spiderfy-circle"],
      ["spiral", "spiderfy-spiral"],
      ["popup", "spiderfy-popup"],
    ] as const) {
      test(`${state}`, async ({ page, map, mock }, info) => {
        await stage(page, map, mock, info, state);
        await expect(page).toHaveScreenshot(`${file}${suffix}.png`, {
          animations: "disabled",
          caret: "hide",
          stylePath: hideCanvas ? [HIDE_CANVAS, HIDE_DEV_TOOLS] : [HIDE_DEV_TOOLS],
        });
      });
    }
  });
}
