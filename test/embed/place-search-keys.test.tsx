import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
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

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// The keyboard and list behaviour of the place search on the select creator: what has to survive a rewrite of the search box.
const Select = () => <CreateSelect />;

let calls: GqlCall[];
let found: ReturnType<typeof locationRow>[];

beforeEach(async () => {
  mapCalls.length = 0;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  await resetApolloCache();
  found = [locationRow(7), locationRow(8)];
  calls = stubGraphql({
    locations: () => ({
      locations: {
        __typename: "LocationList",
        totalCount: found.length,
        locations: found,
      },
    }),
  });
});

afterEach(() => {
  // jsdom schedules animation frames with setTimeout and starts no new frame while one is pending: run the
  // pending frames (a frame may request the next) before the fake clock goes, or later tests get no frames
  if (vi.isFakeTimers()) vi.advanceTimersByTime(100);
  vi.useRealTimers();
});

// The clock is faked only after the page is rendered: the translations need real timers to load.
const render = async (locale: "de" | "en" = "de") => {
  await renderApp({
    Component: Select,
    locale,
    pageProps: { frontendSettings: world.settings },
    router: createTestRouter(locale, {
      asPath:
        locale === "en" ? "/en/embed/create/select" : "/embed/create/select",
    }),
  });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
};

// The only input of the form; the name argument is not used to look it up (the accessible name is pinned in its own test).
const field = (_name?: string) =>
  document.querySelector("form input") as HTMLInputElement;

// zag's machine handles an event in a microtask, so a click or key press shows its effect after one turn.
const settle = () => act(async () => undefined);

// The text as the visible list shows it: the hidden announcement of the search box says it too, outside the list.
const inList = (text: string) => {
  const list = document.querySelector<HTMLElement>('[role="listbox"]');
  return list ? within(list).queryByText(text) : null;
};

