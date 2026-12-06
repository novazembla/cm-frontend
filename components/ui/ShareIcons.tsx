import { useState } from "react";
import { chakra, HStack, Flex } from "@chakra-ui/react";
import { copyToClipboard } from "~/components/ui/copyToClipboard";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { SVGShareIcons } from "./SVGShareIcons";
import { primaryInput } from "detect-it";
import { useAbsoluteUrl } from "~/utils/absoluteUrl";

export const ShareIcons = ({
  title,
  url: givenUrl,
}: {
  title: string;
  url: string;
}) => {
  const { t } = useAppTranslations();
  // the address a visitor shares is absolute, also where no site address is configured
  const url = useAbsoluteUrl(givenUrl);
  const txt = document.createElement("textarea");
  txt.innerHTML = title;
  const plainTitle = txt.value;
  const parsedTitle = encodeURIComponent(plainTitle);

  const onCopy = () => copyToClipboard(url);

  const [copied, setIsCopied] = useState(false);
  return (
    <Flex justifyContent="flex-end">
      <HStack gap="0.75em" justifyContent="right">
        <chakra.a
          className="svgHoverRI tabbedFocus"
          href={`http://www.facebook.com/sharer.php?u=${encodeURIComponent(
            url
          )}&t=${parsedTitle}`}
          target="_blank"
          rel="nofollow noreferrer"
          title={t("share.onFacebook", "Share on Facebook")}
          py="3px"
          pl="6px"
        >
          <SVGShareIcons type="facebook" width="24px" height="24px" />
        </chakra.a>
        <chakra.a
          className="svgHoverRI tabbedFocus"
          href={`https://bsky.app/intent/compose?text=${encodeURIComponent(
            `${plainTitle} ${url}`
          )}`}
          target="_blank"
          rel="nofollow noreferrer"
          title={t("share.onBluesky", "Share on Bluesky")}
          py="1px"
          pl="2px"
        >
          <SVGShareIcons type="bluesky" width="28px" height="25px" />
        </chakra.a>

        {primaryInput === "touch" && (
          <>
            <chakra.a
              className="svgHoverRI tabbedFocus"
              href={`whatsapp://send?text=${encodeURIComponent(url)}`}
              target="_blank"
              rel="nofollow noreferrer"
              title={t("share.onWhatsapp", "Share with Whatsapp")}
              py="2px"
              pl="4px"
            >
              <SVGShareIcons type="whatsapp" width="26px" height="26px" />
            </chakra.a>
            <chakra.a
              className="svgHoverRI tabbedFocus"
              href={`fb-messenger://share?link=${encodeURIComponent(url)}`}
              target="_blank"
              rel="nofollow noreferrer"
              title={t("share.onFbMessenger", "Share with facebook messenger")}
              py="1px"
              pl="2px"
            >
              <SVGShareIcons type="fbmessenger" width="28px" height="28px" />
            </chakra.a>
          </>
        )}

        <chakra.button
          type="button"
          className={`svgHoverRI tabbedFocus${copied ? " active" : ""}`}
          title={t("share.copyUrl", "Copy url to clipboard")}
          py="2px"
          pl="4px"
          onClick={() => {
            onCopy();
            setIsCopied(true);
            setTimeout(() => {
              setIsCopied(false);
            }, 1000);
          }}
        >
          <SVGShareIcons type="copy" width="26px" height="26px" />
        </chakra.button>
      </HStack>
    </Flex>
  );
};
