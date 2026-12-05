import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import SeiteRoute from "~/pages/seite/[slug]";
import type { FrontendSettings, Term } from "~/types/api";
import { world } from "../fixtures/world";
import { must } from "../support/must";
import { taxMappingOf } from "../support/taxMapping";
import { mapCalls } from "./mapRecorder";
import { unsafeFindings } from "../app-shell/html-safety-helpers";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("./mapRecorder")).cultureMapModule
);
vi.mock("next-head-seo", async () => (await import("./seoRecorder")).seoModule);

// The rule "Values from the API are drawn safely" (docs/rules/site.md) for the list of institution types
// that a content page draws in place of `[list-type-of-institutions]`: the page builds that HTML itself from the
// settings' terms (each term's colour and name), so it is API data drawn as HTML as well.

const pageOf = (slug: string) =>
  must(world.data("frontendSettings+page", { slug }).page);

/** The settings with the terms of the institution-type taxonomy replaced. */
const settingsWithTerms = (terms: Term[]): FrontendSettings => {
  const settings = structuredClone(world.settings);
  const id = parseInt(String(taxMappingOf(settings).typeOfInstitution), 10);
  settings.taxonomies = settings.taxonomies.map((tax) =>
    parseInt(String(tax.id), 10) === id ? { ...tax, terms } : tax
  );
  return settings;
};

const term = (id: number, name: string, color: string): Term => ({
  id,
  hasReducedVisibility: false,
  iconKey: null,
  name: { de: name, en: name },
  color,
  slug: { de: `t-${id}`, en: `t-${id}` },
  taxonomyId: 0,
  colorDark: null,
  _count: { locations: 0, events: 0 },
});

const showListPage = async (terms: Term[]) => {
  const page = {
    ...structuredClone(pageOf("impressum")),
    content: { de: "<p>Einrichtungen:</p>[list-type-of-institutions]", en: "" },
  };
  await renderApp({
    Component: (props: ComponentProps<typeof SeiteRoute>) => (
      <SeiteRoute {...props} />
    ),
    locale: "de",
    pageProps: { frontendSettings: settingsWithTerms(terms), page },
    router: createTestRouter("de", { asPath: "/seite/impressum" }),
  });
  // the box the rich text is drawn into (the page around it has the site's own icons)
  return screen.getByText("Einrichtungen:").parentElement as HTMLElement;
};

beforeEach(() => {
  mapCalls.length = 0;
});

describe("content page: the list of institution types", () => {
  it("a term's name and colour from the settings are drawn without handlers, script or a way out of the style attribute", async () => {
    const box = await showListPage([
      term(9001, '<img src=x onerror="alert(1)">Galerie', "red"),
      term(9002, "Museum", 'red" onmouseover="alert(2)'),
    ]);
    expect(unsafeFindings(box)).toEqual([]);
  });

  it("shows each term's name, in alphabetical order, with a swatch of its colour", async () => {
    const box = await showListPage([
      term(9002, "Museum", "#00ff00"),
      term(9001, "Galerie", "#ff0000"),
    ]);
    const text = box.textContent ?? "";
    expect(text.indexOf("Galerie")).toBeGreaterThan(-1);
    expect(text.indexOf("Galerie")).toBeLessThan(text.indexOf("Museum"));
    const swatches = Array.from(
      box.querySelectorAll<HTMLElement>("div[style]")
    ).map((el) => el.style.background);
    expect(swatches).toEqual(
      expect.arrayContaining(["rgb(255, 0, 0)", "rgb(0, 255, 0)"])
    );
  });
});
