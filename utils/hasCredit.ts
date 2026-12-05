/**
 * True when an image credit has something to show: a non-blank string, or an
 * object (one value per language) with at least one non-blank value. The API
 * sends null for an image without a credit.
 */
export const hasCredit = (credits: unknown): boolean => {
  if (typeof credits === "string") return credits.trim().length > 0;
  if (credits && typeof credits === "object") {
    return Object.values(credits).some(
      (value) => typeof value === "string" && value.trim().length > 0
    );
  }
  return false;
};
