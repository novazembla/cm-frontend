import { join } from "node:path";
import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import {
  EVENT_ALONE,
  closeDrawerBelow992,
  drawnTotal,
  eventPinWorld,
  focusEvent,
  hoverOn,
  isTouch,
  lookAtEventPins,
  openMap,
  popupOf,
  recordedEventPinIds,
} from "../map/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the filtered map page (a second route of the map page): German at phone and desktop, English once.
// The map can draw every place instead of the filter's places in some loads of the same page (the list says nine in both;
// a page test pins it), so the canvas is hidden for the shot and the shot shows the page around it.

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

test.describe("visual: filtered map page", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test("/karte/toi=3", async ({ page, map }) =>
    shoot(page, {
      path: "/karte/toi=3",
      name: "karte-filtered",
      map,
      hideCanvas: true,
      ready: async (p) =>
        expect(p.getByText(/^9 Orte gefunden$/)).toBeVisible(),
    }));
});

test.describe("visual: filtered map page in English", {
  tag: ["@desktop"],
}, () => {
  test("/en/map/toi=3", async ({ page, map }) =>
    shoot(page, {
      path: "/en/map/toi=3",
      name: "map-filtered-en",
      map,
      hideCanvas: true,
      ready: async (p) =>
        expect(p.getByText(/^9 locations found$/)).toBeVisible(),
    }));
});

// The map filtered by the "Veranstaltungsort" term: the panel shows the term ticked and the map the five own-place event pins and no
// location. The canvas stays in the picture (the pins are the point); the camera is set to a fixed view that puts the five points in
// the part of the map the drawer leaves free. The shot waits for the filtered state, so it cannot be taken of an unfiltered map.
const EVENT_PINS = recordedEventPinIds();

// The term is ticked in the panel, as a visitor does: opening the filtered address directly can leave the map drawing every
// location (a known bug of the filtered address), which is not what this shot is about.
for (const [name, path, section, term] of [
  [
    "karte-event-place-filtered",
    "/karte",
    "Einrichtungsart",
    "Veranstaltungsort",
  ],
  [
    "map-event-place-filtered-en",
    "/en/map",
    "Type of institution",
    "Event location",
  ],
] as const) {
  test.describe(`visual: map filtered by the event place term (${name})`, {
    tag: ["@desktop"],
  }, () => {
    test(path, async ({ page, map }) =>
      shoot(page, {
        path,
        name,
        map,
        ready: async (p) => {
          const header = p.getByRole("button", { name: section, exact: true });
          if ((await header.getAttribute("aria-expanded")) !== "true")
            await header.click();
          await p.locator("form").getByText(term, { exact: true }).click();
          await expect(
            p.getByRole("checkbox", { name: term }),
            "the term is in the panel and ticked"
          ).toBeChecked();
          await expect
            .poll(
              async () => {
                await lookAtEventPins(map, 12, 0.062);
                return drawnTotal(map);
              },
              { message: "only the event pins are drawn" }
            )
            .toBe(EVENT_PINS.length);
        },
      })
    );
  });
}

// The popup of an event pin: its title, the dates in Berlin time and the link. The events are written by hand in the API's shape
// (`eventPinWorld`); the pin is brought to a free spot of the map, then pointed at (desktop) or tapped (phone).
test.describe("visual: event pin popup", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test("/karte with an event popup", async ({ page, map, mock }, info) => {
    await eventPinWorld(mock);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const at = await focusEvent(page, map, EVENT_ALONE, isTouch(info));
    if (isTouch(info)) await page.touchscreen.tap(at.x, at.y);
    else await hoverOn(page, at); // the pointer stays on the pin: the popup closes when it leaves
    await expect(page.locator(".maplibregl-popup .popup.fadeIn")).toHaveCount(
      1
    );
    await expect(popupOf(page)).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot("karte-event-popup.png", {
      animations: "disabled",
      caret: "hide",
      stylePath: [join(__dirname, "hide-dev-tools.css")],
    });
  });
});
