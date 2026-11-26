import React from "react";
import {
  Box,
  Flex,
  Field,
  RadioGroup,
  chakra,
  VisuallyHidden,
} from "@chakra-ui/react";
import { useFormContext, Controller } from "react-hook-form";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { FieldErrorMessage } from "./FieldErrorMessage";
import { flattenErrors } from "./helpers";

export type FieldRadioGroupOption = {
  label: string;
  id: string | number;
};

export const FieldRadioGroup = ({
  id,
  label,
  name,
  options,
  defaultValue,
  isRequired,
  isDisabled,
}: {
  id: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  label: string | React.ReactNode;
  name: string;
  options: FieldRadioGroupOption[];
  defaultValue?: string | number;
}) => {
  const {
    formState: { errors },
    control,
  } = useFormContext();

  if (!options || options.length === 0) return <></>;

  const flattenedErrors = flattenErrors(errors);

  return (
    <Field.Root
      id={id}
      invalid={!!flattenedErrors[name]?.message}
      required={isRequired}
    >
      <chakra.fieldset>
        <VisuallyHidden>
          <legend>{label}</legend>
        </VisuallyHidden>
        <Flex flexWrap="wrap" flexDirection="column">
          <Controller
            key={name}
            control={control}
            name={name}
            defaultValue={defaultValue}
            render={({ field: { value, onChange, onBlur } }) => (
              <RadioGroup.Root
                name={name}
                // the library positions the group for its own indicator, which is not used
                style={{ position: "static" }}
                value={value ?? null}
                onBlur={onBlur}
              >
                {options.map((option) => {
                  return (
                    <RadioGroup.Item
                      key={`${name}_${option.id}`}
                      value={`${option?.id ?? ""}`}
                      pr="6"
                      mb="2"
                    >
                      {/* the form hears the change in the same event: the library's own change callback comes a tick later */}
                      <RadioGroup.ItemHiddenInput
                        required={isRequired}
                        aria-required={isRequired ? "true" : undefined}
                        onChange={() => onChange(`${option?.id ?? ""}`)}
                      />
                      <RadioGroup.ItemControl asChild>
                        <chakra.span />
                      </RadioGroup.ItemControl>
                      <RadioGroup.ItemText>
                        <chakra.span textStyle="formOptions">
                          <MultiLangValue json={option.label} />
                        </chakra.span>
                      </RadioGroup.ItemText>
                    </RadioGroup.Item>
                  );
                })}
              </RadioGroup.Root>
            )}
          />
        </Flex>
        <Box transform="translateY(-10px)">
          <FieldErrorMessage error={flattenedErrors[name]?.message} />
        </Box>
      </chakra.fieldset>
    </Field.Root>
  );
};
