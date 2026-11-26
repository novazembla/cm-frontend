import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { TEXT as EVENTS, PATHS as EVENT_PATHS, declineTracking, form, isUnfilteredRefetch, openPanel } from "../events/helpers";
import { cardsGroup, recordedTour, scrollCarouselTo } from "../content/helpers";
import { codeBox } from "../embed/helpers";
import { openSearchButton, shellReady, warm } from "../shell/helpers";
import { SHOT_TIMEOUT, codeAndPreview, previewSteady, shoot } from "./helpers";

// Visual baselines of the open interactive states (the controls that look different when they are open; desktop only, the owner's narrowing): the quick
// search with its results, the calendar of the event filter, the map filter's sections, the search box of the select
// creator with its list, the highlight cards of the home page below their first viewport. Each state is shot at desktop; German, and English where
// the texts differ. Their opening steps are the ones of the page tests of the same controls.

test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

// ---- quick search -----------------------------------------------------------------------------------------------

// The search sends its request after a pause (a timer), so these run on the flowing clock.
test.describe("visual: quick search open", { tag: ["@desktop"] }, () => {
  test("de: typed text and the result list", async ({ page, map, request }) => {
    await warm(request, "/gibt-es-nicht");
    await shoot(page, {
      path: "/gibt-es-nicht",
      name: "quick-search",
      ready: async (p) => openAndType(p, map, "Location:", "/ort/location-complete-de"),
    });
  });
});

test.describe("visual: quick search open in English", { tag: ["@desktop"] }, () => {
  test("en: typed text and the result list", async ({ page, map, request }) => {
    await warm(request, "/en/does-not-exist");
    await shoot(page, {
      path: "/en/does-not-exist",
      name: "quick-search-en",
      ready: async (p) => openAndType(p, map, "Location:", "/en/location/location-complete-en"),
    });
  });
});

async function openAndType(page: Page, map: { waitForCanvas(): Promise<void>; waitForIdle(): Promise<void> }, term: string, href: string) {
  await shellReady(page);
  await map.waitForCanvas();
  await map.waitForIdle();
  await openSearchButton(page).click();
  await page.getByRole("textbox", { name: "Search" }).fill(term);
  await expect(page.locator(`a[href="${href}"]`).first()).toBeVisible();
}

// ---- the calendar of the event filter ---------------------------------------------------------------------------

test.describe("visual: event filter with the calendar open", { tag: ["@desktop"] }, () => {
  test.use({ clock: "fixed" });

  test("/veranstaltungen: date range panel, own date", async ({ page, mock, map }) => {
    await shoot(page, {
      path: EVENT_PATHS.listDe,
      name: "event-filter-calendar",
      map,
      ready: async (p) => {
        await mock.waitForRequest("events", isUnfilteredRefetch);
        await openPanel(p, EVENTS.dateRange);
        await form(p).getByText(EVENTS.own, { exact: true }).click();
        await expect(p.getByText(EVENTS.month.march, { exact: true })).toBeVisible();
      },
    });
  });
});

test.describe("visual: event filter with the calendar open, English", { tag: ["@desktop"] }, () => {
  test.use({ clock: "fixed" });

  test("/en/events: date range panel, own date", async ({ page, mock, map }) => {
    await shoot(page, {
      path: "/en/events",
      name: "event-filter-calendar-en",
      map,
      ready: async (p) => {
        await mock.waitForRequest("events", isUnfilteredRefetch);
        await openPanel(p, "Date (range)");
        await form(p).getByText("Select own date", { exact: true }).click();
        await expect(p.getByText("March 2030", { exact: true })).toBeVisible();
      },
    });
  });
});

// ---- the map filter ----------------------------------------------------------------------------------------------

test.describe("visual: map filter with every section open", { tag: ["@desktop"] }, () => {
  test.use({ clock: "fixed" });

  test("/karte: the filter form", async ({ page, map }) => {
    await shoot(page, {
      path: "/karte",
      name: "map-filter-open",
      map,
      target: (p) => p.locator("form").first(),
      ready: async (p) => {
        const closed = p.locator('form button[aria-expanded="false"]');
        // open from the last to the first: opening one moves the ones below it
        for (let i = (await closed.count()) - 1; i >= 0; i--) await closed.nth(i).click();
        await expect(closed).toHaveCount(0);
        // the sections slide open: the form's height is the same in three looks in a row
        const heights: number[] = [];
        await expect
          .poll(async () => {
            heights.push((await p.locator("form").first().boundingBox())!.height);
            return heights.length >= 3 && heights.slice(-3).every((h) => h === heights.at(-1));
          })
          .toBe(true);
      },
    });
  });
});

// ---- the select creator's search box -------------------------------------------------------------------------------

