import type React from "react";
import { Switch, Field, Flex, chakra } from "@chakra-ui/react";
import { useFormContext, Controller } from "react-hook-form";

import { FieldErrorMessage } from "./FieldErrorMessage";
import { flattenErrors } from "./helpers";

export const FieldSwitch = ({
  name,
  label,
  isChecked,
  isRequired = false,
  isReadOnly = false,
  isDisabled = false,
  defaultChecked = false,
}: {
  name: string;
  label: string | React.ReactNode;
  isChecked?: boolean;
  isRequired?: boolean;
  isReadOnly?: boolean;
  isDisabled?: boolean;
  defaultChecked?: boolean;
}) => {
  const {
    control,
    formState: { errors },
  } = useFormContext();

  const flattenedErrors = flattenErrors(errors);

  return (
    <Field.Root
      mt="1"
      required={isRequired}
      disabled={isDisabled}
      readOnly={isReadOnly}
      invalid={!!flattenedErrors[name]?.message}
    >
      <Flex alignItems="center">
        <Controller
          control={control}
          name={name}
          defaultValue={
            typeof defaultChecked === "boolean" ? defaultChecked : false
          }
          render={({ field: { onChange, onBlur, value } }) => {
            return (
              <Switch.Root
                display="flex"
                mt="1"
                disabled={isDisabled}
                checked={
                  typeof isChecked !== "undefined" ? !!isChecked : !!value
                }
                invalid={!!flattenedErrors[name]?.message}
                required={isRequired}
                readOnly={isReadOnly}
              >
                {/* the form hears the change in the same event: the library's own change callback comes a tick later */}
                <Switch.HiddenInput
                  onChange={(event) => {
                    if (!isReadOnly) onChange(event.target.checked);
                  }}
                  onBlur={onBlur}
                />
                <Switch.Control />
                <Switch.Label>
                  <chakra.span
                    textStyle="formOptions"
                    display="inline-block"
                    transform="translateY(-4px)"
                  >
                    {label}
                  </chakra.span>
                </Switch.Label>
              </Switch.Root>
            );
          }}
        />
      </Flex>
      <FieldErrorMessage error={flattenedErrors[name]?.message} />
    </Field.Root>
  );
};
