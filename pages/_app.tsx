import { useEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { appWithTranslation } from "next-i18next/pages";
import { ChakraProvider } from "@chakra-ui/react";
import type { NextPage } from "next";
import "../styles/fonts.css";
import type { AppProps } from "next/app";
import Head from "next/head";
import {
  ConfigContextProvider,
  AppApolloProvider,
  MapContextProvider,
  LanguageSwitchContextProvider,
  SettingsContextProvider,
} from "~/provider";

import { system } from "~/theme";
import type { AppPageProps } from "~/types/props";
// Installs the listener that tells a list the visitor came back with the back or forward button.
import "~/hooks/useListRestore";
import { useStoredLanguage } from "~/hooks/useStoredLanguage";

type NextPageWithLayout = NextPage<AppPageProps> & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps<AppPageProps> & {
  Component: NextPageWithLayout;
};

// biome-ignore lint/style/useComponentExportOnlyModules: Next.js loads the app through the default export, which must be the translation wrapper around the component, so the component itself is not exported
function MyApp({ Component, pageProps }: AppPropsWithLayout) {
  // The server answers a failed slug page with the prerendered 500 page. Right after the browser has taken it over, the
  // router replaces it by the route of the address and hands the 500 page's props (marked with errorStatus) to that
  // route's component, which has no data and throws. So the component of the first render is kept for as long as the
  // props carry the mark.
  const isErrorProps = pageProps?.errorStatus === 500;
  const [errorPage] = useState(() => (isErrorProps ? Component : null));
  const Page: NextPageWithLayout =
    errorPage && isErrorProps ? errorPage : Component;
  const getLayout = Page.getLayout || ((page) => page);

  // The home page follows the language the visitor picked with the language switch.
  useStoredLanguage();

  // Panels open and close with a CSS animation and stay in place until it has ended (theme/recipes/motion.ts). Where the
  // browser cannot run animations at all, as in the unit tests' jsdom, the mark stays off and they switch at once.
  useEffect(() => {
    if (typeof document.getAnimations === "function") {
      document.documentElement.setAttribute("data-animations", "");
    }
  }, []);

  return (
    <ConfigContextProvider>
      <Head>
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon-16x16.png"
        />
        <link rel="manifest" href="/site.webmanifest" />
        <link rel="mask-icon" href="/safari-pinned-tab.svg" color="#5bbad5" />
        <meta name="msapplication-TileColor" content="#da532c" />
        <meta name="theme-color" content="#ffffff" />
      </Head>
      <AppApolloProvider>
        <ChakraProvider value={system}>
          <SettingsContextProvider
            frontendSettings={pageProps.frontendSettings}
          >
            <MapContextProvider>
              <LanguageSwitchContextProvider>
                {getLayout(<Page {...pageProps} />)}
              </LanguageSwitchContextProvider>
            </MapContextProvider>
          </SettingsContextProvider>
        </ChakraProvider>
      </AppApolloProvider>
    </ConfigContextProvider>
  );
}
export default appWithTranslation(MyApp);
