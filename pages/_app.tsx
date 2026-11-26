import React, { useEffect } from "react";
import type { ReactElement, ReactNode } from "react";
import { appWithTranslation } from "next-i18next";
import { ChakraProvider } from "@chakra-ui/react";
import type { NextPage } from "next";
import "../styles/globals.scss";
import type { AppProps } from "next/app";
import Head from "next/head";
import {
  ConfigContextProvider,
  AppApolloProvider,
  MapContextProvider,
  SettingsContextProvider,
} from "~/provider";

import { system } from "~/theme";

type NextPageWithLayout = NextPage & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

function MyApp({ Component, pageProps }: AppPropsWithLayout) {
  const getLayout = Component.getLayout || ((page) => page);

  // Panels open and close with a CSS animation and stay in place until it has ended (theme/recipes/motion.ts). Where the
  // browser cannot run animations at all, as in the unit tests' jsdom, the mark stays off and they switch at once.
  useEffect(() => {
    if (typeof document.getAnimations === "function") {
      document.documentElement.setAttribute("data-animations", "");
    }
  }, []);

  /* eslint-disable react/jsx-props-no-spreading */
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
            frontendSettings={(pageProps as any).frontendSettings}
          >
            <MapContextProvider>
              {getLayout(<Component {...pageProps} />)}
            </MapContextProvider>
          </SettingsContextProvider>
        </ChakraProvider>
      </AppApolloProvider>
    </ConfigContextProvider>
  );
}
export default appWithTranslation(MyApp);
