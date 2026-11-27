import { Box } from "@chakra-ui/react";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { useRouter } from "next/router";

export const MultiLangHtml = ({
  json,
  addMissingTranslationInfo,
  replace,
}: {
  json?: Record<string, string> | string;
  addMissingTranslationInfo?: boolean;
  replace?: Record<string, string>[]
}) => {
  const { i18n, getMultilangHtml } = useAppTranslations();
  const router = useRouter();

  if (!json) return null;

  let value = getMultilangHtml(json, addMissingTranslationInfo);

  if (!value) return null;

  const handleAnchorClick = (e: any) => {
    if (typeof window === "undefined") return;

    const targetLink = e.target.closest("a");
    if (!targetLink) return;

    const url = new URL(targetLink.href);
    const locationUrl = new URL(document.location.href);

    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    if (url.host === locationUrl.host) {
      router.push(url.pathname + url.search + url.hash, undefined, {
        locale: i18n.language,
      });
      e.preventDefault();
    } else {
      if (targetLink.target !== "_blank") {
        window?.open(targetLink.href, "_blank")?.focus();
        e.preventDefault();
      }
    }
  };

  if (replace?.length) {
    value = replace.reduce((v: string, r: any) => {
      return v.replaceAll(r.key, r.value);
    }, value)
  }
  return (
    <Box
      onClick={handleAnchorClick}
      dangerouslySetInnerHTML={{
        __html: value,
      }}
    />
  );
};