// The search box asks after a pause (lodash debounce reads the clock), so this runs on the flowing clock.
test.describe("visual: select creator with the result list open", { tag: ["@desktop"] }, () => {
  test("/embed/create/select: typed text and the options", async ({ page, map }) => {
    await shoot(page, {
      path: "/embed/create/select",
      name: "select-creator-options",
      map,
      layer: null,
      hideFrames: true, // the preview behind the list is not what this shot is about; the list itself stays in view
      ready: async (p) => {
        await p.locator("form input").first().fill("Location");
        await expect(p.getByRole("option").first()).toBeVisible();
      },
    });
  });
});

// ---- the highlight cards of the home page -----------------------------------------------------------------------------

// Below 720 px the cards are a carousel (shot scrolled to its last card), from 720 px a list (shot whole). English once.
for (const [lang, path, name, heading, tags] of [
  ["de", "/", "home-highlights", "Highlights", ["@mobile", "@tablet", "@desktop"]],
  ["en", "/en", "home-highlights-en", "Highlights", ["@desktop"]],
] as const) {
  test.describe(`visual: home page highlight cards (${lang})`, { tag: [...tags] }, () => {
    test.use({ clock: "fixed" });

    test(`${path}: the cards`, async ({ page, map }) => {
      const narrow = (page.viewportSize()?.width ?? 0) < 720;
      await shoot(page, {
        path,
        name,
        map,
        layer: "highlights",
        target: (p) => cardsGroup(p, heading),
        ready: async (p) => {
          const group = cardsGroup(p, heading);
          await expect(group).toBeVisible();
          if (narrow) {
            await expect(group).toHaveAttribute("tabindex", "0");
            await scrollCarouselTo(group, (await group.locator("article").count()) - 1);
          }
        },
      });
    });
  });
}

// ---- the opened selectors and the chosen codes of the embed creators ---------------------------------------------------

test.describe("visual: embed creators with a choice made", { tag: ["@desktop"] }, () => {
  test.use({ clock: "fixed" });

  test("/embed/create/search: selector open", async ({ page, map }) => {
    await shoot(page, {
      path: "/embed/create/search",
      name: "search-creator-selector-open",
      map,
      layer: null,
      hideFrames: true, // the preview behind the selector is not what this shot is about
      ready: async (p) => {
        await p.getByRole("button", { name: "Einrichtungsart", exact: true }).click();
        await expect(p.locator("form").getByText("Erinnerungsorte", { exact: true })).toBeVisible();
      },
    });
  });

  test("/embed/create/search: category chosen, code and preview", async ({ page, map }) => {
    await shoot(page, {
      path: "/embed/create/search",
      name: "search-creator-chosen",
      map,
      layer: null,
      target: codeAndPreview, // the code box and the preview, which lie below the first screen
      ready: async (p) => {
        await p.getByRole("button", { name: "Einrichtungsart", exact: true }).click();
        await p.locator("form").getByText("Erinnerungsorte", { exact: true }).click();
        await expect(codeBox(p)).toHaveValue(/\/embed\/search\/toi=3"/);
        await previewSteady(p);
      },
    });
  });

  test("/embed/create/tour: tour chosen, code and preview", async ({ page, map, mock }) => {
    await shoot(page, {
      path: "/embed/create/tour",
      name: "tour-creator-chosen",
      map,
      layer: null,
      target: codeAndPreview,
      // the page's map and the preview's map come last (see embed.visual.spec.ts); the creator starts with this tour chosen, so the click reloads nothing
      lateMap: { mock, requests: 2 },
      ready: async (p) => {
        await p.getByRole("radio", { name: recordedTour("tour-complete-de").title.de, exact: true }).click({ force: true });
        await expect(codeBox(p)).toHaveValue(/\/embed\/tour\/tour-complete-de"/);
        await previewSteady(p);
      },
    });
  });
});

// The search box asks after a pause (lodash debounce reads the clock), so this one runs on the flowing clock.
test.describe("visual: select creator with a place chosen", { tag: ["@desktop"] }, () => {
  test("/embed/create/select: place chosen, code and preview", async ({ page, mock, map }) => {
    await mock.override("locationsIds", { data: { locationIds: { ids: [81], __typename: "LocationIDsQueryResult" } } });
    await shoot(page, {
      path: "/embed/create/select",
      name: "select-creator-chosen",
      map,
      layer: null,
      target: codeAndPreview,
      ready: async (p) => {
        await p.locator("form input").first().fill("Location");
        await p.getByRole("option", { name: "Location: complete (DE)", exact: true }).click();
        await expect(codeBox(p)).toHaveValue(/\/embed\/search\/ids=81"/);
        await previewSteady(p);
      },
    });
  });
});
