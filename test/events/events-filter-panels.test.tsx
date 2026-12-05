import { eventClauses } from "../support/eventClauses";
import type { GqlVariables } from "../map/graphqlStub";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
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

// The filter panels as a visitor uses them: picking a range, ticking boxes, typing a keyword, the calendar of the own
// date, and the panels coming back as the address says. What the requests hold for a given filter is pinned in
// events-filter and events-date-ranges; here the clicks lead to those requests.
// Terms of the test settings: 50 "Konzert" and 51 "Lesung" (event type), 40 "Rollstuhl" and 41 "Induktion" (accessibility).

const Events = (props: ComponentProps<typeof EventsFilterPage>) => (
  <EventsFilterPage {...props} />
);
const Veranstaltungen = (
  props: ComponentProps<typeof VeranstaltungenFilterPage>
) => <VeranstaltungenFilterPage {...props} />;

let calls: GqlCall[];
const lastEvents = () => must(callsOf(calls, "events").at(-1)).variables;
const clauses = eventClauses;
const local = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d).toISOString();

const render = async (filter: string, locale: "de" | "en" = "de") => {
  await renderApp({
    Component: locale === "de" ? Veranstaltungen : Events,
    locale,
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });
  // the first request and the refetch the page sends on load
  await waitFor(() =>
    expect(callsOf(calls, "events").length).toBeGreaterThan(1)
  );
};

const lastReplaced = () =>
  (
    must(vi.mocked(window.history.replaceState).mock.calls.at(-1))[0] as {
      as: string;
    }
  ).as;
const panel = (name: string) => screen.getByRole("button", { name });
const expanded = (name: string) => panel(name).getAttribute("aria-expanded");
const openPanel = (name: string) => {
  if (expanded(name) !== "true") fireEvent.click(panel(name));
};
const reset = () =>
  screen.getByRole("button", {
    name: "Filter zurücksetzen",
  }) as HTMLButtonElement;
// a day button is named "Tag auswählen ..." / "Select day ..." and shows its day number (the rest of its name comes from the
// browser's date formatting and is not pinned here)
const dayButton = (day: number, label = /^Tag auswählen/) =>
  screen
    .queryAllByRole("button", { name: label })
    .find((b) => b.textContent === String(day)) ?? null;

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  vi.spyOn(window.history, "replaceState");
  // Thursday 28 March 2030, 10:37 in Berlin: the clock change is on Sunday 31 March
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

describe("picking a date range", () => {
  it("'Heute' asks for today and goes into the address; 'Alle' takes the list back to the look-ahead", async () => {
    await render("");
    expect(reset().disabled).toBe(true);
    openPanel("Zeitraum");
    fireEvent.click(screen.getByText("Heute"));
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(2));
    expect(clauses(lastEvents().where)[0].dates.some.AND[0].date.gte).toBe(
      local(2030, 3, 28)
    );
    expect(lastReplaced()).toBe("/veranstaltungen/date=today");
    expect(
      (screen.getByRole("radio", { name: "Heute" }) as HTMLInputElement).checked
    ).toBe(true);
    expect(reset().disabled).toBe(false);

    fireEvent.click(screen.getByText("Alle"));
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(1));
    expect(lastReplaced()).toBe("/veranstaltungen/date=all");
    expect(reset().disabled).toBe(true);
  });

  it("an address with a range opens the panel with that range picked", async () => {
    await render("date=weekend");
    expect(expanded("Zeitraum")).toBe("true");
    expect(
      (
        screen.getByRole("radio", {
          name: "Nächstes Wochenende",
        }) as HTMLInputElement
      ).checked
    ).toBe(true);
    expect(clauses(lastEvents().where)[0].dates.some.AND).toHaveLength(2);
  });
});

describe("event type, accessibility and keyword", () => {
  it("ticking an event type narrows the request and the address follows", async () => {
    await render("");
    openPanel("Art der Veranstaltung");
    fireEvent.click(screen.getByText("Konzert de"));
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(2));
    expect(clauses(lastEvents().where)[0]).toEqual({
      terms: { some: { id: { in: [50] } } },
    });
    expect(lastReplaced()).toBe("/veranstaltungen/date=all&tet=50");
    expect(
      (screen.getByRole("checkbox", { name: "Konzert de" }) as HTMLInputElement)
        .checked
    ).toBe(true);
    expect(reset().disabled).toBe(false);
  });

  it("an event type and an accessibility term together are two clauses, in this order", async () => {
    await render("");
    openPanel("Art der Veranstaltung");
    fireEvent.click(screen.getByText("Konzert de"));
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(2));
    openPanel("Informationen zur Barrierefreiheit");
    fireEvent.click(screen.getByText("Rollstuhl de"));
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(3));
    const [types, access] = clauses(lastEvents().where);
    expect(types).toEqual({ terms: { some: { id: { in: [50] } } } });
    expect(access).toEqual({ terms: { some: { id: { in: [40] } } } });
    expect(lastReplaced()).toBe("/veranstaltungen/date=all&tet=50&tacc=40");
  });

  it("typing a keyword filters by text and the address carries it", async () => {
    await render("");
    openPanel("Nach Stichwort suchen");
    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: "Lichtenberg" },
    });
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(2));
    expect(clauses(lastEvents().where)[0]).toEqual({
      fullText: { contains: "Lichtenberg", mode: "insensitive" },
    });
    expect(lastReplaced()).toBe("/veranstaltungen/s=Lichtenberg&date=all");
  });

  it("the address of an event type opens its panel with the box ticked", async () => {
    await render("tet=50");
    expect(expanded("Art der Veranstaltung")).toBe("true");
    expect(
      (screen.getByRole("checkbox", { name: "Konzert de" }) as HTMLInputElement)
        .checked
    ).toBe(true);
    expect(
      (screen.getByRole("checkbox", { name: "Lesung de" }) as HTMLInputElement)
        .checked
    ).toBe(false);
  });

  it("the address of the quick-search hand-off opens the keyword panel with the word in it", async () => {
    await render("s=Lichtenberg");
    expect(expanded("Nach Stichwort suchen")).toBe("true");
    expect(
      (screen.getByPlaceholderText("Stichwort") as HTMLInputElement).value
    ).toBe("Lichtenberg");
    expect(clauses(lastEvents().where)[0]).toEqual({
      fullText: { contains: "Lichtenberg", mode: "insensitive" },
    });
  });
});

