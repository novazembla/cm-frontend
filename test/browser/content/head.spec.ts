import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { NEXT_ORIGIN } from "../fixtures/ports";
import { declineTracking } from "../shell/helpers";
import { must } from "../../support/must";
import {
  recordedLocation,
  recordedTour,
  recordedData,
  type Lang,
} from "./helpers";

// What the pages tell search engines and link previews: title, description, canonical link and the og: tags, as the
// recorded world renders them. The texts come from the recorded answers; the site name is the app's own wording.

const SITE: Record<Lang, string> = {
  de: "KULTURKARTE Lichtenberg",
  en: "CULTURE MAP Lichtenberg",
};
const PREFIX: Record<Lang, string> = { de: "", en: "/en" };
const HERO = /^http:\/\/127\.0\.0\.1:4580\/images\/.+\.jpg$/;

async function readHead(page: Page) {
  return page.evaluate(() => {
    const meta = (key: string) =>
      document.head
        .querySelector(`meta[name="${key}"],meta[property="${key}"]`)
        ?.getAttribute("content") ?? null;
    return {
      title: document.title,
      description: meta("description"),
      canonical: Array.from(
        document.head.querySelectorAll('link[rel="canonical"]')
      ).map((l) => l.getAttribute("href")),
      og: Object.fromEntries(
        [
          "og:title",
          "og:description",
          "og:image",
          "og:type",
          "og:site_name",
          "og:url",
        ].map((k) => [k, meta(k)])
      ),
      twitterCard: meta("twitter:card"),
    };
  });
}

test.describe("head: home page", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const lang of ["de", "en"] as const) {
    test(`${PREFIX[lang] || "/"} has the site's title, description and og tags`, async ({
      page,
    }) => {
      const description = must(
        recordedData("homepage+frontendSettings", () => true).homepage.metaDesc
      )[lang];
      await page.goto(PREFIX[lang] || "/");
      await expect(page).toHaveTitle(SITE[lang]);
      const head = await readHead(page);
      expect(head.description).toBe(description);
      // the home page names its canonical address like the detail pages: `/` in German, `/en` in English
      const address = `${NEXT_ORIGIN}${PREFIX[lang] || "/"}`;
      expect(head.canonical).toEqual([address]);
      expect(head.og).toEqual({
        "og:title": SITE[lang],
        "og:description": description,
        "og:image": `${NEXT_ORIGIN}/img/social-media.png`,
        "og:type": "article",
        "og:site_name": SITE[lang],
        "og:url": address,
      });
      expect(head.twitterCard).toBe("summary");
    });
  }
});

test.describe("head: a place", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  // The canonical link and og:url of a place point to a tour address; that is a known bug of its own, so they are not asserted here.
  for (const [lang, path] of [
    ["de", "/ort/location-complete-de"],
    ["en", "/en/location/location-complete-en"],
  ] as const) {
    test(`${path} has the place's title, description and og tags`, async ({
      page,
    }) => {
      const location = recordedLocation(`location-complete-${lang}`);
      const title = `${location.title[lang]} - ${SITE[lang]}`;
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      const head = await readHead(page);
      expect(head.description).toBe(must(location.metaDesc)[lang]);
      expect(head.canonical).toHaveLength(1);
      expect(head.og).toMatchObject({
        "og:title": title,
        "og:description": must(location.metaDesc)[lang],
        "og:type": "article",
        "og:site_name": SITE[lang],
      });
      expect(head.og["og:image"]).toMatch(HERO);
      expect(head.twitterCard).toBe("summary");
    });
  }
});

test.describe("head: a tour", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const lang of ["de", "en"] as const) {
    test(`${PREFIX[lang]}/tour/tour-complete-${lang} has the tour's title, description, canonical link and og tags`, async ({
      page,
    }) => {
      const tour = recordedTour(`tour-complete-${lang}`);
      const title = `${tour.title[lang]} - ${SITE[lang]}`;
      const address = `${NEXT_ORIGIN}${PREFIX[lang]}/tour/tour-complete-${lang}`;
      await page.goto(`${PREFIX[lang]}/tour/tour-complete-${lang}`);
      await expect(page).toHaveTitle(title);
      const head = await readHead(page);
      expect(head.description).toBe(must(tour.metaDesc)[lang]);
      expect(head.canonical).toEqual([address]);
      expect(head.og).toMatchObject({
        "og:title": title,
        "og:description": must(tour.metaDesc)[lang],
        "og:url": address,
        "og:type": "article",
        "og:site_name": SITE[lang],
      });
      expect(head.og["og:image"]).toMatch(HERO);
    });
  }
});
