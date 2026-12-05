import { Box, Text, SimpleGrid } from "@chakra-ui/react";
import { ApiImage } from "~/components/ui/ApiImage";
import { ImageCropPosition } from "~/components/ui/ApiImageEnums";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { hasCredit } from "~/utils/hasCredit";

export const Images = ({ images }: { images: any }) => {
  const { getMultilangValue, t } = useAppTranslations();

  if (!images && images?.length === 0) return <></>;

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
      {images.map((image: any, index: number) => {
        const isPortrait =
          image?.meta?.availableSizes?.original?.height >
          image?.meta?.availableSizes?.original?.width;

        if (!image?.id) return <></>;

        return (
          <Box
            key={`image-${index}`}
            w={isPortrait ? "66.66%" : "100%"}
            h="auto"
          >
            <ApiImage
              id={image.id}
              alt={getMultilangValue(image.alt)}
              meta={image.meta}
              status={image.status}
              sizes="(min-width: 45rem) 700px, 100vw"
              cropPosition={ImageCropPosition.LEFT}
              objectFit="contain"
              useImageAspectRatioPB={true}
            />

            {hasCredit(image.credits) && (
              <Text textStyle="finePrint" mt="0.5">
                {t("text.photo.credits", "©")}{" "}
                <MultiLangValue json={image.credits} />
              </Text>
            )}
          </Box>
        );
      })}
    </SimpleGrid>
  );
};
