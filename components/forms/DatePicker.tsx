import {
  DatePicker as Picker,
  Input,
  useDatePickerContext,
} from "@chakra-ui/react";
import { useTranslation } from "next-i18next/pages";
import {
  formatDayForField,
  toCalendarDay,
  toLocalMidnight,
} from "./calendarDay";
import { CalendarMonth } from "./CalendarMonth";
import { useCalendarRootProps } from "./useCalendarRootProps";

// The read-only field that opens the calendar. The field itself is the trigger, so the focus returns to it when the
// calendar closes.
const Field = ({
  value,
  language,
}: {
  value: Date | null;
  language: string;
}) => {
  const picker = useDatePickerContext();
  return (
    <Picker.Control>
      <Picker.Trigger asChild>
        <Input
          type="text"
          readOnly
          value={value ? formatDayForField(value, language) : ""}
          css={{
            _focus: {
              borderColor: "cm.accentLight",
            },
          }}
          onKeyDown={(event) => {
            // a text field gets no click from Enter, which opens the calendar for the mouse
            if (event.key === "Enter") {
              event.preventDefault();
              picker.setOpen(true);
            }
          }}
        />
      </Picker.Trigger>
    </Picker.Control>
  );
};

export const DatePicker = ({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Date | null;
  onChange: (day: Date) => void;
}) => {
  const { i18n, t } = useTranslation();
  const language = i18n?.language ?? "de";
  const rootProps = useCalendarRootProps();
  const dateLabel = t(
    "module.events.forms.eventdates.table.column.date.label",
    "Date"
  );

  return (
    <Picker.Root
      {...rootProps}
      name={name}
      lazyMount
      unmountOnExit
      positioning={{ placement: "bottom", gutter: 10, overflowPadding: 0 }}
      value={value ? [toCalendarDay(value)] : []}
      onValueChange={({ value: [day] }) => {
        if (day) onChange(toLocalMidnight(day));
      }}
      translations={{
        ...rootProps.translations,
        trigger: () => dateLabel,
        content: dateLabel,
      }}
    >
      <Field value={value} language={language} />
      <Picker.Positioner className="Popover">
        <Picker.Content>
          <CalendarMonth />
        </Picker.Content>
      </Picker.Positioner>
    </Picker.Root>
  );
};
