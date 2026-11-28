import { join } from "node:path";
import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { EVENT_ALONE, closeDrawerBelow992, eventPinWorld, focusEvent, hoverOn, isTouch, openMap, popupOf } from "../map/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the filtered map page (a second route of the map page): German at phone and desktop, English once.
// The map can draw every place instead of the filter's places in some loads of the same page (the list says nine in both;
// a page test pins it), so the canvas is hidden for the shot and the shot shows the page around it.

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

test.describe("visual: filtered map page", { tag: ["@mobile", "@desktop"] }, () => {
  test("/karte/toi=3", async ({ page, map }) =>
    shoot(page, {
      path: "/karte/toi=3",
      name: "karte-filtered",
      map,
      hideCanvas: true,
      ready: async (p) => expect(p.getByText(/^9 Orte gefunden$/)).toBeVisible(),
    }));
});

test.describe("visual: filtered map page in English", { tag: ["@desktop"] }, () => {
  test("/en/map/toi=3", async ({ page, map }) =>
    shoot(page, {
      path: "/en/map/toi=3",
      name: "map-filtered-en",
      map,
      hideCanvas: true,
      ready: async (p) => expect(p.getByText(/^9 locations found$/)).toBeVisible(),
    }));
});

// The popup of an event pin: its title, the dates in Berlin time and the link. The events are written by hand in the API's shape
// (`eventPinWorld`); the pin is brought to a free spot of the map, then pointed at (desktop) or tapped (phone).
test.describe("visual: event pin popup", { tag: ["@mobile", "@desktop"] }, () => {
  test("/karte with an event popup", async ({ page, map, mock }, info) => {
    await eventPinWorld(mock);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await focusEvent(page, map, EVENT_ALONE, isTouch(info));
    if (isTouch(info)) await page.touchscreen.tap(at.x, at.y);
    else await hoverOn(page, at); // the pointer stays on the pin: the popup closes when it leaves
    await expect(page.locator(".maplibregl-popup .popup.fadeIn")).toHaveCount(1);
    await expect(popupOf(page)).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot("karte-event-popup.png", {
      animations: "disabled",
      caret: "hide",
      stylePath: [join(__dirname, "hide-dev-tools.css")],
    });
  });
});
