import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { declineTracking, shellReady, swipe } from "../shell/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";
import { must } from "../../support/must";

// Visual baselines of the app shell (D45): the map page at the five header looks, the 404 and the 500 page at phone and
// desktop; English once for the map page. Two shots with the real map style, the canvas hidden.

const SHELL_BANDS = [
  "@mobile",
  "@tablet",
  "@tablet-landscape",
  "@desktop",
  "@desktop-l",
];

const CONSENT_BANNER = "visual: consent banner";

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }, testInfo) => {
  test.setTimeout(SHOT_TIMEOUT);
  // the consent banner shot is the one that needs a fresh visitor without a stored choice
  if (!testInfo.titlePath.includes(CONSENT_BANNER))
    await declineTracking(context);
});

test.describe("visual: map page", { tag: SHELL_BANDS }, () => {
  test("/karte", async ({ page, map }) =>
    shoot(page, { path: "/karte", name: "karte", map }));
});

test.describe("visual: map page in English", { tag: ["@desktop"] }, () => {
  test("/en/map", async ({ page, map }) =>
    shoot(page, { path: "/en/map", name: "map-en", map }));
});

test.describe("visual: map page with the real map style", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.use({ mapStyle: "real" });
  // the tiles come from the cm-map container; the canvas is hidden, so the shot shows the drawer, the header and the buttons
  test("/karte with tiles, canvas hidden", async ({ page, map }) =>
    shoot(page, {
      path: "/karte",
      name: "karte-real-style",
      map,
      hideCanvas: true,
    }));
});

for (const [name, path, status] of [
  ["404 page", "/gibt-es-nicht", "404"],
  ["500 page", "/500", "500"],
] as const) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(path, async ({ page, map }) =>
      shoot(page, { path, name: status, map, layer: null, fullPage: true })
    );
  });
}

// ---- additions taken on Chakra 2 before the component swap (round chakra-3) --------------------------------------------

// The drawer slides with its own animation and ignores input while it moves, so these run on the flowing clock and wait until it stands still.
const drawer = (p: Page) => p.locator(".motionDragContainer");
const drawerLeft = async (p: Page) => must(await drawer(p).boundingBox()).x;

/** The drawer's left edge is the same in three looks in a row. */
async function drawerStill(p: Page) {
  const seen: number[] = [];
  await expect
    .poll(
      async () => {
        seen.push(await drawerLeft(p));
        return (
          seen.length >= 3 && seen.slice(-3).every((x) => x === seen.at(-1))
        );
      },
      { message: "waiting for the drawer to stand still" }
    )
    .toBe(true);
}

/** The drawer resets itself in a resize handler debounced by 350 ms: the page's own clock runs it out first. */
async function drawerReady(p: Page) {
  await expect(drawer(p)).toBeVisible();
  await p.clock.runFor(500);
}

test.describe("visual: drawer closed by a swipe", {
  tag: ["@mobile", "@tablet"],
}, () => {
  test.use({ clock: "flowing" });

  test("/en/map: swipe to the left", async ({ page, map }) =>
    shoot(page, {
      path: "/en/map",
      name: "drawer-closed-swipe",
      map,
      ready: async (p) => {
        await drawerReady(p);
        const open = await drawerLeft(p);
        await swipe(p, { x: 250, y: 300 }, { x: 60, y: 300 });
        await expect.poll(() => drawerLeft(p)).toBeLessThan(open - 100);
        await drawerStill(p);
      },
    }));
});

test.describe("visual: drawer closed by the chevron", {
  tag: ["@tablet-landscape", "@desktop"],
}, () => {
  test.use({ clock: "flowing" });

  test("/karte: the chevron hides the content", async ({ page, map }) =>
    shoot(page, {
      path: "/karte",
      name: "drawer-closed-chevron",
      map,
      ready: async (p) => {
        await drawerReady(p);
        const open = await drawerLeft(p);
        await p.getByRole("button", { name: "Hauptinhalt ausblenden" }).click();
        await expect(
          p.getByRole("button", { name: "Hauptinhalt einblenden" })
        ).toBeVisible();
        await expect.poll(() => drawerLeft(p)).toBeLessThan(open - 200);
        await drawerStill(p);
      },
    }));
});

// The phone menu fades in (0.3 s); the shot waits for it to be solid.
test.describe("visual: phone menu open", { tag: ["@mobile"] }, () => {
  test.use({ clock: "flowing" });

  test("/en/map: the open menu", async ({ page, map }) =>
    shoot(page, {
      path: "/en/map",
      name: "phone-menu-open",
      map,
      ready: async (p) => {
        await p
          .getByRole("navigation", { name: "toolbar" })
          .getByRole("button", { name: "Open menu" })
          .click();
        const panel = p.getByRole("navigation", { name: "primary navigation" });
        await expect(panel).toBeVisible();
        await expect
          .poll(
            () =>
              panel.evaluate((nav) => {
                for (let el: Element | null = nav; el; el = el.parentElement) {
                  if (getComputedStyle(el).opacity !== "1") return false;
                }
                return true;
              }),
            { message: "waiting for the menu to finish fading in" }
          )
          .toBe(true);
      },
    }));
});

// The consent banner on purpose: a fresh visitor has no stored choice, so this describe skips the "no tracking" choice
// the other shots store before the page loads.
test.describe(CONSENT_BANNER, {
  tag: ["@mobile", "@desktop"],
}, () => {
  test("/karte: the banner over the page", async ({ page, map }) => {
    await shoot(page, {
      path: "/karte",
      name: "consent-banner",
      map,
      ready: async (p) => {
        await shellReady(p);
        await expect(
          p.getByRole("region", { name: "Nutzungsverlauf" })
        ).toBeVisible();
      },
    });
  });
});
