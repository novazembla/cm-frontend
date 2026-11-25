import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { HeadManagerContext } from "next/dist/shared/lib/head-manager-context.shared-runtime";
import Page404 from "~/pages/404";
import Page500 from "~/pages/500";
import { renderApp, type Locale } from "../support/renderApp";
import { tr } from "../pages/locale";
import { mapCalls } from "../pages/mapRecorder";

// The error pages inside their layout: content in both languages, the skip link, and the title they hand to the
// real `next/head` (with a head manager of the test). The title the browser ends up with differs: FE-802.
vi.mock("~/services/CultureMap", async () => (await import("../pages/mapRecorder")).cultureMapModule);

type HeadElement = ReactElement<{ children?: unknown; property?: string; name?: string; content?: string }>;

/** Collects what `next/head` hands to its head manager: the last state is what the browser applies. */
function headManager() {
  const state: { elements: HeadElement[] } = { elements: [] };
  const manager = {
    mountedInstances: new Set<unknown>(),
    updateHead: (elements: HeadElement[]) => {
      state.elements = elements;
    },
  };
  return { manager, state };
}

const titleOf = (elements: HeadElement[]) => {
  const title = elements.filter((e) => e.type === "title").at(-1);
  return title ? [title.props.children].flat().join("") : undefined;
};

/** The page inside its own layout, with the head manager around both. */
function withHead(Page: typeof Page404 | typeof Page500, manager: unknown) {
  const Wrapped = () => <Page />;
  Wrapped.getLayout = (page: ReactElement) => (
    <HeadManagerContext.Provider value={manager as never}>{Page.getLayout(page)}</HeadManagerContext.Provider>
  );
  return Wrapped;
}

beforeEach(() => {
  mapCalls.length = 0;
  Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() }, configurable: true });
});

afterEach(() => {
  Reflect.deleteProperty(document, "fonts");
});

const PAGES = [
  { name: "404", Page: Page404, key: "error.pagenotfound" },
  { name: "500", Page: Page500, key: "error.internalServerError" },
] as const;

describe.each(PAGES)("error page $name", ({ Page, key }) => {
  it.each<Locale>(["de", "en"])("%s: shows its message as the main heading inside the shell", async (locale) => {
    await renderApp({ Component: withHead(Page, headManager().manager), locale });
    expect(await screen.findByRole("heading", { level: 1, name: tr(locale, key) })).toBeTruthy();
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByRole("contentinfo")).toBeTruthy();
  });

  it.each<Locale>(["de", "en"])("%s: the skip link of the layout has its name and points to the content", async (locale) => {
    await renderApp({ Component: withHead(Page, headManager().manager), locale });
    const skip = await screen.findByRole("link", { name: tr(locale, "header.skipToContent") });
    expect(skip.getAttribute("href")).toBe("#content");
  });

  it("hands its own title to the head manager (the browser shows another one: see FE-802)", async () => {
    const { manager, state } = headManager();
    await renderApp({ Component: withHead(Page, manager), locale: "de" });
    await screen.findByRole("heading", { level: 1, name: tr("de", key) });
    expect(titleOf(state.elements)).toMatch(new RegExp(`^${tr("de", key)} - `));
  });
});
