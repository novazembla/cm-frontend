import { useState, useEffect, useMemo, useRef } from "react";
import { gql, type TypedDocumentNode } from "@apollo/client";

import { SafeHtml } from "~/components/ui/SafeHtml";
import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { CardLocation } from "~/components/ui/CardLocation";
import { ApiImage } from "~/components/ui/ApiImage";

import { MainContent } from "~/components/app/MainContent";
import { Footer } from "~/components/app/Footer";
import { queryForBuild } from "~/services";
import type { MapHighlightType } from "~/services/MapHighlights";

import {
  useConfigContext,
  useMapContext,
  useSettingsContext,
  useLanguageSwitchPage,
} from "~/provider";
import {
  Box,
  SimpleGrid,
  Text,
  chakra,
  Grid,
  Link,
  Collapsible,
} from "@chakra-ui/react";
import type { GetStaticPaths, GetStaticProps } from "next";
import { previewAccessToken } from "~/utils/previewRead";
import type {
  EventDate,
  EventQueryData,
  SlugQueryVars,
  TermRef,
} from "~/types/api";
import { readSocialMedia } from "~/utils/apiJson";
import type { EventPageProps, StaticPageProps } from "~/types/props";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { useRouter } from "next/router";
import {
  isEmptyHtml,
  getLocationColors,
  getOwnPinColor,
  hasOwnPoint,
  getSeoAppTitle,
  getSeoImage,
  getMetaDescriptionContent,
} from "~/utils";
import NextHeadSeo from "next-head-seo";
import { PageTitle } from "~/components/ui/PageTitle";
import { settingsQueryPartial } from "~/graphql";
import { Images } from "~/components/ui/Images";
import { ShareIcons } from "../ui/ShareIcons";
import { AccessibilityInformation } from "./accessibilityInformation";
import { EventIcsExport, type UpcomingDate } from "./eventIcsExport";
import { getSafeHref } from "~/utils/safeHref";
import { isBlankHtml, looksLikeHtml, sanitizeHtml } from "~/utils/sanitizeHtml";
import { hasCredit } from "~/utils/hasCredit";
import { withUniqueKeys } from "~/utils/listKeys";
import { eventPageUrl } from "~/utils/ics";
import { eventAccessibilityTerms } from "~/utils/eventAccessibilityTerms";
import { formatAddress } from "~/utils/formatAddress";
import {
  berlinDayNumber,
  berlinHourMinute,
  formatBerlinDay,
  formatBerlinTime,
} from "~/utils/berlinDate";

