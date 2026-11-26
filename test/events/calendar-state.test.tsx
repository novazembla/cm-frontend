import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { callsOf, eventRow, resetApolloCache, settingsWithTaxonomies, stubGraphql, type GqlCall } from "../map/graphqlStub";
import EventsFilterPage from "~/pages/events/[filter]";
import VeranstaltungenFilterPage from "~/pages/veranstaltungen/[filter]";

vi.mock("~/services/CultureMap", () => ({
  CultureMap: class {
    showCurrentView() {}
  },
}));

// What the calendar of the own date does and shows beyond the cases of events-filter-panels: a day before today
// does nothing when clicked, the picked day is marked, the month buttons follow the language.
// Today is Thursday 28 March 2030.

let calls: GqlCall[];

const render = async (filter: string, locale: "de" | "en" = "de") => {
  await renderApp({
    Component: locale === "de" ? (props: any) => <VeranstaltungenFilterPage {...props} /> : (props: any) => <EventsFilterPage {...props} />,
    locale,
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });
  await waitFor(() => expect(callsOf(calls, "events").length).toBeGreaterThan(1));
};

const calendar = () => screen.getByRole("table");
const dayButton = (day: number, label = /^Tag auswählen/) =>
  screen.queryAllByRole("button", { name: label }).find((b) => b.textContent === String(day)) ?? null;
const borderOf = (el: HTMLElement) => getComputedStyle(el).borderColor;

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  vi.spyOn(window.history, "replaceState");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
  calls = stubGraphql({
    events: (v) => ({ events: { __typename: "EventList", totalCount: 3, events: [eventRow(v.pageIndex * 50 + 1)] } }),
  });
});
afterEach(() => vi.useRealTimers());

describe("the calendar of the own date", () => {
  it("clicking a day before today changes nothing: no new request, no new address", async () => {
    await render("date=ownDate&customDate=2030-03-30");
    const requests = callsOf(calls, "events").length;
    const replaced = vi.mocked(window.history.replaceState).mock.calls.length;
    // 27 appears twice (27 February and 27 March), both lie before today
    for (const cell of within(calendar()).getAllByText("27")) fireEvent.click(cell);
    expect(callsOf(calls, "events")).toHaveLength(requests);
    expect(vi.mocked(window.history.replaceState).mock.calls).toHaveLength(replaced);
  });

  it("the picked day is marked and the mark moves with the next pick", async () => {
    // No accessible state marks the picked day today; what a visitor sees is its border colour, which only the
    // picked day has among the days after today (today itself has its own).
    await render("date=ownDate&customDate=2030-03-30");
    const plain = borderOf(dayButton(29)!);
    expect(borderOf(dayButton(30)!)).not.toBe(plain);
    expect(borderOf(dayButton(31)!)).toBe(plain);
    fireEvent.click(dayButton(31)!);
    await waitFor(() => expect(borderOf(dayButton(31)!)).not.toBe(plain));
    expect(borderOf(dayButton(30)!)).toBe(plain);
  });

  it("the month buttons turn the month in English, with English names", async () => {
    await render("date=ownDate&customDate=2030-03-30", "en");
    expect(screen.getByText("March 2030")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText("April 2030")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByText("February 2030")).toBeTruthy();
  });
});
