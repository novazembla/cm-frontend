import { expect, test } from "../fixtures";
import { CONSENT_COOKIE, PATHS, shellReady } from "./helpers";

// S5 consent banner. No cookie is set here: a fresh browser context has none.
const text = {
  de: { path: PATHS.notFoundDe, title: "Nutzungsverlauf", no: "Nein, danke", yes: "Ja, gerne" },
  en: { path: PATHS.notFoundEn, title: "Usage statistics", no: "No, thanks", yes: "Okay" },
};

test.describe("consent banner", { tag: ["@mobile", "@mobile-landscape", "@desktop"] }, () => {

  for (const lang of ["de", "en"] as const) {
    test(`S5-1 ${lang}: the first visit shows the banner with title, description and both choices`, async ({ page }) => {
      const t = text[lang];
      await page.goto(t.path);
      const dialog = page.getByRole("alertdialog", { name: t.title });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: t.no })).toBeVisible();
      await expect(dialog.getByRole("button", { name: t.yes })).toBeVisible();
      await expect(dialog).toHaveAccessibleDescription(/\S/);
    });

    test(`S5-2 ${lang}: declining stores "no", closes the banner and it stays away after a reload`, async ({ page, context }) => {
      const t = text[lang];
      await page.goto(t.path);
      const dialog = page.getByRole("alertdialog", { name: t.title });
      await dialog.getByRole("button", { name: t.no }).click();
      await expect(dialog).toHaveCount(0);
      expect((await context.cookies()).find((c) => c.name === CONSENT_COOKIE)?.value).toBe("no");
      await page.reload();
      await shellReady(page);
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
    });

    test(`S5-3 ${lang}: accepting stores "yes", closes the banner and it stays away after a reload`, async ({ page, context }) => {
      const t = text[lang];
      await page.goto(t.path);
      const dialog = page.getByRole("alertdialog", { name: t.title });
      await dialog.getByRole("button", { name: t.yes }).click();
      await expect(dialog).toHaveCount(0);
      expect((await context.cookies()).find((c) => c.name === CONSENT_COOKIE)?.value).toBe("yes");
      await page.reload();
      await shellReady(page);
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
    });
  }

  test("S5-5 Escape closes the banner and stores no choice", async ({ page, context }) => {
    await page.goto(text.en.path);
    const dialog = page.getByRole("alertdialog", { name: text.en.title });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect((await context.cookies()).find((c) => c.name === CONSENT_COOKIE)).toBeUndefined();
  });

  test("S5-6 the banner keeps the focus: tabbing does not leave it", async ({ page }) => {
    await page.goto(text.en.path);
    const dialog = page.getByRole("alertdialog", { name: text.en.title });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Tab"); // the first stop is the body, which the page focuses itself after loading
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      await expect(dialog.locator(":focus")).toHaveCount(1);
    }
  });
});

const layout = (page: import("@playwright/test").Page) => async () => {
  await page.goto(text.en.path);
  const dialog = page.getByRole("alertdialog", { name: text.en.title });
  await expect(dialog).toBeVisible();
  const view = page.viewportSize()!;
  const outer = (await dialog.boundingBox())!;
  expect(outer.y).toBeGreaterThanOrEqual(0);
  expect(outer.y + outer.height).toBeLessThanOrEqual(view.height + 1);
  for (const part of [
    dialog.getByRole("heading", { name: text.en.title }),
    dialog.getByRole("button", { name: text.en.no }),
    dialog.getByRole("button", { name: text.en.yes }),
  ]) {
    const box = (await part.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(outer.y - 1);
    expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
  }
};

test.describe("consent banner layout", { tag: ["@mobile", "@phablet-landscape", "@desktop"] }, () => {
  test("S5-7 title and both buttons lie inside the viewport and inside the banner", async ({ page }) => {
    await layout(page)();
  });
});

test.describe("consent banner layout, short landscape", { tag: ["@mobile-landscape"] }, () => {
  test("[BUG] FE-801 at 667x375 the title and both buttons lie inside the viewport and inside the banner", async ({ page }) => {
    await layout(page)();
  });
});

test.describe("consent banner buttons", { tag: ["@mobile", "@mobile-landscape", "@phablet-landscape", "@desktop"] }, () => {
  test("S5-8 both buttons are fully in the viewport", async ({ page }) => {
    await page.goto(text.en.path);
    const dialog = page.getByRole("alertdialog", { name: text.en.title });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: text.en.yes })).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("button", { name: text.en.no })).toBeInViewport({ ratio: 1 });
  });
});
