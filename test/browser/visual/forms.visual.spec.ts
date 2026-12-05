import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import {
  LABEL,
  PATH,
  TEXT,
  fileInput,
  imageFile,
  titleInput,
  turnOn,
} from "../forms/helpers";
import { dayButton } from "../events/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the suggestion forms (D45, D62): both forms at phone and desktop (the whole page at phone width,
// the viewport from 720 px); English once for the route pair, for each form; the event form's own date picker open, desktop.
// Both forms sit in the full layout, so the map behind them has to be there and idle.

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

for (const [name, path] of [
  ["location-form", PATH.location.de],
  ["event-form", PATH.event.de],
] as const) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(path, async ({ page, map }) =>
      shoot(page, { path, name, map, layer: null, fullPage: true })
    );
  });
}

test.describe("visual: suggestion forms in English", {
  tag: ["@desktop"],
}, () => {
  test(PATH.location.en, async ({ page, map }) =>
    shoot(page, {
      path: PATH.location.en,
      name: "location-form-en",
      map,
      layer: null,
      fullPage: true,
    })
  );
  // the event form has no English route name; its texts are English under /en
  test(PATH.event.en, async ({ page, map }) =>
    shoot(page, {
      path: PATH.event.en,
      name: "event-form-en",
      map,
      layer: null,
      fullPage: true,
    })
  );
});

// The date picker of the event's dates table (components/modules/suggest-event-dates.tsx): the calendar opens under its field.
test.describe("visual: event form with its date picker open", {
  tag: ["@desktop"],
}, () => {
  test(`${PATH.event.de}: the first date's calendar`, async ({ page, map }) =>
    shoot(page, {
      path: PATH.event.de,
      name: "event-form-date-picker",
      map,
      layer: null,
      keepScroll: true,
      ready: async (p) => {
        await p.locator("table input[readonly]").first().click();
        await expect(p.locator(".Popover")).toBeVisible();
      },
    }));
});

// The date picker at phone width (the calendar opens under its field), and with a day picked: the field shows the day and the reopened
// calendar marks it. The clock is fixed at Thursday 28 March 2030; the 30th is the first Saturday ahead.
test.describe("visual: event form with its date picker open, phone", {
  tag: ["@mobile"],
}, () => {
  test(`${PATH.event.de}: the first date's calendar`, async ({ page, map }) =>
    shoot(page, {
      path: PATH.event.de,
      name: "event-form-date-picker-mobile",
      map,
      layer: null,
      keepScroll: true,
      ready: async (p) => {
        await p.locator("table input[readonly]").first().click();
        await expect(p.locator(".Popover")).toBeVisible();
      },
    }));
});

test.describe("visual: event form with a day picked in its date picker", {
  tag: ["@desktop"],
}, () => {
  test(`${PATH.event.de}: the first date's calendar, day 30 picked and the calendar open again`, async ({
    page,
    map,
  }) =>
    shoot(page, {
      path: PATH.event.de,
      name: "event-form-date-picker-picked",
      map,
      layer: null,
      keepScroll: true,
      ready: async (p) => {
        const field = p.locator("table input[readonly]").first();
        await field.click();
        await expect(p.locator(".Popover")).toBeVisible();
        await dayButton(p, 30).click();
        await expect(p.locator(".Popover")).toHaveCount(0);
        await expect(field).toHaveValue("30.3.2030");
        await field.click();
        await expect(p.locator(".Popover")).toBeVisible();
      },
    }));
});

// Both forms sent empty: the error messages under the required fields and the red field borders. The failed submit scrolls the
// first invalid field into view (smoothly); the shot waits until the page stands still, then takes the whole page from its top.
const scrollSettled = async (p: Page) => {
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await p.evaluate(() => window.scrollY);
        const same = now === last;
        last = now;
        return same;
      },
      { message: "the scroll position settles" }
    )
    .toBe(true);
};

for (const [name, path] of [
  ["location-form-errors", PATH.location.de],
  ["event-form-errors", PATH.event.de],
] as const) {
  test.describe(`visual: ${name}`, { tag: ["@mobile", "@desktop"] }, () => {
    test(`${path}: submitted empty`, async ({ page, map }) =>
      shoot(page, {
        path,
        name,
        map,
        layer: null,
        fullPage: true,
        ready: async (p) => {
          await p
            .getByRole("button", { name: TEXT.de.submit, exact: true })
            .click();
          await expect(
            p.locator('[aria-invalid="true"]').first()
          ).toBeVisible();
          await scrollSettled(p);
        },
      }));
  });
}

