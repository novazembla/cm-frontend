import { Box, type BoxProps } from "@chakra-ui/react";
import { useRouter } from "next/router";
import type { MouseEvent } from "react";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { sanitizeHtml } from "~/utils/sanitizeHtml";

type SafeHtmlProps = Omit<BoxProps, "children" | "dangerouslySetInnerHTML"> & {
  /** HTML from the API; it is cleaned here before it is drawn. */
  html?: string | null;
  /** The site's own markup, put in front after the cleaning. Built from escaped parts only. */
  prefix?: string;
  /** Site markup that takes the place of a key in the cleaned text, after the cleaning. Built from escaped parts only. */
  replace?: { key: string; value: string }[];
};

/**
 * The one place that draws HTML from the API. The text is cleaned first (utils/sanitizeHtml.ts), so every piece of API
 * HTML is safe in the same way. Internal links go through the router; external ones open in a new tab through their own target.
 */
export const SafeHtml = ({
  html,
  prefix,
  replace,
  ...boxProps
}: SafeHtmlProps) => {
  const { i18n } = useAppTranslations();
  const router = useRouter();

  if (!html) return null;

  const handleAnchorClick = (e: MouseEvent<HTMLDivElement>) => {
    if (typeof window === "undefined") return;

    const targetLink = (e.target as Element).closest("a");
    if (!targetLink) return;

    const url = new URL(targetLink.href);
    const locationUrl = new URL(document.location.href);

    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    // Links to other hosts carry target="_blank" from the cleaning, so the browser opens them in a new tab itself.
    if (url.host === locationUrl.host) {
      void router.push(url.pathname + url.search + url.hash, undefined, {
        locale: i18n.language,
      });
      e.preventDefault();
    }
  };

  // The cleaning drops every attribute, so the site's own markup is added after it.
  let cleaned = sanitizeHtml(html);
  if (replace?.length) {
    // a function, so that "$" in a value is not read as a replacement pattern
    cleaned = replace.reduce(
      (v, r) => v.replaceAll(r.key, () => r.value),
      cleaned
    );
  }

  return (
    <Box
      {...boxProps}
      onClick={handleAnchorClick}
      dangerouslySetInnerHTML={{ __html: (prefix ?? "") + cleaned }}
    />
  );
};
