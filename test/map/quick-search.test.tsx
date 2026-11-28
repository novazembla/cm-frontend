import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { QuickSearchContextProvider } from "~/provider";
import { QuickSearchForm } from "~/components/app/QuickSearchForm";
import {
  callsOf,
  resetApolloCache,
  stubGraphql,
  type GqlCall,
} from "./graphqlStub";
import { must } from "../support/must";

vi.mock("~/services/CultureMap", () => ({ CultureMap: class {} }));

const Harness = () => (
  <QuickSearchContextProvider>
    <QuickSearchForm />
  </QuickSearchContextProvider>
);

const item = (id: number, kind: string) => ({
  __typename: "QuickSearchItem",
  id,
  title: { de: `${kind} ${id}`, en: `${kind} ${id} en` },
  type: kind,
  slug: { de: `${kind}-${id}`, en: `${kind}-${id}-en` },
  countTourStops: null,
  geopoint: null,
  dates: null,
  locations: null,
});
const answer = (modules: string[]) => ({
  quickSearch: modules.map((m) => ({
    __typename: "QuickSearchResult",
    module: m,
    totalCount: 1,
    // unique ids: the cache keys items by typename and id
    items: [item(["location", "event", "tour", "page"].indexOf(m) + 1, m)],
  })),
});

let calls: GqlCall[];
let push: Mock<(url: string) => Promise<boolean>>;
const searches = () => callsOf(calls, "quickSearch");

const render = (
  locale: "de" | "en" = "de",
  modules = ["location", "event"]
) => {
  calls = stubGraphql({ quickSearch: () => answer(modules) });
  push = vi.fn(async (_url: string) => true);
  return renderApp({
    Component: Harness,
    locale,
    router: createTestRouter(locale, { push }),
  });
};
const input = () => screen.getByPlaceholderText(/Stichwort|Keyword/);
const type = (value: string) =>
  fireEvent.change(input(), { target: { value } });
const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

// Only the debounce is controlled by the test: the timers are faked after the render and
// given back before the test library waits (it needs a real setTimeout to poll).
const fakeTimers = () =>
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

beforeEach(async () => {
  await resetApolloCache();
});
afterEach(() => vi.useRealTimers());

describe("quick search: when it asks the API", () => {
  it("two characters: nothing is sent", async () => {
    await render();
    fakeTimers();
    type("ab");
    await wait(1000);
    expect(searches()).toHaveLength(0);
  });

  it("three characters: sent once, 500 ms after the last keystroke, with language and modules", async () => {
    await render();
    fakeTimers();
    type("abc");
    await wait(499);
    expect(searches()).toHaveLength(0);
    await wait(1);
    vi.useRealTimers();
    await waitFor(() => expect(searches()).toHaveLength(1));
    expect(searches()[0].variables).toEqual({
      search: "abc",
      lang: "de",
      modules: ["location", "page", "tour", "event"],
    });
  });

  it("English: no event module", async () => {
    await render("en");
    fakeTimers();
    type("abc");
    await wait(500);
    vi.useRealTimers();
    await waitFor(() => expect(searches()).toHaveLength(1));
    expect(searches()[0].variables).toEqual({
      search: "abc",
      lang: "en",
      modules: ["location", "page", "tour"],
    });
  });

  it("submitting two characters is refused by the form", async () => {
    await render();
    fakeTimers();
    type("ab");
    fireEvent.submit(must(input().closest("form")));
    await wait(1000);
    expect(searches()).toHaveLength(0);
  });

  it("submitting three characters searches at once, without waiting for the delay", async () => {
    await render();
    type("abc");
    fireEvent.submit(must(input().closest("form")));
    await waitFor(() => expect(searches().length).toBeGreaterThan(0));
    expect(searches()[0].variables.search).toBe("abc");
  });

  it("typing with pauses shorter than the delay sends one search, for the final text", async () => {
    await render();
    fakeTimers();
    // a keystroke every 300 ms: the user never pauses for 500 ms until the end
    type("abc");
    for (let i = 0; i < 3; i++) await wait(100);
    type("abcd");
    for (let i = 0; i < 3; i++) await wait(100);
    type("abcde");
    // timers run one by one, as separate callbacks do in a browser
    for (let i = 0; i < 12; i++) await wait(100);
    vi.useRealTimers();
    await waitFor(() => expect(searches().length).toBeGreaterThan(0));
    expect(searches().map((c) => c.variables.search)).toEqual(["abcde"]);
  });

  it("a keyword of blanks is not searched", async () => {
    await render();
    fakeTimers();
    type("   ");
    await wait(1000);
    expect(searches()).toHaveLength(0);
  });
});

describe("quick search: result and the pages it opens", () => {
  it("German: buttons lead to the location and event search with the keyword", async () => {
    await render("de");
    fakeTimers();
    type("abc");
    await wait(500);
    vi.useRealTimers();
    const loc = await screen.findByRole("button", {
      name: "Resultat in Kartenpunktsuche anzeigen",
    });
    fireEvent.click(loc);
    expect(push).toHaveBeenLastCalledWith("/karte/s=abc");
    fireEvent.click(
      screen.getByRole("button", { name: "Nach Veranstaltungen suchen" })
    );
    expect(push).toHaveBeenLastCalledWith("/veranstaltungen/s=abc");
  });

  it("English: the location button leads to /en/map and there is no event button", async () => {
    await render("en", ["location"]);
    fakeTimers();
    type("abc");
    await wait(500);
    vi.useRealTimers();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Show results in location search",
      })
    );
    expect(push).toHaveBeenLastCalledWith("/en/map/s=abc");
    expect(
      screen.queryByRole("button", { name: "Show results in event search" })
    ).toBeNull();
  });

  it("lists every module with its items linked to the detail pages of the language", async () => {
    await render("de", ["location", "event"]);
    fakeTimers();
    type("abc");
    await wait(500);
    vi.useRealTimers();
    expect(
      await screen.findByRole("link", { name: "location 1" })
    ).toHaveProperty("pathname", "/ort/location-1");
    expect(screen.getByRole("link", { name: "event 2" })).toHaveProperty(
      "pathname",
      "/veranstaltung/event-2"
    );
  });

  it("English links go to /location/ and /event/ paths", async () => {
    await render("en", ["location", "tour", "page"]);
    fakeTimers();
    type("abc");
    await wait(500);
    vi.useRealTimers();
    const hrefs = (await screen.findAllByRole("link")).map((a) =>
      a.getAttribute("href")
    );
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/location/location-1-en",
        "/tour/tour-3-en",
        "/page/page-4-en",
      ])
    );
  });

  it("a keyword with & reaches the map page intact", async () => {
    await render("de");
    fakeTimers();
    type("a&b");
    await wait(500);
    vi.useRealTimers();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Resultat in Kartenpunktsuche anzeigen",
      })
    );
    const pushed = String(must(push.mock.calls.at(-1))[0]);
    const segment = must(pushed.split("/").pop());
    expect(new URLSearchParams(decodeURIComponent(segment)).get("s")).toBe(
      "a&b"
    );
  });
});
