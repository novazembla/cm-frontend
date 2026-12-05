import { beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  eventRow,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
  type GqlCall,
} from "./graphqlStub";
import KarteFilterPage from "~/pages/karte/[filter]";
import EventsFilterPage from "~/pages/events/[filter]";

// The map cannot be drawn in jsdom: the map object is a recorder.
vi.mock("~/services/CultureMap", () => {
  const noop = () => undefined;
  return {
    CultureMap: class {
      setView = noop;
      showCurrentView = noop;
      setCurrentViewData = noop;
      setFilteredViewData = noop;
      fitToCurrentViewBounds = noop;
      loadEventPinIds = () => Promise.resolve([]);
      hasEventPins = () => Promise.resolve(false);
    },
  };
});

const Karte = (props: any) => <KarteFilterPage {...props} />;
const Events = (props: any) => <EventsFilterPage {...props} />;

/** The sort keys of an `orderBy` the app sent, in order. */
const sortKeys = (orderBy: Array<Record<string, string>>) =>
  orderBy.flatMap((o) => Object.keys(o));

let calls: GqlCall[];

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
});

describe("list requests order by a unique tie-breaker", () => {
  it("the location list sorts by title and id, so paging never skips or repeats a location", async () => {
    calls = stubGraphql({
      locations: (v) => ({
        locations: {
          __typename: "LocationList",
          totalCount: 2,
          locations: [locationRow(1), locationRow(2)].slice(v.pageIndex * 20),
        },
      }),
      locationsIds: () => ({
        locationIds: { __typename: "LocationIds", ids: [1, 2] },
      }),
    });
    await renderApp({
      Component: Karte,
      locale: "de",
      pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
    });
    await waitFor(() =>
      expect(callsOf(calls, "locations").length).toBeGreaterThan(0)
    );
    for (const call of callsOf(calls, "locations"))
      expect(sortKeys(call.variables.orderBy)).toContain("id");
  });

  it("the event list sorts by date, title and id, so paging never skips or repeats an event", async () => {
    calls = stubGraphql({
      events: () => ({
        events: {
          __typename: "EventList",
          totalCount: 2,
          events: [eventRow(1), eventRow(2)],
        },
      }),
    });
    await renderApp({
      Component: Events,
      locale: "en",
      pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
    });
    await waitFor(() =>
      expect(callsOf(calls, "events").length).toBeGreaterThan(0)
    );
    for (const call of callsOf(calls, "events"))
      expect(sortKeys(call.variables.orderBy)).toContain("id");
  });
});