describe("own date and the calendar", () => {
  it("'Eigenes Datum wählen' draws March 2030, Monday first, with today and later days as buttons", async () => {
    await render("");
    openPanel("Zeitraum");
    fireEvent.click(screen.getByText("Eigenes Datum wählen"));
    await waitFor(() => expect(screen.getByText("März 2030")).toBeTruthy());
    const heads = screen.getAllByRole("columnheader");
    expect(heads).toHaveLength(7);
    expect(heads[0].textContent).toMatch(/^Mo/);
    // today and the days after it can be picked; the days before it are drawn as disabled
    // 28 February is drawn as well (disabled), and comes first
    const twentyEights = screen
      .getAllByRole("button", { name: /^Tag auswählen/ })
      .filter((b) => b.textContent === "28");
    expect(twentyEights.map((b) => b.getAttribute("aria-disabled"))).toEqual([
      "true",
      null,
    ]);
    expect(must(dayButton(31)).getAttribute("aria-disabled")).toBeNull();
    expect(must(dayButton(27)).getAttribute("aria-disabled")).toBe("true");
    expect(must(dayButton(1)).getAttribute("aria-disabled")).toBe("true");
    // choosing "own date" alone filters nothing
    expect(clauses(lastEvents().where)).toHaveLength(1);
  });

  it("a day of the calendar asks for that day and goes into the address", async () => {
    await render("");
    openPanel("Zeitraum");
    fireEvent.click(screen.getByText("Eigenes Datum wählen"));
    await waitFor(() => expect(dayButton(30)).not.toBeNull());
    fireEvent.click(must(dayButton(30)));
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(2));
    const [{ dates }] = clauses(lastEvents().where);
    expect(dates.some.AND.map((c) => Object.values(c.date)[0])).toEqual([
      local(2030, 3, 30),
      local(2030, 3, 31),
    ]);
    expect(lastReplaced()).toBe(
      "/veranstaltungen/date=ownDate&customDate=2030-03-30"
    );
    expect(reset().disabled).toBe(false);
  });

  it("the month buttons turn the calendar: a day in April, after the clock change, is asked for; February has no day to pick", async () => {
    await render("date=ownDate&customDate=2030-03-30");
    fireEvent.click(screen.getByRole("button", { name: "Nächster Monat" }));
    await waitFor(() => expect(screen.getByText("April 2030")).toBeTruthy());
    fireEvent.click(must(dayButton(4)));
    await waitFor(() =>
      expect(lastReplaced()).toBe(
        "/veranstaltungen/date=ownDate&customDate=2030-04-04"
      )
    );
    const [{ dates }] = clauses(lastEvents().where);
    expect(dates.some.AND.map((c) => Object.values(c.date)[0])).toEqual([
      local(2030, 4, 4),
      local(2030, 4, 5),
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Vorheriger Monat" }));
    fireEvent.click(screen.getByRole("button", { name: "Vorheriger Monat" }));
    await waitFor(() => expect(screen.getByText("Februar 2030")).toBeTruthy());
    const february = screen.queryAllByRole("button", {
      name: /^Tag auswählen/,
    });
    expect(february.length).toBeGreaterThan(0);
    expect(
      february.every((b) => b.getAttribute("aria-disabled") === "true")
    ).toBe(true);
  });

  it("the address of an own date opens the calendar on that day's month, the radio picked", async () => {
    await render("date=ownDate&customDate=2030-03-30");
    expect(expanded("Zeitraum")).toBe("true");
    expect(
      (
        screen.getByRole("radio", {
          name: "Eigenes Datum wählen",
        }) as HTMLInputElement
      ).checked
    ).toBe(true);
    expect(screen.getByText("März 2030")).toBeTruthy();
    expect(clauses(lastEvents().where)[0].dates.some.AND[0].date.gte).toBe(
      local(2030, 3, 30)
    );
  });

  it("the English twin: English month and weekday names, English texts, the English address", async () => {
    await render("date=ownDate&customDate=2030-03-30", "en");
    expect(screen.getByText("March 2030")).toBeTruthy();
    expect(screen.getAllByRole("columnheader")[0].textContent).toMatch(/^Mon/);
    expect(dayButton(30, /^Select day/)).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "Reset all filters" })
    ).toBeTruthy();
    fireEvent.click(must(dayButton(29, /^Select day/)));
    await waitFor(() =>
      expect(lastReplaced()).toBe(
        "/en/events/date=ownDate&customDate=2030-03-29"
      )
    );
  });
});
