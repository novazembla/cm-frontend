import { test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the app shell (D45): the map page at the five header looks, the 404 and the 500 page at phone and
// desktop; English once for the map page. Two shots with the real map style, the canvas hidden.

const SHELL_BANDS = ["@mobile", "@tablet", "@tablet-landscape", "@desktop", "@desktop-l"];

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

test.describe("visual: map page", { tag: SHELL_BANDS }, () => {
  test("/karte", async ({ page, map }) => shoot(page, { path: "/karte", name: "karte", map }));
});

test.describe("visual: map page in English", { tag: ["@desktop"] }, () => {
  test("/en/map", async ({ page, map }) => shoot(page, { path: "/en/map", name: "map-en", map }));
});

test.describe("visual: map page with the real map style", { tag: ["@mobile", "@desktop"] }, () => {
  test.use({ mapStyle: "real" });
  // the tiles come from the cm-map container; the canvas is hidden, so the shot shows the drawer, the header and the buttons
  test("/karte with tiles, canvas hidden", async ({ page, map }) => shoot(page, { path: "/karte", name: "karte-real-style", map, hideCanvas: true }));
});

for (const [name, path, status] of [
  ["404 page", "/gibt-es-nicht", "404"],
  ["500 page", "/500", "500"],
] as const) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(path, async ({ page, map }) => shoot(page, { path, name: status, map, layer: null, fullPage: true }));
  });
}