const type = async (box: HTMLElement, value: string) => {
  // a user focuses the field before typing
  act(() => box.focus());
  fireEvent.change(box, { target: { value } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
};

describe("embed creator: select, the place search with the keyboard", () => {
  it("the search field has an accessible name", async () => {
    await render();
    expect(screen.queryByRole("combobox", { name: "Ortsname" })).not.toBeNull();
  });

  it("ArrowDown reaches an option and Enter picks it", async () => {
    await render();
    const box = field("Ortsname");
    await type(box, "Ort");
    await vi.waitFor(() =>
      expect(screen.getAllByRole("option")).toHaveLength(2)
    );
    fireEvent.keyDown(box, { key: "ArrowDown" });
    await settle();
    fireEvent.keyDown(box, { key: "Enter" });
    await settle();
    const code = must(
      document.querySelector<HTMLTextAreaElement>(
        'textarea[spellcheck="false"]'
      )
    );
    expect(code.value).toContain('/embed/search/ids=7"');
    // the closed list leaves the DOM on the next animation frame (real time)
    await vi.waitFor(() => expect(screen.queryByText("Ort 8")).toBeNull());
    expect(screen.getByText("Ort 7")).toBeTruthy();
  });

  it("Escape closes the list", async () => {
    await render();
    const box = field("Ortsname");
    await type(box, "Ort");
    await vi.waitFor(() =>
      expect(screen.getAllByRole("option")).toHaveLength(2)
    );
    await settle(); // the list registers its dismiss layer in a microtask
    fireEvent.keyDown(box, { key: "Escape" });
    await settle();
    // the closed list leaves the DOM on the next animation frame (real time)
    await vi.waitFor(() => expect(screen.queryByRole("option")).toBeNull());
  });

  it("the input is empty after a pick", async () => {
    await render();
    const box = field("Ortsname");
    await type(box, "Ort");
    await vi.waitFor(() =>
      expect(screen.getAllByRole("option")).toHaveLength(2)
    );
    fireEvent.click(screen.getByRole("option", { name: "Ort 7" }));
    await settle();
    expect(field("Ortsname").value).toBe("");
  });

  it("two picks give two places in the list and in the code", async () => {
    await render();
    await type(field("Ortsname"), "Ort");
    await vi.waitFor(() =>
      expect(screen.getAllByRole("option")).toHaveLength(2)
    );
    fireEvent.click(screen.getByRole("option", { name: "Ort 7" }));
    await settle();
    await type(field("Ortsname"), "Orte");
    await vi.waitFor(() =>
      expect(screen.getAllByRole("option")).toHaveLength(2)
    );
    fireEvent.click(screen.getByRole("option", { name: "Ort 8" }));
    await settle();
    const code = must(
      document.querySelector<HTMLTextAreaElement>(
        'textarea[spellcheck="false"]'
      )
    );
    expect(code.value).toContain('/embed/search/ids=7,8"');
    expect(
      screen.getAllByRole("button", { name: "Ort von der Liste entfernen" })
    ).toHaveLength(2);
  });

  it("no request below three characters", async () => {
    await render();
    const box = field("Ortsname");
    await type(box, "Or");
    expect(callsOf(calls, "locations")).toHaveLength(0);
    expect(screen.queryByRole("option")).toBeNull();
    await type(box, "Ort");
    expect(callsOf(calls, "locations")).toHaveLength(1);
  });

  it("says so when nothing is found", async () => {
    found = [];
    await render();
    await type(field("Ortsname"), "Zzz");
    await vi.waitFor(() =>
      expect(inList("Keine Einträge gefunden")).toBeTruthy()
    );
    expect(screen.queryByRole("option", { name: /Ort/ })).toBeNull();
  });

  it("works the same in English (field name, pick, not-found text)", async () => {
    await render("en");
    await type(field("location name"), "Pla");
    await vi.waitFor(() =>
      expect(screen.getAllByRole("option")).toHaveLength(2)
    );
    fireEvent.click(screen.getByRole("option", { name: "Place 7" }));
    await settle();
    expect(field("location name").value).toBe("");
    expect(
      screen.getByRole("button", { name: "Remove location from list" })
    ).toBeTruthy();
    found = [];
    await type(field("location name"), "Zzz");
    await vi.waitFor(() => expect(inList("Nothing found")).toBeTruthy());
  });
  it("stays closed when the API answers with a GraphQL error, and opens its error state on HTTP 500", async () => {
    await render();
    const answer = (httpStatus: number) =>
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          httpStatus === 200
            ? new Response(
                JSON.stringify({ errors: [{ message: "bad where" }] }),
                {
                  status: 200,
                  headers: { "content-type": "application/json" },
                }
              )
            : new Response(JSON.stringify({ error: "boom" }), {
                status: httpStatus,
                headers: { "content-type": "application/json" },
              })
        )
      );
    answer(200);
    await type(field("Ortsname"), "Ort");
    // the list that showed the search leaves the DOM on the next animation frame (real time)
    await vi.waitFor(() =>
      expect(inList("Keine Einträge gefunden")).toBeNull()
    );

    answer(500);
    await type(field("Ortsname"), "Orte");
    // the client's retry link waits between its attempts
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    await vi.waitFor(() =>
      expect(inList("Keine Einträge gefunden")).toBeTruthy()
    );
  });
});

describe("embed creator: select, what the search box announces", () => {
  // zag writes the announcement into a hidden polite live region, after a short delay
  const announcement = () =>
    document.querySelector('[data-live-announcer][aria-live="polite"]')
      ?.textContent;
  const settleAnnouncement = () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

  it.each([
    ["de", "Ortsname", "Zzz", "Keine Einträge gefunden"],
    ["en", "location name", "Zzz", "Nothing found"],
  ] as const)(
    "%s: the announcement of an empty result reads the translated 'no results' text",
    async (locale, name, term, expected) => {
      found = [];
      await render(locale);
      await type(field(name), term);
      await vi.waitFor(() => expect(inList(expected)).toBeTruthy());
      await settleAnnouncement();
      expect(announcement()).toBe(expected);
    }
  );
});
