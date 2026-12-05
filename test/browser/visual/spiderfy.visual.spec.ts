import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import type { MockApi } from "../fixtures/mock-api";
import {
  SAME_A,
  SPIDER_PLACE,
  closeDrawerBelow992,
  declineTracking,
  hoverOn,
  isTouch,
  legCenter,
  openMap,
  popupOf,
  spiderIds,
  spiderWorld,
  spiderfy,
} from "../map/helpers";
import { SHOT_TIMEOUT } from "./helpers";

// Visual baselines of the spiderfy: the circle of the two same-address places, the spiral of twelve places at one address, and a
// leg's popup open on the circle. Browser-only reason: the legs are DOM markers on the real map (WebGL). The flat style, the clock
// fixed, at phone and desktop. The shots include the canvas (what a visitor sees; a new renderer changes its antialiasing).

const HIDE_DEV_TOOLS = join(__dirname, "hide-dev-tools.css");

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

type State = "circle" | "spiral" | "popup";

async function stage(
  page: Page,
  map: MapHelper,
  mock: MockApi,
  info: TestInfo,
  state: State
) {
  const touch = isTouch(info);
  if (state === "spiral") await spiderWorld(mock);
  await openMap(page, map);
  await closeDrawerBelow992(page, info);
  if (state === "spiral")
    await spiderfy(page, map, touch, SPIDER_PLACE, 12, 12);
  else await spiderfy(page, map, touch);
  await map.waitForMapReady(); // the legs open by themselves once the map rests at 18
  await expect(page.locator(".spider-leg-container.fadeIn")).toHaveCount(
    state === "spiral" ? spiderIds().length : 3
  );
  if (state === "popup") {
    const leg = await legCenter(page, SAME_A);
    if (touch) await page.touchscreen.tap(leg.x, leg.y);
    else await hoverOn(page, leg); // the pointer stays on the leg: the popup closes when it leaves
    await expect(page.locator(".maplibregl-popup .popup.fadeIn")).toHaveCount(
      1
    );
    await expect(popupOf(page)).toHaveCount(1);
  } else {
    await page.mouse.move(-1, -1);
  }
  await page.evaluate(() => document.fonts.ready);
}

test.describe("visual: spiderfy", { tag: ["@mobile", "@desktop"] }, () => {
  for (const [state, file] of [
    ["circle", "spiderfy-circle"],
    ["spiral", "spiderfy-spiral"],
    ["popup", "spiderfy-popup"],
  ] as const) {
    test(`${state}`, async ({ page, map, mock }, info) => {
      await stage(page, map, mock, info, state);
      await expect(page).toHaveScreenshot(`${file}.png`, {
        animations: "disabled",
        caret: "hide",
        stylePath: [HIDE_DEV_TOOLS],
      });
    });
  }
});
