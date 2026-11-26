import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { PATH } from "../forms/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the suggestion forms (D45, D62): both forms at phone and desktop (the whole page at phone width,
// the viewport from 720 px); English once for the route pair, for each form; the event form's own date picker open, desktop.
// Both forms sit in the full layout, so the map behind them has to be there and idle.

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

for (const [name, path] of [
  ["location-form", PATH.location.de],
  ["event-form", PATH.event.de],
] as const) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(path, async ({ page, map }) => shoot(page, { path, name, map, layer: null, fullPage: true }));
  });
}

test.describe("visual: suggestion forms in English", { tag: ["@desktop"] }, () => {
  test(PATH.location.en, async ({ page, map }) => shoot(page, { path: PATH.location.en, name: "location-form-en", map, layer: null, fullPage: true }));
  // the event form has no English route name; its texts are English under /en
  test(PATH.event.en, async ({ page, map }) => shoot(page, { path: PATH.event.en, name: "event-form-en", map, layer: null, fullPage: true }));
});

// The date picker of the event's dates table (components/modules/suggest-event-dates.tsx): the calendar opens under its field.
test.describe("visual: event form with its date picker open", { tag: ["@desktop"] }, () => {
  test(`${PATH.event.de}: the first date's calendar`, async ({ page, map }) =>
    shoot(page, {
      path: PATH.event.de,
      name: "event-form-date-picker",
      map,
      layer: null,
      keepScroll: true,
      ready: async (p) => {
        await p.locator("table input[readonly]").first().click();
        await expect(p.locator(".Popover")).toBeVisible();
      },
    }));
});
