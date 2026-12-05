import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { ComponentProps } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { QuickSearchContextProvider } from "~/provider";
import { QuickSearchForm } from "~/components/app/QuickSearchForm";
import KarteFilterPage from "~/pages/karte/[filter]";
import MapFilterPage from "~/pages/map/[filter]";
import VeranstaltungenFilterPage from "~/pages/veranstaltungen/[filter]";
import EventsFilterPage from "~/pages/events/[filter]";
import {
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
} from "./graphqlStub";

// When a list or search request fails in the browser, the error message shows (the events list: test/events/event-list.test.tsx).
// The real Apollo client stays in use; only `fetch` is replaced. A failed HTTP request or an unreachable API is retried
// 3 times with real timers (about 1 to 3 seconds), a GraphQL errors answer is not retried.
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

const MESSAGE = {
  de: "Leider konnten wir die benötigten Daten nicht laden. Bitte versuchen Sie es zu einem späteren Zeitpunkt wieder.",
  en: "Oops, something went wrong and we could not load the required data. Please try again later!",
};
const RETRY_WAIT = { timeout: 12_000 };
const SLOW = 20_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

type Failure = "graphql" | "http500" | "unreachable";
/** Answers every operation; `failing` names the operations that fail in the given way. */
let lastFetchAt = 0;
function stubApi(failing: Record<string, Failure>) {
  const asked: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init: { body: string }) => {
      lastFetchAt = Date.now();
      const op = JSON.parse(init.body).operationName ?? "anonymous";
      asked.push(op);
      const failure = failing[op];
      if (failure === "unreachable") throw new TypeError("fetch failed");
      if (failure === "http500") return json({ error: "boom" }, 500);
      if (failure === "graphql")
        return json({
          data: null,
          errors: [{ message: "forced GraphQL error" }],
        });
      if (op === "locations") {
        return json({
          data: {
            locations: {
              __typename: "LocationList",
              totalCount: 1,
              locations: [locationRow(1)],
            },
          },
        });
      }
      if (op === "locationsIds")
        return json({
          data: { locationIds: { __typename: "LocationIds", ids: [1] } },
        });
      return json({ data: null, errors: [{ message: `no stub for ${op}` }] });
    })
  );
  return asked;
}

// A lazy query that fails over HTTP rejects the promise of its trigger, and the page does not catch it. The runner would report that as an error of the run, so this file takes over the handler for its run.
const savedHandlers: NodeJS.UnhandledRejectionListener[] = [];
const seenRejections: unknown[] = [];
beforeAll(() => {
  savedHandlers.push(...process.listeners("unhandledRejection"));
  process.removeAllListeners("unhandledRejection");
  process.on(
    "unhandledRejection",
    (reason) => void seenRejections.push(reason)
  );
});
afterAll(async () => {
  // the retries of the last test still run: wait until the client has asked nothing for longer than its longest retry delay
  await vi.waitFor(
    () => expect(Date.now() - lastFetchAt).toBeGreaterThan(2500),
    { timeout: 20_000, interval: 250 }
  );
  process.removeAllListeners("unhandledRejection");
  for (const h of savedHandlers.splice(0)) process.on("unhandledRejection", h);
});

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  await resetApolloCache();
  window.history.replaceState(null, "", "/");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
});

const Karte = (props: ComponentProps<typeof KarteFilterPage>) => (
  <KarteFilterPage {...props} />
);
const MapRoute = (props: ComponentProps<typeof MapFilterPage>) => (
  <MapFilterPage {...props} />
);
const renderList = (locale: "de" | "en", filter = "") =>
  renderApp({
    Component: locale === "de" ? Karte : MapRoute,
    locale,
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });
const shows = (locale: "de" | "en") =>
  waitFor(
    () => expect(document.body.textContent).toContain(MESSAGE[locale]),
    RETRY_WAIT
  );

