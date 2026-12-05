import type { GqlVariables } from "../map/graphqlStub";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import {
  callsOf,
  resetApolloCache,
  stubGraphql,
  type GqlCall,
} from "../map/graphqlStub";
import { world } from "../fixtures/world";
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

// The event list as a visitor reads it: heading, count, the cards (both card layouts), the empty and the error state,
// and the English twin. The answers are the recorded look-ahead pages of the world (the answer to the unfiltered
// list; which events the API picks for a filter is not under test here, the request variables are, in events-filter).

const Events = (props: ComponentProps<typeof EventsFilterPage>) => (
  <EventsFilterPage {...props} />
);
const Veranstaltungen = (
  props: ComponentProps<typeof VeranstaltungenFilterPage>
) => <VeranstaltungenFilterPage {...props} />;

const LOOK_AHEAD = {
  dates: { some: { date: { lt: "2030-07-05T22:00:00.000Z" } } },
};
const recordedPage = (locale: "de" | "en", pageIndex: number) =>
  world.data("events", {
    where: LOOK_AHEAD,
    orderBy: [
      { firstEventDate: "asc" },
      { [`title_${locale}`]: "asc" },
      { id: "asc" },
    ],
    pageSize: 50,
    pageIndex,
  });

let calls: GqlCall[];
const stubRecorded = (locale: "de" | "en") => {
  calls = stubGraphql({
    events: (v: GqlVariables) => recordedPage(locale, must(v.pageIndex)),
  });
};
const lastEvents = () => must(callsOf(calls, "events").at(-1)).variables;
const settled = () =>
  waitFor(() => expect(callsOf(calls, "events").length).toBeGreaterThan(1));

const render = (locale: "de" | "en", filter = "") =>
  renderApp({
    Component: locale === "de" ? Veranstaltungen : Events,
    locale,
    pageProps: { filter, frontendSettings: world.settings },
  });

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  // Thursday 28 March 2030, 10:37 in Berlin: the day the recorded world is pinned to
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
});
afterEach(() => vi.useRealTimers());

describe("event list: German", () => {
  it("shows the heading, the count of the answer and the first 50 cards, with 'load more' below", async () => {
    stubRecorded("de");
    await render("de");
    const total = must(recordedPage("de", 0).events).totalCount;
    expect(total).toBeGreaterThan(50);
    await waitFor(() =>
      expect(screen.getAllByRole("article")).toHaveLength(50)
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Veranstaltungen" })
    ).toBeTruthy();
    expect(screen.getByText(`${total} Events gefunden`)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Weitere Veranstaltungen anzeigen" })
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Event: today (DE)" })
    ).toBeTruthy();
  });

  it.each(["mobile", "desktop"] as const)(
    "a card has date, time, title, category and place, and its title links to the event page (%s layout)",
    async (band) => {
      setViewport(band);
      stubRecorded("de");
      await render("de");
      const link = await screen.findByRole("link", {
        name: "Event: today (DE)",
      });
      expect(link.getAttribute("href")).toBe("/veranstaltung/event-today-de");
      const card = within(link.closest("article") as HTMLElement);
      // today's event is a single date: its day, and its start time with the German suffix
      expect(card.getByText(/28\.3\.2030/)).toBeTruthy();
      expect(card.getByText(/\d{2}:\d{2} UHR/)).toBeTruthy();
      expect(card.getByText("Art der Veranstaltung")).toBeTruthy();
      expect(card.getByText("Veranstaltungsort")).toBeTruthy();
    }
  );

  it("an event with several dates shows its first and last day instead of a time", async () => {
    stubRecorded("de");
    await render("de");
    const link = await screen.findByRole("link", {
      name: "Event: past and upcoming (DE)",
    });
    const card = within(link.closest("article") as HTMLElement);
    expect(card.getByText(/14\.3\.2030/)).toBeTruthy();
    expect(card.getByText(/11\.4\.2030/)).toBeTruthy();
    expect(card.queryByText(/UHR/)).toBeNull();
  });

  it("the unfiltered list sends no lower date bound: the API unpublishes events without a date from today on", async () => {
    stubRecorded("de");
    await render("de");
    await settled();
    const todayMidnight = new Date(2030, 2, 28).toISOString();
    expect(JSON.stringify(lastEvents().where)).not.toContain(
      `"gte":"${todayMidnight}"`
    );
  });

  it("the request the page sends after the first one keeps the title order", async () => {
    stubRecorded("de");
    await render("de");
    await settled();
    // the refetch the page sends right after loading orders like the first request: date, title, id
    expect(lastEvents().orderBy).toEqual([
      { firstEventDate: "asc" },
      { title_de: "asc" },
      { id: "asc" },
    ]);
  });

  it("an empty answer shows the count, no card and no 'load more'", async () => {
    calls = stubGraphql({
      events: () => ({
        events: { __typename: "EventList", totalCount: 0, events: [] },
      }),
    });
    await render("de");
    await waitFor(() =>
      expect(screen.getByText(/^0 Events? gefunden$/)).toBeTruthy()
    );
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(
      screen.queryByRole("button", { name: "Weitere Veranstaltungen anzeigen" })
    ).toBeNull();
  });

  it("a count of 0 is written in the plural", async () => {
    const empty = {
      events: { __typename: "EventList", totalCount: 0, events: [] },
    };
    calls = stubGraphql({ events: () => empty });
    await render("de");
    await waitFor(() =>
      expect(screen.getByText(/^0 Events? gefunden$/)).toBeTruthy()
    );
    expect.soft(screen.queryByText("0 Events gefunden")).not.toBeNull();
    cleanup();
    await resetApolloCache();
    await render("en");
    await waitFor(() =>
      expect(screen.getByText(/^0 events? found$/)).toBeTruthy()
    );
    expect.soft(screen.queryByText("0 events found")).not.toBeNull();
  });

  it("a failing request shows the error message, and neither a count nor a card", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              errors: [{ message: "the list is not available" }],
            }),
            {
              status: 200,
              headers: { "content-type": "application/json" },
            }
          )
      )
    );
    await render("de");
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        "Leider konnten wir die benötigten Daten nicht laden"
      )
    );
    expect(screen.queryByText(/Events? gefunden/)).toBeNull();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
  });
});

describe("event list: English twin", () => {
  it("lists the same events with English texts, English dates and English addresses", async () => {
    stubRecorded("en");
    await render("en");
    const total = must(recordedPage("en", 0).events).totalCount;
    await waitFor(() =>
      expect(screen.getAllByRole("article")).toHaveLength(50)
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Events" })
    ).toBeTruthy();
    expect(screen.getByText(`${total} events found`)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Load more events" })
    ).toBeTruthy();
    expect(callsOf(calls, "events")[0].variables.orderBy).toEqual([
      { firstEventDate: "asc" },
      { title_en: "asc" },
      { id: "asc" },
    ]);

    const link = screen.getByRole("link", { name: "Event: today (EN)" });
    expect(link.getAttribute("href")).toBe("/en/event/event-today-en");
    const card = within(link.closest("article") as HTMLElement);
    expect(card.getByText(/28\/03\/2030/)).toBeTruthy();
    expect(card.getByText("Event Location")).toBeTruthy();
    expect(card.getByText("Category")).toBeTruthy();
  });
});
