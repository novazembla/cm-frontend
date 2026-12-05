import { useEffect, useMemo, useState } from "react";

import Head from "next/head";

import { Header } from "./Header";
import { Map as MapControl } from "./Map";
import { QuickSearch } from "./QuickSearch";
import { MobileNav } from "./MobileNav";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import type { AppProps } from "~/types";
import { LoadingBar } from "./LoadingBar";
import { useConfigContext } from "~/provider";
import debounce from "lodash/debounce";
import NextHeadSeo from "next-head-seo";

import { chakra } from "@chakra-ui/react";

import { UserTracking } from "./UserTracking";
import {
  QuickSearchContextProvider,
  MenuButtonContextProvider,
  ScrollStateContextProvider,
  MainContentContextProvider,
} from "~/provider";

const LayoutFull = ({ children }: AppProps) => {
  const config = useConfigContext();
  const { t } = useAppTranslations();
  const { isMobile, isTablet } = useIsBreakPoint();
  const [fontsLoaded, setFontsLoaded] = useState(false);
  // Built once: a new one per render would re-add the listener on every render.
  const onResize = useMemo(
    () =>
      debounce(() => {
        document.documentElement.style.setProperty(
          "--vh",
          `${(window.innerHeight * 0.01).toFixed(5)}px`
        );
      }, 350),
    []
  );

  useEffect(() => {
    let mounted = true;
    if (typeof window !== "undefined") {
      if ("fonts" in document) {
        document.fonts.ready.then(() => {
          if (mounted) setFontsLoaded(true);
        });
      }
    }

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    window.addEventListener("resize", onResize);

    return () => {
      if (typeof window === "undefined") return;
      window.removeEventListener("resize", onResize);
    };
  }, [onResize]);

  // Measured again after every render (fonts, breakpoints, each page shown in the layout): the browser's address bar
  // may have changed height since the last one.
  useEffect(() => {
    if (typeof window === "undefined") return;

    onResize();

    const div = document.createElement("div");
    div.style.height = "100vh";
    div.style.width = "1px";
    div.style.position = "absolute";
    div.style.top = "0px";
    div.style.left = "-1px";

    document.body.appendChild(div);

    document.documentElement.style.setProperty(
      "--locationBarHeight",
      `${div.offsetHeight - window.innerHeight}px`
    );
    div.remove();
  });

  // One element for as long as the texts stay: next/head moves a head that renders again behind the others, and the
  // last title wins, so a layout that renders again (fonts, breakpoints) would put its title over the page's own.
  const defaultSeo = useMemo(
    () => (
      <NextHeadSeo
        title={`${t("logo.culturemap1", "CULTURE MAP")} ${t(
          "logo.culturemap2",
          "Lichtenberg"
        )}`}
        maxDescriptionCharacters={300}
        og={{
          image: `${config.baseUrl}/img/social-media.png`,
          type: "article",
          siteName: `${t("logo.culturemap1", "CULTURE MAP")} ${t(
            "logo.culturemap2",
            "Lichtenberg"
          )}`,
        }}
        twitter={{
          card: "summary",
        }}
      />
    ),
    [t, config.baseUrl]
  );

  let mapJsonBaseUrl: string | undefined;

  if (config.mapStyleJsonUrl?.trim()) {
    try {
      const url = new URL(config.mapStyleJsonUrl);
      mapJsonBaseUrl = `${url.protocol}//${url.host}`;
    } catch (err) {
      // An unreadable address leaves the value unset.
    }
  }
  return (
    <ScrollStateContextProvider>
      <MainContentContextProvider>
        <QuickSearchContextProvider>
          <MenuButtonContextProvider>
            <Head>
              <meta
                name="viewport"
                content="width=device-width, initial-scale=1.0"
              />
              <meta name="theme-color" content="#fff" />
              <link
                rel="preload"
                href="/fonts/BerlinType/BerlinTypeWeb-Regular.woff2"
                as="font"
                type="font/woff2"
                crossOrigin="anonymous"
              />
              <link
                rel="preload"
                href="/fonts/BerlinType/BerlinTypeWeb-Bold.woff2"
                as="font"
                type="font/woff2"
                crossOrigin="anonymous"
              />
              <link rel="preconnect" href={config.apiUrl} />
              {mapJsonBaseUrl && (
                <link rel="preconnect" href={mapJsonBaseUrl} />
              )}
            </Head>
            <UserTracking />
            {defaultSeo}
            <chakra.a href="#content" className="skipToContent">
              {t("header.skipToContent", "Skip to content")}
            </chakra.a>
            <LoadingBar color="cm.accentLight" />
            {(isMobile || isTablet) && <MobileNav />}
            {fontsLoaded && <Header />}

            <MapControl layout="full" />

            {fontsLoaded && children}

            {fontsLoaded && <QuickSearch />}
          </MenuButtonContextProvider>
        </QuickSearchContextProvider>
      </MainContentContextProvider>
    </ScrollStateContextProvider>
  );
};
export default LayoutFull;
