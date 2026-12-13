import { useEffect } from "react";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { ApiImage } from "~/components/ui/ApiImage";
import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { MainContent } from "~/components/app/MainContent";
import { Footer } from "~/components/app/Footer";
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
import { useRouter } from "next/router";
import {
  getMetaDescriptionContent,
  getSeoAppTitle,
  getSeoImage,
} from "~/utils";
import { hasCredit } from "~/utils/hasCredit";
import NextHeadSeo from "next-head-seo";
import { createTourStops } from "./tourShared";
import type { TourPageProps } from "~/types/props";
import { PageTitle } from "~/components/ui/PageTitle";
import { ShareIcons } from "../ui/ShareIcons";

export const ModuleComponentTourIntroduction = ({ tour }: TourPageProps) => {
  const cultureMap = useMapContext();
  const router = useRouter();
  const { isMobile } = useIsBreakPoint();
  const config = useConfigContext();
  const settings = useSettingsContext();
  const { t, getMultilangValue, i18n } = useAppTranslations();
  useLanguageSwitchPage("tour", tour?.slug, 0);

  const color = "#333";
  const colorDark = config.colorDark;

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

  // biome-ignore lint/correctness/useExhaustiveDependencies: the map is reset on every route change, also when this tour component stays mounted
  useEffect(() => {
    if (cultureMap) {
      cultureMap.clearOnloadJobs();
      cultureMap.hideCurrentView();
    }

    // As next.js doesn't unmount/remount if only components route changes we
    // need to rely on router.asPath to trigger in between tour change actions
    return () => {
      if (cultureMap) cultureMap.clearTour();
    };
  }, [router.asPath, cultureMap]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ((tour?.tourStops?.length ?? 0) > 0 && settings && cultureMap) {
      if (tour?.path) {
        const stops = createTourStops(
          tour?.tourStops,
          getMultilangValue(tour?.slug),
          -1,
          settings
        );

        cultureMap.setTourPath(tour?.path);
        if (stops) cultureMap.setTourStops(stops);
      }
    }

    return () => {
      if (cultureMap) cultureMap.clearHighlights();
    };
  }, [
    tour?.tourStops,
    tour?.path,
    settings,
    cultureMap,
    getMultilangValue,
    tour?.slug,
  ]);

  const meta = t("card.meta.tour", "Tour");
  return (
    <MainContent>
      <NextHeadSeo
        canonical={`${config.baseUrl}${
          i18n.language === "en" ? "/en" : ""
        }/tour/${getMultilangValue(tour?.slug)}/0`}
        title={`${t("tour.introduction", "Introduction")} - ${getMultilangValue(
          tour?.title
        )} - ${getSeoAppTitle(t)}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(tour?.metaDesc),
          getMultilangValue(tour?.description)
        )}
        og={{
          image: getSeoImage(tour?.heroImage),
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
        <Box px="20px" pt="0.5em">
          <PageTitle
            title={getMultilangValue(tour?.title)}
            type="short"
            backlink
            url={`${config.baseUrl}${
              i18n.language === "en" ? "/en" : ""
            }/tour/${getMultilangValue(tour?.slug)}`}
          />

          <Box bg="#fff" borderRadius="lg" overflow="hidden">
            {tour?.heroImage?.id ? (
              <ApiImage
                id={tour?.heroImage.id}
                alt={getMultilangValue(tour?.heroImage?.alt)}
                meta={tour?.heroImage.meta}
                forceAspectRatioPB={56.25}
                status={tour?.heroImage.status}
                sizes="(min-width: 45rem) 700px, 100vw"
                cropPosition={tour?.heroImage?.cropPosition}
                objectFit="cover"
                caption={
                  hasCredit(tour?.heroImage?.credits) && (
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
                      <MultiLangValue json={tour?.heroImage?.credits} />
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
                  {t("tour.introduction", "Introduction")}
                </Flex>
              )}

              <Flex justifyContent="space-between" w="100%">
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
                  <MultiLangValue json={tour.title} />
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
              {tour.teaser && (
                <Box textStyle="larger" mb="1em" fontWeight="bold">
                  <SafeHtmlMultiLang json={tour.teaser} />
                </Box>
              )}

              <SafeHtmlMultiLang json={tour.description} />
            </Box>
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
                }/${getMultilangValue(tour.slug)}/0`}
              />
            </Box>
          </Box>
        </Box>
        <Footer noBackground />
      </Grid>
    </MainContent>
  );
};
