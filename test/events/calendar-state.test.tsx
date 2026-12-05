import type { GqlVariables } from "../map/graphqlStub";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  eventRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
  type GqlCall,
} from "../map/graphqlStub";
import EventsFilterPage from "~/pages/events/[filter]";
import VeranstaltungenFilterPage from "~/pages/veranstaltungen/[filter]";
import { must } from "../support/must";

vi.mock("~/services/CultureMap", () => ({
  CultureMap: class {
    showCurrentView() {
      // the real calendar re-renders its view; the stand-in has nothing to do
    }
  },
}));

// What the calendar of the own date does and shows beyond the cases of events-filter-panels: a day before today
// does nothing when clicked, the picked day is marked, the month buttons follow the language.
// Today is Thursday 28 March 2030.

let calls: GqlCall[];

const render = async (filter: string, locale: "de" | "en" = "de") => {
  await renderApp({
    Component:
      locale === "de"
        ? (props: ComponentProps<typeof VeranstaltungenFilterPage>) => (
            <VeranstaltungenFilterPage {...props} />
          )
        : (props: ComponentProps<typeof EventsFilterPage>) => (
            <EventsFilterPage {...props} />
          ),
    locale,
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });
  await waitFor(() =>
    expect(callsOf(calls, "events").length).toBeGreaterThan(1)
  );
};

const calendar = () => screen.getByRole("grid");
const dayButton = (day: number, label = /^Tag auswählen/) =>
  screen
    .queryAllByRole("button", { name: label })
    .find((b) => b.textContent === String(day)) ?? null;
const lastReplaced = () =>
  (
    must(vi.mocked(window.history.replaceState).mock.calls.at(-1))[0] as {
      as: string;
    }
  ).as;
const borderOf = (el: HTMLElement) => getComputedStyle(el).borderColor;

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  vi.spyOn(window.history, "replaceState");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
  calls = stubGraphql({
    events: (v: GqlVariables) => ({
      events: {
        __typename: "EventList",
        totalCount: 3,
        events: [eventRow(Number(v.pageIndex) * 50 + 1)],
      },
    }),
  });
});
afterEach(() => vi.useRealTimers());

describe("the calendar of the own date", () => {
  it("clicking a day before today changes nothing: no new request, no new address", async () => {
    await render("date=ownDate&customDate=2030-03-30");
    const requests = callsOf(calls, "events").length;
    const replaced = vi.mocked(window.history.replaceState).mock.calls.length;
    // 27 appears twice (27 February and 27 March), both lie before today
    for (const cell of within(calendar()).getAllByText("27"))
      fireEvent.click(cell);
    expect(callsOf(calls, "events")).toHaveLength(requests);
    expect(vi.mocked(window.history.replaceState).mock.calls).toHaveLength(
      replaced
    );
  });

  it("the picked day is marked and the mark moves with the next pick", async () => {
    // No accessible state marks the picked day today; what a visitor sees is its border colour, which only the
    // picked day has among the days after today (today itself has its own).
    await render("date=ownDate&customDate=2030-03-30");
    const plain = borderOf(must(dayButton(29)));
    expect(borderOf(must(dayButton(30)))).not.toBe(plain);
    expect(borderOf(must(dayButton(31)))).toBe(plain);
    fireEvent.click(must(dayButton(31)));
    await waitFor(() => expect(borderOf(must(dayButton(31)))).not.toBe(plain));
    expect(borderOf(must(dayButton(30)))).toBe(plain);
  });

  it("the month buttons turn the month in English, with English names", async () => {
    await render("date=ownDate&customDate=2030-03-30", "en");
    expect(screen.getByText("March 2030")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    await waitFor(() => expect(screen.getByText("April 2030")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    await waitFor(() => expect(screen.getByText("March 2030")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    await waitFor(() => expect(screen.getByText("February 2030")).toBeTruthy());
  });

  it("the arrow keys move the focus from day to day and Enter picks the day in focus", async () => {
    await render("date=ownDate&customDate=2030-03-30");
    const day30 = must(dayButton(30));
    day30.focus();
    fireEvent.keyDown(day30, { key: "ArrowRight" });
    await waitFor(() => expect(document.activeElement).toBe(dayButton(31)));
    fireEvent.keyDown(must(document.activeElement), { key: "Enter" });
    await waitFor(() =>
      expect(lastReplaced()).toBe(
        "/veranstaltungen/date=ownDate&customDate=2030-03-31"
      )
    );
  });

  it("Page Down shows the next month", async () => {
    await render("date=ownDate&customDate=2030-03-30");
    const day30 = must(dayButton(30));
    day30.focus();
    fireEvent.keyDown(day30, { key: "PageDown" });
    await waitFor(() => expect(screen.getByText("April 2030")).toBeTruthy());
  });

  it("a day picked on the English page goes into the address like on the German one", async () => {
    await render("date=ownDate&customDate=2030-03-30", "en");
    fireEvent.click(must(dayButton(31, /^Select day/)));
    await waitFor(() =>
      expect(lastReplaced()).toBe(
        "/en/events/date=ownDate&customDate=2030-03-31"
      )
    );
  });
});
