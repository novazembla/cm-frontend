import { useEffect } from "react";

import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { ApiImage } from "~/components/ui/ApiImage";
import { Images } from "~/components/ui/Images";
import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { CardLocation } from "~/components/ui/CardLocation";

import { MainContent } from "~/components/app/MainContent";
import { Footer } from "~/components/app/Footer";
import { queryForBuild } from "~/services";
import {
  useMapContext,
  useConfigContext,
  useSettingsContext,
  useScrollStateContext,
  useLanguageSwitchPage,
} from "~/provider";
import { NoHeroImage } from "~/components/ui/NoHeroImage";
import { Box, Flex, AspectRatio, Text, chakra, Grid } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import type { GetStaticProps } from "next";
import { previewAccessToken } from "~/utils/previewRead";
import type { StaticPageProps, TourStopPageProps } from "~/types/props";
import { useRouter } from "next/router";
import {
  getLocationColors,
  getMetaDescriptionContent,
  getSeoAppTitle,
  getSeoImage,
} from "~/utils";
import { hasCredit } from "~/utils/hasCredit";

import { tourQuery, createTourStops } from "./tourShared";

import NextHeadSeo from "next-head-seo";
import { PageTitle } from "~/components/ui/PageTitle";
import { ShareIcons } from "../ui/ShareIcons";

