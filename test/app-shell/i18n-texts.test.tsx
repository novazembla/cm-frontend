import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp, type Locale } from "../support/renderApp";
import {
  callsOf,
  eventRow,
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
} from "../map/graphqlStub";
import { world } from "../fixtures/world";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import {
  PINNED,
  installBrowserStubs,
  mutationSpy,
} from "../suggestions/helpers";
import KarteFilterPage from "~/pages/karte/[filter]";
import MapFilterPage from "~/pages/map/[filter]";
import VeranstaltungenFilterPage from "~/pages/veranstaltungen/[filter]";
import EventsFilterPage from "~/pages/events/[filter]";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));
vi.mock("~/services/CultureMap", () => ({
  CultureMap: class {
    setView() {
      // does nothing: a stand-in
    }
    showCurrentView() {
      // does nothing: a stand-in
    }
    setCurrentViewData() {
      // does nothing: a stand-in
    }
    setFilteredViewData() {
      // does nothing: a stand-in
    }
    fitToCurrentViewBounds() {
      // does nothing: a stand-in
    }
    loadEventPinIds() {
      return Promise.resolve([]);
    }
    hasEventPins() {
      return Promise.resolve(false);
    }
  },
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { must } from "../support/must";

// The texts that the translation library fills in: the plural forms of the result count, the day buttons of the date
// picker, the file size line of the image upload, and the default text of a key that has no entry. They are rendered
// by the real pages under the real app shell, in the language of the page. What the page types hand to the library
// (`_nextI18Next` of getStaticProps) is in static-props-locale.test.ts.

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  vi.useRealTimers();
});

let translate: (
  key: string,
  defaultText?: string | object,
  values?: object
) => string = () => "";
const Probe = () => {
  translate = useAppTranslations().t as typeof translate;
  return null;
};

describe("the result count of the lists", () => {
  const LOCATIONS = {
    de: { one: "1 Ort gefunden", other: "2 Orte gefunden" },
    en: { one: "1 location found", other: "2 locations found" },
  };
  const EVENTS = {
    de: { one: "1 Event gefunden", other: "2 Events gefunden" },
    en: { one: "1 event found", other: "2 events found" },
  };

  const locationPage = (locale: Locale) =>
    locale === "de" ? KarteFilterPage : MapFilterPage;
  const eventPage = (locale: Locale) =>
    locale === "de" ? VeranstaltungenFilterPage : EventsFilterPage;

  describe.each(["de", "en"] as const)("%s", (locale) => {
    it("the location list with no result shows the plural form", async () => {
      stubGraphql({
        locations: () => ({
          locations: {
            __typename: "LocationList",
            totalCount: 0,
            locations: [],
          },
        }),
        locationsIds: () => ({
          locationIds: { __typename: "LocationIds", ids: [] },
        }),
      });
      const Page = locationPage(locale);
      await renderApp({
        Component: (props: ComponentProps<typeof Page>) => <Page {...props} />,
        locale,
        pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
      });
      const text = locale === "de" ? "0 Orte gefunden" : "0 locations found";
      await waitFor(() =>
        expect(document.body.textContent).toMatch(
          /\d+ (Orte? gefunden|locations? found)/
        )
      );
      expect(screen.getByText(/^0 /).textContent).toBe(text);
    });

    it.each([
      ["one", 1],
      ["other", 2],
    ] as const)(
      "the location list with %s result shows the %s form",
      async (form, count) => {
        const rows = Array.from({ length: count }, (_, i) =>
          locationRow(i + 1)
        );
        stubGraphql({
          locations: () => ({
            locations: {
              __typename: "LocationList",
              totalCount: count,
              locations: rows,
            },
          }),
          locationsIds: () => ({
            locationIds: {
              __typename: "LocationIds",
              ids: rows.map((r) => r.id),
            },
          }),
        });
        const Page = locationPage(locale);
        await renderApp({
          Component: (props: ComponentProps<typeof Page>) => (
            <Page {...props} />
          ),
          locale,
          pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
        });
        await waitFor(() =>
          expect(screen.getByText(LOCATIONS[locale][form])).toBeTruthy()
        );
      }
    );

    it.each([
      ["one", 1],
      ["other", 2],
    ] as const)(
      "the event list with %s result shows the %s form",
      async (form, count) => {
        vi.useFakeTimers({
          toFake: ["Date"],
          now: new Date(2030, 2, 28, 10, 37),
        });
        const rows = Array.from({ length: count }, (_, i) => eventRow(i + 1));
        const calls = stubGraphql({
          events: () => ({
            events: {
              __typename: "EventList",
              totalCount: count,
              events: rows,
            },
          }),
        });
        const Page = eventPage(locale);
        await renderApp({
          Component: (props: ComponentProps<typeof Page>) => (
            <Page {...props} />
          ),
          locale,
          pageProps: { filter: "", frontendSettings: world.settings },
        });
        await waitFor(() =>
          expect(callsOf(calls, "events").length).toBeGreaterThan(0)
        );
        await waitFor(() =>
          expect(screen.getByText(EVENTS[locale][form])).toBeTruthy()
        );
      }
    );
  });
});

describe("the day buttons of the date picker", () => {
  it.each([
    ["de", /^Tag auswählen /],
    ["en", /^Select day /],
  ] as const)(
    "(%s) name the day in the page language, with the interpolated day",
    async (locale, prefix) => {
      installBrowserStubs();
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(PINNED);
      await renderApp({
        Component: () => <ModuleComponentSuggestEvent />,
        locale,
      });
      fireEvent.click(
        must(document.querySelector<HTMLInputElement>("input[readonly]"))
      );
      const day30 = await screen.findByRole("button", {
        name: new RegExp(`${prefix.source}.*\\b30\\b`),
      });
      await act(async () => undefined);
      // the date part comes from the platform's date formatter; the name carries no unfilled placeholder
      expect(day30.getAttribute("aria-label")).toMatch(/2030/);
      expect(day30.getAttribute("aria-label")).not.toMatch(/\{\{/);
    }
  );
});

describe("the day buttons of the date picker: the month", () => {
  it.each([
    ["de", "März"],
    ["en", "March"],
  ] as const)(
    "the day button's name names the day and the month (%s)",
    async (locale, month) => {
      installBrowserStubs();
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(PINNED);
      await renderApp({
        Component: () => <ModuleComponentSuggestEvent />,
        locale,
      });
      fireEvent.click(
        must(document.querySelector<HTMLInputElement>("input[readonly]"))
      );
      const day30 = await screen.findByRole("button", { name: /\b30\b/ });
      await act(async () => undefined);
      expect(day30.getAttribute("aria-label")).toContain(month);
    }
  );
});

describe("the file size line of the image upload", () => {
  it.each([
    [
      "de",
      /Bildrechte bei Ihnen liegen, danach/,
      "Dateigrösse zwischen 100.0 KB und 3.0 MB",
    ],
    [
      "en",
      /I confirm that the uploaded image/,
      "Size between 100.0 KB and 3.0 MB",
    ],
  ] as const)(
    "(%s) names the smallest and the largest size",
    async (locale, rights, text) => {
      installBrowserStubs();
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(PINNED);
      await renderApp({
        Component: () => <ModuleComponentSuggestEvent />,
        locale,
      });
      fireEvent.click(screen.getByLabelText(rights));
      expect(await screen.findByText(text)).toBeTruthy();
    }
  );

  it.each([
    [
      "de",
      "filesizebelow",
      "Max. Dateigrösse 3 MB",
      "filesizeabove",
      "Min. Dateigrösse 100 KB",
    ],
    [
      "en",
      "filesizebelow",
      "Size max. 3 MB",
      "filesizeabove",
      "Size min. 100 KB",
    ],
  ] as const)(
    "(%s) the one-sided texts fill in their size",
    async (locale, belowKey, below, aboveKey, above) => {
      await renderApp({ Component: Probe, locale });
      expect(
        translate(`imageuploader.${belowKey}`, "x {{maxFileSize}}", {
          maxFileSize: "3 MB",
        })
      ).toBe(below);
      expect(
        translate(`imageuploader.${aboveKey}`, "x {{minFileSize}}", {
          minFileSize: "100 KB",
        })
      ).toBe(above);
    }
  );
});

describe("a key without an entry", () => {
  it.each(["de", "en"] as const)(
    "(%s) shows its default text, with the values filled in",
    async (locale) => {
      await renderApp({ Component: Probe, locale });
      expect(translate("no.such.key", "Default text")).toBe("Default text");
      expect(translate("no.such.key", "Hello {{name}}", { name: "Ada" })).toBe(
        "Hello Ada"
      );
    }
  );

  it.each(["de", "en"] as const)(
    "(%s) shows the key when there is no default text",
    async (locale) => {
      await renderApp({ Component: Probe, locale });
      expect(translate("no.such.key")).toBe("no.such.key");
    }
  );
});
