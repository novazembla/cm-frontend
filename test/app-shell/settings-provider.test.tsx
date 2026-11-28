import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { SettingsContextProvider, useSettingsContext } from "~/provider";
import { must } from "../support/must";

// parseSettings is private; it is observed through the context the provider hands out.
function Show() {
  const settings = useSettingsContext();
  return <output>{JSON.stringify(settings)}</output>;
}

const read = (container: HTMLElement) =>
  JSON.parse(must(container.querySelector("output")).textContent ?? "null");

const settings = (extra: Record<string, unknown> = {}) => ({
  taxMapping: { typeOfInstitution: "1", topic: "2" },
  taxonomies: [
    {
      id: "1",
      terms: [
        { id: 10, hasReducedVisibility: true },
        { id: 11, hasReducedVisibility: false },
        { id: 12, hasReducedVisibility: true },
      ],
    },
    { id: 2, terms: [{ id: 20 }] },
    { id: 3, terms: [] },
  ],
  ...extra,
});

describe("SettingsContextProvider (parseSettings)", () => {
  it("resolves the taxonomies named in taxMapping, comparing ids as numbers", () => {
    const { container } = render(
      <SettingsContextProvider frontendSettings={settings()}>
        <Show />
      </SettingsContextProvider>
    );
    const parsed = read(container);
    expect(parsed.taxonomies.typeOfInstitution.id).toBe("1");
    expect(parsed.taxonomies.topic.id).toBe(2);
  });

  it("collects the terms of every taxonomy by id", () => {
    const { container } = render(
      <SettingsContextProvider frontendSettings={settings()}>
        <Show />
      </SettingsContextProvider>
    );
    expect(Object.keys(read(container).terms).sort()).toEqual([
      "10",
      "11",
      "12",
      "20",
    ]);
  });

  it("lists the terms of typeOfInstitution that have reduced visibility", () => {
    const { container } = render(
      <SettingsContextProvider frontendSettings={settings()}>
        <Show />
      </SettingsContextProvider>
    );
    expect(read(container).reducedVisibilityTermIds).toEqual([10, 12]);
  });

  it("keeps the other settings as they are", () => {
    const { container } = render(
      <SettingsContextProvider
        frontendSettings={settings({ defaultMetaDesc: { de: "x" } })}
      >
        <Show />
      </SettingsContextProvider>
    );
    expect(read(container).defaultMetaDesc).toEqual({ de: "x" });
  });

  it("without taxonomies: empty taxonomies, terms and reduced-visibility list", () => {
    const { container } = render(
      <SettingsContextProvider
        frontendSettings={{ taxMapping: { topic: "2" }, taxonomies: [] }}
      >
        <Show />
      </SettingsContextProvider>
    );
    expect(read(container)).toMatchObject({
      taxonomies: {},
      terms: {},
      reducedVisibilityTermIds: [],
    });
  });

  it.each([[undefined], [null], ["text"], [42]])(
    "settings %p parse to null",
    (value) => {
      const { container } = render(
        <SettingsContextProvider frontendSettings={value}>
          <Show />
        </SettingsContextProvider>
      );
      expect(read(container)).toBeNull();
    }
  );

  it("keeps the settings of the first render when the page props change", () => {
    const first = settings({ defaultMetaDesc: { de: "first" } });
    const second = settings({ defaultMetaDesc: { de: "second" } });
    const { container, rerender } = render(
      <SettingsContextProvider frontendSettings={first}>
        <Show />
      </SettingsContextProvider>
    );
    rerender(
      <SettingsContextProvider frontendSettings={second}>
        <Show />
      </SettingsContextProvider>
    );
    expect(read(container).defaultMetaDesc).toEqual({ de: "first" });
  });

  it("a taxonomy named in taxMapping that does not exist is left out, not kept as its raw id", () => {
    const { container } = render(
      <SettingsContextProvider
        frontendSettings={settings({
          taxMapping: { typeOfInstitution: "1", topic: "2", gone: "99" },
        })}
      >
        <Show />
      </SettingsContextProvider>
    );
    const { taxonomies } = read(container);
    expect(taxonomies.typeOfInstitution.id).toBe("1");
    expect(taxonomies.gone).toBeUndefined();
  });
});
