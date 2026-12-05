import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "../fixtures";
import { declineTracking, withoutWebGL } from "./helpers";

const notice = (lang: "de" | "en"): string =>
  JSON.parse(
    readFileSync(
      join(__dirname, `../../../public/locales/${lang}/common.json`),
      "utf8"
    )
  ).map.unavailable;

// A visitor whose browser gives no WebGL. Browser-only reason: the map cannot be created without WebGL, which no jsdom shows,
// and what the page does about it is the whole page's (the framework's error boundary included).

test.describe("without WebGL", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => {
    await declineTracking(context);
    await withoutWebGL(context);
  });

  test("NW-1 the switch works: a canvas gives no WebGL context but keeps its 2d context", async ({
    page,
  }) => {
    await page.goto("/robots.txt");
    const contexts = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      return {
        webgl2: canvas.getContext("webgl2"),
        webgl: document.createElement("canvas").getContext("webgl"),
        twoD: document.createElement("canvas").getContext("2d") !== null,
      };
    });
    expect(contexts).toEqual({ webgl2: null, webgl: null, twoD: true });
  });

  for (const path of ["/karte", "/en/map", "/tour/tour-complete-de"]) {
    test(`NW-2 ${path} without WebGL still shows the page (header and content), not the framework's error page`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page.getByRole("banner")).toBeVisible({ timeout: 3000 });
      await expect(page.getByText(/Application error/)).toHaveCount(0);
    });
  }

  // The notice stands in the map area, outside the aria-hidden map wrapper, so it is reachable by role.
  const cases: [string, string, "de" | "en"][] = [
    ["NW-3 the map page", "/karte", "de"],
    ["NW-4 the map page in English", "/en/map", "en"],
    ["NW-5 the tour page in English", "/en/tour/tour-complete-de", "en"],
  ];
  for (const [title, path, lang] of cases) {
    test(`${title} shows the notice in the map area`, async ({ page }) => {
      await page.goto(path);
      await expect(
        page.getByRole("status").filter({ hasText: notice(lang) })
      ).toBeVisible({ timeout: 3000 });
    });
  }

  test("NW-6 an embedded map page shows the notice and no error page", async ({
    page,
  }) => {
    await page.goto("/embed/tour/tour-complete-de");
    await expect(
      page.getByRole("status").filter({ hasText: notice("de") })
    ).toBeVisible({ timeout: 3000 });
    await expect(page.getByText(/Application error/)).toHaveCount(0);
  });

  test("NW-7 a detail page shows its content and the notice in the map area", async ({
    page,
  }) => {
    await page.goto("/ort/location-complete-de");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({
      timeout: 3000,
    });
    await expect(
      page.getByRole("status").filter({ hasText: notice("de") })
    ).toBeVisible({ timeout: 3000 });
  });
});
