import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { BANDS, type BandName } from "../../support/viewport";
import { declineTracking, MOBILE, openSearchButton, PATHS, shellReady, TABLET, warm } from "./helpers";

// S6 quick search and S7's shell part. The panel is the same everywhere; only the way to open it differs.
const BANDS_MOB_TABW_DESK = ["@mobile", "@tablet-landscape", "@desktop"];

/** Opens the search the way the band offers it; the map's own button needs the map to be loaded first. */
async function openSearch(page: Page, map: { waitForCanvas(): Promise<void>; waitForIdle(): Promise<void> }) {
  await shellReady(page);
  await map.waitForCanvas();
  await map.waitForIdle();
  await openSearchButton(page).click();
  await expect(page.getByRole("textbox", { name: "Search" })).toBeVisible();
}

const searchBox = (page: Page) => page.getByRole("textbox", { name: "Search" });

test.describe("quick search", { tag: BANDS_MOB_TABW_DESK }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S6-1 the panel opens with the search field, and Escape closes it", async ({ page, map }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await expect(searchBox(page)).toHaveAttribute("placeholder", "Keyword");
    await page.keyboard.press("Escape");
    await expect(searchBox(page)).toHaveCount(0);
  });

  test("S6-2 the close control of the open search closes it", async ({ page, map }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    // below 720 the toolbar button turns into the close button; from 720 the panel has its own close button
    const close = page.getByRole("button", { name: "Close search" });
    await close.first().click();
    await expect(searchBox(page)).toHaveCount(0);
  });

  test("S6-3 fewer than three characters send nothing; three send the search", async ({ page, map, mock }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await mock.override("quickSearch", { data: { quickSearch: [] } });
    await searchBox(page).fill("Li");
    await searchBox(page).fill("Lic");
    const row = await mock.waitForRequest("quickSearch");
    expect(row.variables?.search).toBe("Lic");
    const all = await mock.requests({ key: "quickSearch" });
    expect(all.map((r) => r.variables?.search)).toEqual(["Lic"]);
  });

  test("S6-4 English: the search asks for locations, pages and tours, and not for events", async ({ page, map, mock }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await searchBox(page).fill("Lichtenberg");
    const row = await mock.waitForRequest("quickSearch");
    expect(row.variables).toEqual({ search: "Lichtenberg", lang: "en", modules: ["location", "page", "tour"] });
  });

  test("S6-5 English: results offer the map search and no event search", async ({ page, map }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await searchBox(page).fill("Lichtenberg");
    await expect(page.getByRole("button", { name: "Show results in location search" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Show results in event search" })).toHaveCount(0);
  });

  test("S6-6 German: the search also asks for events and offers the event search", async ({ page, map, mock }) => {
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await map.waitForCanvas();
    await map.waitForIdle();
    await openSearchButton(page).click();
    await page.getByRole("textbox", { name: "Search" }).fill("Lichtenberg");
    const row = await mock.waitForRequest("quickSearch");
    expect(row.variables).toEqual({ search: "Lichtenberg", lang: "de", modules: ["location", "page", "tour", "event"] });
    await expect(page.getByRole("button", { name: "Nach Veranstaltungen suchen" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Resultat in Kartenpunktsuche anzeigen" })).toBeVisible();
  });

  test("S6-7 English: a search without a hit says so", async ({ page, map }) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await searchBox(page).fill("zzzz");
    await expect(page.getByText("No result for your search")).toBeVisible();
  });

  test("S6-8 German: a search without a hit says so in German", async ({ page, map }) => {
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await map.waitForCanvas();
    await map.waitForIdle();
    await openSearchButton(page).click();
    await page.getByRole("textbox", { name: "Search" }).fill("zzzz");
    await expect(page.getByText("Für Ihr Stichwort konnten keine Einträge gefunden werden")).toBeVisible();
  });

  test("S6-9 'show on map' goes to the map with the term in the path", async ({ page, map, mock, request }) => {
    await warm(request, "/en/map/s=Lichtenberg");
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    await searchBox(page).fill("Lichtenberg");
    await page.getByRole("button", { name: "Show results in location search" }).click();
    await expect(page).toHaveURL(/\/en\/map\/s=Lichtenberg$/);
    await mock.waitForRequest("locations"); // the target page's own list; its answers are WP9's subject
  });

  test("S6-10 German: 'show in events' goes to the event list with the term in the path", async ({ page, map, mock, request }) => {
    await warm(request, "/veranstaltungen/s=Lichtenberg");
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await map.waitForCanvas();
    await map.waitForIdle();
    await openSearchButton(page).click();
    await page.getByRole("textbox", { name: "Search" }).fill("Lichtenberg");
    await page.getByRole("button", { name: "Nach Veranstaltungen suchen" }).click();
    await expect(page).toHaveURL(/\/veranstaltungen\/s=Lichtenberg(&|$)/);
    await mock.waitForRequest("events");
  });

  test("S6-11 a result opens its page and closes the search", async ({ page, map, request }) => {
    await warm(request, "/ort/location-complete-de");
    await page.goto(PATHS.notFoundDe);
    await shellReady(page);
    await map.waitForCanvas();
    await map.waitForIdle();
    await openSearchButton(page).click();
    await page.getByRole("textbox", { name: "Search" }).fill("Location:");
    await page.locator('a[href="/ort/location-complete-de"]').click();
    await expect(page).toHaveURL(/\/ort\/location-complete-de$/);
    await expect(page.getByRole("textbox", { name: "Search" })).toHaveCount(0);
  });
});

test.describe("quick search and menu", { tag: [...MOBILE, ...TABLET] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("S6-14 opening the menu closes the search", async ({ page, map }, testInfo) => {
    await page.goto(PATHS.notFoundEn);
    await openSearch(page, map);
    const scope = BANDS[testInfo.project.name as BandName].width < 720 ? page.getByRole("navigation", { name: "toolbar" }) : page.getByRole("banner");
    await scope.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("navigation", { name: "primary navigation" })).toBeVisible();
    await expect(searchBox(page)).toHaveCount(0);
  });
});
