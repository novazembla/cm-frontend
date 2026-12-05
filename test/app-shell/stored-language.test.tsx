import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import type { NextRouter } from "next/router";
import { createTestRouter, renderApp, type Locale } from "../support/renderApp";
import { Header } from "~/components/app/Header";
import { setViewport } from "../support/viewport";
import { ShellProviders } from "./helpers";

// The language the visitor picks with the switch is kept in local storage; the home page follows it when the site is
// opened there (pages/_app.tsx). The real redirect of `/` by the server is covered by test/browser/shell/language.spec.ts.
const KEY = "cm-language";

const navigation = (redirectCount: number) =>
  vi
    .spyOn(performance, "getEntriesByType")
    .mockReturnValue([
      { redirectCount } as unknown as PerformanceEntry,
    ] as PerformanceEntryList);

async function open(locale: Locale, overrides: Partial<NextRouter> = {}) {
  const replace = vi.fn(async () => true);
  await renderApp({
    Component: () => (
      <ShellProviders>
        <Header />
      </ShellProviders>
    ),
    locale,
    router: createTestRouter(locale, { replace, ...overrides }),
  });
  return replace;
}

beforeEach(() => {
  localStorage.clear();
  setViewport("desktop");
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("the language switch stores the choice", () => {
  it.each([
    ["de", "en"],
    ["en", "de"],
  ] as const)("on a %s page, the switch stores %s", async (from, to) => {
    await open(from, { pathname: "/karte", asPath: "/karte" });
    fireEvent.click(screen.getByRole("link", { name: to }));
    expect(localStorage.getItem(KEY)).toBe(to);
  });

  it("nothing is stored without a click", async () => {
    await open("de", { pathname: "/karte", asPath: "/karte" });
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe("the home page follows the stored language", () => {
  it("the German home page changes to the stored English, keeping the query", async () => {
    localStorage.setItem(KEY, "en");
    const replace = await open("de", { asPath: "/?x=1" });
    expect(replace).toHaveBeenCalledWith("/?x=1", undefined, { locale: "en" });
  });

  it("the English home page reached by the server's redirect changes to the stored German", async () => {
    localStorage.setItem(KEY, "de");
    navigation(1);
    const replace = await open("en");
    expect(replace).toHaveBeenCalledWith("/", undefined, { locale: "de" });
  });

  it("the English home page opened directly stays English", async () => {
    localStorage.setItem(KEY, "de");
    navigation(0);
    const replace = await open("en");
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    ["the stored language is the page's", "de", "de"],
    ["nothing is stored", null, "de"],
    ["the stored value is no language of the site", "fr", "de"],
  ] as const)("stays when %s", async (_, stored, locale) => {
    if (stored) localStorage.setItem(KEY, stored);
    const replace = await open(locale);
    expect(replace).not.toHaveBeenCalled();
  });

  it("another page keeps its language", async () => {
    localStorage.setItem(KEY, "en");
    const replace = await open("de", { pathname: "/karte", asPath: "/karte" });
    expect(replace).not.toHaveBeenCalled();
  });
});
