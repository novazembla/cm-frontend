import { chakra, DatePicker as Picker } from "@chakra-ui/react";
import { useTranslation } from "next-i18next/pages";
import { IconButton } from "~/components/ui/IconButton";
import { ChevronLeftIcon, ChevronRightIcon } from "~/components/ui/SVG";
import { unstyledButtonProps } from "~/components/ui/unstyledButton";
import { toLocalMidnight } from "./calendarDay";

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
                <IconButton
                  aria-label={t(
                    "event.calendar.previousMonth",
                    "Previous month"
                  )}
                  className="tabbedFocus"
                  icon={<ChevronLeftIcon />}
                  {...monthButtonProps}
                />
              </Picker.PrevTrigger>
              <chakra.div textStyle="navigation">
                {toLocalMidnight(api.visibleRange.start).toLocaleDateString(
                  language,
                  { month: "long", year: "numeric" }
                )}
              </chakra.div>
              <Picker.NextTrigger asChild>
                <IconButton
                  aria-label={t("event.calendar.nextMonth", "Next month")}
                  className="tabbedFocus"
                  icon={<ChevronRightIcon />}
                  {...monthButtonProps}
                />
              </Picker.NextTrigger>
            </Picker.ViewControl>
            <Picker.Table>
              <Picker.TableHead aria-hidden={false}>
                <Picker.TableRow>
                  {api.weekDays.map((weekDay) => (
                    <Picker.TableHeader key={weekDay.value.toString()}>
                      <chakra.span textStyle="calendar" fontWeight="bold">
                        {toLocalMidnight(weekDay.value).toLocaleDateString(
                          language,
                          { weekday: "short" }
                        )}
                      </chakra.span>
                    </Picker.TableHeader>
                  ))}
                </Picker.TableRow>
              </Picker.TableHead>
              <Picker.TableBody>
                {api.weeks.map((week) => (
                  <Picker.TableRow key={week[0].toString()}>
                    {week.map((day) => (
                      <Picker.TableCell key={day.toString()} value={day}>
                        <Picker.TableCellTrigger className="tabbedFocus">
                          {day.day}
                        </Picker.TableCellTrigger>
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
