import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { locationRow, resetApolloCache, settingsWithTaxonomies, stubGraphql } from "./graphqlStub";
import KarteFilterPage from "~/pages/karte/[filter]";

// The filter panel offers a term only when a location carries it, except the event place term, which no location carries.

vi.mock("~/services/CultureMap", () => {
  const noop = () => {};
  return {
    CultureMap: class {
      setView = noop;
      showCurrentView = noop;
      setCurrentViewData = noop;
      setFilteredViewData = noop;
      fitToCurrentViewBounds = noop;
      loadEventPinIds = () => Promise.resolve([]);
    },
  };
});

const Karte = (props: any) => <KarteFilterPage {...props} />;

const settingsWith = (eventPlaceTermId: number | null) => ({
  ...settingsWithTaxonomies,
  eventPlaceTermId,
  taxonomies: settingsWithTaxonomies.taxonomies.map((tax: any) => ({
    ...tax,
    terms: tax.terms.map((t: any) =>
      t.id === 11 || t.id === 12 ? { ...t, _count: { locations: 0, events: 0 } } : t
    ),
  })),
});

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  stubGraphql({
    locations: () => ({ locations: { __typename: "LocationList", totalCount: 1, locations: [locationRow(1)] } }),
    locationsIds: () => ({ locationIds: { __typename: "LocationIds", ids: [1] } }),
  });
});

describe("location filter: the event place term", () => {
  it("is offered although no location carries it, and another term without locations stays out", async () => {
    await renderApp({ Component: Karte, locale: "de", pageProps: { filter: "", frontendSettings: settingsWith(11) } });
    expect(await screen.findByText("Galerie de")).toBeTruthy();
    expect(screen.queryByText("Versteckt de")).toBeNull();
    expect(screen.queryByText("Museum de")).not.toBeNull();
  });

  it("is not offered when no term is named by the setting", async () => {
    await renderApp({ Component: Karte, locale: "de", pageProps: { filter: "", frontendSettings: settingsWith(null) } });
    expect(await screen.findByText("Museum de")).toBeTruthy();
    expect(screen.queryByText("Galerie de")).toBeNull();
  });
});
