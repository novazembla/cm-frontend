import { Box, Text, SimpleGrid } from "@chakra-ui/react";
import { ApiImage } from "~/components/ui/ApiImage";
import { ImageCropPosition } from "~/components/ui/ApiImageEnums";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import type { ApiImageData } from "~/types/api";
import { hasCredit } from "~/utils/hasCredit";

export const Images = ({
  images,
}: {
  images: ApiImageData[] | null | undefined;
}) => {
  const { getMultilangValue, t } = useAppTranslations();

  if (!images) return null;

  return (
    <SimpleGrid
      columns={1}
      rowGap="1em"
      px={{
        base: "20px",
        md: "30px",
        "2xl": "35px",
      }}
      pb={{
        base: "20px",
        md: "30px",
        "2xl": "35px",
      }}
    >
      {images.map((image) => {
        if (!image?.id) return null;

        const original = image.meta?.availableSizes?.original;
        const isPortrait = Number(original?.height) > Number(original?.width);

        return (
          <Box key={image.id} w={isPortrait ? "66.66%" : "100%"} h="auto">
            <ApiImage
              id={image.id}
              alt={getMultilangValue(image.alt)}
              meta={image.meta}
              status={image.status}
              sizes="(min-width: 45rem) 700px, 100vw"
              cropPosition={ImageCropPosition.LEFT}
              objectFit="contain"
              useImageAspectRatioPB={true}
              caption={
                hasCredit(image.credits) && (
                  <Text textStyle="finePrint" mt="0.5">
                    {t("text.photo.credits", "©")}{" "}
                    <MultiLangValue json={image.credits} />
                  </Text>
                )
              }
            />
          </Box>
        );
      })}
    </SimpleGrid>
  );
};
