import type React from "react";
import {
  Checkbox,
  Box,
  Flex,
  Field,
  chakra,
  VisuallyHidden,
} from "@chakra-ui/react";
import { useFormContext, Controller } from "react-hook-form";
import type { TextValue } from "~/types/api";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { FieldErrorMessage } from "./FieldErrorMessage";
import { flattenErrors } from "./helpers";

export type FieldCheckboxGroupOption = {
  label: TextValue;
  id: string | number;
};

export const FieldCheckboxGroup = ({
  id,
  label,
  name,
  options,
  defaultValues,
  isRequired,
  isDisabled,
}: {
  id: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  label: string | React.ReactNode;
  name: string;
  type: string;
  options: FieldCheckboxGroupOption[];
  defaultValues?: string[];
}) => {
  const {
    formState: { errors },
    control,
  } = useFormContext();

  if (!options || options.length === 0) return null;

  const flattenedErrors = flattenErrors(errors);

  return (
    <Field.Root
      id={id}
      invalid={!!flattenedErrors[name]?.message}
      required={isRequired}
      disabled={isDisabled}
    >
      <chakra.fieldset>
        <VisuallyHidden>
          <legend>{label}</legend>
        </VisuallyHidden>
        <Flex flexWrap="wrap">
          <Controller
            name={name}
            control={control}
            defaultValue={defaultValues ?? []}
            render={({ field: { value, onChange } }) => (
              <>
                {options.map((option) => {
                  const optionValue = `${option.id}`;
                  const selected: string[] = value ?? [];
                  return (
                    <Checkbox.Root
                      // every box has its own ids: the ids of the field would give all of them the same input id
                      ids={{}}
                      name={name}
                      key={`${name}_${option.id}`}
                      value={optionValue}
                      checked={selected.includes(optionValue)}
                      disabled={isDisabled}
                      invalid={!!flattenedErrors[name]?.message}
                      pr="6"
                      required={isRequired}
                      mb="2"
                    >
                      {/* the form hears the change in the same event: the library's own change callback comes a tick later */}
                      <Checkbox.HiddenInput
                        onChange={(event) =>
                          onChange(
                            event.target.checked
                              ? [...selected, optionValue]
                              : selected.filter((v) => v !== optionValue)
                          )
                        }
                      />
                      <Checkbox.Control asChild>
                        <chakra.span />
                      </Checkbox.Control>
                      <Checkbox.Label>
                        <chakra.span textStyle="formOptions">
                          <MultiLangValue json={option.label} />
                        </chakra.span>
                      </Checkbox.Label>
                    </Checkbox.Root>
                  );
                })}
              </>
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
