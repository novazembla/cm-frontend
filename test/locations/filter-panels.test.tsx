import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
} from "../map/graphqlStub";
import KarteFilterPage from "~/pages/karte/[filter]";
import MapFilterPage from "~/pages/map/[filter]";
import { mapCalls } from "../pages/mapRecorder";
import { must } from "../support/must";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

// The panels of the location filter as controls: a panel opens and closes with its button and aria-expanded follows;
// a box of a panel toggles through its label. (Which panels start open for an address is pinned in test/map.)

const Karte = (props: ComponentProps<typeof KarteFilterPage>) => (
  <KarteFilterPage {...props} />
);
const MapPage = (props: ComponentProps<typeof MapFilterPage>) => (
  <MapFilterPage {...props} />
);

const render = async (locale: "de" | "en") => {
  const calls = stubGraphql({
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
  await renderApp({
    Component: locale === "de" ? Karte : MapPage,
    locale,
    pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
  });
  await waitFor(() =>
    expect(callsOf(calls, "locations").length).toBeGreaterThan(1)
  );
};

const panel = (name: string) => screen.getByRole("button", { name });
const expanded = (name: string) => panel(name).getAttribute("aria-expanded");

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  mapCalls.length = 0;
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  vi.spyOn(window.history, "replaceState");
});

describe("location filter: panels", () => {
  it("a panel opens and closes with its button, aria-expanded follows, the other panels stay as they were", async () => {
    await render("de");
    expect([expanded("Einrichtungsart"), expanded("Angebote für")]).toEqual([
      "false",
      "false",
    ]);
    fireEvent.click(panel("Einrichtungsart"));
    expect(expanded("Einrichtungsart")).toBe("true");
    expect(screen.getByRole("checkbox", { name: "Museum de" })).toBeTruthy();
    fireEvent.click(panel("Angebote für"));
    fireEvent.click(panel("Einrichtungsart"));
    expect([expanded("Einrichtungsart"), expanded("Angebote für")]).toEqual([
      "false",
      "true",
    ]);
  });

  it("a box of an open panel toggles through its label", async () => {
    await render("de");
    fireEvent.click(panel("Einrichtungsart"));
    const museum = screen.getByRole("checkbox", {
      name: "Museum de",
    }) as HTMLInputElement;
    fireEvent.click(must(museum.labels)[0]);
    await waitFor(() => expect(museum.checked).toBe(true));
    fireEvent.click(must(museum.labels)[0]);
    await waitFor(() => expect(museum.checked).toBe(false));
  });

  it("the English twin opens and closes its panels the same way", async () => {
    await render("en");
    expect(expanded("Type of institution")).toBe("false");
    fireEvent.click(panel("Type of institution"));
    expect(expanded("Type of institution")).toBe("true");
    expect(screen.getByRole("checkbox", { name: "Museum en" })).toBeTruthy();
    fireEvent.click(panel("Type of institution"));
    expect(expanded("Type of institution")).toBe("false");
  });
});
