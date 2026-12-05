import { expect, test } from "../fixtures";
import { declineTracking, PATHS, shellReady } from "./helpers";

// S9 skip link and keyboard path through the header (desktop: the header carries the navigation). Browser-only reason:
// the real Tab order and the skip link's visibility on focus. Its German name is pinned in test/app-shell/error-pages.test.tsx.
test.describe("skip link and keyboard path", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context, page }) => {
    await declineTracking(context);
    await page.goto(PATHS.notFoundEn);
    await shellReady(page);
  });

  test("S9-1 the first Tab stop is the skip link, and it becomes visible", async ({
    page,
  }) => {
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toHaveCSS("opacity", "0");
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await expect(skip).toHaveCSS("opacity", "1");
  });

  test("S9-2 the skip link leads to the main content", async ({ page }) => {
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#content$/);
    await expect(page.getByRole("main")).toBeVisible();
  });

  test("S9-4 after the skip link the path runs through the logo, the navigation and the language link", async ({
    page,
  }) => {
    const names: string[] = [];
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press("Tab");
      names.push(
        await page.evaluate(() =>
          (document.activeElement?.textContent ?? "")
            .replace(/\s+/g, " ")
            .trim()
        )
      );
    }
    expect(names).toEqual([
      "Skip to content",
      "CULTURE MAP Lichtenberg",
      "Map",
      "Tours",
      "Suggest a location",
      "About the Map",
      "de",
    ]);
  });
});
