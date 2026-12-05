import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import {
  drawnTotal,
  lookAtEventPins,
  recordedEventPinIds,
  recordedTermId,
} from "../map/helpers";
import { SHOT_TIMEOUT, codeAndPreview, previewSteady, shoot } from "./helpers";

// Visual baselines of the embed pages (D45): the three creators (full layout, code box and preview filled; the preview
// frame holds the embedded map in the flat style, which stands still once it is idle; the full layout has its own map behind the page) and the two embedded maps (LayoutLight), at phone and desktop. Embeds are German only.

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

for (const [name, path] of [
  ["search-creator", "/embed/create/search"],
  ["select-creator", "/embed/create/select"],
  ["tour-creator", "/embed/create/tour"],
] as const) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(path, async ({ page, map, mock }) =>
      shoot(page, {
        path,
        name,
        map,
        layer: null,
        fullPage: true,
        // The tour's map in the preview can draw the places of the map under the tour or not, depending on which of the page and the map
        // comes first (a page test compares the tour embed with the tour page): the shot forces the map to come last, where the
        // preview draws the tour's stops and path only. Two maps ask for their data: the page's own and the preview's.
        lateMap: name === "tour-creator" ? { mock, requests: 2 } : undefined,
        ready: async (p) => {
          await expect(p.locator('textarea[spellcheck="false"]')).toBeVisible();
          await previewSteady(p);
        },
      })
    );
  });
}

for (const [name, path] of [
  ["embedded-map", "/embed/search"],
  ["embedded-tour", "/embed/tour/tour-complete-de"],
] as const) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(path, async ({ page, map, mock }) =>
      shoot(page, {
        path,
        name,
        map,
        // the map of the embedded tour comes last, so it draws the tour's stops and path without the places of the map (see above)
        lateMap: path.includes("/tour/") ? { mock, requests: 1 } : undefined,
        layer: path.includes("/tour/") ? "tourStops" : undefined,
        shell: (p) => p.getByRole("link", { name: /KULTURKARTE/ }).first(),
      })
    );
  });
}

// The embedded search map filtered by the "Veranstaltungsort" term, as the search creator writes the address: the five own-place event
// pins and no location, in a fixed view. The shot waits for the filtered state.
test.describe("visual: embedded-map filtered by the event place term", {
  tag: ["@desktop"],
}, () => {
  test("/embed/search/toi=<event place term>", async ({ page, map }) =>
    shoot(page, {
      path: `/embed/search/toi=${recordedTermId("Veranstaltungsort")}`,
      name: "embedded-map-event-place",
      map,
      shell: (p) => p.getByRole("link", { name: /KULTURKARTE/ }).first(),
      ready: async () => {
        await expect
          .poll(
            async () => {
              await lookAtEventPins(map, 12);
              return drawnTotal(map);
            },
            { message: "only the event pins are drawn" }
          )
          .toBe(recordedEventPinIds().length);
      },
    }));
});

// The creator pages are translated (the code they make is German only): the tour creator once in English, desktop.
test.describe("visual: tour-creator in English", { tag: ["@desktop"] }, () => {
  test("/en/embed/create/tour", async ({ page, map, mock }) =>
    shoot(page, {
      path: "/en/embed/create/tour",
      name: "tour-creator-en",
      map,
      layer: null,
      target: codeAndPreview, // the code box and the preview, which lie below the first screen
      lateMap: { mock, requests: 2 }, // the page's map and the preview's map come last: see above
      ready: async (p) => {
        await expect(p.locator('textarea[spellcheck="false"]')).toBeVisible();
        await previewSteady(p);
      },
    }));
});
