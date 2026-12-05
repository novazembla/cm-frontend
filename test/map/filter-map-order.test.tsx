import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
} from "./graphqlStub";
import KarteFilterPage from "~/pages/karte/[filter]";

// The map object is a recorder of what the page asks it to show: "all" for a view that loads every location,
// "filtered" for the ids of the filter. A map that is not ready yet runs these jobs in the order they were asked for,
// so the last of them decides what the map draws.
const asked = vi.hoisted(() => ({ list: [] as string[] }));
vi.mock("~/services/CultureMap", () => {
  const noop = () => undefined;
  return {
    CultureMap: class {
      setView = () => asked.list.push("all");
      setCurrentViewData = () => asked.list.push("all");
      setFilteredViewData = (ids: string[]) =>
        asked.list.push(`filtered:${ids.join(",")}`);
      showCurrentView = noop;
      fitToCurrentViewBounds = noop;
      loadEventPinIds = () => Promise.resolve([]);
      hasEventPins = () => Promise.resolve(false);
    },
  };
});

const Karte = (props: ComponentProps<typeof KarteFilterPage>) => (
  <KarteFilterPage {...props} />
);

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  asked.list.length = 0;
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
});

/** Answers `locationsIds` at once and holds back `locations` until `release` is called. */
function answerIdsFirst() {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init: { body: string }) => {
      const body = JSON.parse(init.body);
      let data: unknown;
      if (body.operationName === "locationsIds")
        data = { locationIds: { __typename: "LocationIds", ids: [1, 2] } };
      else if (body.operationName === "locations") {
        await gate;
        data = {
          locations: {
            __typename: "LocationList",
            totalCount: 2,
            locations: [locationRow(1), locationRow(2)],
          },
        };
      } else throw new Error(`no handler for ${body.operationName}`);
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    })
  );
  return release;
}

describe("location filter: the map and the list", () => {
  it("the filtered places are the last thing the map is asked to show, when the ids answer comes before the list answer", async () => {
    const release = answerIdsFirst();
    await renderApp({
      Component: Karte,
      locale: "de",
      pageProps: { filter: "toi=10", frontendSettings: settingsWithTaxonomies },
    });
    await waitFor(() => expect(asked.list).toContain("filtered:loc-1,loc-2"));
    release();
    await waitFor(() =>
      expect(screen.getByText("2 Orte gefunden")).toBeTruthy()
    );
    // the address effect runs once more when the list answer has set `isInitialLoad`; it runs after the list shows
    await act(async () => undefined);
    const data = asked.list.filter(
      (job) => job === "all" || job.startsWith("filtered")
    );
    expect(data.at(-1)).toBe("filtered:loc-1,loc-2");
  });

  it("after 'reset all filters' the map is asked to show the places of the unfiltered list", async () => {
    const calls = stubGraphql({
      locations: () => ({
        locations: {
          __typename: "LocationList",
          totalCount: 2,
          locations: [locationRow(1), locationRow(2)],
        },
      }),
      // the filter `toi=10` has two places, the list without it three
      locationsIds: (v) => ({
        locationIds: {
          __typename: "LocationIds",
          ids: JSON.stringify(v.where).includes("10") ? [1, 2] : [1, 2, 3],
        },
      }),
    });
    await renderApp({
      Component: Karte,
      locale: "de",
      pageProps: { filter: "toi=10", frontendSettings: settingsWithTaxonomies },
    });
    await waitFor(() => expect(asked.list).toContain("filtered:loc-1,loc-2"));
    const reset = screen.getByRole("button", {
      name: "Filter zurücksetzen",
    }) as HTMLButtonElement;
    await waitFor(() => expect(reset.disabled).toBe(false));
    const before = callsOf(calls, "locationsIds").length;
    fireEvent.click(reset);
    await waitFor(() =>
      expect(callsOf(calls, "locationsIds").length).toBeGreaterThan(before)
    );
    await waitFor(() =>
      expect(asked.list.at(-1)).toBe("filtered:loc-1,loc-2,loc-3")
    );
  });
});
