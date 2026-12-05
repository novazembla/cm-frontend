import { DatePicker as Picker } from "@chakra-ui/react";
import { useTranslation } from "next-i18next/pages";
import { toCalendarDay, toLocalMidnight } from "./calendarDay";
import { CalendarMonth } from "./CalendarMonth";
import { useCalendarRootProps } from "./useCalendarRootProps";

// The calendar of the event filter: always open, one month, a day picks the own date.
export const Calendar = ({
  value,
  onDateSelect,
}: {
  value: Date | null;
  onDateSelect: (day: Date) => void;
}) => {
  const { t } = useTranslation();
  const rootProps = useCalendarRootProps();

  return (
    <Picker.Root
      inline
      {...rootProps}
      value={value ? [toCalendarDay(value)] : []}
      onValueChange={({ value: [day] }) => {
        if (day) onDateSelect(toLocalMidnight(day));
      }}
    >
      {/* the content stays, also inline: the keyboard focus is found inside it */}
      <Picker.Content
        aria-label={t(
          "events.filter.eventDateRange.chooseDate",
          "Select own date"
        )}
      >
        <CalendarMonth />
      </Picker.Content>
    </Picker.Root>
  );
};
