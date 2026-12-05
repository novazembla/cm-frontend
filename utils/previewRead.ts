/** The token `/api/preview` stored in the preview data, as it was stored (it is sent on unchanged). */
export const previewAccessToken = (previewData: unknown): unknown =>
  typeof previewData === "object" &&
  previewData !== null &&
  "accessToken" in previewData
    ? previewData.accessToken
    : undefined;
