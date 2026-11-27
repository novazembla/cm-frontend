import React, {
  ChangeEventHandler,
  ChangeEvent,
  useRef,
  useEffect,
} from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { Box, chakra, Field, FieldContext, Textarea, VisuallyHidden } from "@chakra-ui/react";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { FieldErrorMessage } from "./FieldErrorMessage";
import { FieldLabel } from "./FieldLabel";
import { flattenErrors } from "./helpers";

export interface FieldTextAreaSettings {
  onChange?: ChangeEventHandler;
  rows?: number;
  required?: boolean;
  autoComplete?: string;
  key?: string;
  name?: string;
  className?: string;
  placeholder?: string;
  defaultValue?: any;
  valid?: boolean;
  hideLabel?: boolean;
  maxLength?: number;
  autoResize?: {
    min: number;
    max: number;
  };
}

export const FieldTextArea = ({
  settings,
  id,
  label,
  name,
  isRequired,
  isDisabled,
  maxLength,
  counterLimit,
}: {
  settings?: FieldTextAreaSettings;
  id: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  label: string;
  name: string;
  /** The browser's hard cap. Not combined with a counter: with a counter, typing past the limit is allowed. */
  maxLength?: number;
  /** Shows "N/limit characters" inside the field at its bottom right, gray within the limit and red above the limit. The form's validation refuses a text above it. */
  counterLimit?: number;
}) => {
  const { t } = useAppTranslations();
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  
  const {
    formState: { errors },
    register,
    setValue,
    control,
  } = useFormContext();

  const value = useWatch({ control, name });
  const characterCount = typeof value === "string" ? value.length : 0;
  const counterId = `${id}-counter`;

  let fieldProps: FieldTextAreaSettings = {
    name: name,
  };

  fieldProps.rows = settings?.rows ?? undefined;

  if (settings?.defaultValue) fieldProps.defaultValue = settings?.defaultValue;

  fieldProps.className = settings?.className ?? undefined;

  fieldProps.autoComplete = settings?.autoComplete ?? undefined;

  fieldProps.placeholder = settings?.placeholder ?? undefined;

  const flattenedErrors = flattenErrors(errors);

  if (flattenedErrors[name]?.message) fieldProps.valid = undefined;

  const onChangeHandler: ChangeEventHandler = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    settings?.onChange && settings?.onChange.call(null, event);

    if (settings?.autoResize) {
      (event.target as HTMLInputElement).style.height = "";
      (event.target as HTMLInputElement).style.height =
        Math.max(
          settings?.autoResize ? settings?.autoResize.min : 0,
          Math.min(
            settings?.autoResize ? settings?.autoResize.min : 1000,
            (event.target as HTMLInputElement).scrollHeight
          )
        ) + "px";
    }
  };


  const { ref, onBlur, onChange } = register(id, { required: isRequired });

  // the counter is described after what the field already points to (the error text); it is no live region
  const buildInput = (describedBy?: string) => (
    <Textarea
      h="200px"
      // room below the last line for the counter, inside the scroll area, so text never runs under it
      pb={counterLimit ? "7" : undefined}
      maxLength={counterLimit ? undefined : maxLength}
      variant="outline"
      aria-required={isRequired ? "true" : undefined}
      aria-describedby={describedBy}
      name={name}
      onBlur={(event) => {
        onBlur(event);
        onChangeHandler(event);
      }}
      onChange={(event) => {
        onChange(event);
        onChangeHandler(event);
      }}
      {...fieldProps}
      ref={(e: HTMLTextAreaElement) => {
        ref(e);
        fieldRef.current = e; // you can still assign to ref
      }}
    />
  );

  // browser auto fill and form initation might be at the wrong times
  // if this happens the "hook forms" does not register the auto filled
  // value and the field does not validate successfully despite being
  // (visibly) filled.
  useEffect(() => {
    let counter = 0;
    let interval = setInterval(() => {
      if (fieldRef.current && fieldRef.current.value) {
        setValue(name, fieldRef.current.value);
        clearInterval(interval);
      }
      if (counter > 6) {
        clearInterval(interval);
      }
      counter += 1;
    }, 100);

    return () => {
      clearInterval(interval);
    };
  }, [name, setValue]);

  return (
    <Field.Root
      id={id}
      invalid={!!flattenedErrors[name]?.message}
      required={isRequired}
      disabled={isDisabled}
    >
      {settings?.hideLabel ? (
        <VisuallyHidden>
          <FieldLabel htmlFor={id} mb="0.5">
            {label}
          </FieldLabel>
        </VisuallyHidden>
      ) : (
        <FieldLabel htmlFor={id} mb="0.5">
          {label}
        </FieldLabel>
      )}
      {counterLimit ? (
        <Box position="relative" w="100%">
          <FieldContext>
            {(field) =>
              buildInput(
                [field.ariaDescribedby, counterId].filter(Boolean).join(" ")
              )
            }
          </FieldContext>
          <Box
            id={counterId}
            position="absolute"
            right="5"
            bottom="1"
            // above the focused field, which the recipe lifts to z-index 1
            zIndex={2}
            lineHeight="1"
            pointerEvents="none"
          >
            <chakra.span
              // plain text, no background: gray within the limit, above it the red of the error text
              color={characterCount > counterLimit ? "red.500" : "gray.600"}
              fontSize="xs"
              fontWeight="medium"
              data-over-limit={characterCount > counterLimit ? "true" : "false"}
            >
              {t("form.counter.characters", {
                count: characterCount,
                maxLength: counterLimit,
                defaultValue: "{{count}}/{{maxLength}} characters",
              })}
            </chakra.span>
          </Box>
        </Box>
      ) : (
        buildInput()
      )}
      <FieldErrorMessage error={flattenedErrors[name]?.message} />
    </Field.Root>
  );
};

export default FieldTextArea;
