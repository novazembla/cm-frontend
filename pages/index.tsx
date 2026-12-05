import {
  useEffect,
  type ReactElement,
  useState,
  useRef,
  type UIEvent,
  useCallback,
  useMemo,
} from "react";

import type { GetStaticProps } from "next";
import NextLink from "next/link";
import { queryForBuild } from "~/services";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { Box, Flex, chakra, Grid, Portal, Collapsible } from "@chakra-ui/react";
import { IconButton } from "~/components/ui/IconButton";
import { gql, type TypedDocumentNode } from "@apollo/client";

import LayoutFull from "~/components/app/LayoutFull";

import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { CardTour } from "~/components/ui/CardTour";
import { CardLocation } from "~/components/ui/CardLocation";
import { CardEvent } from "~/components/ui/CardEvent";
import { SVG } from "~/components/ui/SVG";

import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import {
  getLocationColors,
  getMetaDescriptionContent,
  getOwnPinColor,
  hasOwnPoint,
} from "~/utils";

import { MainContent } from "~/components/app/MainContent";
import { Footer } from "~/components/app/Footer";
import {
  useSettingsContext,
  useMapContext,
  useConfigContext,
} from "~/provider";
import debounce from "lodash/debounce";
import NextHeadSeo from "next-head-seo";
import { PageTitle } from "~/components/ui/PageTitle";
import { settingsQueryPartial } from "~/graphql";
import { previewAccessToken } from "~/utils/previewRead";
import type { HighlightPlace, HomepageQueryData, NoVars } from "~/types/api";
import { readHighlights } from "~/utils/apiJson";
import type { MapHighlightType } from "~/services/MapHighlights";
import type { HomePageProps, StaticPageProps } from "~/types/props";

const homepageQuery: TypedDocumentNode<HomepageQueryData, NoVars> = gql`
  query {
    homepage {
      missionStatement
      missionStatementPage
      metaDesc
      highlights
    }
    ${settingsQueryPartial}
  }
`;

const MOBILE_CARD_WIDTH = 275;

