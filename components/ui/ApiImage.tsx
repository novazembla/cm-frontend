import type { ComponentProps, ReactNode } from "react";
import { Box, Flex, chakra } from "@chakra-ui/react";

import { useImageStatusPoll } from "~/hooks/useImageStatusPoll";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { ImageCropPosition, ImageStatusEnum } from "./ApiImageEnums";

export type ApiConfigImageFormatType = "square" | "normal";

export type ApiImageMetaInformation = {
  uploadFolder: string;
  originalFileName: string;
  originalFileUrl: string;
  originalFilePath: string;
  imageType: ApiConfigImageFormatType;
  mimeType: string;
  encoding: string;
  size: number;
  availableSizes?: Record<
    string,
    {
      width: number;
      height: number;
      url: string;
      isJpg: boolean;
      isWebP: boolean;
    }
  >;
};

export type ApiImageProps = {
  id: number | undefined;
  alt: string;
  objectFit?: string;
  objectPosition?: string;
  meta?: ApiImageMetaInformation | null;
  status: ImageStatusEnum;
  cropPosition?: ImageCropPosition | null;
  forceAspectRatioPB?: number;
  useImageAspectRatioPB?: boolean;
  showPlaceholder?: boolean;
  placeholder?: string;
  sizes?: string;
  imgCssProps?: ComponentProps<typeof chakra.img>;
  /** Drawn below the picture, and only while the picture itself is drawn (not for a placeholder or nothing). */
  caption?: ReactNode;
  /**
   * Draws the picture and its caption inside the caller's own markup (a ratio box, a card). It is called
   * whether or not a picture is drawn, so a caller can leave out its box for an image that is not ready;
   * `caption` is only filled while the picture is drawn.
   */
  frame?: (parts: {
    picture: ReactNode;
    caption: ReactNode;
    drawn: boolean;
  }) => ReactNode;
  /** The key of an unused suggestion image; the status poll of a visitor needs it. */
  claimKey?: string;
};

export const ApiImage = ({
  id,
  alt,
  meta,
  status,
  objectFit,
  objectPosition,
  useImageAspectRatioPB,
  forceAspectRatioPB,
  placeholder,
  showPlaceholder,
  cropPosition,
  sizes = "100vw",
  imgCssProps,
  caption,
  frame,
  claimKey,
}: ApiImageProps) => {
  const { t, getMultilangValue } = useAppTranslations();

  const [polledStatus, polledMeta] = useImageStatusPoll(id, status, claimKey);

  let content: ReactNode;
  let imageAspectRatioPB: string | undefined;

  let finalObjectPosition = objectPosition ?? "center center";

  if (cropPosition) {
    switch (cropPosition) {
      case ImageCropPosition.BOTTOM:
        finalObjectPosition = "center bottom";
        break;

      case ImageCropPosition.TOP:
        finalObjectPosition = "center top";
        break;

      case ImageCropPosition.LEFT:
        finalObjectPosition = "left center";
        break;

      case ImageCropPosition.RIGHT:
        finalObjectPosition = "right center";
        break;
    }
  }

  if (
    status === ImageStatusEnum.READY ||
    polledStatus === ImageStatusEnum.READY
  ) {
    const aSizes =
      meta?.availableSizes ?? polledMeta?.availableSizes ?? undefined;

    if (aSizes) {
      const originalUrl = aSizes.original?.url ?? "";
      const originalWidth = aSizes.original?.width ?? 0;
      const originalHeight = aSizes.original?.height ?? 0;

      if (useImageAspectRatioPB && originalWidth > 0)
        imageAspectRatioPB = ((originalHeight / originalWidth) * 100).toFixed(
          3
        );

      const sourceWebp = Object.keys(aSizes).reduce<string[]>((acc, key) => {
        const size = aSizes[key];
        if (!size.isWebP) return acc;

        acc.push(`${size.url} ${size.width}w`);
        return acc;
      }, []);

      const sourceJpg = Object.keys(aSizes).reduce<string[]>((acc, key) => {
        const size = aSizes[key];
        if (!size.isJpg) return acc;

        acc.push(`${size.url} ${size.width}w`);
        return acc;
      }, []);

      if (originalUrl) {
        content = (
          <picture>
            {sourceWebp && sourceWebp.length > 0 && (
              <source
                srcSet={sourceWebp.join(",")}
                sizes={sizes}
                type="image/webp"
              />
            )}
            {sourceJpg && sourceJpg.length > 0 && (
              <source
                srcSet={sourceJpg.join(",")}
                sizes={sizes}
                type="image/jpeg"
              />
            )}
            <chakra.img
              objectPosition={
                objectFit && objectFit !== "none" ? finalObjectPosition : "none"
              }
              objectFit={objectFit && objectFit !== "none" ? objectFit : "none"}
              src={originalUrl}
              alt={getMultilangValue(alt)}
              width={originalWidth}
              height={originalHeight}
              bg="transparent"
              {...(imgCssProps ? imgCssProps : {})}
            />
          </picture>
        );
      }
    }
  }

  // a placeholder drawn in place of the picture (no id) carries no caption
  const pictureDrawn = Boolean(content) && !(!id && showPlaceholder);

  if ((!content || !id) && showPlaceholder)
    content = (
      <Flex
        justifyContent="center"
        alignItems="center"
        fontSize="lg"
        color="#333"
        border="1px solid"
        bg="#fff"
        borderColor="cm.accentLight"
        h="100%"
        p="4"
        textAlign="center"
        borderRadius="md"
        display="flex !important"
      >
        {placeholder ?? t("apiimage.uploaded", "Processing image")}
      </Flex>
    );

  if (content && (forceAspectRatioPB || imageAspectRatioPB)) {
    const aPB = forceAspectRatioPB ?? imageAspectRatioPB;
    content = (
      <Box className="aspect" pb={`${aPB}%`}>
        <Box className="ratio">{content}</Box>
      </Box>
    );
  }

  if (frame)
    return frame({
      picture: content,
      caption: pictureDrawn ? caption : null,
      drawn: pictureDrawn,
    });

  return (
    <>
      {content}
      {pictureDrawn && caption}
    </>
  );
};
