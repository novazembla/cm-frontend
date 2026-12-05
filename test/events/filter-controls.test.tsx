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

// The filter panels as controls: a panel opens and closes with its button and aria-expanded follows (that closed content
// is not reachable is for the page tests: jsdom keeps it in the tree, the browser hides it); a radio of the date range
// is chosen through its label.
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

const panel = (name: string) => screen.getByRole("button", { name });
const expanded = (name: string) => panel(name).getAttribute("aria-expanded");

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

describe("event filter: panels", () => {
  it("a panel opens and closes with its button, aria-expanded follows", async () => {
    await render("");
    expect(expanded("Zeitraum")).toBe("false");
    fireEvent.click(panel("Zeitraum"));
    expect(expanded("Zeitraum")).toBe("true");
    expect(screen.getByRole("radio", { name: "Heute" })).toBeTruthy();
    fireEvent.click(panel("Zeitraum"));
    expect(expanded("Zeitraum")).toBe("false");
  });

  it("the panels are independent: opening one leaves the others as they were", async () => {
    await render("");
    fireEvent.click(panel("Zeitraum"));
    fireEvent.click(panel("Art der Veranstaltung"));
    expect([expanded("Zeitraum"), expanded("Art der Veranstaltung")]).toEqual([
      "true",
      "true",
    ]);
    fireEvent.click(panel("Zeitraum"));
    expect([expanded("Zeitraum"), expanded("Art der Veranstaltung")]).toEqual([
      "false",
      "true",
    ]);
  });

  it("the English twin opens and closes its panels the same way", async () => {
    await render("", "en");
    expect(expanded("Date (range)")).toBe("false");
    fireEvent.click(panel("Date (range)"));
    expect(expanded("Date (range)")).toBe("true");
    expect(screen.getByRole("radio", { name: "Today" })).toBeTruthy();
    fireEvent.click(panel("Date (range)"));
    expect(expanded("Date (range)")).toBe("false");
  });
});

describe("event filter: date range radios", () => {
  it("a radio is chosen through its label and the one before is let go", async () => {
    await render("");
    fireEvent.click(panel("Zeitraum"));
    const today = screen.getByRole("radio", {
      name: "Heute",
    }) as HTMLInputElement;
    const all = screen.getByRole("radio", { name: "Alle" }) as HTMLInputElement;
    fireEvent.click(must(today.labels)[0]);
    expect([today.checked, all.checked]).toEqual([true, false]);
    fireEvent.click(must(all.labels)[0]);
    expect([today.checked, all.checked]).toEqual([false, true]);
  });
});