const Home = ({ homepage }: HomePageProps) => {
  const { t, i18n, getMultilangValue } = useAppTranslations();
  const settings = useSettingsContext();
  const config = useConfigContext();
  const cultureMap = useMapContext();

  const { isMobile, isTablet, isDesktopAndUp } = useIsBreakPoint();

  const isMobileRef = useRef<boolean>(false);
  const containersRef = useRef<NodeListOf<HTMLDivElement> | null>(null);
  const parsedHighlightsRef = useRef<MapHighlightType[] | null>(null);
  // One entry per card shown, in card order; null for a card without a place.
  const placeByCardRef = useRef<(MapHighlightType | null)[]>([]);
  // The card that moved the map last and its place, one for both layouts: a new centring goes back there.
  const currentHightlightIndexRef = useRef<number>(-1);
  const lastPlaceRef = useRef<MapHighlightType | null>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const highlightsCardsContainerRef = useRef<HTMLDivElement>(null);

  const highlightList = useMemo(
    () => readHighlights(homepage?.highlights),
    [homepage?.highlights]
  );

  const [isMSOpen, setIsMSOpen] = useState(true);
  // On a direct load the map's data comes after the page: the own pin colours
  // found then, by event id.
  const [lateColors, setLateColors] = useState<Record<string, string>>({});

  const mobileCardWrapper = isMobile
    ? { flexBasis: "295px", minW: "295px", maxW: "295px" }
    : {};

  const onResize = useCallback(() => {
    if (
      !highlightsCardsContainerRef.current ||
      !containersRef.current ||
      !footerRef?.current
    )
      return;

    const isMobile = window.matchMedia("(max-width: 44.999em)").matches;
    const isTablet = window.matchMedia(
      "(min-width: 45em) and (max-width: 74.999em)"
    ).matches;

    if (isMobile) {
      if (containersRef.current?.length) {
        containersRef.current[
          containersRef.current?.length - 1
        ].style.marginRight = "";

        containersRef.current[
          containersRef.current?.length - 1
        ].style.marginRight = `${
          window.innerWidth -
          containersRef.current[containersRef.current?.length - 1].offsetWidth -
          20
        }px`;
      }
      highlightsCardsContainerRef.current.style.paddingBottom = "";
    } else {
      if (containersRef.current?.length) {
        highlightsCardsContainerRef.current.style.paddingBottom = "";
        containersRef.current[
          containersRef.current?.length - 1
        ].style.marginRight = "";
        const pB = Math.max(
          0,
          5 +
            window.innerHeight -
            (isTablet ? 120 : 140) -
            containersRef.current[containersRef.current.length - 1]
              .offsetHeight -
            footerRef.current.offsetHeight
        );
        if (pB > 0) {
          highlightsCardsContainerRef.current.style.paddingBottom = `${pB}px`;
        } else {
          highlightsCardsContainerRef.current.style.paddingBottom = "";
        }
      } else {
        highlightsCardsContainerRef.current.style.paddingBottom = "";
      }
    }
  }, []);

  // The layout is measured after the resize settles, but the scroll handler must
  // not treat a window that was made wide as narrow in the meantime.
  const updateIsMobile = () => {
    isMobileRef.current = window.matchMedia("(max-width: 44.999em)").matches;
  };

  const onScroll = () => {
    if (
      isMobileRef.current ||
      !highlightsCardsContainerRef.current ||
      !containersRef.current ||
      !cultureMap ||
      !parsedHighlightsRef.current
    )
      return;

    if (containersRef.current?.length) {
      const newIndex = [...containersRef.current].reduce<number>(
        (acc, container, index) => {
          if (
            container.offsetTop - 20 <= window.scrollY + 100 &&
            window.scrollY + 100 <
              container.offsetTop - 20 + container.offsetHeight
          )
            return index;

          return acc;
        },
        // outside every card the last active card stays
        currentHightlightIndexRef.current
      );

      if (currentHightlightIndexRef.current !== newIndex) {
        const place = placeByCardRef.current?.[newIndex];
        if (place) {
          currentHightlightIndexRef.current = newIndex;
          lastPlaceRef.current = place;
          cultureMap.panTo(
            place.lng,
            place.lat,
            !isMobileRef.current,
            isMobileRef.current && !isMSOpen
          );
        }
      }
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: kept from the ESLint rule, the effect runs once on mount
  useEffect(() => {
    if (typeof window === "undefined" || !highlightsCardsContainerRef.current)
      return;

    isMobileRef.current = window.matchMedia("(max-width: 44.999em)").matches;
    containersRef.current =
      highlightsCardsContainerRef.current.querySelectorAll<HTMLDivElement>(
        ".cardContainer"
      );

    const onResizeDebounced = debounce(onResize, 350);
    window.addEventListener("resize", updateIsMobile);
    window.addEventListener("resize", onResizeDebounced);
    window.addEventListener("scroll", onScroll);
    onResize();
    onScroll();
    document.addEventListener("DOMContentLoaded", onResize);
    const settleTimer = setTimeout(onResize, 350);

    return () => {
      // A call that is still waiting must not reach a page that is gone.
      clearTimeout(settleTimer);
      onResizeDebounced.cancel();
      if (typeof window === "undefined") return;
      window.removeEventListener("resize", updateIsMobile);
      window.removeEventListener("resize", onResizeDebounced);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // The places of the highlights, for the map; and the place of every card shown, in card order.
  const { highlights, placeByCard } = useMemo(() => {
    if (!(highlightList.length > 0 && settings))
      return {
        highlights: [] as MapHighlightType[],
        placeByCard: [] as (MapHighlightType | null)[],
      };
    const placeByCard: (MapHighlightType | null)[] = [];
    const highlights = highlightList.reduce<MapHighlightType[]>(
      (hAcc, highlight) => {
        const countBefore = hAcc.length;
        // a highlight is a place only with a point: without one it is neither drawn nor panned to
        const hasPoint = (
          place: Pick<HighlightPlace, "lng" | "lat"> | null | undefined
        ) => Number.isFinite(place?.lng) && Number.isFinite(place?.lat);
        if (highlight.type === "location" && hasPoint(highlight)) {
          hAcc.push({
            id: highlight.id,
            lng: highlight?.lng,
            lat: highlight?.lat,
            title: highlight?.title,
            slug: highlight?.slug,
            color: getLocationColors(highlight, settings).color,
          });
        }

        if (
          highlight.type === "event" &&
          new Date() <= new Date(highlight.lastEventDate ?? new Date())
        ) {
          // an event counts by its own place first, else by its venue
          if (hasOwnPoint(highlight)) {
            hAcc.push({
              id: highlight.id,
              lng: highlight.lng,
              lat: highlight.lat,
              title: highlight.title,
              slug: highlight.slug,
              color:
                lateColors[highlight.id] ??
                getOwnPinColor(
                  cultureMap,
                  highlight,
                  highlight?.location,
                  settings
                ),
              type: "event",
            });
          } else if (highlight.location && hasPoint(highlight.location)) {
            hAcc.push({
              id: highlight.location.id,
              lng: highlight?.location?.lng,
              lat: highlight?.location?.lat,
              title: highlight?.location?.title,
              slug: highlight?.location?.slug,
              color: getLocationColors(highlight?.location, settings).color,
            });
          }
        }

        const firstStopPlace =
          highlight.type === "tour" ? highlight.tourStops?.[0]?.location : null;
        if (
          highlight.type === "tour" &&
          highlight?.tourStops?.length &&
          firstStopPlace &&
          hasPoint(firstStopPlace)
        ) {
          hAcc.push({
            id: firstStopPlace.id,
            lng: firstStopPlace.lng,
            lat: firstStopPlace.lat,
            title: firstStopPlace.title,
            slug: firstStopPlace.slug,
            color: getLocationColors(firstStopPlace, settings).color,
          });
        }

        const isShownCard =
          highlight.type !== "event" ||
          new Date() <= new Date(highlight.lastEventDate ?? new Date());
        if (isShownCard) {
          placeByCard.push(
            hAcc.length > countBefore ? hAcc[hAcc.length - 1] : null
          );
        }

        return hAcc;
      },
      []
    );
    return { highlights, placeByCard };
  }, [highlightList, settings, cultureMap, lateColors]);

  const hasHighlights = highlights.length > 0;

  // Another language is a new opening: the map goes to the first view, as on any opening. This runs before the pan below.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the language resets the remembered card
  useEffect(() => {
    currentHightlightIndexRef.current = -1;
    lastPlaceRef.current = null;
  }, [i18n.language]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the map is centred again when the breakpoint, the mission statement or the language changes
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (settings && cultureMap) {
      const remembered = lastPlaceRef.current;
      if (remembered) {
        // centred again (the bar opened or closed, a breakpoint crossed): stay at the card's place, not the first view
        cultureMap?.panOrMoveTo(
          remembered.lng,
          remembered.lat,
          !isMobileRef.current,
          isMobileRef.current && !isMSOpen
        );
      } else {
        cultureMap?.setCenter(
          settings?.centerOfGravity?.lng ?? config?.lng,
          settings?.centerOfGravity?.lat ?? config?.lat
        );
        cultureMap?.panOrMoveTo(
          settings?.centerOfGravity?.lng ?? config?.lng,
          settings?.centerOfGravity?.lat ?? config?.lat,
          !isMobileRef.current,
          isMobileRef.current && !isMSOpen
        );
      }
    }

    if (highlightList.length > 0 && settings && cultureMap) {
      cultureMap.showCurrentView();

      if (hasHighlights) cultureMap.setInitallyFitToBounds(false);
    }
  }, [
    highlightList,
    hasHighlights,
    settings,
    isMSOpen,
    cultureMap,
    config,
    isMobile,
    i18n.language,
  ]);

  // The highlights are set apart from the pan above: a new colour sets them again and must not move the map.
  useEffect(() => {
    if (!(highlights.length && cultureMap)) return;
    cultureMap.setHighlights(highlights);
    parsedHighlightsRef.current = highlights;
    placeByCardRef.current = placeByCard;
    return () => {
      cultureMap.clearHighlights();
    };
  }, [highlights, placeByCard, cultureMap]);

  // The pin colour of an event with its own place is found again when the map's data has arrived.
  useEffect(() => {
    if (!(settings && cultureMap && highlightList.length > 0)) return;
    let cancelled = false;
    const baseData = cultureMap.baseData;
    if (typeof baseData?.then === "function") {
      void baseData.then(() => {
        if (cancelled) return;
        const changed: Record<string, string> = {};
        for (const highlight of highlightList) {
          if (highlight.type !== "event" || !hasOwnPoint(highlight)) continue;
          const color = getOwnPinColor(
            cultureMap,
            highlight,
            highlight?.location,
            settings
          );
          const shown = parsedHighlightsRef.current?.find(
            (h) => h.type === "event" && h.id === highlight.id
          );
          if (shown && shown.color !== color) changed[highlight.id] = color;
        }
        if (Object.keys(changed).length)
          setLateColors((current) => ({ ...current, ...changed }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [highlightList, settings, cultureMap]);

  if (!homepage) return null;

  const missionStatementHref = `/${i18n.language === "en" ? "page" : "seite"}/${getMultilangValue(
    homepage?.missionStatementPage?.slug
  )}`;

  const missionStatement = homepage?.missionStatement && (
    <Collapsible.Root display="contents" open={isMSOpen}>
      <Collapsible.Content>
        <Box
          layerStyle="white"
          borderBottom="1px solid"
          borderColor="cm.accentDark"
          position={isMobile ? "fixed" : "static"}
          top="60px"
          zIndex="2"
          p={{ base: "20px", md: "40px", "2xl": "50px" }}
          transform="translate3d(0,0,0)"
        >
          <Box px={!isMobile ? "10px" : 0}>
            <Box
              textStyle={!isMobile ? "larger" : undefined}
              className={isMobile ? "clampThreeLines" : undefined}
            >
              <b>
                <SafeHtmlMultiLang json={homepage?.missionStatement} />
              </b>
            </Box>
            <Flex
              w="100%"
              alignItems="center"
              justifyContent={isMobile ? "space-between" : "flex-end"}
              mt="1em"
            >
              {homepage?.missionStatementPage?.slug && (
                <chakra.a
                  asChild
                  href={missionStatementHref}
                  w={isMobile ? "30px" : "40px"}
                  h={isMobile ? "17px" : "22px"}
                  p="0"
                  paddingInlineStart="0"
                  paddingInlineEnd="0"
                  className="svgHover"
                  minW="0"
                  display="inline-block"
                  title={t("mission.statement.read", "read mission statement")}
                >
                  <NextLink href={missionStatementHref}>
                    <SVG
                      type="arrow-right"
                      wrapped
                      width={isMobile ? 30 : 40}
                      height={isMobile ? 17 : 22}
                      alt={t("mission.statement.link", "arrow right")}
                      fill
                    />
                  </NextLink>
                </chakra.a>
              )}
              {isMobile && (
                <IconButton
                  icon={
                    <SVG
                      type="cross"
                      wrapped
                      width={isMobile ? 60 : 80}
                      height={isMobile ? 60 : 80}
                      fill
                    />
                  }
                  w={isMobile ? "30px" : "40px"}
                  h={isMobile ? "30px" : "40px"}
                  minW="30px"
                  borderRadius="0"
                  p="0"
                  className="svgHover tabbedFocus"
                  _focus={{
                    bg: "transparent",
                    boxShadow: "none",
                  }}
                  paddingInlineStart="0"
                  paddingInlineEnd="0"
                  padding="0"
                  bg="transparent"
                  overflow="hidden"
                  transition="all 0.3s"
                  _hover={{
                    bg: "transparent",
                  }}
                  _active={{
                    bg: "transparent",
                  }}
                  aria-label={t("mission.statement.close", "close")}
                  onClick={() => setIsMSOpen(!isMSOpen)}
                />
              )}
            </Flex>
          </Box>
        </Box>
      </Collapsible.Content>
    </Collapsible.Root>
  );

  const activeHighlights = highlightList.filter(
    (h) =>
      h.type !== "event" ||
      new Date() <= new Date(h.lastEventDate ?? new Date())
  );

  return (
    <MainContent
      isDrawer={isTablet || isDesktopAndUp}
      isVerticalContent={!isTablet && !isDesktopAndUp}
    >
      <NextHeadSeo
        canonical={`${config.baseUrl}${i18n.language === "en" ? "/en" : "/"}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(homepage?.metaDesc),
          getMultilangValue(homepage?.missionStatement)
        )}
      />
      <Box>
        {missionStatement &&
          (isMobile ? <Portal>{missionStatement}</Portal> : missionStatement)}
        {activeHighlights.length > 0 && (
          <Box
            layerStyle="lightGray"
            overflow="hidden"
            css={{
              "& article": {
                mb: !isMobile ? "20px" : "0",
                mr: !isMobile ? "0" : "20px",
              },
            }}
            w="100%"
          >
            <Grid
              w="100%"
              templateRows={{
                base: "1fr",
                md: "1fr auto",
              }}
              templateColumns="100%"
              minH={{
                md: "calc(100vh - 60px)",
                xl: "calc(100vh - 80px)",
              }}
            >
              <Box>
                <Box px="20px" pt="0.5em">
                  <PageTitle
                    h1
                    title={t("homepage.title.highlights", "Highlights")}
                    type="short"
                    center={isMobile}
                  />
                </Box>
                <Box
                  w="100%"
                  pl={isMobile ? "0px" : "20px"}
                  pb="20px"
                  mb={isMobile ? "40px" : "0px"}
                >
                  <Flex
                    className="cardsContainer"
                    flexDirection={{
                      base: "row",
                      md: "column",
                    }}
                    css={{
                      scrollSnapType: "x mandatory",

                      scrollBehavior: "smooth",
                    }}
                    w="100%"
                    tabIndex={isMobile ? 0 : undefined}
                    role="group"
                    aria-labelledby="title"
                    overflowY={isMobile ? "auto" : "hidden"}
                    ref={highlightsCardsContainerRef}
                    pb={isMobile ? "20px" : undefined}
                    onScroll={
                      isMobile
                        ? (e: UIEvent<HTMLDivElement>) => {
                            if (highlights?.length && cultureMap) {
                              const scrollLeft = (e.target as HTMLElement)
                                .scrollLeft;
                              const newIndex = Math.floor(
                                (scrollLeft + (MOBILE_CARD_WIDTH + 20) * 0.25) /
                                  (MOBILE_CARD_WIDTH + 20)
                              );

                              if (
                                currentHightlightIndexRef.current !==
                                  newIndex &&
                                placeByCardRef.current?.[newIndex]
                              ) {
                                currentHightlightIndexRef.current = newIndex;
                                lastPlaceRef.current =
                                  placeByCardRef.current[newIndex];
                                cultureMap.panTo(
                                  placeByCardRef.current[newIndex].lng,
                                  placeByCardRef.current[newIndex].lat,
                                  !isMobile,
                                  isMobile && !isMSOpen
                                );
                              }
                            }
                          }
                        : undefined
                    }
                  >
                    {activeHighlights.map((h) => {
                      if (h.type === "location") {
                        return (
                          <Box
                            key={`hb-${h.id}`}
                            {...mobileCardWrapper}
                            className="cardContainer"
                          >
                            <CardLocation
                              fillContainer={!isMobile}
                              key={`h-${h.id}`}
                              location={h}
                            />
                          </Box>
                        );
                      } else if (h.type === "event") {
                        return (
                          <Box
                            key={`hb-${h.id}`}
                            {...mobileCardWrapper}
                            className="cardContainer"
                          >
                            <CardEvent
                              fillContainer={!isMobile}
                              key={`h-${h.id}`}
                              event={h}
                            />
                          </Box>
                        );
                      } else if (h.type === "tour") {
                        return (
                          <Box
                            key={`hb-${h.id}`}
                            {...mobileCardWrapper}
                            className="cardContainer"
                          >
                            <CardTour
                              fillContainer={!isMobile}
                              key={`h-${h.id}`}
                              tour={h}
                            />
                          </Box>
                        );
                      } else {
                        return null;
                      }
                    })}
                  </Flex>
                </Box>
              </Box>
              <Box ref={footerRef}>
                <Footer noBackground />
              </Box>
            </Grid>
          </Box>
        )}
      </Box>
    </MainContent>
  );
};

export const getStaticProps: GetStaticProps<
  StaticPageProps<HomePageProps>
> = async (context) => {
  const {
    // params,
    locale,
  } = context;

  const accessToken = previewAccessToken(context?.previewData);

  const data = await queryForBuild({
    query: homepageQuery,
    ...(context?.preview && accessToken
      ? {
          context: {
            headers: {
              authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  });

  return {
    props: {
      ...(await serverSideTranslations(locale ?? "en")),
      homepage: data?.homepage,
      frontendSettings: data?.frontendSettings,
    },
    revalidate: 300,
  };
};
Home.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default Home;
