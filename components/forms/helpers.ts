/** One error of a form field as the yup resolver reports it: a translation key with its values, or a text. */
export type FlatFieldError = {
  message?: string | { key: string; values: unknown };
};

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};

/**
 * The errors of react-hook-form by field name; the errors of a list of rows by `list[index].field`.
 * The values are what the form library stored, so they are read as the shape the fields use.
 */
export const flattenErrors = (
  errors: unknown
): Record<string, FlatFieldError | undefined> => {
  const all = asRecord(errors);
  const flat: Record<string, unknown> = {};
  for (const key of Object.keys(all)) {
    const entry = all[key];
    if (!Array.isArray(entry)) {
      flat[key] = entry;
      continue;
    }
    for (const idx of Object.keys(entry)) {
      const row = entry[Number(idx)];
      if (!row) continue;
      const fields = asRecord(row);
      for (const error of Object.keys(fields))
        flat[`${key}[${idx}].${error}`] = fields[error];
    }
  }
  return flat as Record<string, FlatFieldError | undefined>;
};
