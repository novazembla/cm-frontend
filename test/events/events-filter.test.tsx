import { eventClauses } from "../support/eventClauses";
import type { ListWhere } from "~/types/api";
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

// The route pages without their map layout.
const Events = (props: ComponentProps<typeof EventsFilterPage>) => (
  <EventsFilterPage {...props} />
);
const Veranstaltungen = (
  props: ComponentProps<typeof VeranstaltungenFilterPage>
) => <VeranstaltungenFilterPage {...props} />;

const ORDER_DE = [
  { firstEventDate: "asc" },
  { title_de: "asc" },
  { id: "asc" },
];
const termsIn = (ids: number[]) => ({ terms: { some: { id: { in: ids } } } });
const fullText = (s: string) => ({
  fullText: { contains: s, mode: "insensitive" },
});

let calls: GqlCall[];
const stub = (total = 3) => {
  calls = stubGraphql({
    events: (v: GqlVariables) => ({
      events: {
        __typename: "EventList",
        totalCount: total,
        events: Array.from(
          { length: Math.min(50, total - Number(v.pageIndex) * 50) },
          (_, i) => eventRow(Number(v.pageIndex) * 50 + i + 1)
        ),
      },
    }),
  });
};
const lastEvents = () => must(callsOf(calls, "events").at(-1)).variables;

const render = (filter: string, locale: "de" | "en" = "de") =>
  renderApp({
    Component: locale === "de" ? Veranstaltungen : Events,
    locale,
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });

const lastReplaced = () => {
  const call = must(vi.mocked(window.history.replaceState).mock.calls.at(-1));
  return {
    state: call[0] as { url: string; as: string },
    url: String(call[2]),
  };
};

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  vi.spyOn(window.history, "replaceState");
});
afterEach(() => vi.useRealTimers());

// 2030-03-28 is a Thursday, three days before the DST change
const PIN = new Date(2030, 2, 28, 10, 37);
const pin = (at: Date = PIN) => vi.useFakeTimers({ toFake: ["Date"], now: at });

// the clause that restricts the dates, the last one is the look-ahead window
const clauses = eventClauses;
const lookAhead = (where: ListWhere | undefined) => must(clauses(where).at(-1));

describe("event filter: where sent to the API", () => {
  it("first request: the next 100 days, ordered by first date and German title", async () => {
    pin();
    stub();
    await render("");
    await waitFor(() =>
      expect(callsOf(calls, "events").length).toBeGreaterThan(1)
    );
    expect(callsOf(calls, "events")[0].variables).toEqual({
      where: { dates: { some: { date: { lt: expect.any(String) } } } },
      orderBy: ORDER_DE,
      pageSize: 50,
      pageIndex: 0,
    });
  });

  it("event types, accessibility and keyword: one clause each, the look-ahead window last", async () => {
    pin();
    stub();
    await render("tet=50,51&tacc=40&s=jazz");
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(4));
    const [types, access, text, window_] = clauses(lastEvents().where);
    expect(types).toEqual(termsIn([50, 51]));
    expect(access).toEqual(termsIn([40]));
    expect(text).toEqual(fullText("jazz"));
    expect(window_).toHaveProperty("dates.some.date.lt");
    expect(lastEvents().pageIndex).toBe(0);
    expect(lastEvents().pageSize).toBe(50);
  });

  it("a filtered request orders like the first one and ends with the unique id", async () => {
    pin();
    stub();
    await render("tet=50,51&tacc=40&s=jazz");
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(4));
    expect(lastEvents().orderBy).toEqual(ORDER_DE);
  });

  it("a keyword of two characters is not sent", async () => {
    pin();
    stub();
    await render("s=ab");
    await waitFor(() =>
      expect(callsOf(calls, "events").length).toBeGreaterThan(1)
    );
    expect(clauses(lastEvents().where)).toHaveLength(1);
  });

  it("English page: orders by the English title", async () => {
    pin();
    stub();
    await render("", "en");
    await waitFor(() =>
      expect(callsOf(calls, "events").length).toBeGreaterThan(0)
    );
    expect(callsOf(calls, "events")[0].variables.orderBy).toEqual([
      { firstEventDate: "asc" },
      { title_en: "asc" },
      { id: "asc" },
    ]);
  });

  it("the look-ahead window ends 100 days after today's midnight (a stretch without a clock change)", async () => {
    pin(new Date(2030, 10, 4, 10, 37));
    stub();
    await render("tet=50");
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(2));
    expect(lookAhead(lastEvents().where).dates.some.date.lt).toBe(
      new Date(2031, 1, 12).toISOString()
    );
  });

  it("the keyword is sent trimmed, as the address bar shows it", async () => {
    pin();
    stub();
    await render("");
    await waitFor(() =>
      expect(callsOf(calls, "events").length).toBeGreaterThan(1)
    );
    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: " jazz " },
    });
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(2));
    expect(clauses(lastEvents().where)[0]).toEqual(fullText("jazz"));
  });
});

