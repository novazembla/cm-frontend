import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures";
import type { MockApi } from "../fixtures/mock-api";
import type { Clause, MockRow } from "../fixtures/mock-api";
import type { EventDetail } from "../../../types/api";

export { declineTracking } from "../shell/helpers";

/** One band on each side of the 720 px switch of the event card (a phone and a desktop). */
export const MOB_DESK = ["@mobile", "@desktop"];

export const PATHS = {
  listDe: "/veranstaltungen",
  detailDe: (slug: string) => `/veranstaltung/${slug}-de`,
};

/** The German texts the kept page tests click or read (public/locales/de). */
export const TEXT = {
  title: "Veranstaltungen",
  dateRange: "Zeitraum",
  own: "Eigenes Datum wählen",
  chooseDay: "Tag auswählen",
  month: { march: "März 2030" },
  back: "Zurück",
  upcomingDates: "Weitere Termine",
  showAll: "Alle anzeigen",
  showLess: "Weniger anzeigen",
} as const;

// ---- the recorded answers --------------------------------------------------------------------------------------

const RECORDED = join(__dirname, "../../fixtures/world/recorded");

const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x as Record<string, unknown>).sort(([a], [b]) =>
            a < b ? -1 : 1
          )
        )
      : x
  );

export type RecordedEvent = {
  id: number;
  title: { de: string; en: string };
  slug: { de: string; en: string };
};

/** The recorded `events` answer for exactly these variables, as the mock would send it. */
export function recordedEvents(variables: unknown): {
  totalCount: number;
  events: RecordedEvent[];
} {
  const file = JSON.parse(readFileSync(join(RECORDED, "events.json"), "utf8"));
  const entry = file.entries.find(
    (e: { variables: unknown }) => stable(e.variables) === stable(variables)
  );
  if (!entry)
    throw new Error(
      `events is not recorded for variables ${stable(variables)}`
    );
  return entry.data.events;
}

// ---- what the page sends ---------------------------------------------------------------------------------------

const clauses = (row: MockRow): Clause[] => row.variables?.where?.AND ?? [];

/** The refetch the page sends on load: the look-ahead window alone, first page. */
export const isUnfilteredRefetch = (row: MockRow) =>
  clauses(row).length === 1 &&
  !!clauses(row)[0].dates?.some?.date?.lt &&
  row.variables?.pageIndex === 0;
/** A request with a date window (today, tomorrow, weekend, 7 days, own date). */
export const hasDateWindow = (row: MockRow) =>
  clauses(row).some((c) => Array.isArray(c.dates?.some?.AND));

/** The last request that satisfies the test (the page may send the same window twice while it settles). */
export async function lastRequest(
  mock: MockApi,
  test: (row: MockRow) => boolean
): Promise<MockRow> {
  await mock.waitForRequest("events", test);
  const rows = (await mock.requests({ key: "events" })).filter(test);
  return rows[rows.length - 1];
}

// ---- the page ------------------------------------------------------------------------------------------------

/** The line above the list: "<n> Events gefunden". */
export const countLine = (page: Page) =>
  page.getByText(/^\d+ Events? gefunden$/);
export const countText = (n: number) =>
  `${n} ${n === 1 ? "Event" : "Events"} gefunden`;

/** The cards of the list. */
export const cards = (page: Page) => page.getByRole("article");

/** The link of a card by the event's title (the title is the card's link). */
export const card = (page: Page, title: string) =>
  page.getByRole("link", { name: title, exact: true });

export const form = (page: Page) => page.locator("form");

/** Opens a filter panel by its heading, unless it is open already. */
export async function openPanel(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  if ((await button.getAttribute("aria-expanded")) !== "true")
    await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
}

/** Picks a date range by its label (the radio itself is drawn hidden; the label is what a visitor clicks). */
export async function pickRange(page: Page, label: string) {
  await openPanel(page, TEXT.dateRange);
  await form(page).getByText(label, { exact: true }).click();
  await expect(
    page.getByRole("radio", { name: label, exact: true })
  ).toBeChecked();
}

/** Opens the list and waits until the page has asked for its look-ahead list and shows the count. */
export async function openList(page: Page, mock: MockApi) {
  await page.goto(PATHS.listDe);
  const row = await lastRequest(mock, isUnfilteredRefetch);
  await expect(countLine(page)).toHaveText(
    countText(recordedEvents(row.variables).totalCount)
  );
  return recordedEvents(row.variables);
}

/** After a filter was picked: waits for the request, then for the list to show its recorded count. */
export async function settled(
  page: Page,
  mock: MockApi,
  test: (row: MockRow) => boolean
) {
  const row = await lastRequest(mock, test);
  const answer = recordedEvents(row.variables);
  await expect(countLine(page)).toHaveText(countText(answer.totalCount));
  return answer;
}

/** The button of a day in the month the calendar shows (its name starts with "Tag auswählen"; the day is its text). */
export const dayButton = (page: Page, day: number): Locator =>
  page
    .getByRole("button", { name: new RegExp(`^${TEXT.chooseDay}`) })
    .filter({ hasText: new RegExp(`^${day}$`) });

/** The recorded detail answer of an event slug (`event-1-date-de`), so a case reads its titles from the world. */
export function recordedEvent(slug: string): EventDetail {
  const file: {
    entries: {
      variables: { slug?: string };
      data?: { event?: EventDetail | null };
    }[];
  } = JSON.parse(
    readFileSync(join(RECORDED, "frontendSettings+event.json"), "utf8")
  );
  const entry = file.entries.find((e) => e.variables.slug === slug);
  const event = entry?.data?.event;
  if (!event)
    throw new Error(`frontendSettings+event is not recorded for "${slug}"`);
  // the file is the API's recorded answer to the event document (record-set checks the document hash)
  return event;
}
