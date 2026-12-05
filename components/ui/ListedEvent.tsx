import { MultiLangValue } from "~/components/ui/MultiLangValue";
import type { ReactNode } from "react";
import NextLink from "next/link";
import { Box, chakra, LinkBox, LinkOverlay, Flex } from "@chakra-ui/react";

import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { SafeHtml } from "~/components/ui/SafeHtml";
import { SVG } from "~/components/ui/SVG";
import { useSettingsContext } from "~/provider";
import { formatAddress } from "~/utils/formatAddress";
import { withUniqueKeys } from "~/utils/listKeys";
import { formatBerlinDay, formatBerlinTime } from "~/utils/berlinDate";
import type { EventListItem, TermRef } from "~/types/api";
import type { ListedEventProps } from "~/types/props";

type CardContentProps = {
  dateInfo: ReactNode;
  timeInfo: ReactNode;
  event: EventListItem;
  terms: TermRef[] | undefined;
};

// The place of an event in a list: the full address when it has a part, else the free text, else the fallback.
const EventPlace = ({ event }: ListedEventProps) => {
  const { t } = useAppTranslations();
  const lines = formatAddress(event?.fullAddress);

  if (lines.length > 0) {
    return (
      <>
        {withUniqueKeys(lines).map(({ key, value: line }) => (
          <Box key={key}>{line}</Box>
        ))}
      </>
    );
  }
  if (event?.address) {
    return <SafeHtml html={event.address} />;
  }
  return <>{t("event.missingData.eventLocation", "TBD")}</>;
};

// An unreadable date gives an invalid Date, not an error; it throws here so the card falls back to its "to be determined" text.
const readDate = (value: string | number | Date | null): Date => {
  const date = new Date(value ?? 0);
  if (Number.isNaN(date.getTime())) throw new RangeError("unreadable date");
  return date;
};

export const ListedEvent = ({ event }: ListedEventProps) => {
  const { t, i18n } = useAppTranslations();
  const settings = useSettingsContext();
  const { isMobile } = useIsBreakPoint();

  let dateInfo: ReactNode = t("event.missingData.eventDate", "TBD");
  let timeInfo: ReactNode = "";

  const locale = i18n.language === "de" ? "de-DE" : "en-GB";

  if (event?.dates?.length) {
    if (event?.dates?.length > 1) {
      // Only the reading and formatting of the dates can throw; the markup is built from the plain values afterwards.
      let beginText: string | null = null;
      let endText = "";
      let notBegun = false;
      try {
        const begin = readDate(event.firstEventDate);
        const end = readDate(event.lastEventDate);
        beginText = formatBerlinDay(begin, locale);
        endText = formatBerlinDay(end, locale);
        notBegun = new Date() < begin;
      } catch (err) {
        beginText = null;
      }

      if (beginText !== null) {
        dateInfo = notBegun ? (
          <>
            {t("event.label.dateFrom", "From")} {beginText}
          </>
        ) : (
          <>
            {t("event.label.dateFromVon", "From")} {beginText}
            {isMobile ? (
              <chakra.span textTransform="lowercase">
                {" "}
                {t("event.label.dateUntil", "Until")}{" "}
              </chakra.span>
            ) : (
              <>
                <br />
                {t("event.label.dateUntil", "Until")}{" "}
              </>
            )}
            {endText}
          </>
        );
      }
    } else {
      try {
        dateInfo = formatBerlinDay(readDate(event.firstEventDate), locale);

        const begin = readDate(event?.dates[0].begin);
        timeInfo = `${formatBerlinTime(begin, locale)}${i18n.language === "de" ? " UHR" : ""}`;
      } catch (err) {
        // a date that cannot be read leaves the "to be determined" text, or no time of day
      }
    }
  }

  const eventTermIds =
    settings?.taxonomies?.eventType?.terms?.map((term) => term.id) ?? [];

  const terms = event?.terms?.filter((term) => eventTermIds.includes(term.id));

  return isMobile ? (
    <ContentMobile
      dateInfo={dateInfo}
      timeInfo={timeInfo}
      event={event}
      terms={terms}
    />
  ) : (
    <ContentTablet
      dateInfo={dateInfo}
      timeInfo={timeInfo}
      event={event}
      terms={terms}
    />
  );
};

