import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { must } from "../support/must";
import {
  callsOf,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
  type GqlCall,
} from "./graphqlStub";
import KarteFilterPage from "~/pages/karte/[filter]";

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

const Karte = (props: ComponentProps<typeof KarteFilterPage>) => (
  <KarteFilterPage {...props} />
);

let calls: GqlCall[];

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
});

describe("location filter: reset button", () => {
  it("'reset all filters' disables itself once the filter is cleared", async () => {
    calls = stubGraphql({
      locations: (v) => ({
        locations: {
          __typename: "LocationList",
          totalCount: 3,
          locations: Array.from({ length: 3 }, (_, i) =>
            locationRow(must(v.pageIndex) * 20 + i + 1)
          ),
        },
      }),
      locationsIds: () => ({
        locationIds: { __typename: "LocationIds", ids: [1, 2] },
      }),
    });
    await renderApp({
      Component: Karte,
      locale: "de",
      pageProps: { filter: "toi=10", frontendSettings: settingsWithTaxonomies },
    });
    const reset = screen.getByRole("button", {
      name: "Filter zurücksetzen",
    }) as HTMLButtonElement;
    await waitFor(() => expect(reset.disabled).toBe(false));
    const before = callsOf(calls, "locations").length;
    fireEvent.click(reset);
    await waitFor(() =>
      expect(callsOf(calls, "locations").length).toBeGreaterThan(before)
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Filter zurücksetzen",
          }) as HTMLButtonElement
        ).disabled
      ).toBe(true)
    );
  });
});