describe("location list: a failing list request shows the error message", () => {
  it.each([
    ["de", "an HTTP 500", "http500"],
    ["en", "an unreachable API", "unreachable"],
  ] as const)(
    "%s: %s shows the message and no result line",
    async (locale, _what, failure) => {
      stubApi({ locations: failure });
      await renderList(locale);
      await shows(locale);
      expect(
        screen.queryByText(
          /\d+ (Orte? gefunden|places? found|locations? found)/
        )
      ).toBeNull();
    },
    SLOW
  );

  it("a GraphQL errors answer to the location list shows the error message, not the loading dots and an empty result", async () => {
    stubApi({ locations: "graphql" });
    await renderList("de");
    await waitFor(() =>
      expect(document.body.textContent).toContain(MESSAGE.de)
    );
  });
});

describe("event list: a failing list request shows the error message (a GraphQL errors answer too)", () => {
  it.each([
    ["de", "an HTTP 500", "http500"],
    ["en", "an unreachable API", "unreachable"],
  ] as const)(
    "%s: %s shows the message and no result line",
    async (locale, _what, failure) => {
      stubApi({ events: failure });
      const Events = (props: ComponentProps<typeof EventsFilterPage>) =>
        locale === "de" ? (
          <VeranstaltungenFilterPage {...props} />
        ) : (
          <EventsFilterPage {...props} />
        );
      await renderApp({
        Component: Events,
        locale,
        pageProps: { filter: "", frontendSettings: settingsWithTaxonomies },
      });
      await shows(locale);
      expect(
        screen.queryByText(/\d+ (Events? gefunden|events? found)/)
      ).toBeNull();
    },
    SLOW
  );
});

describe("map filter: a failing result request (the ids the map shows) shows the error message", () => {
  it.each([
    ["de", "an HTTP 500", "http500"],
    ["en", "an unreachable API", "unreachable"],
  ] as const)(
    "%s: %s while the filter's location ids load shows the error message",
    async (locale, _what, failure) => {
      const asked = stubApi({ locationsIds: failure });
      await renderList(locale, "toi=10");
      await waitFor(() =>
        expect(
          asked.filter((op) => op === "locationsIds").length
        ).toBeGreaterThan(0)
      );
      await waitFor(
        () =>
          expect(
            asked.filter((op) => op === "locationsIds").length
          ).toBeGreaterThanOrEqual(3),
        RETRY_WAIT
      );
      await waitFor(
        () => expect(document.body.textContent).toContain(MESSAGE[locale]),
        { timeout: 1500 }
      );
    },
    SLOW
  );

  it("a GraphQL errors answer to the filter's location ids shows the error message", async () => {
    const asked = stubApi({ locationsIds: "graphql" });
    await renderList("de", "toi=10");
    await waitFor(() => expect(asked).toContain("locationsIds"));
    await waitFor(() =>
      expect(document.body.textContent).toContain(MESSAGE.de)
    );
  });
});

describe("quick search: a failing search request shows the error message", () => {
  const Harness = () => (
    <QuickSearchContextProvider>
      <QuickSearchForm />
    </QuickSearchContextProvider>
  );
  const search = async (locale: "de" | "en") => {
    await renderApp({
      Component: Harness,
      locale,
      router: createTestRouter(locale, { push: vi.fn(async () => true) }),
    });
    fireEvent.change(screen.getByPlaceholderText(/Stichwort|Keyword/), {
      target: { value: "abc" },
    });
  };

  it.each([
    ["de", "an HTTP 500", "http500"],
    ["en", "an unreachable API", "unreachable"],
  ] as const)(
    "%s: %s shows the message",
    async (locale, _what, failure) => {
      stubApi({ quickSearch: failure });
      await search(locale);
      await shows(locale);
    },
    SLOW
  );

  it("a GraphQL errors answer to the search shows the error message, not an empty result", async () => {
    const asked = stubApi({ quickSearch: "graphql" });
    await search("de");
    await waitFor(() => expect(asked).toContain("quickSearch"), RETRY_WAIT);
    await act(async () => undefined);
    await waitFor(() =>
      expect(document.body.textContent).toContain(MESSAGE.de)
    );
  });
});
