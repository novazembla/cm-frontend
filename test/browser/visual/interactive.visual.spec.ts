import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  TEXT as EVENTS,
  PATHS as EVENT_PATHS,
  dayButton,
  declineTracking,
  form,
  hasDateWindow,
  isUnfilteredRefetch,
  openPanel,
  pickRange,
  settled,
} from "../events/helpers";
import { cardsGroup, recordedTour, scrollCarouselTo } from "../content/helpers";
import { codeBox } from "../embed/helpers";
import { openSearchButton, shellReady, warm } from "../shell/helpers";
import { SHOT_TIMEOUT, codeAndPreview, previewSteady, shoot } from "./helpers";
import { must } from "../../support/must";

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
      ready: async (p) =>
        openAndType(p, map, "Location:", "/ort/location-complete-de"),
    });
  });
});

test.describe("visual: quick search open in English", {
  tag: ["@desktop"],
}, () => {
  test("en: typed text and the result list", async ({ page, map, request }) => {
    await warm(request, "/en/does-not-exist");
    await shoot(page, {
      path: "/en/does-not-exist",
      name: "quick-search-en",
      ready: async (p) =>
        openAndType(p, map, "Location:", "/en/location/location-complete-en"),
    });
  });
});

async function openAndType(
  page: Page,
  map: { waitForCanvas(): Promise<void>; waitForIdle(): Promise<void> },
  term: string,
  href: string
) {
  await shellReady(page);
  await map.waitForCanvas();
  await map.waitForIdle();
  await openSearchButton(page).click();
  await page.getByRole("textbox", { name: "Search" }).fill(term);
  await expect(page.locator(`a[href="${href}"]`).first()).toBeVisible();
}

// ---- the calendar of the event filter ---------------------------------------------------------------------------

test.describe("visual: event filter with the calendar open", {
  tag: ["@desktop"],
}, () => {
  test.use({ clock: "fixed" });

  test("/veranstaltungen: date range panel, own date", async ({
    page,
    mock,
    map,
  }) => {
    await shoot(page, {
      path: EVENT_PATHS.listDe,
      name: "event-filter-calendar",
      map,
      ready: async (p) => {
        await mock.waitForRequest("events", isUnfilteredRefetch);
        await openPanel(p, EVENTS.dateRange);
        await form(p).getByText(EVENTS.own, { exact: true }).click();
        await expect(
          p.getByText(EVENTS.month.march, { exact: true })
        ).toBeVisible();
      },
    });
  });
});

test.describe("visual: event filter with the calendar open, English", {
  tag: ["@desktop"],
}, () => {
  test.use({ clock: "fixed" });

  test("/en/events: date range panel, own date", async ({
    page,
    mock,
    map,
  }) => {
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

test.describe("visual: map filter with every section open", {
  tag: ["@desktop"],
}, () => {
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
        for (let i = (await closed.count()) - 1; i >= 0; i--)
          await closed.nth(i).click();
        await expect(closed).toHaveCount(0);
        // the sections slide open: the form's height is the same in three looks in a row
        const heights: number[] = [];
        await expect
          .poll(async () => {
            heights.push(
              must(await p.locator("form").first().boundingBox()).height
            );
            return (
              heights.length >= 3 &&
              heights.slice(-3).every((h) => h === heights.at(-1))
            );
          })
          .toBe(true);
      },
    });
  });
});

// ---- the select creator's search box -------------------------------------------------------------------------------

// The search box asks after a pause (lodash debounce reads the clock), so this runs on the flowing clock.
test.describe("visual: select creator with the result list open", {
  tag: ["@desktop"],
}, () => {
  test("/embed/create/select: typed text and the options", async ({
    page,
    map,
  }) => {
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
  [
    "de",
    "/",
    "home-highlights",
    "Highlights",
    ["@mobile", "@tablet", "@desktop"],
  ],
  ["en", "/en", "home-highlights-en", "Highlights", ["@desktop"]],
] as const) {
  test.describe(`visual: home page highlight cards (${lang})`, {
    tag: [...tags],
  }, () => {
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
            await scrollCarouselTo(
              group,
              (await group.locator("article").count()) - 1
            );
          }
        },
      });
    });
  });
}

