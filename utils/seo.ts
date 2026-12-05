import type { AppT } from "~/hooks/useAppTranslations";
import type { ApiImageData } from "~/types/api";

export const getSeoAppTitle = (t: AppT) => {
  return `${t("logo.culturemap1", "CULTURE MAP")} ${t(
    "logo.culturemap2",
    "Lichtenberg"
  )}`;
};

export const getSeoImage = (image: ApiImageData | null | undefined) => {
  const availableSizes = image?.meta?.availableSizes;
  if (!image?.id || !availableSizes) return undefined;

  const originalUrl = availableSizes.original?.url ?? "";

  if (originalUrl) {
    const largestJPG = Object.keys(availableSizes).reduce(
      (acc: { width: number; url: string | undefined }, key) => {
        if (key === "original") return acc;

        const size = availableSizes[key];
        if (!size.isJpg) return acc;

        return {
          width: size.width,
          url: size.url,
        };
      },
      {
        width: 0,
        url: undefined,
      }
    );

    return largestJPG.url ?? originalUrl;
  }
  return undefined;
};
