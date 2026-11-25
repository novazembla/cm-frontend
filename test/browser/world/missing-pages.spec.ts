import { expect, test } from "../fixtures";
import { declineTracking } from "./helpers";

// The navigation and the footer link to pages the seed does not have. A linked page has to exist and show a title;
// today each of them answers with the "page not found" page.

const NOT_FOUND_TITLE = /^(Seite nicht gefunden|Page not found)$/;

const MISSING = [
  { id: "FE-101", path: "/seite/inhalte-vorschlagen" },
  { id: "FE-102", path: "/seite/ueber-die-kulturkarte" },
  { id: "FE-103", path: "/seite/barrierefreiheit" },
  { id: "FE-104", path: "/seite/orte-einbinden" },
  { id: "FE-105", path: "/seite/datenschutzinformation" },
  { id: "FE-106", path: "/en/page/about-the-culture-map" },
  { id: "FE-107", path: "/en/page/usage-guidance" },
  { id: "FE-108", path: "/en/page/accessibility-information" },
  { id: "FE-109", path: "/en/page/embed-locations" },
];

test.describe("pages linked from the navigation", { tag: ["@mobile", "@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const m of MISSING) {
    test(`[BUG] ${m.id} ${m.path} exists and shows a title`, async ({ page }) => {
      const response = await page.goto(m.path);
      expect(response?.status()).toBe(200);
      const h1 = page.getByRole("heading", { level: 1 });
      await expect(h1).toBeVisible();
      await expect(h1).not.toHaveText(NOT_FOUND_TITLE);
    });
  }
});
