import {
  Box,
  chakra,
  Flex,
  Table,
} from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { IconButton } from "~/components/ui/IconButton";
import { useCalendar } from '@h6s/calendar/dist/index.js';
import { useTranslation } from "next-i18next";
import { ChevronLeftIcon, ChevronRightIcon } from "~/components/ui/SVG";
import { unstyledButtonProps } from "~/components/ui/unstyledButton";

export const Calendar = ({
  defaultDate,
  onDateSelect,
}: {
  defaultDate: Date | null;
  onDateSelect: (date: Date) => void;
}) => {
  const { i18n, t } = useTranslation();
  const today = new Date(new Date().setHours(0, 0, 0, 0));

  const nonNullDefaultDate = defaultDate ? defaultDate : new Date();

  const { headers, body, cursorDate, navigation } = useCalendar({
    defaultWeekStart: 1,
    defaultDate: nonNullDefaultDate,
  });

  return (
    <>
      <Flex
        w="100%"
        justifyContent="space-between"
        maxW="300px"
        mx="auto"
        alignItems="center"
        mb=""
      >
        <IconButton
          aria-label={t("event.calendar.previousMonth", "Previous month")}
          className="tabbedFocus"
          icon={<ChevronLeftIcon />}
          onClick={navigation.toPrev}
          {...unstyledButtonProps}
          color="cm.accentLight"
          fontSize="2xl"
          _hover={{
            bg: "transparent",
            color: "cm.accentDark",
          }}
          _active={{
            color: "cm.accentDark",
          }}
        />
        <Box textStyle="navigation">
          {cursorDate.toLocaleDateString(i18n?.language ?? "de", {
            month: "long",
            year: "numeric",
          })}
        </Box>
        <IconButton
          {...unstyledButtonProps}
          aria-label={t("event.calendar.nextMonth", "Next month")}
          className="tabbedFocus"
          icon={<ChevronRightIcon />}
          onClick={navigation.toNext}
          color="cm.accentLight"
          fontSize="2xl"
          _hover={{
            bg: "transparent",
            color: "cm.accentDark",
          }}
          _active={{
            color: "cm.accentDark",
          }}
        />
      </Flex>

      <Table.Root w="100%" maxW="300px" mx="auto">
        <Table.Header>
          <Table.Row>
            {headers.weekdays.map(({ key, value }) => {
              return (
                <Table.ColumnHeader key={key} px="1" textAlign="center" color="inherit" borderBottom="0" borderBottomColor="currentColor">
                  <chakra.span textStyle="calendar" fontWeight="bold">
                    {value.toLocaleDateString(i18n?.language ?? "de", {
                      weekday: "short",
                    })}
                  </chakra.span>
                </Table.ColumnHeader>
              );
            })}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {body.value.map(({ key, value: days }) => {
            return (
              <Table.Row key={key}>
                {days.map(({ key, value, isCurrentDate }) => {
                  if (value < today)
                    return (
                      <Table.Cell
                        fontSize={{ base: "13px", md: "17px" }}
                        lineHeight="5"
                        pt="0"
                        px="1"
                        pb="2"
                        key={key}
                        color="#999"
                        textAlign="center"
                        borderBottom="0"
                        borderBottomColor="currentColor"
                      >
                        <Box
                          textStyle="calendar"
                          w="30px"
                          h="30px"
                          border="1px solid"
                          lineHeight={{ base: "30px", md: "30px" }}
                          borderColor="transparent"
                          borderRadius="20px"
                          textAlign="center"
                          mx="auto"
                        >
                          {value.toLocaleDateString(i18n?.language ?? "de", {
                            day: "numeric",
                          })}
                        </Box>
                      </Table.Cell>
                    );
                  return (
                    <Table.Cell
                      fontSize={{ base: "13px", md: "17px" }}
                      lineHeight="5"
                      key={key}
                      textAlign="center"
                      pt="0"
                      px="1"
                      pb="2"
                      borderBottom="0"
                      borderBottomColor="currentColor"
                    >
                      <Button
                        {...unstyledButtonProps}
                        w="30px"
                        h="30px"
                        minW="30px"
                        mx="auto"
                        border="1px solid"
                        fontSize={{
                          base: "13px",
                          md: "17px",
                        }}
                        lineHeight="24px"
                        borderColor={
                          value.valueOf() === defaultDate?.valueOf()
                            ? "cm.accentLight"
                            : value.valueOf() === today?.valueOf()
                            ? "cm.accentDark"
                            : "transparent"
                        }
                        borderRadius="20px"
                        fontWeight="normal"
                        transition="all 0.3s"
                        className="tabbedFocus"
                        _hover={{
                          bg: "transparent",
                          color: "cm.text",
                          borderColor: "cm.accentLight",
                        }}
                        _active={{
                          bg: "cm.accentLight",
                          color: "white",
                        }}
                        onClick={(event) => {
                          event.stopPropagation();
                          event.preventDefault();
                          
                          onDateSelect?.(value);
                        }}
                        aria-label={t(
                          "event.calendar.chooseDay",
                          "Select day {{dayAndMonth}}",
                          {
                            dayAndMonth: `${value.toLocaleDateString(
                              i18n?.language ?? "de",
                              {
                                day: "numeric",
                                year: "numeric",
                              }
                            )}`,
                          }
                        )}
                      >
                        {value.toLocaleDateString(i18n?.language ?? "de", {
                          day: "numeric",
                        })}
                      </Button>
                    </Table.Cell>
                  );
                })}
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>
    </>
  );
};
