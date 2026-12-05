import type React from "react";
import { useTranslation } from "next-i18next/pages";
import { Text } from "@chakra-ui/react";
import { isRecord } from "~/utils/apiJson";

type TypeErrorMessage = {
  key: string;
  values: unknown;
};

// A message key gives a text; anything else (a translation object) is no message.
const textOf = (translated: unknown): string | undefined =>
  typeof translated === "string" ? translated : undefined;

export const TextErrorMessage = ({
  error,
}: {
  error: TypeErrorMessage | string;
}): React.JSX.Element | null => {
  const { t } = useTranslation();

  let message: string | undefined;

  if (typeof error === "string") {
    message = textOf(t(error));
  } else if (typeof error === "object" && error.key && isRecord(error.values)) {
    message = textOf(t(error.key, error.values));
  }

  if (!message || message.trim().length === 0) return null;

  // make sure first character is uppder case
  message = message.charAt(0).toUpperCase() + message.slice(1);

  return (
    <Text pb="4" color="cm.accentLight" className="form-error">
      {message}
    </Text>
  );
};
