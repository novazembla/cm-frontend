import { type DatePickerRootProps } from "@chakra-ui/react";
import { useTranslation } from "next-i18next/pages";
import { localTimeZone, toCalendarDay, toLocalMidnight } from "./calendarDay";

/** The settings of both calendars: the week starts on Monday, the days before today cannot be picked, the names are ours. */
export const useCalendarRootProps = (): Pick<
  DatePickerRootProps,
  | "locale"
  | "startOfWeek"
  | "timeZone"
  | "outsideDaySelectable"
  | "isDateUnavailable"
  | "translations"
> => {
  const { i18n, t } = useTranslation();
  const language = i18n?.language ?? "de";
  return {
    locale: language,
    startOfWeek: 1,
    timeZone: localTimeZone(),
    // the days of the next month in the last row can be picked, like every other day
    outsideDaySelectable: true,
    // not `min`: it would also grey out the button to the previous month
    isDateUnavailable: (day) => day.compare(toCalendarDay(new Date())) < 0,
    translations: {
      dayCell: (state) =>
        t("event.calendar.chooseDay", "Select day {{dayAndMonth}}", {
          dayAndMonth: toLocalMidnight(state.value).toLocaleDateString(
            language,
            { day: "numeric", month: "long", year: "numeric" }
          ),
        }),
    },
  };
};