function ContentTablet({ dateInfo, timeInfo, event, terms }: CardContentProps) {
  const { t, i18n, getMultilangValue } = useAppTranslations();

  return (
    <LinkBox
      as="article"
      data-id={event.id}
      mb="1em"
      pb="1em"
      borderBottom="1px solid"
      borderColor="cm.accentDark"
      _last={{
        border: "none",
      }}
    >
      <Flex mb="1em">
        <Box textStyle="card" w="33.33%">
          {dateInfo}
          <br />
          {timeInfo}
        </Box>
        <Box w="66.66%">
          <chakra.h2 className="headline" color="cm.text">
            <LinkOverlay
              textStyle="headline"
              asChild
              className="linkOverlay"
              textDecoration="none"
            >
              <NextLink
                href={`${i18n.language === "en" ? "/en" : ""}/${
                  i18n.language === "de" ? "veranstaltung" : "event"
                }/${getMultilangValue(event?.slug)}`}
              >
                <MultiLangValue json={event?.title} />
              </NextLink>
            </LinkOverlay>
          </chakra.h2>
        </Box>
      </Flex>
      <Flex
        textStyle="categories"
        mb="0.5em"
        color="cm.accentDark"
        textTransform="uppercase"
      >
        <Box w="33.33%">{t("event.label.category", "Category")}</Box>
        <Box w="66.66%">{t("event.label.eventLocation", "Event Location")}</Box>
      </Flex>
      <Flex textStyle="card">
        <Box w="33.33%" pr="3">
          {terms && terms.length > 0
            ? terms
                .map((t) => {
                  if (!t) return "";

                  return getMultilangValue(t?.name);
                })
                .join(", ")
            : null}
        </Box>
        <Flex w="66.66%">
          <Box w="calc(100% - 30px)">
            <EventPlace event={event} />
          </Box>
          <Box alignSelf="flex-end">
            <SVG type="arrow-right" width={40} height={22} />
          </Box>
        </Flex>
      </Flex>
    </LinkBox>
  );
}

function ContentMobile({ dateInfo, timeInfo, event, terms }: CardContentProps) {
  const { t, i18n, getMultilangValue } = useAppTranslations();

  return (
    <LinkBox
      as="article"
      data-id={event.id}
      mb="1em"
      pb="1em"
      borderBottom="1px solid"
      borderColor="cm.accentDark"
      _last={{
        border: "none",
      }}
    >
      <Box textStyle="card" pb="0.5em">
        {dateInfo} {timeInfo}
      </Box>
      <Box mb="1em">
        <chakra.h2 className="headline" color="cm.text">
          <LinkOverlay
            textStyle="headline"
            asChild
            className="linkOverlay"
            textDecoration="none"
          >
            <NextLink
              href={`${i18n.language === "en" ? "/en" : ""}/${
                i18n.language === "de" ? "veranstaltung" : "event"
              }/${getMultilangValue(event?.slug)}`}
            >
              <MultiLangValue json={event?.title} />
            </NextLink>
          </LinkOverlay>
        </chakra.h2>
      </Box>
      <Box
        textStyle="categories"
        mb="0.5em"
        color="cm.accentDark"
        textTransform="uppercase"
      >
        {t("event.label.category", "Category")}
      </Box>
      <Box mb="1em">
        {terms && terms.length > 0
          ? terms
              .map((t) => {
                if (!t) return "";

                return getMultilangValue(t?.name);
              })
              .join(", ")
          : null}
      </Box>
      <Flex
        textStyle="categories"
        mb="0.5em"
        color="cm.accentDark"
        textTransform="uppercase"
      >
        <Box w="66.66%">{t("event.label.eventLocation", "Event Location")}</Box>
      </Flex>
      <Flex>
        <Box w="calc(100% - 30px)">
          <EventPlace event={event} />
        </Box>
        <Box alignSelf="flex-end">
          <SVG type="arrow-right" width={30} height={17} />
        </Box>
      </Flex>
    </LinkBox>
  );
}
