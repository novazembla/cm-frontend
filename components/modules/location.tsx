import { gql, type TypedDocumentNode } from "@apollo/client";
import { Fragment, useEffect, useMemo } from "react";

import { ApiImage } from "~/components/ui/ApiImage";
import { NoHeroImage } from "~/components/ui/NoHeroImage";
import { CardEvent } from "~/components/ui/CardEvent";
import { Images } from "~/components/ui/Images";
import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { PageTitle } from "~/components/ui/PageTitle";

import {
  AspectRatio,
  Box,
  chakra,
  Flex,
  Grid,
  SimpleGrid,
  Text,
} from "@chakra-ui/react";
import { Footer } from "~/components/app/Footer";
import {
  useConfigContext,
  useMapContext,
  useSettingsContext,
  useLanguageSwitchPage,
} from "~/provider";
import { queryForBuild } from "~/services";
import type { MapHighlightType } from "~/services/MapHighlights";

import NextHeadSeo from "next-head-seo";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import {
  getLocationColors,
  getMetaDescriptionContent,
  getSeoAppTitle,
  getSafeHref,
  getSeoImage,
  isEmptyHtml,
} from "~/utils";
import { hasCredit } from "~/utils/hasCredit";
import { withUniqueKeys } from "~/utils/listKeys";

import type { GetStaticPaths, GetStaticProps } from "next";
import { previewAccessToken } from "~/utils/previewRead";
import type { LocationQueryData, SlugQueryVars, TermRef } from "~/types/api";
import { readSocialMedia } from "~/utils/apiJson";
import type { LocationPageProps, StaticPageProps } from "~/types/props";
import { useRouter } from "next/router";
import { MainContent } from "~/components/app/MainContent";
import { settingsQueryPartial } from "~/graphql";
import { ShareIcons } from "../ui/ShareIcons";
import { AccessibilityInformation } from "./accessibilityInformation";

const locationQuery: TypedDocumentNode<LocationQueryData, SlugQueryVars> = gql`
  query ($slug: String!) {
    ${settingsQueryPartial}
    location(slug: $slug) {
      id
      title
      slug
      description
      metaDesc
      offers
      accessibilityInformation
      address
      contactInfo
      socialMedia
      lat
      lng
      agency
      primaryTerms {
        id
        name
        slug
      }
      terms {
        id
        name
        slug
        iconKey
        taxonomyId
      }
      events {
        id
        slug
        title
        description
        hasOwnPlace
        heroImage {
          id
          status
          meta
          credits
          alt
          cropPosition
        }
        firstEventDate
        lastEventDate
        dates {
          begin
          end
          date
        }
      }
      images {
        id
        status
        meta
        alt
        credits
      }
      heroImage {
        id
        status
        meta
        alt
        credits
        cropPosition
      }
    }
  }
`;

