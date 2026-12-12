import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import CreateSelect from "~/pages/embed/create/select";
import { world } from "../fixtures/world";
import {
  callsOf,
  locationRow,
  resetApolloCache,
  stubGraphql,
  type GqlCall,
} from "../map/graphqlStub";
import { mapCalls } from "../pages/mapRecorder";
import { must } from "../support/must";
import { appConfig } from "~/config";

// the address of the embedded page: the configured site, or the page's own origin when none is configured
const site = appConfig.baseUrl || window.location.origin;

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// The location search of the select creator, with its real search box (the code strings are pinned in embed-code.test.tsx).
const Select = () => <CreateSelect />;

let calls: GqlCall[];

beforeEach(async () => {
  mapCalls.length = 0;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  await resetApolloCache();
  calls = stubGraphql({
    locations: () => ({
      locations: {
        __typename: "LocationList",
        totalCount: 1,
        locations: [locationRow(7)],
      },
    }),
  });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});

afterEach(() => {
  // jsdom schedules animation frames with setTimeout and starts no new frame while one is pending: run the
  // pending frames (a frame may request the next) before the fake clock goes, or later tests get no frames
  if (vi.isFakeTimers()) vi.advanceTimersByTime(100);
  vi.useRealTimers();
});

/** The input of the search box (it carries the `combobox` role). */
const searchBox = () =>
  document.querySelector("form input") as HTMLInputElement;

const typeSlowly = async (box: HTMLElement, word: string) => {
  // a user focuses the field before typing
  act(() => box.focus());
  for (let i = 1; i <= word.length; i++) {
    fireEvent.change(box, { target: { value: word.slice(0, i) } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(80); // a keystroke every 80 ms, well inside the 350 ms of the pause
    });
  }
};

describe("embed creator: select, the location search", () => {
  it("asks the API for what was typed, in German", async () => {
    await renderApp({
      Component: Select,
      locale: "de",
      pageProps: { frontendSettings: world.settings },
      router: createTestRouter("de", { asPath: "/embed/create/select" }),
    });
    await typeSlowly(searchBox(), "Ort");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(
      callsOf(calls, "locations").map(
        (c) => must(must(c.variables.where).fullText).contains
      )
    ).toEqual(["Ort"]);
  });

  it("a location found by the search is chosen from the list and its id goes into the code", async () => {
    await renderApp({
      Component: Select,
      locale: "de",
      pageProps: { frontendSettings: world.settings },
      router: createTestRouter("de", { asPath: "/embed/create/select" }),
    });
    await typeSlowly(searchBox(), "Ort");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    await vi.waitFor(() =>
      expect(screen.getByRole("option", { name: "Ort 7" })).toBeTruthy()
    );
    fireEvent.click(screen.getByRole("option", { name: "Ort 7" }));
    await act(async () => undefined);

    const code = must(
      document.querySelector<HTMLTextAreaElement>(
        'textarea[spellcheck="false"]'
      )
    );
    expect(code.value).toContain(`<iframe src="${site}/embed/search/ids=7"`);
    expect(document.querySelector("iframe")?.getAttribute("src")).toBe(
      `${site}/embed/search/ids=7`
    );
    // the closed list leaves the DOM on the next animation frame (real time)
    await vi.waitFor(() => expect(screen.getByText("Ort 7")).toBeTruthy());
  });

  it("asks the API once for the word typed, not once per keystroke", async () => {
    await renderApp({
      Component: Select,
      locale: "de",
      pageProps: { frontendSettings: world.settings },
      router: createTestRouter("de", { asPath: "/embed/create/select" }),
    });
    await typeSlowly(searchBox(), "Location");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(callsOf(calls, "locations")).toHaveLength(1);
  });
});
