import { test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the content pages (D45): the home page at four bands, the other pages at phone and desktop;
// English once per route pair at desktop. The pages sit beside the map: the whole content is shot (a tall window from 720 px, a full page below).

const TOUR = "tour-complete-de";
const TOUR_LAYER = "tourStops";
const PAGES: { name: string; de: string; en: string; layer?: string }[] = [
  { name: "tours-list", de: "/touren", en: "/en/tours" },
  {
    name: "tour",
    layer: TOUR_LAYER,
    de: `/tour/${TOUR}`,
    en: "/en/tour/tour-complete-en",
  },
  {
    name: "tour-stop",
    layer: TOUR_LAYER,
    de: `/tour/${TOUR}/2`,
    en: "/en/tour/tour-complete-en/2",
  },
  {
    name: "tour-introduction",
    layer: TOUR_LAYER,
    de: `/tour/${TOUR}/0`,
    en: "/en/tour/tour-complete-en/0",
  },
  {
    name: "location",
    de: "/ort/location-complete-de",
    en: "/en/location/location-complete-en",
  },
  {
    name: "content-page",
    de: "/seite/impressum",
    en: "/en/page/page-published-en",
  },
];

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

test.describe("visual: home page", {
  tag: ["@mobile", "@tablet", "@tablet-landscape", "@desktop"],
}, () => {
  test("/", async ({ page, map }) =>
    shoot(page, { path: "/", name: "home", map }));
});

test.describe("visual: home page in English", { tag: ["@desktop"] }, () => {
  test("/en", async ({ page, map }) =>
    shoot(page, { path: "/en", name: "home-en", map }));
});

for (const { name, de, en, layer } of PAGES) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(de, async ({ page, map }) =>
      shoot(page, { path: de, name, map, layer, fullPage: true })
    );
  });
  test.describe(`visual: ${name} in English`, { tag: ["@desktop"] }, () => {
    test(en, async ({ page, map }) =>
      shoot(page, { path: en, name: `${name}-en`, map, layer, fullPage: true })
    );
  });
}