export const ModuleComponentLocation = ({ location }: LocationPageProps) => {
  const router = useRouter();
  const cultureMap = useMapContext();
  const { isMobile, isTablet, isTabletWide, isDesktopAndUp } =
    useIsBreakPoint();
  const config = useConfigContext();
  const settings = useSettingsContext();
  const { t, getMultilangValue, getMultilangHtml, i18n } = useAppTranslations();
  useLanguageSwitchPage("location", location?.slug);

  const { color, colorDark } =
    location && settings
      ? getLocationColors(location, settings)
      : { color: config.colorDark, colorDark: config.colorDark };

  let meta = "";
  if (location && settings) {
    if ((location?.primaryTerms?.length ?? 0) > 0) {
      meta = getMultilangValue(location?.primaryTerms[0]?.name);
    } else if ((location?.terms?.length ?? 0) > 0) {
      meta = getMultilangValue(location?.terms[0]?.name);
    } else {
      meta = t("card.meta.location", "Location");
    }
  }

  const highlight: MapHighlightType | null = useMemo(
    () =>
      location && settings && location.lat != null && location.lng != null
        ? {
            id: location.id,
            lng: location?.lng,
            lat: location?.lat,
            title: location?.title,
            slug: location?.slug,
            color: getLocationColors(location, settings).color,
          }
        : null,
    [location, settings]
  );

  // As next.js doesn't unmount/remount if only components route changes we
  // need to rely on router.asPath to trigger location change actions
  // biome-ignore lint/correctness/useExhaustiveDependencies: the map shows its current view and the highlight again on every route change
  useEffect(() => {
    if (cultureMap) cultureMap.showCurrentView();
  }, [router.asPath, cultureMap]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the highlight is set again on every route change, also when the location stays the same
  useEffect(() => {
    if (typeof window !== "undefined" && highlight && cultureMap) {
      cultureMap.setInitallyFitToBounds(false);
      cultureMap.setHighlights([highlight]);
      cultureMap.panTo(highlight.lng, highlight.lat, true);
    }

    return () => {
      if (cultureMap) {
        cultureMap.clearHighlights();
      }
    };
  }, [highlight, cultureMap, router.asPath]);

  const taxMapping = settings?.taxMapping ?? {};
  const taxonomies =
    location?.terms?.reduce<Record<string, TermRef[]>>((acc, term) => {
      // The event place term belongs to events, not to a location's own terms.
      if (
        settings?.terms?.[term.id]?.taxonomyId &&
        Number(term.id) !== Number(settings?.eventPlaceTermId)
      ) {
        const tax = Object.keys(taxMapping).find(
          (key) => parseInt(String(taxMapping[key]), 10) === term.taxonomyId
        );

        if (!tax) return acc;

        if (!(tax in acc)) acc[tax] = [];

        acc[tax].push(term);
      }
      return acc;
    }, {}) ?? {};

  const addressData = location?.address;
  const addressLines: string[] = [
    addressData?.co,
    addressData?.street1
      ? `${addressData.street1} ${addressData.houseNumber ?? ""} `
      : "",
    addressData?.street2,
    `${addressData?.postCode ?? ""} ${addressData?.city ?? ""}`,
  ].filter((line): line is string => !!line);
  const hasAddress = addressLines.some((line) => line.trim().length > 0);

  const contactData = location?.contactInfo;
  const contactTexts: string[] = [
    contactData?.phone1,
    contactData?.phone2,
  ].filter((value): value is string => !!value);
  const contactMails: string[] = [
    contactData?.email1,
    contactData?.email2,
  ].filter((value): value is string => !!value);
  const hasContact = contactTexts.length > 0 || contactMails.length > 0;

  const socialMedia = readSocialMedia(location?.socialMedia);
  const linkValues: string[] = [
    socialMedia.website,
    socialMedia.facebook,
    socialMedia.instagram,
    socialMedia.bluesky,
    socialMedia.youtube,
  ].filter((value): value is string => !!value);
  const hasLinks = linkValues.some(
    (value) => typeof value === "string" && value.trim().length > 0
  );

  // Calendar days, not 24-hour steps: a clock change must not move the limit
  const lookAheadLimit = new Date();
  lookAheadLimit.setHours(0, 0, 0, 0);
  lookAheadLimit.setDate(lookAheadLimit.getDate() + config.eventLookAheadDays);

  return (
    <MainContent>
      <NextHeadSeo
        canonical={`${config.baseUrl}${
          i18n.language === "en" ? "/en/location" : "/ort"
        }/${getMultilangValue(location?.slug)}`}
        title={`${getMultilangValue(location?.title)} - ${getSeoAppTitle(t)}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(location?.metaDesc),
          getMultilangValue(location?.description)
        )}
        og={{
          image: getSeoImage(location?.heroImage),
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
            backlink
            url={i18n.language === "en" ? "/en/map" : "/karte"}
            title={t("location.detail.title", "Location")}
            type="short"
          />

          <Box bg="#fff" borderRadius="lg" overflow="hidden">
            {location?.heroImage?.id ? (
              <ApiImage
                id={location?.heroImage.id}
                alt={getMultilangValue(location?.heroImage.alt)}
                meta={location?.heroImage.meta}
                forceAspectRatioPB={56.25}
                status={location?.heroImage.status}
                sizes="(min-width: 45rem) 700px, 100vw"
                cropPosition={location?.heroImage?.cropPosition}
                objectFit="cover"
                caption={
                  hasCredit(location?.heroImage?.credits) && (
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
                      <MultiLangValue json={location?.heroImage?.credits} />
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
                >
                  {meta}
                </Flex>
              )}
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
              >
                <MultiLangValue json={location.title} />
              </chakra.h1>
            </Box>

            {(hasAddress || hasContact || hasLinks) && (
              <Box
                px={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
                pb="1em"
              >
                {hasAddress && (
                  <Box pb="1em">
                    {withUniqueKeys(addressLines).map(
                      ({ key, value: line }) => (
                        <Fragment key={key}>
                          {line}
                          <br />
                        </Fragment>
                      )
                    )}
                  </Box>
                )}
                {hasContact && (
                  <Box pb="1em">
                    {withUniqueKeys(contactTexts).map(({ key, value }) => (
                      <Fragment key={`phone-${key}`}>
                        {value}
                        <br />
                      </Fragment>
                    ))}
                    {withUniqueKeys(contactMails).map(({ key, value }) => (
                      <Fragment key={`mail-${key}`}>
                        <a href={`mailto:${value}`}>{value}</a>
                        <br />
                      </Fragment>
                    ))}
                  </Box>
                )}
                {hasLinks && (
                  <Box pb="1em">
                    {withUniqueKeys(linkValues).map(({ key, value }) => {
                      const href = getSafeHref(value);

                      return (
                        <Fragment key={key}>
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="with-ellipsis"
                            >
                              {value}
                            </a>
                          ) : (
                            value
                          )}
                          <br />
                        </Fragment>
                      );
                    })}
                  </Box>
                )}
              </Box>
            )}

            {!isEmptyHtml(getMultilangHtml(location.description, true)) && (
              <Box
                px={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
                pb="2em"
              >
                <SafeHtmlMultiLang
                  json={location.description}
                  addMissingTranslationInfo
                />
              </Box>
            )}

            {!isEmptyHtml(getMultilangHtml(location.offers, true)) && (
              <Box
                className="item"
                px={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
                pb="1em"
              >
                <Box
                  textStyle="categories"
                  mb="0.5em"
                  color="cm.accentDark"
                  textTransform="uppercase"
                >
                  {t("location.title.offers", "Offering the following")}:
                </Box>
                <Box textStyle="card">
                  <SafeHtmlMultiLang
                    json={location.offers}
                    addMissingTranslationInfo
                  />
                </Box>
              </Box>
            )}

            <SimpleGrid
              columns={isTablet || isTabletWide || isDesktopAndUp ? 2 : 1}
              columnGap="0.5em"
              rowGap="1em"
              px={{
                base: "20px",
                md: "30px",
                "2xl": "35px",
              }}
              pb={{
                base: "20px",
                md: "30px",
                "2xl": "35px",
              }}
            >
              {(taxonomies.typeOfInstitution?.length ?? 0) > 0 && (
                <Box className="item">
                  <Box
                    textStyle="categories"
                    mb="0.5em"
                    color="cm.accentDark"
                    textTransform="uppercase"
                  >
                    {t(
                      "taxonomy.label.typeOfInstitution",
                      "Type of Institution"
                    )}
                  </Box>
                  <Box textStyle="card">
                    {taxonomies.typeOfInstitution
                      .map((term) => {
                        if (!term) return "";

                        return getMultilangValue(term?.name);
                      })
                      .join(", ")}
                  </Box>
                </Box>
              )}
              {(taxonomies.targetAudience?.length ?? 0) > 0 && (
                <Box className="item">
                  <Box
                    textStyle="categories"
                    mb="0.5em"
                    color="cm.accentDark"
                    textTransform="uppercase"
                  >
                    {t("taxonomy.label.targetAudience", "Target Audience")}
                  </Box>
                  <Box textStyle="card">
                    {taxonomies.targetAudience
                      .map((term) => {
                        if (!term) return "";

                        return getMultilangValue(term?.name);
                      })
                      .join(", ")}
                  </Box>
                </Box>
              )}
              {(taxonomies.typeOfOrganisation?.length ?? 0) > 0 && (
                <Box className="item">
                  <Box
                    textStyle="categories"
                    mb="0.5em"
                    color="cm.accentDark"
                    textTransform="uppercase"
                  >
                    {t(
                      "taxonomy.label.typeOfOrganisation",
                      "Type of Organisation"
                    )}
                  </Box>
                  <Box textStyle="card">
                    {taxonomies.typeOfOrganisation
                      .map((term) => {
                        if (!term) return "";

                        return getMultilangValue(term?.name);
                      })
                      .join(", ")}
                  </Box>
                </Box>
              )}

              {!isEmptyHtml(location.agency) && (
                <Box className="item">
                  <Box
                    textStyle="categories"
                    mb="0.5em"
                    color="cm.accentDark"
                    textTransform="uppercase"
                  >
                    {t("location.label.agency", "Agency")}
                  </Box>
                  <Box textStyle="card">{location.agency}</Box>
                </Box>
              )}

              {(taxonomies.accessibility?.length ?? 0) > 0 && (
                <AccessibilityInformation
                  terms={taxonomies.accessibility}
                  accessibilityInformation={location?.accessibilityInformation}
                />
              )}
            </SimpleGrid>

            {(location?.images?.length ?? 0) > 0 && (
              <Box mt="0.5em">
                <Images images={location?.images} />
              </Box>
            )}
            <Box
              p={{
                base: "20px",
                md: "30px",
                "2xl": "35px",
              }}
            >
              <ShareIcons
                title={getMultilangValue(location.title)}
                url={`${config.baseUrl}${
                  i18n.language === "en" ? "/en/location" : "/ort"
                }/${getMultilangValue(location.slug)}/`}
              />
            </Box>
          </Box>

          {location.events && location.events.length > 0 && (
            <Box mt="2em">
              <PageTitle
                title={t(
                  "location.title.eventsHeldAt",
                  "Events held at the location"
                )}
                type="short"
              />
              {location.events
                .filter((e) => {
                  const begin = new Date(e.firstEventDate ?? 0);
                  const end = new Date(e.lastEventDate ?? 0);

                  return end >= new Date() && begin <= lookAheadLimit;
                })
                .sort((a, b) => {
                  const aBegin = new Date(a.firstEventDate ?? 0);
                  const bBegin = new Date(b.firstEventDate ?? 0);

                  if (aBegin < bBegin) return -1;
                  if (aBegin > bBegin) return 1;
                  return 0;
                })
                .map((event) => (
                  <Box
                    key={event.id}
                    mt="4"
                    _first={{
                      mt: 3,
                    }}
                  >
                    <CardEvent event={event} />
                  </Box>
                ))}
            </Box>
          )}
        </Box>
        <Footer noBackground />
      </Grid>
    </MainContent>
  );
};

export const ModuleLocationGetStaticPaths: GetStaticPaths = () => ({
  paths: [],
  fallback: "blocking",
});

export const ModuleLocationGetStaticProps: GetStaticProps<
  StaticPageProps<LocationPageProps>
> = async (context) => {
  const accessToken = previewAccessToken(context?.previewData);

  const data = await queryForBuild({
    query: locationQuery,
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

  if (!data?.location)
    return {
      props: {},
      notFound: true,
      revalidate: 240,
    };

  return {
    props: {
      location: data?.location,
      frontendSettings: data?.frontendSettings,
    },
    revalidate: 3600,
  };
};
