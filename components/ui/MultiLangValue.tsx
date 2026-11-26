import React from "react";
import { useAppTranslations } from "~/hooks/useAppTranslations";


export const MultiLangValue = ({ json }: { json?: Record<string, string> | string }) => {
  
  const { getMultilangValue } = useAppTranslations();

  if (!json)
    return <></>;

  return <>{getMultilangValue(json)}</>;
};
