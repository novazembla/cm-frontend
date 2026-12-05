import { must } from "../support/must";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import { ListedEvent } from "~/components/ui/ListedEvent";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";
import {
  FORMATTED_HTML,
  HOSTILE_HTML,
  missingFormatting,
  unsafeFindings,
} from "../app-shell/html-safety-helpers";

// The rule "Values from the API are drawn safely" (docs/rules/site.md) for the two free-text fields of an
// event that the site draws as HTML: the address (when no structured address is filled in) and the organiser.
vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

const eventOf = (slug: string) =>
  must(world.data("frontendSettings+event", { slug }).event);

beforeEach(() => {
  mapCalls.length = 0;
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
});
afterEach(() => vi.useRealTimers());

/** The value box that follows a label. */
const valueBoxOf = (label: string) =>
  screen.getByText(label, { exact: true }).nextElementSibling as HTMLElement;

const showEvent = async (fields: { address: string; organiser: string }) => {
  const event = {
    ...structuredClone(eventOf("event-no-location-address-only-de")),
    ...fields,
  };
  await renderApp({
    Component: (props: ComponentProps<typeof veranstaltungPage.default>) => (
      <veranstaltungPage.default {...props} />
    ),
    locale: "de",
    pageProps: { frontendSettings: world.settings, event },
    router: createTestRouter("de", {
      query: { slug: event.slug.de },
      asPath: `/veranstaltung/${event.slug.de}`,
    }),
  });
};

const listed = {
  ...eventOf("event-no-location-address-only-de"),
  fullAddress: {},
};
const showCard = async (address: string) => {
  const event = { ...listed, address };
  await renderApp({
    Component: () => <ListedEvent event={event} />,
    locale: "de",
  });
  return screen.getByRole("article");
};

describe("event page: free-text address and organiser", () => {
  it("the address and the organiser are drawn without script, handlers, frames, objects and unsafe link addresses", async () => {
    await showEvent({ address: HOSTILE_HTML, organiser: HOSTILE_HTML });
    expect([
      ...unsafeFindings(valueBoxOf("Veranstaltungsort")),
      ...unsafeFindings(valueBoxOf("Veranstalter")),
    ]).toEqual([]);
  });

  it("the address and the organiser keep the editors' formatting and a safe link", async () => {
    await showEvent({ address: FORMATTED_HTML, organiser: FORMATTED_HTML });
    expect(missingFormatting(valueBoxOf("Veranstaltungsort"))).toEqual([]);
    expect(missingFormatting(valueBoxOf("Veranstalter"))).toEqual([]);
  });
});

describe("event list card: free-text address", () => {
  it("the address is drawn without script, handlers, frames, objects and unsafe link addresses", async () => {
    const card = await showCard(HOSTILE_HTML);
    // only the box of the address: the card's own arrow icon is the site's markup, not the API's
    const address = within(card).getByText(
      (_, el) => el?.tagName === "P" && !!el.textContent?.startsWith("Text")
    ).parentElement as HTMLElement;
    expect(unsafeFindings(address)).toEqual([]);
  });

  it("the address keeps the editors' formatting and a safe link", async () => {
    const card = await showCard(FORMATTED_HTML);
    expect(missingFormatting(card)).toEqual([]);
  });
});