describe("event filter: the URL follows the filter", () => {
  it("German: keyword, range, types and accessibility in the address bar", async () => {
    pin();
    stub();
    await render("s=jazz&date=weekend&tet=50,51&tacc=40");
    await waitFor(() =>
      expect(lastReplaced().state.as).toBe(
        "/veranstaltungen/s=jazz&date=weekend&tet=50,51&tacc=40"
      )
    );
    expect(lastReplaced().state.url).toBe(
      "/veranstaltungen/s=jazz&date=weekend&tet=50%2C51&tacc=40"
    );
    expect(lastReplaced().url).toBe(
      `${window.location.origin}/veranstaltungen/s=jazz&date=weekend&tet=50,51&tacc=40`
    );
  });

  it("English: under /en/events", async () => {
    pin();
    stub();
    await render("date=7days", "en");
    await waitFor(() =>
      expect(lastReplaced().state.as).toBe("/en/events/date=7days")
    );
  });

  it("an own date is part of the address only with the 'ownDate' range", async () => {
    pin();
    stub();
    await render("date=ownDate&customDate=2030-04-05");
    await waitFor(() =>
      expect(lastReplaced().state.as).toBe(
        "/veranstaltungen/date=ownDate&customDate=2030-04-05"
      )
    );
  });

  it("a keyword with & survives the trip through the address bar", async () => {
    pin();
    stub();
    await render("");
    await waitFor(() =>
      expect(callsOf(calls, "events").length).toBeGreaterThan(1)
    );
    fireEvent.change(screen.getByPlaceholderText("Stichwort"), {
      target: { value: "a&b" },
    });
    await waitFor(() => expect(lastReplaced().url).toContain("s="));
    const segment = must(new URL(lastReplaced().url).pathname.split("/").pop());
    expect(new URLSearchParams(decodeURIComponent(segment)).get("s")).toBe(
      "a&b"
    );
  });
});

describe("event filter: reset", () => {
  it("clears keyword, range and event types and asks for the unfiltered list", async () => {
    pin();
    stub();
    await render("s=jazz&date=weekend&tet=50");
    const reset = screen.getByRole("button", { name: "Filter zurücksetzen" });
    await waitFor(() =>
      expect((reset as HTMLButtonElement).disabled).toBe(false)
    );
    fireEvent.click(reset);
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(1));
    expect(lookAhead(lastEvents().where)).toHaveProperty("dates.some.date.lt");
    expect(
      (screen.getByPlaceholderText("Stichwort") as HTMLInputElement).value
    ).toBe("");
    // the boxes' and radios' own flags follow the state a moment later
    await waitFor(() =>
      expect(
        document.querySelectorAll("input[name=eventType]:checked")
      ).toHaveLength(0)
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("radio", { name: "Alle" }) as HTMLInputElement)
          .checked
      ).toBe(true)
    );
  });

  it("clears the accessibility filter as well", async () => {
    pin();
    stub();
    await render("tacc=40&s=jazz");
    const reset = screen.getByRole("button", { name: "Filter zurücksetzen" });
    await waitFor(() =>
      expect((reset as HTMLButtonElement).disabled).toBe(false)
    );
    fireEvent.click(reset);
    await waitFor(() => expect(clauses(lastEvents().where)).toHaveLength(1));
    // the boxes' own flags follow the state a moment later
    await waitFor(() =>
      expect(
        document.querySelectorAll("input[name=accessibility]:checked")
      ).toHaveLength(0)
    );
  });
});

describe("event filter: accordion", () => {
  const expanded = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-expanded");

  it("the panels of the filtered fields start open", async () => {
    pin();
    stub();
    await render("date=today&s=jazz&tet=50");
    await waitFor(() => expect(expanded("Zeitraum")).toBe("true"));
    expect(expanded("Nach Stichwort suchen")).toBe("true");
    expect(expanded("Art der Veranstaltung")).toBe("true");
  });

  it("a link with 'tacc' opens the accessibility panel", async () => {
    pin();
    stub();
    await render("tacc=40");
    await waitFor(() =>
      expect(expanded("Informationen zur Barrierefreiheit")).toBe("true")
    );
  });
});

describe("event list: load more", () => {
  it("asks for the next page of 50 and appends it", async () => {
    pin();
    stub(120);
    await render("");
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(50));
    fireEvent.click(
      screen.getByRole("button", { name: "Weitere Veranstaltungen anzeigen" })
    );
    await waitFor(() =>
      expect(screen.getAllByRole("article").length).toBe(100)
    );
    expect(lastEvents().pageIndex).toBe(1);
    expect(lastEvents().pageSize).toBe(50);
    fireEvent.click(
      screen.getByRole("button", { name: "Weitere Veranstaltungen anzeigen" })
    );
    await waitFor(() =>
      expect(screen.getAllByRole("article").length).toBe(120)
    );
    expect(lastEvents().pageIndex).toBe(2);
    expect(
      screen.queryByRole("button", { name: "Weitere Veranstaltungen anzeigen" })
    ).toBeNull();
  });
});