const eventQuery: TypedDocumentNode<EventQueryData, SlugQueryVars> = gql`
  query ($slug: String!) {
    ${settingsQueryPartial}
    event(slug: $slug) {
      id
      title
      slug
      address
      fullAddress
      directions
      hasOwnPlace
      lat
      lng
      organiser
      socialMedia
      isFree
      ticketFee
      description
      metaDesc
      firstEventDate
      lastEventDate
      terms {
        id
        taxonomyId
        iconKey
        name
        slug
      }
      locations {
        id
        title
        slug
        description
        lat
        lng
        heroImage {
          id
          status
          meta
          alt
          credits
          cropPosition
        }
        address
        terms {
          id
          name
          slug
          taxonomyId
          iconKey
        }
        primaryTerms {
          id
          name
          slug
        }
      }
      dates {
        begin
        end
        date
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

const getTime = (
  date: { begin: string; end: string | null },
  locale: string,
  includeEnd: boolean
) => {
  try {
    const begin = new Date(date.begin);
    const end = new Date(date.end ?? 0);
    const beginAt = berlinHourMinute(begin);
    // an end that cannot be read is no reason to hide the begin
    const endAt = Number.isNaN(end.getTime()) ? null : berlinHourMinute(end);
    if (
      endAt &&
      beginAt.hour === endAt.hour &&
      beginAt.minute === endAt.minute &&
      beginAt.hour < 6
    ) {
      return "";
    }

    if (begin && !includeEnd) {
      return formatBerlinTime(begin, locale);
    } else if (begin && includeEnd) {
      if (end && begin < end) {
        return `${formatBerlinTime(begin, locale)} — ${formatBerlinTime(
          end,
          locale
        )}`;
      } else {
        return formatBerlinTime(begin, locale);
      }
    }
  } catch {
    // a date that cannot be read shows no time
  }

  return "";
};

// The dates still to come, as the page shows them: the day, and the time of day.
const getUpcomingDates = (
  dates: EventDate[] | null | undefined,
  locale: "de-DE" | "en-GB",
  today: number
): UpcomingDate[] =>
  (dates ?? []).flatMap((date) => {
    let day: number;
    try {
      day = berlinDayNumber(date?.date);
    } catch {
      // a date that is not valid stays out
      return [];
    }
    if (!(day >= today)) return [];
    return [
      {
        begin: date.begin,
        end: date.end ?? null,
        dateText: formatBerlinDay(date.date, locale),
        timeText: getTime(date, locale, true),
      },
    ];
  });

// One row per date; the space between the cells keeps the row's text readable as "<day> <time>".
const DateRows = ({ dates }: { dates: UpcomingDate[] }) => (
  <Box
    display="grid"
    gridTemplateColumns="auto auto"
    columnGap="30px"
    justifyContent="start"
    alignItems="baseline"
  >
    {withUniqueKeys(dates, (d) => `${d.begin}`).map(({ key, value: d }) => (
      <Box key={key} display="contents">
        <chakra.span>{d.dateText}</chakra.span>{" "}
        <chakra.span justifySelf="end" textAlign="end" whiteSpace="nowrap">
          {d.timeText}
        </chakra.span>
      </Box>
    ))}
  </Box>
);

export const ModuleComponentEvent = ({ event }: EventPageProps) => {
  const router = useRouter();
  const cultureMap = useMapContext();
  const settings = useSettingsContext();
  const config = useConfigContext();

  const { t, getMultilangValue, i18n, getMultilangHtml } = useAppTranslations();
  useLanguageSwitchPage("event", event?.slug);
  const { isMobile } = useIsBreakPoint();

  const [showDates, setShowDates] = useState(false);

  let dateInfo: string = t("event.missingData.eventDate", "TBD");
  let timeInfo = "";

  const today = berlinDayNumber(new Date());

  const pannedTo = useRef<string | null>(null);
  // On a direct load the map's data comes after the page: the pin's colour
  // found then.
  const [lateColor, setLateColor] = useState<{
    id: number;
    color: string;
  } | null>(null);

  const taxMapping = settings?.taxMapping ?? {};
  const taxonomies =
    event?.terms?.reduce<Record<string, TermRef[]>>((acc, term) => {
      if (settings?.terms?.[term.id]?.taxonomyId) {
        const tax = Object.keys(taxMapping).find(
          (key) => parseInt(String(taxMapping[key]), 10) === term.taxonomyId
        );

        if (!tax) return acc;

        if (!(tax in acc)) acc[tax] = [];

        acc[tax].push(term);
      }
      return acc;
    }, {}) ?? {};

  const accessibilityTerms = eventAccessibilityTerms(
    taxonomies.accessibility,
    event?.locations,
    settings?.taxMapping?.accessibility,
    !!event?.hasOwnPlace
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: the map shows its current view again on every route change
  useEffect(() => {
    if (cultureMap) cultureMap.showCurrentView();
  }, [router.asPath, cultureMap]);

  const ownPlace = !!event && !!settings && hasOwnPoint(event);
  const ownPinColor: string | null = ownPlace
    ? lateColor && lateColor.id === event.id
      ? lateColor.color
      : getOwnPinColor(cultureMap, event, event?.locations?.[0], settings)
    : null;

  const highlight: MapHighlightType | null = useMemo(() => {
    if (!event || !settings) return null;
    if (ownPinColor !== null) {
      return {
        id: event.id,
        lng: event.lng,
        lat: event.lat,
        title: event.title,
        slug: event.slug,
        color: ownPinColor,
        type: "event",
      };
    }
    if (
      event?.locations?.length &&
      event?.locations[0]?.lat &&
      event?.locations[0]?.lng
    ) {
      const { color } = getLocationColors(event?.locations[0], settings);
      return {
        id: event?.locations[0].id,
        lng: event?.locations[0].lng,
        lat: event?.locations[0].lat,
        title: event?.locations[0].title,
        slug: event?.locations[0].slug,
        color,
      };
    }
    return null;
  }, [event, settings, ownPinColor]);

  useEffect(() => {
    if (typeof window !== "undefined" && highlight && cultureMap) {
      cultureMap.setInitallyFitToBounds(false);
      cultureMap.setHighlights([highlight]);
      // a highlight that only changes its colour (the pin's colour arrives
      // after the map's data) keeps the map where it is
      const point = `${highlight.lng},${highlight.lat}`;
      if (pannedTo.current !== point)
        cultureMap.panTo(highlight.lng, highlight.lat, true);
      pannedTo.current = point;
    } else {
      pannedTo.current = null;
    }

    return () => {
      if (cultureMap) cultureMap.clearHighlights();
    };
  }, [highlight, cultureMap]);

  // on a direct load the map's data comes after the page: look the pin up
  // again then, and take the colour only when it differs
  useEffect(() => {
    if (!event || !settings || !hasOwnPoint(event)) return;
    let cancelled = false;
    const baseData = cultureMap?.baseData;
    if (typeof baseData?.then === "function") {
      void baseData.then(() => {
        if (cancelled) return;
        const color = getOwnPinColor(
          cultureMap,
          event,
          event?.locations?.[0],
          settings
        );
        setLateColor((current) =>
          current && current.id === event.id && current.color === color
            ? current
            : { id: event.id, color }
        );
      });
    }
    return () => {
      cancelled = true;
    };
  }, [event, settings, cultureMap]);

  const addressLines = formatAddress(event?.fullAddress);
  const hasOwnPlace = !!event?.hasOwnPlace;
  const rawDirections =
    hasOwnPlace && typeof event?.directions === "string"
      ? event.directions.trim()
      : "";
  // Directions are plain text (old events) or the small HTML of the editors; the HTML is cleaned before it is drawn.
  const directionsAreHtml = looksLikeHtml(rawDirections);
  const cleanDirections = directionsAreHtml ? sanitizeHtml(rawDirections) : "";
  const directions = directionsAreHtml
    ? isBlankHtml(cleanDirections)
      ? ""
      : cleanDirections
    : rawDirections;

  const locale = i18n.language === "de" ? "de-DE" : "en-GB";

  const upcomingDates = getUpcomingDates(event?.dates, locale, today);

  if ((event?.dates?.length ?? 0) > 0) {
    if ((event?.dates?.length ?? 0) > 1) {
      try {
        const begin = new Date(event.firstEventDate ?? 0);
        const end = new Date(event.lastEventDate ?? 0);

        if (new Date() < begin) {
          dateInfo = `${t(
            "event.label.dateFrom",
            "From"
          )} ${formatBerlinDay(begin, locale)}`;
        } else {
          dateInfo = `${t(
            "event.label.dateFromVon",
            "From"
          )} ${formatBerlinDay(begin, locale)} ${t(
            "event.label.dateUntil",
            "Until"
          ).toLowerCase()} ${formatBerlinDay(end, locale)}`;
        }
      } catch {
        // dates that cannot be read leave the text for a missing date
      }
    } else {
      try {
        dateInfo = formatBerlinDay(event?.dates[0].date, locale);

        timeInfo = getTime(event?.dates[0], locale, true);
      } catch {
        // a date that cannot be read leaves the text for a missing date
      }
    }
  }

  const links: string[] = [];
  const socialMedia = readSocialMedia(event?.socialMedia);
  if (socialMedia.website?.trim()) {
    links.push(socialMedia.website);
  }
  if (socialMedia.facebook?.trim()) {
    links.push(socialMedia.facebook);
  }
  if (socialMedia.instagram?.trim()) {
    links.push(socialMedia.instagram);
  }

  let admissionFee = t("event.info.adminssionFee.unknown", "Not specified");
  if (!event?.isFree) {
    const ticketFee = (event?.ticketFee ?? "").trim();
    if (ticketFee) {
      admissionFee = ticketFee;
    }
  } else {
    admissionFee = t("event.info.adminssionFee.freeEntrance", "Free entrance");
  }

  return (
    <MainContent>
      <NextHeadSeo
        canonical={`${config.baseUrl}${
          i18n.language === "en" ? "/en/event" : "/veranstaltung"
        }/${getMultilangValue(event?.slug)}`}
        title={`${getMultilangValue(event?.title)} - ${getSeoAppTitle(t)}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(event?.metaDesc),
          getMultilangValue(event?.description)
        )}
        og={{
          image: getSeoImage(event?.heroImage),
        }}
      />
      <Grid
        w="100%"
        templateRows="1fr auto"
        templateColumns="100%"
        minH={{
          base: "calc(100vh - 60px)",
          xl: "calc(100vh - 80px)",
        }}
      >
        <Box layerStyle="pageBg">
          <Box layerStyle="page">
            <PageTitle
              type="highNoTuck"
              title={t("event.detail.title", "Event")}
              backlink
              url={i18n.language === "en" ? "/en/events" : "/veranstaltungen"}
            />

            <Box color="cm.text">
              {event?.heroImage?.id && (
                <ApiImage
                  id={event.heroImage.id}
                  alt={getMultilangValue(event?.heroImage.alt)}
                  meta={event.heroImage.meta}
                  status={event.heroImage.status}
                  useImageAspectRatioPB
                  sizes="(min-width: 45rem) 700px, 100vw"
                  objectFit="cover"
                  caption={
                    hasCredit(event.heroImage.credits) && (
                      <Text textStyle="finePrint" mt="0.5">
                        {t("text.photo.credits", "©")}{" "}
                        <MultiLangValue json={event.heroImage.credits} />
                      </Text>
                    )
                  }
                  frame={({ picture, caption, drawn }) =>
                    drawn ? (
                      <Box w="100%" mb="3">
                        <Box bg="#333">{picture}</Box>
                        {caption}
                      </Box>
                    ) : null
                  }
                />
              )}

              <Box mb="2em">
                <chakra.h1 textStyle="headline" mb="3">
                  <MultiLangValue json={event.title} />
                </chakra.h1>
                <Box
                  textStyle="larger"
                  my="1em"
                  py="3"
                  borderColor="cm.accentDark"
                  borderTop="1px solid"
                  borderBottom="1px solid"
                >
                  <Box>{`${dateInfo} ${timeInfo}`}</Box>
                </Box>
                {event?.dates?.length === 1 && upcomingDates.length === 1 && (
                  <Box mb="1em">
                    <EventIcsExport event={event} dates={upcomingDates} />
                  </Box>
                )}
                {!isEmptyHtml(
                  getMultilangHtml(event?.description ?? "", true)
                ) && (
                  <SafeHtmlMultiLang
                    json={event.description}
                    addMissingTranslationInfo
                  />
                )}
              </Box>

              {links.length > 0 && (
                <Box className="item" mb="1em">
                  <Box
                    textStyle="categories"
                    mb="0.5em"
                    color="cm.accentDark"
                    textTransform="uppercase"
                  >
                    {links.length > 1
                      ? t("event.label.websites", "Websites")
                      : t("event.label.website", "Website")}
                  </Box>
                  <Box textStyle="card">
                    {links.map((link) => {
                      const href = getSafeHref(link);

                      return (
                        <Box key={link}>
                          {href ? (
                            <Link
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              href={href}
                              display="inline-block"
                              textDecoration="underline"
                              textDecorationColor="cm.accentLight"
                              maxW="100%"
                              overflow="hidden"
                              whiteSpace="nowrap"
                              textOverflow="ellipsis"
                            >
                              {link}
                            </Link>
                          ) : (
                            link
                          )}
                        </Box>
                      );
                    })}
                  </Box>
                </Box>
              )}

              <SimpleGrid columns={1} columnGap="0.5em" rowGap="1em">
                <Box className="item">
                  <Box
                    textStyle="categories"
                    mb="0.5em"
                    color="cm.accentDark"
                    textTransform="uppercase"
                  >
                    {t("event.label.eventAddmissionFee", "Addmission Fee")}
                  </Box>
                  <Box textStyle="card">{admissionFee}</Box>
                </Box>
                {(addressLines.length > 0 ||
                  !isEmptyHtml(event?.address ?? "") ||
                  directions !== "") && (
                  <Box className="item">
                    <Box
                      textStyle="categories"
                      mb="0.5em"
                      color="cm.accentDark"
                      textTransform="uppercase"
                    >
                      {t("event.label.eventLocation", "Event Location")}
                    </Box>
                    <Box textStyle="card">
                      {addressLines.length > 0
                        ? withUniqueKeys(addressLines).map(
                            ({ key, value: line }) => (
                              <Box key={key}>{line}</Box>
                            )
                          )
                        : !isEmptyHtml(event?.address ?? "") && (
                            <SafeHtml html={event?.address} />
                          )}
                      {directions !== "" && (
                        <Box mt="0.75em">
                          <Box
                            textStyle="categories"
                            mb="0.25em"
                            color="cm.accentDark"
                          >
                            {t("event.label.directions", "Directions")}
                          </Box>
                          {directionsAreHtml ? (
                            <SafeHtml
                              css={{ "& p + p": { marginTop: "0.5em" } }}
                              html={directions}
                            />
                          ) : (
                            <Box whiteSpace="pre-line">{directions}</Box>
                          )}
                        </Box>
                      )}
                    </Box>
                  </Box>
                )}
                {!isEmptyHtml(event?.organiser ?? "") && (
                  <Box className="item">
                    <Box
                      textStyle="categories"
                      mb="0.5em"
                      color="cm.accentDark"
                      textTransform="uppercase"
                    >
                      {t("event.label.eventOrganiser", "Event Organiser")}
                    </Box>
                    <Box textStyle="card">
                      <SafeHtml html={event?.organiser} />
                    </Box>
                  </Box>
                )}

                {taxonomies.eventType?.length > 0 && (
                  <Box className="item">
                    <Box
                      textStyle="categories"
                      mb="0.5em"
                      color="cm.accentDark"
                      textTransform="uppercase"
                    >
                      {t("event.label.category", "Category")}
                    </Box>
                    <Box textStyle="card">
                      {taxonomies.eventType
                        .map((term) => {
                          if (!term) return "";

                          return getMultilangValue(term?.name);
                        })
                        .join(", ")}
                    </Box>
                  </Box>
                )}

                {accessibilityTerms.length > 0 && (
                  <AccessibilityInformation terms={accessibilityTerms} />
                )}
              </SimpleGrid>

              {(event?.dates?.length ?? 0) > 1 && upcomingDates.length > 0 && (
                <>
                  <Box className="item" mt="1em">
                    <Box
                      textStyle="categories"
                      mb="0.5em"
                      color="cm.accentDark"
                      textTransform="uppercase"
                    >
                      {t("event.label.eventDatesMultiple", "Upcoming dates")}
                    </Box>

                    {upcomingDates.length > 10 ? (
                      <Box textStyle="card">
                        <Collapsible.Root
                          display="contents"
                          collapsedHeight={isMobile ? 100 : 130}
                          open={showDates}
                        >
                          <Collapsible.Content>
                            <DateRows dates={upcomingDates} />
                          </Collapsible.Content>
                        </Collapsible.Root>
                        <chakra.button
                          type="button"
                          aria-expanded={showDates}
                          onClick={() => setShowDates(!showDates)}
                          pt="1rem"
                          display="inline-block"
                          cursor="pointer"
                          textDecoration="underline"
                          textDecorationColor="cm.accentLight"
                        >
                          {showDates
                            ? t("button.showLess", "Show less")
                            : t("button.showMore", "Show all")}
                        </chakra.button>
                      </Box>
                    ) : (
                      <Box textStyle="card">
                        <DateRows dates={upcomingDates} />
                      </Box>
                    )}
                  </Box>
                  <Box mt="1em">
                    <EventIcsExport event={event} dates={upcomingDates} />
                  </Box>
                </>
              )}
              {(event?.images?.length ?? 0) > 0 && (
                <Box
                  mt="0.5em"
                  mx={{ base: "-20px", md: "-30px", "2xl": "-35px" }}
                >
                  <Images images={event?.images} />
                </Box>
              )}
              <Box
                pt={{
                  base: "20px",
                  md: "30px",
                  "2xl": "35px",
                }}
              >
                <ShareIcons
                  title={getMultilangValue(event.title)}
                  url={eventPageUrl(
                    config.baseUrl,
                    i18n.language === "en" ? "en" : "de",
                    getMultilangValue(event.slug)
                  )}
                />
              </Box>
            </Box>
          </Box>
        </Box>
        <Box layerStyle="lightGray">
          {event.locations && event.locations.length > 0 && (
            <Box p="20px">
              <PageTitle
                title={
                  hasOwnPlace
                    ? t(
                        "event.title.organisingInstitution",
                        "Organising institution"
                      )
                    : t("event.title.location", "Location")
                }
                type="short"
              />

              {event.locations.map((location) => (
                <CardLocation key={`loc-${location.id}`} location={location} />
              ))}
            </Box>
          )}

          <Footer noBackground />
        </Box>
      </Grid>
    </MainContent>
  );
};

export const ModuleEventGetStaticPaths: GetStaticPaths = () => ({
  paths: [],
  fallback: "blocking",
});

export const ModuleEventGetStaticProps: GetStaticProps<
  StaticPageProps<EventPageProps>
> = async (context) => {
  const accessToken = previewAccessToken(context?.previewData);

  const data = await queryForBuild({
    query: eventQuery,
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

  if (!data?.event)
    return {
      props: {},
      notFound: true,
      revalidate: 240,
    };

  return {
    props: {
      event: data?.event,
      frontendSettings: data?.frontendSettings,
    },
    revalidate: 3600,
  };
};
