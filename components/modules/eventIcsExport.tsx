import { useState } from "react";
import { Box, Checkbox, Dialog, Flex, Portal, Table, chakra } from "@chakra-ui/react";
import { HiOutlineCalendar, HiOutlineDownload, HiOutlineInformationCircle, HiX } from "react-icons/hi";

import { Button } from "~/components/ui/Button";
import { IconButton } from "~/components/ui/IconButton";
import { unstyledButtonProps } from "~/components/ui/unstyledButton";
import { useConfigContext } from "~/provider";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { buildIcs, downloadIcs, icsFileName, type IcsDate, type IcsEvent } from "~/utils/ics";

/** One date still to come, with the texts the page shows for it. */
export type UpcomingDate = {
  /** As the API sends it (ISO, UTC). */
  begin: string;
  end: string | null;
  dateText: string;
  timeText: string;
};

const cell = { px: "2", py: "2" } as const;

const labelOf = (date: UpcomingDate) => `${date.dateText} ${date.timeText}`.trim();

// The trigger button and the dialog in which a visitor picks dates and downloads them as one calendar file.
export const EventIcsExport = ({ event, dates }: { event: any; dates: UpcomingDate[] }) => {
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
      metaDesc: getMultilangValue(event?.metaDesc),
      description: getMultilangValue(event?.description),
      venues: (event?.locations ?? []).map((location: any) => ({
        title: getMultilangValue(location?.title),
        slug: getMultilangValue(location?.slug),
        address: location?.address ?? null,
      })),
    };
    const icsDates: IcsDate[] = selected.map((d) => ({ begin: d.begin, end: d.end }));
    const text = buildIcs(icsEvent, icsDates, {
      language,
      siteUrl: config.baseUrl || window.location.origin,
      now: new Date(),
    });
    downloadIcs(text, icsFileName(slug, icsDates));
  };

  const toggle = (index: number, value: boolean) =>
    setTicked((current) => dates.map((_, i) => (i === index ? value : !!current[i])));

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
          size="sm"
          bg="none"
          border="none"
          borderRadius="0"
          px="0"
          _hover={{ bg: "none", shadow: "none" }}
          _active={{ bg: "none", color: "cm.accentLight", shadow: "none" }}
          _focus={{ bg: "none", shadow: "none" }}
          // the keyboard focus stays visible, as on every other button
          _focusVisible={{ boxShadow: "outline" }}
          gap="2"
          alignItems="center"
          textStyle="card"
          textDecoration="underline"
          textDecorationColor="cm.accentLight"
        >
          <HiOutlineCalendar aria-hidden="true" size="1.25em" />
          {t("event.ics.button", "Export dates as iCal/ICS")}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>{t("event.ics.title", "Export dates to your calendar")}</Dialog.Title>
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
              <Box flex="1" minH="0" overflowY="auto" data-scroll="dates">
                <Table.Root>
                  <Table.Header position="sticky" top="0" bg="white" zIndex="1">
                    <Table.Row>
                      <Table.ColumnHeader {...cell} w="1%">
                        <Checkbox.Root
                          checked={all ? true : none ? false : "indeterminate"}
                          onCheckedChange={() => setTicked(dates.map(() => !all))}
                        >
                          <Checkbox.HiddenInput />
                          <Checkbox.Control asChild>
                            <chakra.span />
                          </Checkbox.Control>
                          <Checkbox.Label>
                            <chakra.span aria-hidden="true" ml="2">
                              {t("event.ics.selectAllLabel", "All")}
                            </chakra.span>
                            <chakra.span srOnly>{t("event.ics.selectAll", "Select all dates")}</chakra.span>
                          </Checkbox.Label>
                        </Checkbox.Root>
                      </Table.ColumnHeader>
                      <Table.ColumnHeader {...cell}>{t("event.ics.columnDate", "Date")}</Table.ColumnHeader>
                      <Table.ColumnHeader {...cell}>{t("event.ics.columnTime", "Time")}</Table.ColumnHeader>
                      <Table.ColumnHeader {...cell}>{t("event.ics.columnSingle", "Single")}</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {dates.map((d, i) => (
                      <Table.Row key={`${d.begin}-${i}`}>
                        <Table.Cell {...cell}>
                          <Checkbox.Root
                            checked={!!ticked[i]}
                            onCheckedChange={(e) => toggle(i, e.checked === true)}
                          >
                            <Checkbox.HiddenInput />
                            <Checkbox.Control asChild>
                              <chakra.span />
                            </Checkbox.Control>
                            <Checkbox.Label srOnly>
                              {t("event.ics.selectDate", { date: labelOf(d), defaultValue: "Select {{date}}" })}
                            </Checkbox.Label>
                          </Checkbox.Root>
                        </Table.Cell>
                        <Table.Cell {...cell}>{d.dateText}</Table.Cell>
                        <Table.Cell {...cell} whiteSpace="nowrap">
                          {d.timeText}
                        </Table.Cell>
                        <Table.Cell {...cell}>
                          <chakra.button
                            type="button"
                            {...unstyledButtonProps}
                            _hover={{ bg: "none", color: "inherit" }}
                            display="inline-flex"
                            alignItems="center"
                            textDecoration="none"
                            whiteSpace="nowrap"
                            cursor="pointer"
                            aria-label={t("event.ics.downloadOne", {
                              date: labelOf(d),
                              defaultValue: "Download {{date}} as .ics",
                            })}
                            onClick={() => exportDates([d])}
                          >
                            <HiOutlineDownload aria-hidden="true" size="1.25em" />
                          </chakra.button>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Root>
              </Box>
              <Flex gap="2" alignItems="flex-start" textStyle="card">
                <HiOutlineInformationCircle aria-hidden="true" size="1.25em" style={{ flexShrink: 0, marginTop: "0.1em" }} />
                <Box>
                  {t("event.ics.hint", "Open the downloaded file to add the dates to your calendar.")}
                  {tickedCount >= 2 &&
                    ` ${t(
                      "event.ics.outlookNote",
                      "Outlook puts several dates into a separate calendar. To add a single date, use the download icon."
                    )}`}
                </Box>
              </Flex>
            </Dialog.Body>
            <Dialog.Footer>
              <Button
                variant="ghost"
                disabled={tickedCount === 0}
                onClick={() => exportDates(dates.filter((_, i) => ticked[i]))}
              >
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
