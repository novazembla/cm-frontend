import { expect, test } from "../fixtures";
import { CONSENT_COOKIE, PATHS, settledBox, shellReady } from "./helpers";

// S5 consent banner, in German. No cookie is set here: a fresh browser context has none.
const text = {
  de: { path: PATHS.notFoundDe, title: "Nutzungsverlauf", no: "Nein, danke", yes: "Ja, gerne" },
};

// Browser-only reasons: the stored choice lives in a cookie that survives a reload, and the focus is kept by the real
// keyboard. What the banner says and how it reacts (texts, Escape, the cookie value) is pinned in
// test/app-shell/user-tracking.test.tsx.
test.describe("consent banner: cookie and focus", { tag: ["@desktop"] }, () => {
  test(`S5-2 declining stores "no", closes the banner and it stays away after a reload`, async ({ page, context }) => {
    const t = text.de;
    await page.goto(t.path);
    const dialog = page.getByRole("alertdialog", { name: t.title });
    await dialog.getByRole("button", { name: t.no }).click();
    await expect(dialog).toHaveCount(0);
    expect((await context.cookies()).find((c) => c.name === CONSENT_COOKIE)?.value).toBe("no");
    await page.reload();
    await shellReady(page);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });

  test(`S5-3 accepting stores "yes", closes the banner and it stays away after a reload`, async ({ page, context }) => {
    const t = text.de;
    await page.goto(t.path);
    const dialog = page.getByRole("alertdialog", { name: t.title });
    await dialog.getByRole("button", { name: t.yes }).click();
    await expect(dialog).toHaveCount(0);
    expect((await context.cookies()).find((c) => c.name === CONSENT_COOKIE)?.value).toBe("yes");
    await page.reload();
    await shellReady(page);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });

  test("S5-6 the banner keeps the focus: tabbing does not leave it", async ({ page }) => {
    await page.goto(text.de.path);
    const dialog = page.getByRole("alertdialog", { name: text.de.title });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Tab"); // the first stop is the body, which the page focuses itself after loading
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      await expect(dialog.locator(":focus")).toHaveCount(1);
    }
  });
});

test.describe("consent banner: keyboard", { tag: ["@desktop"] }, () => {
  // With the focus inside the banner (after a Tab) Escape closes it and stores no choice. The banner has no button that
  // opened it, so there is no focus to give back.
  test("S5-8 Escape closes the banner while the focus is in it, and no choice is stored", async ({ page, context }) => {
    await page.goto(text.de.path);
    const dialog = page.getByRole("alertdialog", { name: text.de.title });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(dialog.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect((await context.cookies()).find((c) => c.name === CONSENT_COOKIE)).toBeUndefined();
  });
});

const layout = (page: import("@playwright/test").Page) => async () => {
  await page.goto(text.de.path);
  const dialog = page.getByRole("alertdialog", { name: text.de.title });
  await expect(dialog).toBeVisible();
  const view = page.viewportSize()!;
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
// one from 720 px up; the short landscape phone is its own case (FE-801). The buttons lying in the viewport is part of
// the same check.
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
