import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { QuickSearchForm } from "~/components/app/QuickSearchForm";
import { renderApp, type Locale } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { useQuickSearchContext } from "~/provider";
import { createEventRouter, ShellProviders } from "./helpers";
import { must } from "../support/must";

// The quick search form: the request it sends (after the 500 ms debounce), the answer it shows and where its
// buttons lead. The way to open it per band, and the panel's looks, are page tests.
vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

const Page = () => (
  <ShellProviders>
    <QuickSearchForm />
  </ShellProviders>
);

const hit = (
  world.answer("quickSearch", {
    search: "Location:",
    lang: "de",
    modules: ["location", "page", "tour", "event"],
  }) as { data: unknown }
).data;
const noHit = { quickSearch: [] };

let sent: { variables: Record<string, unknown> }[];
let answer: unknown;

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  answer = hit;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init: { body: string }) => {
      sent.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ data: answer }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    })
  );
});

afterEach(() => {
  vi.useRealTimers();
});

async function show(locale: Locale) {
  setViewport("desktop");
  const events = createEventRouter(locale);
  await renderApp({ Component: Page, locale, router: events.router });
  return events;
}

const settle = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

async function type(value: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
    target: { value },
  });
  await settle(600); // the debounce (500 ms), then the validation and the answer
  await settle(50);
}

describe("QuickSearchForm request", () => {
  it("German: fewer than three characters send nothing, three send the search for locations, pages, tours and events", async () => {
    await show("de");
    await type("Li");
    expect(sent).toHaveLength(0);
    await type("Lic");
    expect(sent).toHaveLength(1);
    expect(sent[0].variables).toEqual({
      search: "Lic",
      lang: "de",
      modules: ["location", "page", "tour", "event"],
    });
  });

  it("English: the search asks for locations, pages and tours, not for events", async () => {
    await show("en");
    await type("Lichtenberg");
    expect(must(sent.at(-1)).variables).toEqual({
      search: "Lichtenberg",
      lang: "en",
      modules: ["location", "page", "tour"],
    });
  });
});

describe("QuickSearchForm answer", () => {
  it("German: a hit offers the map search and the event search, which lead to the German routes", async () => {
    const { push } = await show("de");
    await type("Lichtenberg");
    fireEvent.click(
      screen.getByRole("button", {
        name: tr("de", "quicksearch.gotoLocationSearch"),
      })
    );
    expect(push).toHaveBeenLastCalledWith("/karte/s=Lichtenberg");
    fireEvent.click(
      screen.getByRole("button", {
        name: tr("de", "quicksearch.gotoEventSearch"),
      })
    );
    expect(push).toHaveBeenLastCalledWith("/veranstaltungen/s=Lichtenberg");
  });

  it("English: a hit offers the map search, which leads to the English route, and no event search", async () => {
    const { push } = await show("en");
    await type("Lichtenberg");
    fireEvent.click(
      screen.getByRole("button", { name: "Show results in location search" })
    );
    expect(push).toHaveBeenLastCalledWith("/en/map/s=Lichtenberg");
    expect(
      screen.queryByRole("button", { name: "Show results in event search" })
    ).toBeNull();
  });

  it.each<Locale>(["de", "en"])(
    "%s: a search without a hit says so in the language of the page",
    async (locale) => {
      answer = noHit;
      await show(locale);
      await type("zzzz");
      expect(screen.getByText(tr(locale, "quicksearch.noResult"))).toBeTruthy();
    }
  );
});

describe("QuickSearchForm open and close", () => {
  const Toggled = () => {
    const { onQuickSearchToggle } = useQuickSearchContext();
    return (
      <button type="button" onClick={() => onQuickSearchToggle()}>
        toggle search
      </button>
    );
  };
  const input = () =>
    screen.getByRole("textbox", { name: "Search" }) as HTMLInputElement;

  async function showToggled() {
    setViewport("desktop");
    const events = createEventRouter("en");
    await renderApp({
      Component: () => (
        <ShellProviders>
          <Toggled />
          <QuickSearchForm />
        </ShellProviders>
      ),
      locale: "en",
      router: events.router,
    });
  }

  it("opening focuses the input; closing it takes the old result away", async () => {
    await showToggled();
    fireEvent.click(screen.getByRole("button", { name: "toggle search" }));
    expect(document.activeElement).toBe(input());
    await type("Lichtenberg");
    expect(input().value).toBe("Lichtenberg");
    expect(
      screen.queryByRole("button", { name: "Show results in location search" })
    ).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "toggle search" }));
    await settle(0);
    expect(
      screen.queryByRole("button", { name: "Show results in location search" })
    ).toBeNull();
  });

  it("a search still waiting for its pause is dropped when the panel closes", async () => {
    await showToggled();
    fireEvent.click(screen.getByRole("button", { name: "toggle search" }));
    fireEvent.change(input(), { target: { value: "Lichtenberg" } });
    await settle(200);
    fireEvent.click(screen.getByRole("button", { name: "toggle search" }));
    await settle(1000);
    expect(sent).toHaveLength(0);
  });
});

describe("QuickSearchForm submit", () => {
  const form = () =>
    must(screen.getByRole("textbox", { name: "Search" }).closest("form"));
  const submit = async () => {
    fireEvent.submit(form());
    await settle(50);
  };

  it("a term submitted before the pause sends one request, and the pause sends no second one", async () => {
    await show("en");
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "Lichtenberg" },
    });
    await settle(50);
    await submit();
    expect(sent.map((s) => s.variables)).toEqual([
      {
        search: "Lichtenberg",
        lang: "en",
        modules: ["location", "page", "tour"],
      },
    ]);
    await settle(1000);
    expect(sent).toHaveLength(1);
  });

  it("shows the result after a submit", async () => {
    await show("en");
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "Lichtenberg" },
    });
    await settle(50);
    await submit();
    expect(
      screen.queryByRole("button", { name: "Show results in location search" })
    ).not.toBeNull();
  });

  it("submitting the same term again after the answer sends it again", async () => {
    await show("en");
    await type("Lichtenberg");
    expect(sent).toHaveLength(1);
    await submit();
    expect(sent).toHaveLength(2);
    expect(sent[1].variables).toEqual(sent[0].variables);
  });

  it("a term of fewer than three characters sends nothing", async () => {
    await show("en");
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "Li" },
    });
    await settle(50);
    await submit();
    expect(sent).toHaveLength(0);
  });
});
