import React from "react";
import { useTranslation } from "next-i18next/pages";
import { Text } from "@chakra-ui/react";

type TypeErrorMessage = {
  key: string;
  values: object;
};

export const TextErrorMessage = ({
  error
}: {
  error: TypeErrorMessage | string;  
}): React.JSX.Element | null => {
  const { t } = useTranslation();

  let message;

  if (typeof error === "string") {
    message = t(error);
  } else if (typeof error === "object" && error.key && error.values) {
    message = t(error.key, error.values as Record<string, any>);
  }

  if (!message || message.trim().length === 0) return null;

  // make sure first character is uppder case
  message = message.charAt(0).toUpperCase() + message.slice(1);

  return <Text pb="4" color="cm.accentLight" className="form-error">{message}</Text>;
};

export default TextErrorMessage;
