import { expect, test } from "../fixtures";
import { declineTracking } from "./helpers";

// Every page the navigation and the footer link to exists in the seed and shows a title, not the "page not found" page.

const NOT_FOUND_TITLE = /^(Seite nicht gefunden|Page not found)$/;

const LINKED = [
  { path: "/seite/inhalte-vorschlagen" },
  { path: "/seite/ueber-die-kulturkarte" },
  { path: "/seite/barrierefreiheit" },
  { path: "/seite/orte-einbinden" },
  { path: "/seite/datenschutzinformation" },
  { path: "/en/page/about-the-culture-map" },
  { path: "/en/page/usage-guidance" },
  { path: "/en/page/accessibility-information" },
  { path: "/en/page/embed-locations" },
];

test.describe("pages linked from the navigation", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const m of LINKED) {
    test(`${m.path} exists and shows a title`, async ({ page }) => {
      const response = await page.goto(m.path);
      expect(response?.status()).toBe(200);
      const h1 = page.getByRole("heading", { level: 1 });
      await expect(h1).toBeVisible();
      await expect(h1).not.toHaveText(NOT_FOUND_TITLE);
    });
  }
});