export const ModuleComponentTourStop = ({
  tour,
  tourStop,
}: TourStopPageProps) => {
  const cultureMap = useMapContext();
  const router = useRouter();
  const { isMobile } = useIsBreakPoint();
  const config = useConfigContext();
  const settings = useSettingsContext();
  const { t, i18n, getMultilangValue } = useAppTranslations();
  useLanguageSwitchPage("tour", tour?.slug, tourStop?.number);

  const { color, colorDark } = getLocationColors(tourStop?.location, settings);

  const scrollState = useScrollStateContext();

  const onNavigationButtonClick = () => {
    if (scrollState.getPreviousPath()) {
      if (router.asPath.indexOf(scrollState.getPreviousPath()) > -1) {
        router.back();
      } else {
        void router.push(`/tour/${getMultilangValue(tour?.slug)}`);
      }
    } else {
      void router.push(`/tour/${getMultilangValue(tour?.slug)}`);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: the map is reset on every route change, also when this tour stop component stays mounted
  useEffect(() => {
    if (cultureMap) {
      cultureMap.clearOnloadJobs();
      cultureMap.hideCurrentView();
    }

    return () => {
      if (cultureMap) cultureMap.clearTour();
    };
  }, [router.asPath, cultureMap]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ((tour?.tourStops?.length ?? 0) > 0 && settings && cultureMap) {
      const currentStop = tour?.tourStops.find(
        (s) => s.number === tourStop?.number
      );

      if (tour?.path) {
        const stops = createTourStops(
          tour?.tourStops,
          getMultilangValue(tour?.slug),
          currentStop?.number
            ? parseInt(String(currentStop?.number), 10) - 1
            : -1,
          settings
        );

        cultureMap.setTourPath(tour?.path);
        if (stops) cultureMap.setTourStops(stops);

        if (currentStop?.location?.lng && currentStop?.location?.lat) {
          setTimeout(() => {
            const commingFromTour =
              scrollState.getPreviousPath() !== "" &&
              router.asPath.indexOf(scrollState.getPreviousPath()) > -1;

            cultureMap.panTo(
              currentStop?.location?.lng,
              currentStop?.location?.lat,
              !commingFromTour,
              commingFromTour
            );
          }, 500);
        }
      }
    }

    return () => {
      if (cultureMap) cultureMap.clearHighlights();
    };
  }, [
    tour?.tourStops,
    tour?.path,
    tourStop,
    settings,
    cultureMap,
    getMultilangValue,
    tour?.slug,
    router.asPath,
    scrollState,
  ]);

  const meta = t("card.meta.tour", "Tour");

  // The page only shows a stop that exists.
  if (!tourStop) return null;

  const image = tourStop?.heroImage?.id
    ? tourStop?.heroImage
    : tourStop?.location?.heroImage?.id
      ? tourStop?.location?.heroImage
      : null;

  return (
    <MainContent>
      <NextHeadSeo
        canonical={`${config.baseUrl}${
          i18n.language === "en" ? "/en" : ""
        }/tour/${getMultilangValue(tour?.slug)}/${tourStop?.number}`}
        title={`${tourStop?.number} - ${getMultilangValue(
          tourStop?.title
        )} - ${getMultilangValue(tour?.title)} - ${getSeoAppTitle(t)}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(tourStop?.metaDesc),
          getMultilangValue(tourStop?.teaser)
        )}
        og={{
          image: getSeoImage(tourStop?.heroImage),
        }}
      />
      <Grid
        layerStyle="lightGray"
        w="100%"
        templateRows="1fr auto"
        templateColumns="100%"
        minH={{
          base: "calc(100vh - 60px)",
          xl: "calc(100vh - 80px)",
        }}
      >
        <Box>
          <Box px="20px" pt="0.5em">
            <PageTitle
              title={getMultilangValue(tour?.title)}
              type="short"
              backlink
              url={`${config.baseUrl}${
                i18n.language === "en" ? "/en" : ""
              }/tour/${getMultilangValue(tour?.slug)}/0`}
            />

            <Box bg="#fff" borderRadius="lg" overflow="hidden">
              {image?.id ? (
                <ApiImage
                  id={image?.id}
                  alt={getMultilangValue(image.alt)}
                  meta={image?.meta}
                  forceAspectRatioPB={56.25}
                  status={image?.status}
                  sizes="(min-width: 45rem) 700px, 100vw"
                  cropPosition={image?.cropPosition}
                  objectFit="cover"
                  caption={
                    hasCredit(image?.credits) && (
                      <Text
                        textStyle="finePrint"
                        mt="0.5"
                        px={{
                          base: "20px",
                          md: "30px",
                          "2xl": "35px",
                        }}
                      >
                        {t("text.photo.credits", "©")}{" "}
                        <MultiLangValue json={image?.credits} />
                      </Text>
                    )
                  }
                  frame={({ picture, caption, drawn }) =>
                    drawn ? (
                      <Box>
                        <AspectRatio w="100%" ratio={16 / 9}>
                          <Box bg={color}>
                            <Box w="100%" h="100%">
                              {picture}
                            </Box>
                          </Box>
                        </AspectRatio>
                        {caption}
                      </Box>
                    ) : (
                      <NoHeroImage color={color} />
                    )
                  }
                />
              ) : (
                <NoHeroImage color={color} />
              )}

              <Box
                px={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
                pt={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
                pb={isMobile ? "20px" : "1em"}
                w="100%"
              >
                {meta && (
                  <Flex
                    textStyle="categoriesHighlight"
                    color={colorDark}
                    alignItems="flex-end"
                    width="66.66%"
                  >
                    {t("tour.tourStop.meta", "Tour stop {{number}}", {
                      number: tourStop?.number,
                    })}
                  </Flex>
                )}
                <Flex justifyContent="space-between">
                  <chakra.h1
                    textStyle="headline"
                    mb="0.3em !important"
                    css={{
                      "& a": {
                        _hover: {
                          color: "#333 !important",
                        },
                      },
                    }}
                    w="90%"
                  >
                    <MultiLangValue json={tourStop.title} />
                  </chakra.h1>
                </Flex>
              </Box>

              <Box
                px={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
                pb="1em"
              >
                {tourStop.teaser && (
                  <Box textStyle="larger" mb="1em" fontWeight="bold">
                    <SafeHtmlMultiLang json={tourStop.teaser} />
                  </Box>
                )}

                <SafeHtmlMultiLang json={tourStop.description} />
              </Box>

              {(tourStop?.images?.length ?? 0) > 0 && (
                <Box mt="0.5em">
                  <Images images={tourStop?.images} />
                </Box>
              )}

              <Box
                p={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
              >
                <Button onClick={onNavigationButtonClick} variant="ghost">
                  {t("tour.button.viewAllTourStops", "View all tour stops")}
                </Button>
              </Box>

              <Box
                p={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
              >
                <ShareIcons
                  title={getMultilangValue(tour.title)}
                  url={`${config.baseUrl}${
                    i18n.language === "en" ? "/en/tour" : "/tour"
                  }/${getMultilangValue(tour.slug)}/${tourStop?.number}`}
                />
              </Box>
            </Box>
          </Box>
          {tourStop?.location?.id && (
            <Box p="20px">
              <PageTitle
                title={t("event.title.location", "Location")}
                type="short"
              />

              <CardLocation
                key={`loc-${tourStop?.location.id}`}
                location={tourStop?.location}
              />
            </Box>
          )}
        </Box>
        <Footer noBackground />
      </Grid>
    </MainContent>
  );
};

export const ModuleTourStopGetStaticProps: GetStaticProps<
  StaticPageProps<TourStopPageProps>
> = async (context) => {
  const accessToken = previewAccessToken(context?.previewData);

  const data = await queryForBuild({
    query: tourQuery,
    variables: {
      slug: context?.params?.slug,
    },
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

  const stop = parseInt(
    context?.params?.stop
      ? Array.isArray(context?.params?.stop)
        ? context?.params?.stop[0]
        : context?.params?.stop
      : "-1",
    10
  );

  if (
    !data?.tour ||
    !(stop >= 0 && data?.tour && stop <= data?.tour?.tourStops?.length)
  )
    return {
      props: {},
      notFound: true,
      revalidate: 240,
    };

  return {
    props: {
      tour: data?.tour,
      tourStop: data?.tour?.tourStops?.[stop - 1] ?? null,
      frontendSettings: data?.frontendSettings,
    },
    revalidate: 300,
  };
};
