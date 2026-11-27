const ALLOWED_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

/**
 * Returns the address when it may be used as a link target (http, https,
 * mailto, tel), otherwise null. Anything that does not parse as an absolute
 * URL gives null as well, so the caller shows it as plain text.
 */
export const getSafeHref = (value: unknown): string | null => {
  if (typeof value !== "string") return null;

  const href = value.trim();
  if (!href) return null;

  try {
    return ALLOWED_PROTOCOLS.includes(new URL(href).protocol) ? href : null;
  } catch {
    return null;
  }
};
