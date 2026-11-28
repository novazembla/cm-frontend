import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { declineTracking } from "../shell/helpers";
import { expectRendered, type Landmark } from "./expect-rendered";

// Render check of the embed creators (full layout) and the embedded map pages (LayoutLight: no header, a logo link and
// the map). Embeds are German only, so there is no English run.

const header: Landmark = {
  name: "header",
  locator: (p) => p.getByRole("banner"),
  fit: "viewport",
};
const main: Landmark = {
  name: "main content",
  locator: (p) => p.getByRole("main"),
};
const toolbar: Landmark = {
  name: "toolbar",
  locator: (p) => p.getByRole("navigation", { name: "Werkzeuge" }),
  fit: "viewport",
};
const code: Landmark = {
  name: "embed code",
  locator: (p) => p.locator('textarea[spellcheck="false"]'),
};
const preview: Landmark = {
  name: "preview frame",
  locator: (p) => p.locator("iframe"),
};

const logo: Landmark = {
  name: "logo",
  locator: (p) => p.getByRole("link", { name: /KULTURKARTE/ }),
};
const map: Landmark = {
  name: "map",
  locator: (p) => p.locator(".maplibregl-canvas"),
  fit: "viewport",
};

const forBand = (band: BandName, ...list: Landmark[]) =>
  BANDS[band].width < 720 ? [header, toolbar, ...list] : [header, ...list];

for (const [name, path] of [
  ["search creator", "/embed/create/search"],
  ["select creator", "/embed/create/select"],
  ["tour creator", "/embed/create/tour"],
] as const) {
  test.describe(`render check: ${name}`, {
    tag: ["@mobile", "@desktop"],
  }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`${path} draws header, options, code and preview`, async ({
      page,
    }, testInfo) => {
      const band = testInfo.project.name as BandName;
      await expectRendered(page, {
        path,
        ready: async () => {
          await expect(code.locator(page)).toBeVisible();
        },
        landmarks: forBand(band, main, code, preview),
      });
    });
  });
}

for (const [name, path] of [
  ["embedded map", "/embed/search"],
  ["embedded tour", "/embed/tour/tour-complete-de"],
] as const) {
  test.describe(`render check: ${name}`, {
    tag: ["@mobile", "@desktop"],
  }, () => {
    test.beforeEach(async ({ context }) => declineTracking(context));

    test(`${path} draws logo and map, without the site frame`, async ({
      page,
      map: mapHelper,
    }) => {
      await expectRendered(page, {
        path,
        shell: (p) => logo.locator(p).first(),
        ready: async () => {
          await mapHelper.waitForCanvas();
          await mapHelper.waitForIdle();
        },
        landmarks: [logo, map],
      });
      await expect(page.getByRole("banner")).toHaveCount(0);
    });
  });
}
