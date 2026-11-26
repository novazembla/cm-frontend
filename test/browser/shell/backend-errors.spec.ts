import { expect, test } from "../fixtures";
import { declineTracking } from "./helpers";

// S11 Backend errors while a page renders on the server. Browser-only reason: the real status of the answer and the
// page the server sends for it, across Next.js (fallback rendering at request time) and the mock API. What each
// getStaticProps does is pinned in test/pages/backend-errors.test.ts; the GraphQL-errors case is a [BUG] there
// (the pages answer 404 or render without data) and is not repeated here: the cached 404 is `notFound` with `revalidate: 240`.
// The mock fails any request whose variables carry a reserved slug (test/mock-api/failure-triggers.mjs), whatever the
// test id; the slug pages are rendered on demand (no static paths), so only a request at run time reaches them.
// Today the status is right, but the page the visitor gets is not the 500 page: Next.js renders it without the props
// of its getStaticProps (no settings, no translations), the render crashes on the server, and the browser shows
// "Application error: a client-side exception". The tests are [BUG] FE-1315 and assert the status first.
// The Apollo client retries a failed request 3 times (about 2 s), so these tests take a few seconds each.
const ERR = {
  de: {
    heading: "Ein interner Fehler verhindert leider die Darstellung dieses Inhaltes",
    text: "Leider konnten wir den von Ihnen angeforderten Inhalt nicht darstellen. Bitte versuchen Sie es erneut.",
  },
  en: { heading: "Oops, an error happened on our server", text: "Please try again" },
};

const FAILURES = { "an HTTP 500": "__fail-500", "an unreachable API": "__fail-drop" } as const;

// one slug page per page type: [label, German path, English path]
const PAGES = [
  ["location", "/ort", "/en/location"],
  ["event", "/veranstaltung", "/en/event"],
  ["content page", "/seite", "/en/page"],
  ["tour", "/tour", "/en/tour"],
] as const;

// The server sends the 500 page, then the client takes the page over and the route's component throws. A read before
// that moment sees the server's page and passes by chance. So the page is read only once the client has had its turn:
// all scripts are loaded and run (load), React has taken the container, and the render work that follows has been
// flushed (two animation frames and a timer turn), and the network is quiet (so the page does not change under the read).
async function settled(page: import("@playwright/test").Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => {
    const root = document.getElementById("__next");
    return !!root && Object.keys(root).some((k) => k.startsWith("__reactContainer"));
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0))),
      ),
  );
}

async function expect500(page: import("@playwright/test").Page, path: string, lang: "de" | "en") {
  const res = await page.goto(path, { waitUntil: "load" });
  expect(res!.status()).toBe(500);
  await settled(page);
  await expect(page.getByRole("heading", { level: 1, name: ERR[lang].heading })).toBeVisible();
  await expect(page.getByText(ERR[lang].text, { exact: true })).toBeVisible();
}

test.describe("backend errors", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [failure, slug] of Object.entries(FAILURES)) {
    for (const [type, de] of PAGES) {
      test(`[BUG] FE-1315 S11-1 ${type} (de): ${failure} while the page renders answers 500 and shows the 500 page`, async ({ page }) => {
        await expect500(page, `${de}/${slug}`, "de");
      });
    }
    test(`[BUG] FE-1315 S11-2 tour stop (de): ${failure} while the page renders answers 500 and shows the 500 page`, async ({ page }) => {
      await expect500(page, `/tour/${slug}/1`, "de");
    });
  }

  // English once per route pair (the tour and its stop have one name)
  for (const [type, , en] of PAGES) {
    test(`[BUG] FE-1315 S11-3 ${type} (en): an HTTP 500 while the page renders answers 500 and shows the English 500 page`, async ({ page }) => {
      await expect500(page, `${en}/__fail-500`, "en");
    });
  }
  test("[BUG] FE-1315 S11-4 tour stop (en): an unreachable API while the page renders answers 500 and shows the English 500 page", async ({ page }) => {
    await expect500(page, "/en/tour/__fail-drop/1", "en");
  });
});
