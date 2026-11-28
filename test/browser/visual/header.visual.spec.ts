import { test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the header at both sides of every width where it changes. The sources are `components/app/Header.tsx`,
// `hooks/useIsBreakPoint.ts` and the theme's breakpoints (`theme/tokens.ts`: sm 21em, md 45em, lg 62em, xl 75em, 2xl 120em):
//   336 px   sm: the theme's first step (the header's own values are the same on both sides; shot to prove it),
//   720 px   md: the menu button and the language buttons' wider box appear, the side padding grows,
//   992 px   lg: from here the search button is no longer in the header (the map page shows its own),
//   1200 px  xl: the main navigation moves into the header, the header grows from 60 to 80 px,
//   1360 px  the navigation is limited to 450 px up to and including 1360 px (it wraps into two lines) and runs in one line from 1361 px,
//   1920 px  2xl: the side padding goes and the header's content is 84 % wide.
// Each threshold is shot 1 px below it and at it, except 1360, whose rule reaches up to and including 1360 px (so 1360 and 1361).
// The header is the same for touch and mouse, so one project (desktop, with the window size set in the test) is enough.
// The window is resized before the page loads, so the page decides its layout at that width. The header is a clip of the page.
// English once at the narrowest and once at the widest desktop width, where the longer labels need the most room.

const WIDTHS = [
  335, 336, 719, 720, 991, 992, 1199, 1200, 1360, 1361, 1919, 1920,
];
const HEIGHT = 800;

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

test.describe("visual: header at the widths where it changes", {
  tag: ["@desktop"],
}, () => {
  for (const width of WIDTHS) {
    test(`de ${width} px`, async ({ page, map }) =>
      shoot(page, {
        path: "/gibt-es-nicht",
        name: `header-${width}`,
        viewport: { width, height: HEIGHT },
        map,
        layer: null,
        target: (p) => p.getByRole("banner"),
      }));
  }

  for (const width of [1200, 1920]) {
    test(`en ${width} px`, async ({ page, map }) =>
      shoot(page, {
        path: "/en/does-not-exist",
        name: `header-en-${width}`,
        viewport: { width, height: HEIGHT },
        map,
        layer: null,
        target: (p) => p.getByRole("banner"),
      }));
  }
});
