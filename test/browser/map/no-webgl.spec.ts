import { expect, test } from "../fixtures";
import { declineTracking, withoutWebGL } from "./helpers";

// A visitor whose browser gives no WebGL. Browser-only reason: the map cannot be created without WebGL, which no jsdom shows,
// and what the page does about it is the whole page's (the framework's error boundary included).

test.describe("without WebGL", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => {
    await declineTracking(context);
    await withoutWebGL(context);
  });

  test("NW-1 the switch works: a canvas gives no WebGL context but keeps its 2d context", async ({ page }) => {
    await page.goto("/robots.txt");
    const contexts = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      return { webgl2: canvas.getContext("webgl2"), webgl: document.createElement("canvas").getContext("webgl"), twoD: document.createElement("canvas").getContext("2d") !== null };
    });
    expect(contexts).toEqual({ webgl2: null, webgl: null, twoD: true });
  });

  for (const path of ["/karte", "/en/map", "/tour/tour-complete-de"]) {
    test(`[BUG] FE-2910 NW-2 ${path} without WebGL still shows the page (header and content), not the framework's error page`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("banner")).toBeVisible({ timeout: 3000 });
      await expect(page.getByText(/Application error/)).toHaveCount(0);
    });
  }
});
