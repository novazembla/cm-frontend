import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
} from "./graphqlStub";
import KarteFilterPage from "~/pages/karte/[filter]";
import { must } from "../support/must";

// The filter panel offers a term only when a location carries it, except the event place term, which no location carries:
// it is offered only while the map has an event with an own place. The map is a stand-in here; the recorded world's own
// feed (with event pins) is pinned in the page tests, and the states "no event pins", "feed fails" and "feed pending" need
// a controlled answer, so the feed's answer is mocked.

const feed = vi.hoisted(() => ({
  answer: () => Promise.resolve(true) as Promise<boolean>,
}));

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
      hasEventPins = () => feed.answer();
    },
  };
});

const Karte = (props: ComponentProps<typeof KarteFilterPage>) => (
  <KarteFilterPage {...props} />
);

const settingsWith = (eventPlaceTermId: number | null) => ({
  ...settingsWithTaxonomies,
  eventPlaceTermId,
  taxonomies: settingsWithTaxonomies.taxonomies.map((tax) => ({
    ...tax,
    terms: tax.terms.map((t) =>
      t.id === 11 || t.id === 12
        ? { ...t, _count: { locations: 0, events: 0 } }
        : t
    ),
  })),
});

let calls: ReturnType<typeof stubGraphql>;

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  feed.answer = () => Promise.resolve(true);
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  calls = stubGraphql({
    locations: () => ({
      locations: {
        __typename: "LocationList",
        totalCount: 1,
        locations: [locationRow(1)],
      },
    }),
    locationsIds: () => ({
      locationIds: { __typename: "LocationIds", ids: [1] },
    }),
  });
});

const render = (filter: string, eventPlaceTermId: number | null = 11) =>
  renderApp({
    Component: Karte,
    locale: "de",
    pageProps: { filter, frontendSettings: settingsWith(eventPlaceTermId) },
  });

describe("location filter: the event place term", () => {
  it("is offered once the map has event pins although no location carries it, and another term without locations stays out", async () => {
    await render("");
    expect(await screen.findByText("Galerie de")).toBeTruthy();
    expect(screen.queryByText("Versteckt de")).toBeNull();
    expect(screen.queryByText("Museum de")).not.toBeNull();
  });

  it("is not offered while the map has no event pin", async () => {
    feed.answer = () => Promise.resolve(false);
    await render("");
    expect(await screen.findByText("Museum de")).toBeTruthy();
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("Galerie de")).toBeNull();
  });

  it("is not offered when the feed fails", async () => {
    feed.answer = () => Promise.reject(new Error("feed"));
    await render("");
    expect(await screen.findByText("Museum de")).toBeTruthy();
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("Galerie de")).toBeNull();
  });

  it("is not offered while the feed has not answered, and appears when it does", async () => {
    let answer: (has: boolean) => void = () => undefined;
    feed.answer = () => new Promise<boolean>((resolve) => (answer = resolve));
    await render("");
    expect(await screen.findByText("Museum de")).toBeTruthy();
    expect(screen.queryByText("Galerie de")).toBeNull();
    answer(true);
    expect(await screen.findByText("Galerie de")).toBeTruthy();
  });

  it("is not offered when no term is named by the setting", async () => {
    await render("", null);
    expect(await screen.findByText("Museum de")).toBeTruthy();
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("Galerie de")).toBeNull();
  });

  it("still filters when the address selects it, although the map has no event pin", async () => {
    feed.answer = () => Promise.resolve(false);
    await render("toi=11");
    await waitFor(() =>
      expect(
        JSON.stringify(must(callsOf(calls, "locations").at(-1)).variables.where)
      ).toContain('"id":{"in":[11]}')
    );
    expect(screen.queryByText("Galerie de")).toBeNull();
  });
});