// The description counters of the location form: the German description focused and within the limit, the English one
// left above the limit (red counter, error text). A clip of the two fields.
test.describe("visual: location form description counters", {
  tag: ["@desktop"],
}, () => {
  test(`${PATH.location.de}: one description focused within the limit, one above it`, async ({
    page,
    map,
  }) =>
    shoot(page, {
      path: PATH.location.de,
      name: "location-form-counters",
      map,
      layer: null,
      ready: async (p) => {
        const de = p.locator("#description");
        const en = p.locator("#description_other");
        await en.fill("asfdadf ".repeat(300));
        await en.evaluate((el) => (el.scrollTop = el.scrollHeight));
        await de.fill("Ein kurzer Text über den Ort.");
        await de.focus();
        await expect(en).toHaveAttribute("aria-invalid", "true");
        await expect(de).toBeFocused();
      },
      // the nearest element that holds both fields
      target: (p) =>
        p.locator(
          "xpath=//textarea[@id='description']/ancestor::*[.//textarea[@id='description_other']][1]"
        ),
    }));
});

// Checked checkbox and switches of the location form (it has no radio; the radio of the event filter is in interactive.visual.spec.ts).
test.describe("visual: location form with a checkbox and switches on", {
  tag: ["@desktop"],
}, () => {
  test(`${PATH.location.de}: checkboxes and switches checked`, async ({
    page,
    map,
  }) =>
    shoot(page, {
      path: PATH.location.de,
      name: "location-form-checked",
      map,
      layer: null,
      fullPage: true,
      ready: async (p) => {
        // a checkbox is drawn hidden inside its label: click the label's text, then read the box
        for (const name of ["Erinnerungsorte", "Familien"]) {
          await p.locator("label").filter({ hasText: name }).first().click();
          await expect(p.getByRole("checkbox", { name })).toBeChecked();
        }
        await turnOn(p, /Datenverarbeitung/);
        await turnOn(p, /Richtigkeit der oben angegebenen Daten/);
      },
    }));
});

// Keyboard focus rings: `Tab` makes the focus visible. One shot each of a field, a checkbox and the button, cut out of the form.
test.describe("visual: focus rings of the location form", {
  tag: ["@desktop"],
}, () => {
  test(`${PATH.location.de}: a focused text field`, async ({ page, map }) =>
    shoot(page, {
      path: PATH.location.de,
      name: "location-form-focus-input",
      map,
      layer: null,
      target: (p) => titleInput(p),
      ready: async (p) => {
        await titleInput(p).scrollIntoViewIfNeeded();
        await tabTo(p, titleInput(p));
      },
    }));

  test(`${PATH.location.de}: a focused checkbox`, async ({ page, map }) =>
    shoot(page, {
      path: PATH.location.de,
      name: "location-form-focus-checkbox",
      map,
      layer: null,
      target: (p) =>
        p
          .getByRole("checkbox", { name: "Erinnerungsorte" })
          .locator("xpath=ancestor::label[1]"),
      ready: async (p) => {
        await tabTo(p, p.getByRole("checkbox", { name: "Erinnerungsorte" }));
      },
    }));

  test(`${PATH.location.de}: a focused button`, async ({ page, map }) =>
    shoot(page, {
      path: PATH.location.de,
      name: "location-form-focus-button",
      map,
      layer: null,
      target: (p) =>
        p.getByRole("button", { name: TEXT.de.submit, exact: true }),
      ready: async (p) => {
        await tabTo(
          p,
          p.getByRole("button", { name: TEXT.de.submit, exact: true })
        );
      },
    }));
});

/** Presses Tab from the page's start until the element has the focus (a keyboard focus, so `:focus-visible` applies). */
async function tabTo(page: Page, target: Locator) {
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur()
  );
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error("the element was not reached with Tab");
}

// The image field with a picked image: the rights switch opens the field, the file is posted to the mock and the field shows the picture.
test.describe("visual: location form with a picked image", {
  tag: ["@desktop"],
}, () => {
  test(`${PATH.location.de}: image picked`, async ({ page, map }) =>
    shoot(page, {
      path: PATH.location.de,
      name: "location-form-image-picked",
      map,
      layer: null,
      keepScroll: true, // the shot shows the image block, below the first screen
      ready: async (p) => {
        await turnOn(p, LABEL.de.rights);
        await fileInput(p).setInputFiles(imageFile());
        await expect(p.getByLabel(LABEL.de.alt)).toBeEnabled();
        await p.getByLabel(LABEL.de.credits).scrollIntoViewIfNeeded();
      },
    }));
});
