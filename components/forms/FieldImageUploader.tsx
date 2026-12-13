import { useState, useMemo, type ChangeEventHandler, useEffect } from "react";
import axios from "axios";
import {
  Box,
  Flex,
  chakra,
  Text,
  Field,
  useFileUpload,
} from "@chakra-ui/react";
import { FieldLabel } from "./FieldLabel";
import { IconButton } from "~/components/ui/IconButton";

import { useAxiosCancelToken } from "~/hooks/useAxiosCancelToken";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { useFormContext } from "react-hook-form";

import { FieldErrorMessage } from "./FieldErrorMessage";
import { flattenErrors } from "./helpers";

import { ApiImage, type ApiImageProps } from "~/components/ui/ApiImage";

import { SVG } from "~/components/ui/SVG";

import { useConfigContext } from "~/provider";
import { isRecord } from "~/utils/apiJson";

const humanFileSize = (size: number | undefined, decimalPlaces = 0): string => {
  if (!size || size === 0) return "0";
  const i: number = Math.floor(Math.log(size) / Math.log(1024));
  return `${(size / 1024 ** i).toFixed(decimalPlaces)} ${
    ["B", "KB", "MB", "GB", "TB"][i]
  }`;
};

// The upload is ours: the file never stays in the picker, so the same file can be chosen again.
const NO_FILES: File[] = [];

// What a drag carries is only known by its type while it is dragged: one file whose type fits the accept list is
// welcome, anything else is not (a file without a type cannot be judged by its extension yet).
const verdictOf = (
  dataTransfer: DataTransfer | null,
  accept: string
): "accept" | "reject" => {
  const files = Array.from(dataTransfer?.items ?? []).filter(
    (item) => item.kind === "file"
  );
  if (files.length !== 1 || !files[0].type) return "reject";
  const type = files[0].type;
  const fits = accept
    .split(",")
    .map((pattern) => pattern.trim())
    .some((pattern) =>
      pattern.endsWith("/*")
        ? type.startsWith(pattern.slice(0, -1))
        : pattern === type
    );
  return fits ? "accept" : "reject";
};

const baseStyle = {
  boxSizing: "border-box",
  p: "4",
  position: "absolute",
  t: 0,
  l: 0,
  w: "100%",
  h: "100%",
  borderWidth: 1,
  borderColor: "cm.accentLight",
  borderStyle: "solid",
  borderRadius: "md",
  bg: "#fff",
  color: "#333",
  // Chakra UI 2 turned `outline: none` into an invisible outline that is still there
  outline: "2px solid transparent",
  outlineOffset: "2px",
  transition: "all .24s ease-in-out",
  cursor: "pointer",
  _hover: {
    bg: "#fff",
    boxShadow: "0px 0 3px 3px #E42B20",
  },
};

const activeStyle = {
  bg: "#fff",
  boxShadow: "0px 0 3px 3px #E42B20",
};

const acceptStyle = {
  bg: "green.200",
  color: "#fff !important",
  _hover: {
    bg: "green.200",
  },
};

const rejectStyle = {
  color: "#fff !important",
  bg: "cm.accentLight",
  _hover: {
    bg: "red.400",
  },
};

export interface FieldImageUploaderSettings {
  onChange?: ChangeEventHandler;
  required?: boolean;
  className?: string;
  placeholder?: string;
  imageIdAsFieldValue?: boolean;
  valid?: boolean;
  accept?: string;
  minFileSize?: number; // in bytes 1024 * 1024 = 1MB
  maxFileSize?: number; // in bytes 1024 * 1024 = 1MB
  aspectRatioPB: number; // the aspect ratios padding bottom
  image?: ApiImageProps;
}

export type FieldImageUploaderProgessInfo = {
  loaded: number;
  total: number;
  percent: number;
};

const initialProgressInfo: FieldImageUploaderProgessInfo = {
  loaded: 0,
  total: 0,
  percent: 0,
};

