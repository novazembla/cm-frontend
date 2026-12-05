import { expect, test } from "../fixtures";
import { CONSENT_KEY, PATHS, settledBox, shellReady } from "./helpers";
import { must } from "../../support/must";

// S5 consent banner, in German. No choice is stored here: a fresh browser context has none.

const storedChoice = (page: import("@playwright/test").Page) =>
  page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null")?.choice,
    CONSENT_KEY
  );
const text = {
  de: {
    path: PATHS.notFoundDe,
    title: "Nutzungsverlauf",
    no: "Nein, danke",
    yes: "Ja, gerne",
  },
};

// Browser-only reasons: the stored choice lives in local storage that survives a reload, and the focus is kept by the real
// keyboard. What the banner says and how it reacts (texts, Escape, the stored value) is pinned in
// test/app-shell/user-tracking.test.tsx.
test.describe("consent banner: stored choice and focus", {
  tag: ["@desktop"],
}, () => {
  test(`S5-2 declining stores "no", closes the banner and it stays away after a reload`, async ({
    page,
  }) => {
    const t = text.de;
    await page.goto(t.path);
    const dialog = page.getByRole("region", { name: t.title });
    await dialog.getByRole("button", { name: t.no }).click();
    await expect(dialog).toHaveCount(0);
    expect(await storedChoice(page)).toBe("no");
    await page.reload();
    await shellReady(page);
    await expect(page.getByRole("region", { name: t.title })).toHaveCount(0);
  });

  test(`S5-3 accepting stores "yes", closes the banner and it stays away after a reload`, async ({
    page,
  }) => {
    const t = text.de;
    await page.goto(t.path);
    const dialog = page.getByRole("region", { name: t.title });
    await dialog.getByRole("button", { name: t.yes }).click();
    await expect(dialog).toHaveCount(0);
    expect(await storedChoice(page)).toBe("yes");
    await page.reload();
    await shellReady(page);
    await expect(page.getByRole("region", { name: t.title })).toHaveCount(0);
  });

  test("S5-6 Tab reaches both buttons of the banner and then leaves it for the page", async ({
    page,
  }) => {
    await page.goto(text.de.path);
    const dialog = page.getByRole("region", { name: text.de.title });
    await expect(dialog).toBeVisible();
    const reached: string[] = [];
    // the banner comes first in the page, so its buttons are the first stops
    for (let i = 0; i < 6 && reached.length < 2; i++) {
      await page.keyboard.press("Tab");
      const name = await dialog
        .locator("button:focus")
        .evaluateAll((els) => els.map((e) => e.textContent ?? ""));
      name.forEach((n) => {
        if (!reached.includes(n)) reached.push(n);
      });
    }
    expect(reached.sort()).toEqual([text.de.no, text.de.yes].sort());
    await page.keyboard.press("Tab");
    await expect(dialog.locator(":focus")).toHaveCount(0);
    await expect(page.locator(":focus")).toHaveCount(1);
  });
});

test.describe("consent banner: keyboard", { tag: ["@desktop"] }, () => {
  // With the focus inside the banner (after a Tab) Escape closes it and stores no choice. The banner has no button that
  // opened it, so there is no focus to give back.
  test("S5-8 Escape closes the banner while the focus is in it, and no choice is stored", async ({
    page,
  }) => {
    await page.goto(text.de.path);
    const dialog = page.getByRole("region", { name: text.de.title });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(dialog.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(await storedChoice(page)).toBeUndefined();
  });
});

// The banner asks but blocks nothing: the page behind it still scrolls.
test.describe("consent banner: does not lock the page", {
  tag: ["@mobile"],
}, () => {
  test("S5-9 the page behind the banner scrolls", async ({ page }) => {
    await page.goto(PATHS.toursEn);
    const dialog = page.getByRole("region", { name: "Usage statistics" });
    await expect(dialog).toBeVisible();
    const view = must(page.viewportSize());
    await page.mouse.move(view.width / 2, view.height / 2);
    await page.mouse.wheel(0, 400);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
  });
});

const layout = (page: import("@playwright/test").Page) => async () => {
  await page.goto(text.de.path);
  const dialog = page.getByRole("region", { name: text.de.title });
  await expect(dialog).toBeVisible();
  const view = must(page.viewportSize());
  const outer = await settledBox(dialog);
  expect(outer.y).toBeGreaterThanOrEqual(0);
  expect(outer.y + outer.height).toBeLessThanOrEqual(view.height + 1);
  for (const part of [
    dialog.getByRole("heading", { name: text.de.title }),
    dialog.getByRole("button", { name: text.de.no }),
    dialog.getByRole("button", { name: text.de.yes }),
  ]) {
    const box = await settledBox(part);
    expect(box.y).toBeGreaterThanOrEqual(outer.y - 1);
    expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
  }
};

// Browser-only reason: layout. The banner has one look below 720 px (a tall box, the content pushed to the bottom) and
// one from 720 px up; the short landscape phone is its own case. The buttons lying in the viewport is part of
// the same check.
test.describe("consent banner layout", {
  tag: ["@mobile", "@phablet-landscape", "@desktop"],
}, () => {
  test("S5-7 title and both buttons lie inside the viewport and inside the banner", async ({
    page,
  }) => {
    await layout(page)();
  });
});

test.describe("consent banner layout, short landscape", {
  tag: ["@mobile-landscape"],
}, () => {
  test("at 667x375 the title and both buttons lie inside the viewport and inside the banner", async ({
    page,
  }) => {
    await layout(page)();
  });
});
