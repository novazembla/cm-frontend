import { must } from "../support/must";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import CreateTour from "~/pages/embed/create/tour";
import CreateSelect from "~/pages/embed/create/select";
import { LocationEmbedCodeSearch } from "~/components/modules/locationEmbedCodeSearch";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { mapCalls } from "../pages/mapRecorder";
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
// The search box is a debounced combobox that is not under test here: a button stands for each choice.
vi.mock("~/components/forms/FieldAutocomplete", () => ({
  FieldAutocomplete: ({ onSelect }: { onSelect: (item: unknown) => void }) => (
    <div>
      <button
        type="button"
        onClick={() => onSelect({ id: 7, label: "Museum Sieben" })}
      >
        pick 7
      </button>
      <button
        type="button"
        onClick={() => onSelect({ id: 12, label: "Galerie Zwölf" })}
      >
        pick 12
      </button>
    </div>
  ),
}));

const IFRAME_TAIL =
  ' width="100%" height="300px" style="border:1px solid #ccc;" loading="lazy"></iframe>';
const embedCodeText = () =>
  (screen.getByRole("textbox") as HTMLTextAreaElement).value;
const previewSrc = () => document.querySelector("iframe")?.getAttribute("src");

// Both embed creators without their layout.
const Tour = (props: ComponentProps<typeof CreateTour>) => (
  <CreateTour {...props} />
);
const Select = () => <CreateSelect />;

const tours = must(
  world.data("tours", {
    where: {},
    orderBy: [{ orderNumber: "asc" }],
    pageSize: 100,
    pageIndex: 0,
  }).tours
);

beforeEach(() => {
  mapCalls.length = 0;
});

describe("embed code of a search (LocationEmbedCodeSearch)", () => {
  it("is an iframe on the embedded map with the search query in the address", async () => {
    await renderApp({
      Component: () => <LocationEmbedCodeSearch query="toi=1,2&s=kunst" />,
      locale: "de",
    });
    expect(embedCodeText()).toBe(
      `<iframe src="${site}/embed/search/toi=1,2&s=kunst"${IFRAME_TAIL}`
    );
    expect(previewSrc()).toBe(`${site}/embed/search/toi=1,2&s=kunst`);
  });

  it("an empty query is the unfiltered map", async () => {
    await renderApp({
      Component: () => <LocationEmbedCodeSearch query="" />,
      locale: "en",
    });
    expect(embedCodeText()).toBe(
      `<iframe src="${site}/embed/search/"${IFRAME_TAIL}`
    );
  });

  it("has a button that copies the code, labelled in the page's language", async () => {
    await renderApp({
      Component: () => <LocationEmbedCodeSearch query="" />,
      locale: "en",
    });
    expect(
      screen.getByRole("button", {
        name: tr("en", "locations.embed.button.copy"),
      })
    ).toBeTruthy();
  });
});

describe("embed code of locations (select)", () => {
  const render = (locale: "de" | "en" = "de") =>
    renderApp({
      Component: Select,
      locale,
      pageProps: { frontendSettings: world.settings },
      router: createTestRouter(locale, { asPath: "/embed/create/select" }),
    });

  it("without a choice the code points at an empty id list, and the page says so", async () => {
    await render();
    expect(embedCodeText()).toBe(
      `<iframe src="${site}/embed/search/ids="${IFRAME_TAIL}`
    );
    expect(
      screen.getByText(tr("de", "locations.embed.noLocationSelected"))
    ).toBeTruthy();
  });

  it("lists the chosen locations by id, in the order they were chosen", async () => {
    await render();
    fireEvent.click(screen.getByText("pick 12"));
    fireEvent.click(screen.getByText("pick 7"));
    expect(embedCodeText()).toBe(
      `<iframe src="${site}/embed/search/ids=7,12"${IFRAME_TAIL}`
    );
    expect(previewSrc()).toBe(`${site}/embed/search/ids=7,12`);
    expect(screen.getByText("Museum Sieben")).toBeTruthy();
    expect(screen.getByText("Galerie Zwölf")).toBeTruthy();
  });

  it("choosing a location twice lists it once", async () => {
    await render();
    fireEvent.click(screen.getByText("pick 7"));
    fireEvent.click(screen.getByText("pick 7"));
    expect(embedCodeText()).toContain('ids=7"');
  });

  it("removing a location takes its id out of the code", async () => {
    await render("en");
    fireEvent.click(screen.getByText("pick 7"));
    fireEvent.click(screen.getByText("pick 12"));
    const remove = screen.getAllByRole("button", {
      name: tr("en", "locations.embed.select.button.removeLocation"),
    });
    expect(remove).toHaveLength(2);
    fireEvent.click(remove[0]);
    expect(embedCodeText()).toContain('ids=12"');
    expect(screen.queryByText("Museum Sieben")).toBeNull();
  });

  it("removing the last location is the empty id list again", async () => {
    await render();
    fireEvent.click(screen.getByText("pick 7"));
    fireEvent.click(
      screen.getByRole("button", {
        name: tr("de", "locations.embed.select.button.removeLocation"),
      })
    );
    expect(embedCodeText()).toContain('/embed/search/ids="');
  });
});

describe("embed code of a tour", () => {
  const render = (
    locale: "de" | "en",
    list = tours.tours,
    totalCount = tours.totalCount
  ) =>
    renderApp({
      Component: Tour,
      locale,
      pageProps: { frontendSettings: world.settings, tours: list, totalCount },
      router: createTestRouter(locale, { asPath: "/embed/create/tour" }),
    });

  it("starts with the first tour of the list", async () => {
    await render("de");
    expect(embedCodeText()).toBe(
      `<iframe src="${site}/embed/tour/${tours.tours[0].slug.de}"${IFRAME_TAIL}`
    );
    expect(previewSrc()).toBe(`${site}/embed/tour/${tours.tours[0].slug.de}`);
  });

  it("offers a choice per tour, and choosing one changes the code", async () => {
    await render("de");
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(tours.tours.length);
    fireEvent.click(
      screen.getByRole("radio", { name: tours.tours[2].title.de })
    );
    expect(embedCodeText()).toContain(`/embed/tour/${tours.tours[2].slug.de}"`);
  });

  it("in English the code carries the English slug", async () => {
    await render("en");
    expect(embedCodeText()).toContain(`/embed/tour/${tours.tours[0].slug.en}"`);
    fireEvent.click(
      screen.getByRole("radio", { name: tours.tours[1].title.en })
    );
    expect(embedCodeText()).toContain(`/embed/tour/${tours.tours[1].slug.en}"`);
  });

  it("without tours there is nothing to choose", async () => {
    await render("de", [], 0);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(screen.queryByText(tr("de", "tours.embed.chooseTour"))).toBeNull();
  });
});
