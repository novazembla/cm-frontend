import { test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { expectRendered, type Landmark } from "./expect-rendered";

// Render check of the map page with a filter in its address (D45). The bare /karte and /en/map are checked in shell.spec.ts;
// here the filtered address (a second route of the same page) is drawn with the drawer's result list and the map.

const main: Landmark = { name: "main content", locator: (p) => p.getByRole("main") };
const map: Landmark = { name: "map", locator: (p) => p.locator(".maplibregl-canvas"), fit: "viewport" };

// Console errors that the map page logs today; each has a [BUG] test elsewhere and is left out of the load check.
const KNOWN = [
  /Invalid href '\/ort\/\/' passed to next\/router/, // FE-807
  /A props object containing a "key" prop is being spread into JSX/, // FE-806
];

for (const [lang, path, tags] of [
  ["German", "/karte/toi=3", ["@mobile", "@desktop"]],
  ["English", "/en/map/toi=3", ["@desktop"]],
] as const) {
  test.describe(`render check: filtered map page in ${lang}`, { tag: [...tags] }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`${path} draws the drawer and the map`, async ({ page, map: mapHelper }) => {
      await expectRendered(page, {
        path,
        ready: async () => {
          await mapHelper.waitForCanvas();
          await mapHelper.waitForIdle();
        },
        known: KNOWN,
        landmarks: [main, map],
      });
    });
  });
}
