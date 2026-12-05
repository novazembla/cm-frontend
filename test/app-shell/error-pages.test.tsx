import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { HeadManagerContext } from "next/dist/shared/lib/head-manager-context.shared-runtime";
import Page404 from "~/pages/404";
import Page500 from "~/pages/500";
import * as Page500Module from "~/pages/500";
import type { ComponentType } from "react";
import type { NextRouter } from "next/router";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import MyApp from "~/pages/_app";
import nextI18nextConfig from "../../next-i18next.config.js";
import { frontendSettings } from "../fixtures/frontendSettings";
import { createTestRouter, renderApp, type Locale } from "../support/renderApp";
import { tr } from "../pages/locale";
import { mapCalls } from "../pages/mapRecorder";
import { stubWorldClient } from "../pages/worldApollo";
import { must } from "../support/must";

// The error pages inside their layout: content in both languages, the skip link, and the title they hand to the
// real `next/head` (with a head manager of the test). The title the browser ends up with is pinned in test/browser/shell/errors.spec.ts.
vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

type HeadElement = ReactElement<{
  children?: unknown;
  property?: string;
  name?: string;
  content?: string;
}>;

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
    <HeadManagerContext.Provider value={manager as never}>
      {Page.getLayout(page)}
    </HeadManagerContext.Provider>
  );
  return Wrapped;
}

beforeEach(() => {
  mapCalls.length = 0;
  Object.defineProperty(document, "fonts", {
    value: { ready: Promise.resolve() },
    configurable: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, "fonts");
});

const PAGES = [
  { name: "404", Page: Page404, key: "error.pagenotfound" },
  { name: "500", Page: Page500, key: "error.internalServerError" },
] as const;

describe.each(PAGES)("error page $name", ({ Page, key }) => {
  it.each<Locale>(["de", "en"])(
    "%s: shows its message as the main heading inside the shell",
    async (locale) => {
      await renderApp({
        Component: withHead(Page, headManager().manager),
        locale,
      });
      expect(
        await screen.findByRole("heading", { level: 1, name: tr(locale, key) })
      ).toBeTruthy();
      expect(screen.getByRole("banner")).toBeTruthy();
      expect(screen.getByRole("contentinfo")).toBeTruthy();
    }
  );

  it.each<Locale>(["de", "en"])(
    "%s: the skip link of the layout has its name and points to the content",
    async (locale) => {
      await renderApp({
        Component: withHead(Page, headManager().manager),
        locale,
      });
      const skip = await screen.findByRole("link", {
        name: tr(locale, "header.skipToContent"),
      });
      expect(skip.getAttribute("href")).toBe("#content");
    }
  );

  it("hands its own title to the head manager", async () => {
    const { manager, state } = headManager();
    await renderApp({ Component: withHead(Page, manager), locale: "de" });
    await screen.findByRole("heading", { level: 1, name: tr("de", key) });
    expect(titleOf(state.elements)).toMatch(new RegExp(`^${tr("de", key)} - `));
  });
});

/** Renders the same app again with another component and the given props, as the router does on a route change. */
async function rerenderApp<P extends object>(
  rerender: (ui: ReactElement) => void,
  {
    Component,
    pageProps,
  }: { Component: ComponentType<P>; pageProps: Record<string, unknown> }
) {
  const translations = await serverSideTranslations("de", undefined, {
    ...nextI18nextConfig,
    initAsync: false,
  });
  const router = createTestRouter("de");
  // appWithTranslation's type wants Next's Router; the test passes a NextRouter stand-in (as renderApp does)
  const App = MyApp as unknown as ComponentType<{
    Component: ComponentType<P>;
    pageProps: Record<string, unknown>;
    router: NextRouter;
  }>;
  rerender(
    <RouterContext.Provider value={router}>
      <App
        Component={Component}
        pageProps={{ ...translations, frontendSettings, ...pageProps }}
        router={router}
      />
    </RouterContext.Provider>
  );
}

// After the browser has taken over a prerendered 500 page, the router hands its props to the route of the address (a slug
// page whose data failed). The app keeps the 500 page on screen as long as the props carry the mark of the 500 page.
describe("the 500 page after the router hands its props to another route", () => {
  it("the 500 page's getStaticProps marks its props", async () => {
    stubWorldClient();
    const result = await Page500Module.getStaticProps({
      locale: "de",
    } as never);
    expect("props" in result && result.props).toMatchObject({
      errorStatus: 500,
    });
  });

  // A 500 page that Next.js renders again at run time carries the error in its data; the browser then replaces the
  // page by the framework's plain error page. So the page of the build is kept.
  it("the 500 page is not rendered again at run time", async () => {
    stubWorldClient();
    const result = await Page500Module.getStaticProps({
      locale: "de",
    } as never);
    expect(result).toMatchObject({ revalidate: false });
  });

  it("keeps showing the 500 page when a route's component arrives with those props", async () => {
    const { rerender } = await renderApp({
      Component: Page500,
      locale: "de",
      pageProps: { errorStatus: 500 },
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: tr("de", "error.internalServerError"),
      })
    ).toBeTruthy();

    const SlugPage = ({ location }: { location?: { title: string } }) => (
      <p>{must(location).title}</p>
    );
    await rerenderApp(rerender, {
      Component: SlugPage,
      pageProps: { errorStatus: 500 },
    });
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: tr("de", "error.internalServerError"),
      })
    ).toBeTruthy();
  });

  it("shows the route's own component when its props do not carry the mark", async () => {
    const { rerender } = await renderApp({
      Component: Page500,
      locale: "de",
      pageProps: { errorStatus: 500 },
    });
    await screen.findByRole("heading", {
      level: 1,
      name: tr("de", "error.internalServerError"),
    });

    const SlugPage = () => <p>own page</p>;
    await rerenderApp(rerender, {
      Component: SlugPage,
      pageProps: { errorStatus: undefined },
    });
    expect(screen.getByText("own page")).toBeTruthy();
  });
});