export const FieldImageUploader = ({
  settings,
  id,
  label,
  name,
  isRequired,
  isDisabled,
  onUpload,
  route = "image",
  setActiveUploadCounter,
  shouldSetFormDirtyOnUpload = false,
  objectFit = "contain",
  objectPosition = "center center",
}: {
  settings?: FieldImageUploaderSettings;
  id: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  shouldSetFormDirtyOnUpload?: boolean;
  label: string;
  name: string;
  onUpload?: (id?: number) => void;
  setActiveUploadCounter?: (update: (state: number) => number) => void;
  route?: string;
  objectFit?: string;
  objectPosition?: string;
}) => {
  const { t } = useAppTranslations();
  const config = useConfigContext();

  const { createNewCancelToken, isCancel, getCancelToken, getCanceler } =
    useAxiosCancelToken();
  const [progressInfo, setProgressInfo] =
    useState<FieldImageUploaderProgessInfo>(initialProgressInfo);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadError, setIsUploadError] = useState(false);
  const [uploadedImgId, setUploadedImgId] = useState<number>();
  // The preview asks for the status of its image with this key; the API answers a visitor about an unused
  // suggestion image only then.
  const [uploadedClaimKey, setUploadedClaimKey] = useState<string>();
  const [imageIsDeleted, setImageIsDeleted] = useState(false);

  const [showFileDropError, setShowFileDropError] = useState(false);
  const [fileDropError, setFileDropError] = useState("");

  const {
    formState: { errors },
    register,
    setValue,
    clearErrors,
  } = useFormContext();

  const accept = settings?.accept ?? "image/*";
  const [dragVerdict, setDragVerdict] = useState<"accept" | "reject">();

  const uploadFile = async (file: File) => {
    try {
      setIsUploading(true);
      setIsUploadError(false);

      const formData = new FormData();
      formData.append("image", file);

      const cancelToken = createNewCancelToken();

      if (setActiveUploadCounter)
        setActiveUploadCounter((state: number) => state + 1);

      await axios
        .request({
          method: "post",
          url: `${config.apiUrl}/${route}`,
          cancelToken,
          withCredentials: true,
          data: formData,
          onUploadProgress: (ev) => {
            if (getCancelToken()) {
              setProgressInfo({
                loaded: ev.loaded ?? 0,
                total: ev.total ?? 0,
                percent: ev.total
                  ? Math.round((ev.loaded / (ev.total ?? 1)) * 100)
                  : 0,
              });
            }
          },
        })
        .then(({ data }: { data: unknown }) => {
          const answer = isRecord(data) ? data : {};
          const imageId = typeof answer.id === "number" ? answer.id : undefined;
          if (getCancelToken()) {
            setIsUploading(false);
            setImageIsDeleted(false);

            if (setActiveUploadCounter)
              setActiveUploadCounter((state: number) => state - 1);

            if (imageId) {
              clearErrors(name);
              setUploadedImgId(imageId);
              setUploadedClaimKey(
                typeof answer.claimKey === "string"
                  ? answer.claimKey
                  : undefined
              );
              setValue(name, imageId, {
                shouldDirty: shouldSetFormDirtyOnUpload,
              });
              // The key proves to the API that this visitor made the upload; it travels with the id, so a new
              // upload replaces both.
              setValue(`${name}ClaimKey`, answer.claimKey ?? undefined, {
                shouldDirty: shouldSetFormDirtyOnUpload,
              });
              if (typeof onUpload === "function") onUpload(imageId);
            }
          }
        })
        .catch((error) => {
          if (setActiveUploadCounter)
            setActiveUploadCounter((state: number) => state - 1);

          if (isCancel(error)) return;

          if (getCancelToken()) {
            setIsUploading(false);
            setProgressInfo(initialProgressInfo);
            setIsUploadError(true);
          }
        });
    } catch (err) {
      console.error(err);
    }
  };

  const fileUpload = useFileUpload({
    ids: { hiddenInput: `${name}_dropzone` },
    name: `${name}_dropzone`,
    accept,
    maxFiles: 1,
    acceptedFiles: NO_FILES,
    required: false,
    disabled: isDisabled,
    maxFileSize: settings?.maxFileSize ?? 1024 * 1024 * 2,
    minFileSize: settings?.minFileSize ?? 0,
    onFileAccept: ({ files }) => {
      void uploadFile(files[0]);
    },
    onFileReject: ({ files }) => {
      const [refused] = files;

      if (!refused || refused.errors.length === 0) return;

      setShowFileDropError(true);
      setFileDropError(refused.errors[0]);
      // the same file refused again has to report again
      queueMicrotask(() => fileUpload.clearRejectedFiles());
    },
  });
  const dragAccept = fileUpload.dragging && dragVerdict === "accept";
  const dragReject = fileUpload.dragging && dragVerdict === "reject";
  const dropzoneProps = fileUpload.getDropzoneProps();

  const style = useMemo(
    () => ({
      ...baseStyle,
      ...(fileUpload.dragging ? { activeStyle } : {}),
      ...(dragAccept ? acceptStyle : {}),
      ...(dragReject || showFileDropError ? rejectStyle : {}),
    }),
    [fileUpload.dragging, dragReject, dragAccept, showFileDropError]
  );

  let currentImage: Partial<ApiImageProps> = settings?.image?.id
    ? settings.image
    : {};

  if (imageIsDeleted) currentImage = {};

  const showImage = currentImage?.id || !!uploadedImgId;

  const hasMin = settings?.minFileSize && settings?.minFileSize > 0;
  const hasMax = settings?.maxFileSize && settings?.maxFileSize > 0;
  let fileSizeInfo = "";

  if (hasMin && hasMax) {
    fileSizeInfo = t(
      "imageuploader.filesizebetween",
      "Size between {{minFileSize}} and {{maxFileSize}}",
      {
        maxFileSize: humanFileSize(settings?.maxFileSize, 1),
        minFileSize: humanFileSize(settings?.minFileSize, 1),
      }
    );
  } else if (hasMax) {
    fileSizeInfo = t(
      "imageuploader.filesizebelow",
      "Size max. {{maxFileSize}}",
      {
        maxFileSize: humanFileSize(settings?.maxFileSize, 1),
      }
    );
  } else if (hasMin) {
    fileSizeInfo = t(
      "imageuploader.filesizeabove",
      "Size min. {{minFileSize}}",
      {
        maxFileSize: humanFileSize(settings?.maxFileSize, 1),
        minFileSize: humanFileSize(settings?.minFileSize, 1),
      }
    );
  }

  useEffect(() => {
    if (fileDropError === "") return;

    const timeout = setTimeout(() => {
      setFileDropError("");
      setShowFileDropError(false);
    }, 2000);

    return () => {
      clearTimeout(timeout);
    };
  }, [fileDropError]);

  let fileDropErrorMessage = "";

  switch (fileDropError) {
    case "FILE_TOO_LARGE":
      fileDropErrorMessage = t(
        "imageuploader.droperror.toolarge",
        "Chosen file is too large"
      );
      break;
    case "FILE_TOO_SMALL":
      fileDropErrorMessage = t(
        "imageuploader.droperror.toosmall",
        "Chosen file is too small"
      );
      break;
    case "TOO_MANY_FILES":
      fileDropErrorMessage = t(
        "imageuploader.droperror.toomany",
        "Only one image can be chosen"
      );
      break;
    case "FILE_INVALID_TYPE":
      fileDropErrorMessage = t(
        "imageuploader.droperror.invalidtype",
        "Type of chosen file is not accepted"
      );
      break;
  }

  const flattenedErrors = flattenErrors(errors);

  const showIdle = !isUploading || progressInfo.total < 0.01;
  const showProgress = isUploading && progressInfo.total > 0.01;
  const promptId = `${id}_prompt`;
  const sizeInfoId = `${id}_sizeinfo`;
  const dropErrorId = `${id}_droperror`;
  // the zone is named by the label only, so what it says and shows is its description
  const describedBy =
    [
      showIdle && showFileDropError ? dropErrorId : undefined,
      showIdle && !showFileDropError ? promptId : undefined,
      showIdle && fileSizeInfo ? sizeInfoId : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <Field.Root
      id={id}
      invalid={!!(flattenedErrors[name]?.message || dragReject)}
      required={isRequired}
      disabled={isDisabled}
    >
      <FieldLabel id={`${id}_label`} htmlFor={`${id}_dropzone`} mb="0.5">
        {label}
      </FieldLabel>

      {showImage && (
        <Box position="relative">
          <ApiImage
            id={uploadedImgId ?? currentImage?.id ?? undefined}
            status={currentImage?.status ?? 0}
            claimKey={uploadedImgId ? uploadedClaimKey : undefined}
            meta={currentImage?.meta}
            forceAspectRatioPB={settings?.image?.forceAspectRatioPB}
            showPlaceholder={settings?.image?.showPlaceholder}
            alt={settings?.image?.alt ?? ""}
            sizes={settings?.image?.sizes}
            objectFit={objectFit}
            objectPosition={objectPosition}
          />
        </Box>
      )}

      {!showImage && (
        <>
          <input {...fileUpload.getHiddenInputProps()} />

          <Box
            {...fileUpload.getRootProps()}
            position="relative"
            pb={`${settings?.aspectRatioPB ?? 66.66}%`}
            h="0"
            w="100%"
          >
            <Flex
              {...dropzoneProps}
              className="dropzone"
              // the zone is a button named by the label of its field, not by the machine's own "dropzone"
              aria-label={undefined}
              aria-labelledby={`${id}_label`}
              aria-describedby={describedBy}
              onKeyDown={(event) => {
                dropzoneProps.onKeyDown?.(event);
                // the picker opens on Space and Enter; the page must not scroll with it
                if (event.key === " " || event.key === "Enter")
                  event.preventDefault();
              }}
              onDragOver={(event) => {
                dropzoneProps.onDragOver?.(event);
                setDragVerdict(verdictOf(event.dataTransfer, accept));
              }}
              justifyContent="center"
              textAlign="center"
              alignItems="center"
              flexDirection="column"
              css={style}
            >
              {showIdle && (
                <>
                  {showFileDropError && (
                    <Text id={dropErrorId} color="white" fontWeight="bold">
                      {fileDropErrorMessage}
                    </Text>
                  )}
                  {!showFileDropError && (
                    <Text id={promptId} w="90%">
                      {t(
                        "imageuploader.pleasedroporclick",
                        "Drag & drop an image here, or click to select one"
                      )}
                    </Text>
                  )}

                  {fileSizeInfo && (
                    <Text id={sizeInfoId} fontSize="sm">
                      {fileSizeInfo}
                    </Text>
                  )}
                </>
              )}

              {showProgress && (
                <chakra.span fontSize="md">
                  {t("imageuploader.uploading", "Uploading")}
                  <br />
                  <chakra.span fontSize="xl">
                    {`${Math.round(
                      (progressInfo.loaded / progressInfo.total) * 100
                    )}`}
                    %
                  </chakra.span>
                </chakra.span>
              )}
            </Flex>
            {showProgress && (
              <IconButton
                position="absolute"
                top="calc({spacing.3} + 1px)"
                right="calc({spacing.3} + 1px)"
                fontSize="2xl"
                width="40px"
                height="40px"
                icon={<SVG type="cross" wrapped width={60} height={60} fill />}
                color="cm.accentLight"
                bg="transparent"
                borderColor="transparent"
                _hover={{
                  color: "cm.accentDark",
                }}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  const canceler = getCanceler();
                  if (typeof canceler === "function") canceler();
                  setIsUploading(false);
                }}
                aria-label={t("imageuploader.cancelupload", "Cancel upload")}
                title={t("imageuploader.cancelupload", "Cancel upload")}
                className="svgHover tabbedFocus"
                _focus={{
                  bg: "transparent",
                  boxShadow: "none",
                }}
              />
            )}
          </Box>
        </>
      )}
      {isUploadError && (
        <Text fontSize="sm" mt="0.5" color="red.500">
          {t(
            "imageuploader.error",
            "Unfortunately, we could not finish you upload please try again later"
          )}
        </Text>
      )}

      <input
        {...{ valid: !flattenedErrors[name]?.message ? "valid" : undefined }}
        type="hidden"
        aria-hidden="true"
        defaultValue={currentImage?.id}
        {...register(name, {
          required: isRequired,
        })}
      />

      <FieldErrorMessage error={flattenedErrors[name]?.message} />
    </Field.Root>
  );
};