// ---- the opened selectors and the chosen codes of the embed creators ---------------------------------------------------

test.describe("visual: embed creators with a choice made", {
  tag: ["@desktop"],
}, () => {
  test.use({ clock: "fixed" });

  test("/embed/create/search: selector open", async ({ page, map }) => {
    await shoot(page, {
      path: "/embed/create/search",
      name: "search-creator-selector-open",
      map,
      layer: null,
      hideFrames: true, // the preview behind the selector is not what this shot is about
      ready: async (p) => {
        await p
          .getByRole("button", { name: "Einrichtungsart", exact: true })
          .click();
        await expect(
          p.locator("form").getByText("Erinnerungsorte", { exact: true })
        ).toBeVisible();
      },
    });
  });

  test("/embed/create/search: category chosen, code and preview", async ({
    page,
    map,
  }) => {
    await shoot(page, {
      path: "/embed/create/search",
      name: "search-creator-chosen",
      map,
      layer: null,
      target: codeAndPreview, // the code box and the preview, which lie below the first screen
      ready: async (p) => {
        await p
          .getByRole("button", { name: "Einrichtungsart", exact: true })
          .click();
        await p
          .locator("form")
          .getByText("Erinnerungsorte", { exact: true })
          .click();
        await expect(codeBox(p)).toHaveValue(/\/embed\/search\/toi=3"/);
        await previewSteady(p);
      },
    });
  });

  test("/embed/create/tour: tour chosen, code and preview", async ({
    page,
    map,
    mock,
  }) => {
    await shoot(page, {
      path: "/embed/create/tour",
      name: "tour-creator-chosen",
      map,
      layer: null,
      target: codeAndPreview,
      // the page's map and the preview's map come last (see embed.visual.spec.ts); the creator starts with this tour chosen, so the click reloads nothing
      lateMap: { mock, requests: 2 },
      ready: async (p) => {
        await p
          .getByRole("radio", {
            name: recordedTour("tour-complete-de").title.de,
            exact: true,
          })
          .click({ force: true });
        await expect(codeBox(p)).toHaveValue(
          /\/embed\/tour\/tour-complete-de"/
        );
        await previewSteady(p);
      },
    });
  });
});

// The search box asks after a pause (lodash debounce reads the clock), so this one runs on the flowing clock.
// The override of `locationsIds` is global mock data that the Next.js server shares, so the test needs the serial pass
// (dev server, one worker): @serial-server.
test.describe("visual: select creator with a place chosen", {
  tag: ["@desktop", "@serial-server"],
}, () => {
  test("/embed/create/select: place chosen, code and preview", async ({
    page,
    mock,
    map,
  }) => {
    await mock.override("locationsIds", {
      data: {
        locationIds: { ids: [81], __typename: "LocationIDsQueryResult" },
      },
    });
    await shoot(page, {
      path: "/embed/create/select",
      name: "select-creator-chosen",
      map,
      layer: null,
      target: codeAndPreview,
      ready: async (p) => {
        await p.locator("form input").first().fill("Location");
        await p
          .getByRole("option", {
            name: "AAA Location: complete (DE)",
            exact: true,
          })
          .click();
        await expect(codeBox(p)).toHaveValue(/\/embed\/search\/ids=81"/);
        await previewSteady(p);
      },
    });
  });
});

// ---- additions taken on Chakra 2 before the component swap (round chakra-3) --------------------------------------------

/** Opens every closed section of the form, from the last to the first (opening one moves the ones below it), and waits until the form stops growing. */
async function openAllSections(p: Page) {
  const closed = p.locator('form button[aria-expanded="false"]');
  for (let i = (await closed.count()) - 1; i >= 0; i--)
    await closed.nth(i).click();
  await expect(closed).toHaveCount(0);
  const heights: number[] = [];
  await expect
    .poll(async () => {
      heights.push(must(await p.locator("form").first().boundingBox()).height);
      return (
        heights.length >= 3 &&
        heights.slice(-3).every((h) => h === heights.at(-1))
      );
    })
    .toBe(true);
}

// The calendar with a day picked: the day is marked. The 30th is the first Saturday ahead (the clock stands at Thursday 28 March 2030).
test.describe("visual: event filter calendar with a day picked", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.use({ clock: "fixed" });

  test("/veranstaltungen: own date, day 30 picked", async ({
    page,
    mock,
    map,
  }) => {
    await shoot(page, {
      path: EVENT_PATHS.listDe,
      name: "event-filter-calendar-picked",
      map,
      target: (p) => form(p),
      ready: async (p) => {
        await mock.waitForRequest("events", isUnfilteredRefetch);
        await openPanel(p, EVENTS.dateRange);
        await form(p).getByText(EVENTS.own, { exact: true }).click();
        await expect(
          p.getByText(EVENTS.month.march, { exact: true })
        ).toBeVisible();
        await dayButton(p, 30).click();
        await settled(p, mock, hasDateWindow);
      },
    });
  });
});

// The place search with an option under the cursor keys, and with nothing found. The search box asks after a pause (lodash debounce), so the flowing clock.
test.describe("visual: select creator, place search states", {
  tag: ["@desktop"],
}, () => {
  test("/embed/create/select: second option highlighted", async ({
    page,
    map,
  }) => {
    await shoot(page, {
      path: "/embed/create/select",
      name: "select-creator-option-highlighted",
      map,
      layer: null,
      hideFrames: true,
      ready: async (p) => {
        await p.locator("form input").first().fill("Location");
        await expect(p.getByRole("option").nth(1)).toBeVisible();
        await p.keyboard.press("ArrowDown");
        await p.keyboard.press("ArrowDown");
        const second = await p.getByRole("option").nth(1).getAttribute("id");
        await expect(p.getByRole("combobox")).toHaveAttribute(
          "aria-activedescendant",
          must(second)
        );
      },
    });
  });

  // The override of `locations:embedSearch` is global mock data that the Next.js server shares: the serial pass.
  test("/embed/create/select: nothing found", {
    tag: "@serial-server",
  }, async ({ page, map, mock }) => {
    await mock.override("locations:embedSearch", {
      data: {
        locations: {
          totalCount: 0,
          locations: [],
          __typename: "LocationQueryResult",
        },
      },
    });
    await shoot(page, {
      path: "/embed/create/select",
      name: "select-creator-not-found",
      map,
      layer: null,
      hideFrames: true,
      ready: async (p) => {
        await p.locator("form input").first().fill("Zzzzz");
        await expect(
          p.getByText("Keine Einträge gefunden", { exact: true })
        ).toBeVisible();
      },
    });
  });
});

// Every section open, on the event filter and (phone) on the map filter; the map filter at desktop is the case above.
test.describe("visual: event filter with every section open", {
  tag: ["@mobile", "@desktop"],
}, () => {
  test.use({ clock: "fixed" });

  test("/veranstaltungen: the filter form", async ({ page, map, mock }) => {
    await shoot(page, {
      path: EVENT_PATHS.listDe,
      name: "event-filter-open",
      map,
      target: (p) => form(p),
      ready: async (p) => {
        await mock.waitForRequest("events", isUnfilteredRefetch);
        await openAllSections(p);
      },
    });
  });
});

test.describe("visual: map filter with every section open, phone", {
  tag: ["@mobile"],
}, () => {
  test.use({ clock: "fixed" });

  test("/karte: the filter form", async ({ page, map }) => {
    await shoot(page, {
      path: "/karte",
      name: "map-filter-open",
      map,
      target: (p) => p.locator("form").first(),
      ready: openAllSections,
    });
  });
});

// A radio of the event filter checked (the suggestion forms have a checkbox and switches; the tour creator has a radio too). Only a date range is
// picked: a category on top would ask the API for a combination nobody recorded.
test.describe("visual: event filter with a radio checked", {
  tag: ["@desktop"],
}, () => {
  test.use({ clock: "fixed" });

  test("/veranstaltungen: 'Heute'", async ({ page, map, mock }) => {
    await shoot(page, {
      path: EVENT_PATHS.listDe,
      name: "event-filter-radio-checked",
      map,
      target: (p) => form(p),
      ready: async (p) => {
        await mock.waitForRequest("events", isUnfilteredRefetch);
        await pickRange(p, "Heute");
        await settled(p, mock, hasDateWindow);
      },
    });
  });
});
