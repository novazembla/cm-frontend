import { useState } from "react";
import { withUniqueKeys } from "~/utils/listKeys";
import {
  Box,
  Checkbox,
  Dialog,
  Flex,
  Portal,
  Table,
  chakra,
} from "@chakra-ui/react";
import {
  HiOutlineCalendar,
  HiOutlineDownload,
  HiOutlineInformationCircle,
  HiX,
} from "react-icons/hi";

import { Button } from "~/components/ui/Button";
import { IconButton } from "~/components/ui/IconButton";
import { unstyledButtonProps } from "~/components/ui/unstyledButton";
import { useConfigContext } from "~/provider";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { siteOrigin } from "~/utils/absoluteUrl";
import type { EventDetail } from "~/types/api";
import {
  buildIcs,
  downloadIcs,
  icsFileName,
  type IcsDate,
  type IcsEvent,
} from "~/utils/ics";

/** One date still to come, with the texts the page shows for it. */
export type UpcomingDate = {
  /** As the API sends it (ISO, UTC). */
  begin: string;
  end: string | null;
  dateText: string;
  timeText: string;
};

const cell = { px: "2", py: "2" } as const;
// the dates need no line between them; the header keeps its line
const bodyCell = { ...cell, borderBottom: "none" } as const;
// a collapsed table keeps the header's border with the rows when the header sticks, so the line is a shadow of the header cells
// the headings look like the page's "Upcoming dates" label: small capitals, dark red
const headCell = {
  ...cell,
  borderBottom: "none",
  boxShadow: "inset 0 -1px 0 {colors.gray.600}",
  textStyle: "categories",
  fontWeight: "normal",
  color: "cm.accentDark",
} as const;

const labelOf = (date: UpcomingDate) =>
  `${date.dateText} ${date.timeText}`.trim();

