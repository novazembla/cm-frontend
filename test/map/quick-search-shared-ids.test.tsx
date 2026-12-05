import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { QuickSearchContextProvider } from "~/provider";
import { QuickSearchForm } from "~/components/app/QuickSearchForm";
import { stubWorldFetch } from "../pages/worldFetch";
import { world } from "../fixtures/world";

vi.mock("~/services/CultureMap", () => ({ CultureMap: class {} }));

const Harness = () => (
  <QuickSearchContextProvider>
    <QuickSearchForm />
  </QuickSearchContextProvider>
);

const variables = {
  search: "Lichtenberg",
  lang: "de",
  modules: ["location", "page", "tour", "event"],
};

type Item = {
  id: number;
  title: Record<string, string>;
  slug: Record<string, string>;
};
type Group = { module: string; items: Item[] };

const textOf = (value: Record<string, string>) => value.de || value.en;
const pathOf = (module: string) =>
  ({
    location: "ort",
    event: "veranstaltung",
    tour: "tour",
    page: "seite",
  })[module];

afterEach(() => vi.useRealTimers());

describe("quick search: results that share an id", () => {
  it("a location and an event with the same id keep their own title and link", async () => {
    const { unmatched, ready } = stubWorldFetch();
    await ready;
    const recorded = world.answer("quickSearch", variables) as {
      data: { quickSearch: Group[] };
    };
    const groups = recorded.data.quickSearch;
    // the recording holds ids that two result types share
    const seen = new Map<number, number>();
    for (const g of groups)
      for (const i of g.items) seen.set(i.id, (seen.get(i.id) ?? 0) + 1);
    expect([...seen.values()].some((n) => n > 1)).toBe(true);

    await renderApp({
      Component: Harness,
      locale: "de",
      router: createTestRouter("de"),
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.change(screen.getByPlaceholderText(/Stichwort|Keyword/), {
      target: { value: "Lichtenberg" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    vi.useRealTimers();

    const expected = groups.flatMap((g) =>
      g.items.map((i) => ({
        text: textOf(i.title),
        path: `/${pathOf(g.module)}/${textOf(i.slug)}`,
      }))
    );
    await waitFor(() =>
      expect(screen.getAllByRole("link")).toHaveLength(expected.length)
    );
    const rows = screen.getAllByRole("link").map((a) => ({
      text: a.textContent,
      path: (a as HTMLAnchorElement).pathname,
    }));
    expect(rows).toEqual(expected);
    expect(unmatched).toEqual([]);
  });
});
