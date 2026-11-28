import { expect, test } from "../fixtures";
import { declineTracking, settled } from "./helpers";
import { must } from "../../support/must";

// S11 Backend errors while a page renders on the server. Browser-only reason: the real status of the answer and the
// page the server sends for it, across Next.js (fallback rendering at request time) and the mock API. What each
// getStaticProps does is pinned in test/pages/backend-errors.test.ts; the GraphQL-errors case (the pages
// throw, except for the API's NOT_FOUND answer, which stays a 404 with `revalidate: 240`) is not repeated here.
// The mock fails any request whose variables carry a reserved slug (test/mock-api/failure-triggers.mjs), whatever the
// test id; the slug pages are rendered on demand (no static paths), so only a request at run time reaches them.
// The server answers with status 500 and sends the prerendered 500 page with its props. Right after the browser has
// taken it over, the router replaces it by the route of the address; _app keeps the 500 page on screen then.
// The Apollo client retries a failed request 3 times (about 2 s), so these tests take a few seconds each.
const ERR = {
  de: {
    heading:
      "Ein interner Fehler verhindert leider die Darstellung dieses Inhaltes",
    text: "Leider konnten wir den von Ihnen angeforderten Inhalt nicht darstellen. Bitte versuchen Sie es erneut.",
  },
  en: {
    heading: "Oops, an error happened on our server",
    text: "Please try again",
  },
};

const FAILURES = {
  "an HTTP 500": "__fail-500",
  "an unreachable API": "__fail-drop",
} as const;

// one slug page per page type: [label, German path, English path]
const PAGES = [
  ["location", "/ort", "/en/location"],
  ["event", "/veranstaltung", "/en/event"],
  ["content page", "/seite", "/en/page"],
  ["tour", "/tour", "/en/tour"],
] as const;

// The server sends the 500 page, then the client takes the page over and its router hands the props on to the route of
// the address. A read before that moment sees only the server's page and proves nothing about the client. So the page
// is read only once the client has had its turn:
// all scripts are loaded and run (load), React has taken the container, and the render work that follows has been
// flushed (two animation frames and a timer turn), and the network is quiet (so the page does not change under the read).
// (settled() lives in ./helpers.)

async function expect500(
  page: import("@playwright/test").Page,
  path: string,
  lang: "de" | "en"
) {
  const res = await page.goto(path, { waitUntil: "load" });
  expect(must(res).status()).toBe(500);
  await settled(page);
  await expect(
    page.getByRole("heading", { level: 1, name: ERR[lang].heading })
  ).toBeVisible();
  await expect(page.getByText(ERR[lang].text, { exact: true })).toBeVisible();
}

test.describe("backend errors", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [failure, slug] of Object.entries(FAILURES)) {
    for (const [type, de] of PAGES) {
      test(`S11-1 ${type} (de): ${failure} while the page renders answers 500 and shows the 500 page`, async ({
        page,
      }) => {
        await expect500(page, `${de}/${slug}`, "de");
      });
    }
    test(`S11-2 tour stop (de): ${failure} while the page renders answers 500 and shows the 500 page`, async ({
      page,
    }) => {
      await expect500(page, `/tour/${slug}/1`, "de");
    });
  }

  // English once per route pair (the tour and its stop have one name)
  for (const [type, , en] of PAGES) {
    test(`S11-3 ${type} (en): an HTTP 500 while the page renders answers 500 and shows the English 500 page`, async ({
      page,
    }) => {
      await expect500(page, `${en}/__fail-500`, "en");
    });
  }
  test("S11-4 tour stop (en): an unreachable API while the page renders answers 500 and shows the English 500 page", async ({
    page,
  }) => {
    await expect500(page, "/en/tour/__fail-drop/1", "en");
  });
});
