import type { ComponentType } from "react";
import type { NextRouter } from "next/router";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import { render } from "@testing-library/react";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import MyApp from "~/pages/_app";
import type { AppPageProps } from "~/types/props";
import nextI18nextConfig from "../../next-i18next.config.js";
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
    reload: () => undefined,
    back: () => undefined,
    forward: () => undefined,
    prefetch: async () => undefined,
    beforePopState: () => undefined,
    events: {
      on: () => undefined,
      off: () => undefined,
      emit: () => undefined,
    },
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
export async function renderApp<P extends object>({
  Component,
  locale = "de",
  pageProps = {},
  router,
}: {
  Component: ComponentType<P>;
  locale?: Locale;
  pageProps?: Partial<P> & AppPageProps;
  router?: NextRouter;
}) {
  // jsdom has a `window`, so next-i18next would start i18next asynchronously (a timer); tests that fake timers
  // would never see the translations. The server start (synchronous) is what getStaticProps uses.
  const translations = await serverSideTranslations(locale, undefined, {
    ...nextI18nextConfig,
    initAsync: false,
  });
  const testRouter = router ?? createTestRouter(locale);
  // appWithTranslation's type wants Next's Router, the test passes a NextRouter stand-in
  const App = MyApp as unknown as ComponentType<{
    Component: ComponentType<P>;
    pageProps: Record<string, unknown>;
    router: NextRouter;
  }>;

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
