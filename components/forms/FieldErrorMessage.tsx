import type React from "react";
import { Field } from "@chakra-ui/react";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { isRecord } from "~/utils/apiJson";

type TypeErrorMessage = {
  key: string;
  values: unknown;
};

export const FieldErrorMessage = ({
  error,
}: {
  error?: TypeErrorMessage | string;
}): React.JSX.Element | null => {
  const { t } = useAppTranslations();

  let message: string | undefined;

  if (typeof error === "string") {
    message = t(error);
  } else if (typeof error === "object" && error.key && isRecord(error.values)) {
    message = t(error.key, error.values);
  }

  if (!message || message.trim().length === 0) return null;

  // make sure first character is uppder case
  message = message.charAt(0).toUpperCase() + message.slice(1);

  return (
    <Field.ErrorText asChild mt="0.5">
      <div>{message}</div>
    </Field.ErrorText>
  );
};