// The trigger button and the dialog in which a visitor picks dates and downloads them as one calendar file.
export const EventIcsExport = ({
  event,
  dates,
}: {
  event: EventDetail;
  dates: UpcomingDate[];
}) => {
  const { t, i18n, getMultilangValue } = useAppTranslations();
  const config = useConfigContext();

  const [open, setOpen] = useState(false);
  const [ticked, setTicked] = useState<boolean[]>([]);

  const language: "de" | "en" = i18n.language === "en" ? "en" : "de";
  const tickedCount = dates.filter((_, i) => ticked[i]).length;
  const all = dates.length > 0 && tickedCount === dates.length;
  const none = tickedCount === 0;

  const exportDates = (selected: UpcomingDate[]) => {
    const slug = getMultilangValue(event?.slug);
    const icsEvent: IcsEvent = {
      id: event?.id ?? "",
      title: getMultilangValue(event?.title),
      slug,
      address: event?.address ?? "",
      fullAddress: event?.fullAddress ?? null,
      metaDesc: getMultilangValue(event?.metaDesc),
      description: getMultilangValue(event?.description),
      venues: (event?.locations ?? []).map((location) => ({
        title: getMultilangValue(location?.title),
        slug: getMultilangValue(location?.slug),
        address: location?.address ?? null,
      })),
    };
    const icsDates: IcsDate[] = selected.map((d) => ({
      begin: d.begin,
      end: d.end,
    }));
    const text = buildIcs(icsEvent, icsDates, {
      language,
      siteUrl: siteOrigin(config.baseUrl),
      now: new Date(),
    });
    downloadIcs(text, icsFileName(slug, icsDates));
  };

  const toggle = (index: number, value: boolean) =>
    setTicked((current) =>
      dates.map((_, i) => (i === index ? value : !!current[i]))
    );

  return (
    <Dialog.Root
      lazyMount
      unmountOnExit
      open={open}
      onOpenChange={(e) => {
        setOpen(e.open);
        if (e.open) setTicked(dates.map(() => true));
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="ghost"
          bg="none"
          border="none"
          borderRadius="0"
          px="0"
          h="auto"
          minH="0"
          // it reads like the page's other links: body text, dark font, red underline
          color="cm.text"
          fontSize="inherit"
          lineHeight="inherit"
          fontWeight="normal"
          textDecoration="underline"
          textDecorationColor="cm.accentLight"
          textUnderlineOffset="0.2em"
          textDecorationThickness="0.5px"
          _hover={{
            bg: "none",
            shadow: "none",
            color: "cm.accentDark",
            textDecorationColor: "cm.accentDark",
          }}
          _active={{
            bg: "none",
            shadow: "none",
            color: "cm.accentDark",
            textDecorationColor: "cm.accentDark",
          }}
          _focus={{ bg: "none", shadow: "none" }}
          // the keyboard focus stays visible, as on every other button
          _focusVisible={{ boxShadow: "outline" }}
          gap="2"
          alignItems="center"
        >
          <HiOutlineCalendar aria-hidden="true" size="1em" />
          {t("event.ics.button", "Export date(s) as iCal/ICS")}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>
                {t("event.ics.title", "Export date(s) to your calendar")}
              </Dialog.Title>
              <Dialog.CloseTrigger asChild>
                <IconButton
                  variant="ghost"
                  w="8"
                  aria-label={t("event.ics.closeDialog", "Close dialog")}
                  icon={<HiX />}
                />
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <Dialog.Body>
              {/* a row that gets the keyboard focus scrolls into view below the sticky header, not under it */}
              <Box
                flex="1"
                minH="0"
                overflowY="auto"
                scrollPaddingTop="40px"
                data-scroll="dates"
              >
                <Table.Root>
                  {/* the same fixed gradient as the dialog, so the sticky header covers the rows without a seam */}
                  <Table.Header
                    position="sticky"
                    top="0"
                    layerStyle="pageBg"
                    zIndex="1"
                  >
                    <Table.Row>
                      <Table.ColumnHeader {...headCell} w="1%" color="cm.text">
                        <Checkbox.Root
                          checked={all ? true : none ? false : "indeterminate"}
                          onCheckedChange={() =>
                            setTicked(dates.map(() => !all))
                          }
                        >
                          <Checkbox.HiddenInput />
                          <Checkbox.Control asChild>
                            <chakra.span />
                          </Checkbox.Control>
                          <Checkbox.Label
                            fontSize="inherit"
                            lineHeight="inherit"
                          >
                            <chakra.span aria-hidden="true">
                              {t("event.ics.selectAllLabel", "All")}
                            </chakra.span>
                            <chakra.span srOnly>
                              {t("event.ics.selectAll", "Select all dates")}
                            </chakra.span>
                          </Checkbox.Label>
                        </Checkbox.Root>
                      </Table.ColumnHeader>
                      <Table.ColumnHeader {...headCell}>
                        {t("event.ics.columnDate", "Date")}
                      </Table.ColumnHeader>
                      <Table.ColumnHeader {...headCell}>
                        {t("event.ics.columnTime", "Time")}
                      </Table.ColumnHeader>
                      <Table.ColumnHeader {...headCell} textAlign="center">
                        {t("event.ics.columnSingle", "iCal")}
                      </Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {withUniqueKeys(dates, (d) => `${d.begin}`).map(
                      ({ key, value: d }, i) => (
                        <Table.Row key={key}>
                          <Table.Cell {...bodyCell}>
                            <Checkbox.Root
                              checked={!!ticked[i]}
                              onCheckedChange={(e) =>
                                toggle(i, e.checked === true)
                              }
                            >
                              <Checkbox.HiddenInput />
                              <Checkbox.Control asChild>
                                <chakra.span />
                              </Checkbox.Control>
                              <Checkbox.Label srOnly>
                                {t("event.ics.selectDate", {
                                  date: labelOf(d),
                                  defaultValue: "Select {{date}}",
                                })}
                              </Checkbox.Label>
                            </Checkbox.Root>
                          </Table.Cell>
                          <Table.Cell {...bodyCell}>{d.dateText}</Table.Cell>
                          <Table.Cell {...bodyCell} whiteSpace="nowrap">
                            {d.timeText}
                          </Table.Cell>
                          <Table.Cell {...bodyCell} textAlign="center">
                            <chakra.button
                              type="button"
                              {...unstyledButtonProps}
                              _hover={{ bg: "none", color: "inherit" }}
                              display="inline-flex"
                              alignItems="center"
                              textDecoration="none"
                              whiteSpace="nowrap"
                              cursor="pointer"
                              // the keyboard focus looks like that of the other controls
                              _focusVisible={{
                                boxShadow: "outline",
                                outline: "none",
                              }}
                              aria-label={t("event.ics.downloadOne", {
                                date: labelOf(d),
                                defaultValue: "Download {{date}} as .ics",
                              })}
                              onClick={() => exportDates([d])}
                            >
                              <HiOutlineDownload
                                aria-hidden="true"
                                size="1.25em"
                              />
                            </chakra.button>
                          </Table.Cell>
                        </Table.Row>
                      )
                    )}
                  </Table.Body>
                </Table.Root>
              </Box>
              <Flex
                gap="2"
                alignItems="flex-start"
                fontSize={{ base: "14px", md: "16px" }}
                lineHeight={{ base: "18px", md: "21px" }}
                color="gray.600"
                // the same line as under the table's headings
                borderTop="1px solid"
                borderColor="gray.600"
                pt="3"
              >
                <HiOutlineInformationCircle
                  aria-hidden="true"
                  size="1.25em"
                  style={{ flexShrink: 0 }}
                />
                <Box>
                  {t(
                    "event.ics.hint",
                    "Opening the downloaded file adds the date(s) to the calendar."
                  )}
                  {/* shown for every event with two or more dates, so the dialog keeps its height while dates are ticked */}
                  {dates.length >= 2 &&
                    ` ${t(
                      "event.ics.outlookNote",
                      "Outlook puts several dates into a separate calendar. Single dates can be exported with the download icon."
                    )}`}
                </Box>
              </Flex>
            </Dialog.Body>
            <Dialog.Footer>
              <Button
                variant="ghost"
                disabled={tickedCount === 0}
                onClick={() => exportDates(dates.filter((_, i) => ticked[i]))}
                gap="2"
              >
                <HiOutlineDownload aria-hidden="true" size="1.25em" />
                {t("event.ics.export", {
                  count: tickedCount,
                  defaultValue_one: "Export {{count}} date",
                  defaultValue_other: "Export {{count}} dates",
                })}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
