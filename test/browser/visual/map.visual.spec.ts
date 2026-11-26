import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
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
