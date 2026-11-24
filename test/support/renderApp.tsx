import type { ComponentType } from "react";
import type { NextRouter } from "next/router";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import { render } from "@testing-library/react";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import MyApp from "~/pages/_app";
import { frontendSettings } from "../fixtures/frontendSettings";

export type Locale = "de" | "en";

/** A minimal pages-router stand-in: navigation calls do nothing. */
export function createTestRouter(
  locale: Locale,
  overrides: Partial<NextRouter> = {}
): NextRouter {
  const noop = async () => true;
  return {
    route: "/",
    pathname: "/",
    query: {},
    asPath: "/",
    basePath: "",
    locale,
    locales: ["de", "en"],
    defaultLocale: "de",
    isReady: true,
    isFallback: false,
    isLocaleDomain: false,
    isPreview: false,
    push: noop,
    replace: noop,
    reload: () => {},
    back: () => {},
    forward: () => {},
    prefetch: async () => {},
    beforePopState: () => {},
    events: { on: () => {}, off: () => {}, emit: () => {} },
    ...overrides,
  } as NextRouter;
}

/**
 * Renders a page inside the real app shell (`pages/_app.tsx`: config, Apollo,
 * Chakra theme, settings, map context, translations), as Next.js does.
 * Translations are loaded from `public/locales` the way a page's
 * getStaticProps loads them, and `frontendSettings` comes from the fixture
 * unless pageProps override it. The page's own getLayout is used unless the
 * caller passes a Component without one.
 */
export async function renderApp({
  Component,
  locale = "de",
  pageProps = {},
  router,
}: {
  Component: ComponentType<any>;
  locale?: Locale;
  pageProps?: Record<string, unknown>;
  router?: NextRouter;
}) {
  const translations = await serverSideTranslations(locale);
  const testRouter = router ?? createTestRouter(locale);
  const App = MyApp as unknown as ComponentType<any>;

  return render(
    <RouterContext.Provider value={testRouter}>
      <App
        Component={Component}
        pageProps={{ ...translations, frontendSettings, ...pageProps }}
        router={testRouter}
      />
    </RouterContext.Provider>
  );
}
