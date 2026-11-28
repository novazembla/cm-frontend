import { chakra, DatePicker as Picker, type DatePickerRootProps } from "@chakra-ui/react";
import { useTranslation } from "next-i18next/pages";
import { IconButton } from "~/components/ui/IconButton";
import { ChevronLeftIcon, ChevronRightIcon } from "~/components/ui/SVG";
import { unstyledButtonProps } from "~/components/ui/unstyledButton";
import { localTimeZone, toCalendarDay, toLocalMidnight } from "./calendarDay";

// What the calendar of the event filter and the one of the suggestion form have in common: the root's settings and the
// month view (the header with the two month buttons, the weekday row and the grid of days).

const monthButtonProps = {
  ...unstyledButtonProps,
  color: "cm.accentLight",
  fontSize: "2xl",
  _hover: {
    bg: "transparent",
    color: "cm.accentDark",
  },
  _active: {
    color: "cm.accentDark",
  },
} as const;

/** The settings of both calendars: the week starts on Monday, the days before today cannot be picked, the names are ours. */
export const useCalendarRootProps = (): Pick<
  DatePickerRootProps,
  "locale" | "startOfWeek" | "timeZone" | "outsideDaySelectable" | "isDateUnavailable" | "translations"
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
          dayAndMonth: toLocalMidnight(state.value).toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" }),
        }),
    },
  };
};

export const CalendarMonth = () => {
  const { i18n, t } = useTranslation();
  const language = i18n?.language ?? "de";
  return (
    <Picker.View view="day">
      <Picker.Context>
        {(api) => (
          <>
            <Picker.ViewControl>
              <Picker.PrevTrigger asChild>
                <IconButton aria-label={t("event.calendar.previousMonth", "Previous month")} className="tabbedFocus" icon={<ChevronLeftIcon />} {...monthButtonProps} />
              </Picker.PrevTrigger>
              <chakra.div textStyle="navigation">
                {toLocalMidnight(api.visibleRange.start).toLocaleDateString(language, { month: "long", year: "numeric" })}
              </chakra.div>
              <Picker.NextTrigger asChild>
                <IconButton aria-label={t("event.calendar.nextMonth", "Next month")} className="tabbedFocus" icon={<ChevronRightIcon />} {...monthButtonProps} />
              </Picker.NextTrigger>
            </Picker.ViewControl>
            <Picker.Table>
              <Picker.TableHead aria-hidden={false}>
                <Picker.TableRow>
                  {api.weekDays.map((weekDay, index) => (
                    <Picker.TableHeader key={index}>
                      <chakra.span textStyle="calendar" fontWeight="bold">
                        {toLocalMidnight(weekDay.value).toLocaleDateString(language, { weekday: "short" })}
                      </chakra.span>
                    </Picker.TableHeader>
                  ))}
                </Picker.TableRow>
              </Picker.TableHead>
              <Picker.TableBody>
                {api.weeks.map((week, weekIndex) => (
                  <Picker.TableRow key={weekIndex}>
                    {week.map((day, index) => (
                      <Picker.TableCell key={index} value={day}>
                        <Picker.TableCellTrigger className="tabbedFocus">{day.day}</Picker.TableCellTrigger>
                      </Picker.TableCell>
                    ))}
                  </Picker.TableRow>
                ))}
              </Picker.TableBody>
            </Picker.Table>
          </>
        )}
      </Picker.Context>
    </Picker.View>
  );
};
