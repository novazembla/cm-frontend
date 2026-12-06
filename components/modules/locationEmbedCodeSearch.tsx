import { useMemo } from "react";
import { Box, Flex, Textarea } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { copyToClipboard } from "~/components/ui/copyToClipboard";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { useAbsoluteUrl } from "~/utils/absoluteUrl";
import { useConfigContext } from "~/provider";
import { PageTitle } from "../ui/PageTitle";

export const LocationEmbedCodeSearch = ({ query }: { query: string }) => {
  const { t } = useAppTranslations();
  const config = useConfigContext();

  const src = useAbsoluteUrl(`${config.baseUrl}/embed/search/${query}`);
  const embedcode = `<iframe src="${src}" width="100%" height="300px" style="border:1px solid #ccc;" loading="lazy"></iframe>`;
  const onCopy = () => copyToClipboard(embedcode);

  return (
    <>
      <Box pt="0.5em">
        <PageTitle
          title={t("locations.embed.title.preview", "Preview")}
          type="short"
        />
        <Box
          bg="#fff"
          borderRadius="lg"
          overflow="hidden"
          p={{
            base: "10px",
            md: "25px",
          }}
        >
          {useMemo(
            () => (
              <iframe
                src={src}
                title={t(
                  "locations.embed.previewTitle",
                  "Preview of the embedded map"
                )}
                width="100%"
                height="300px"
                style={{
                  border: "1px solid #ccc",
                }}
              />
            ),
            [src, t]
          )}
        </Box>
      </Box>
      <Box pt="0.5em">
        <PageTitle
          title={t("locations.embed.title.embedCode", "Embed code")}
          type="short"
        />
        <Box
          bg="#fff"
          borderRadius="lg"
          overflow="hidden"
          p={{
            base: "10px",
            md: "25px",
          }}
        >
          <Textarea
            w="100%"
            value={embedcode}
            spellCheck="false"
            autoCorrect="off"
            autoCapitalize="off"
            onChange={() => {
              // Read-only text: the field only shows the embed code.
            }}
            onFocus={(e) => {
              e.target.select();
            }}
          />
          <Flex mt="20px" justifyContent="flex-end">
            <Button onClick={onCopy} variant="ghost">
              {t("locations.embed.button.copy", "Copy HTML")}
            </Button>
          </Flex>
        </Box>
      </Box>
    </>
  );
};
