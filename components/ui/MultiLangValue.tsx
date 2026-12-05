import type { TextValue } from "~/types/api";
import { useAppTranslations } from "~/hooks/useAppTranslations";

export const MultiLangValue = ({ json }: { json?: TextValue }) => {
  const { getMultilangValue } = useAppTranslations();

  if (!json) return null;

  return <>{getMultilangValue(json)}</>;
};
