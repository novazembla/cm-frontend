import { createDecipheriv } from "node:crypto";

// A preview ticket is made by the API: "v1." and the base64url text of
// iv (12 bytes) + ciphertext + tag (16 bytes), AES-256-GCM, over JSON.
const PREFIX = "v1.";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const ASSOCIATED_DATA = Buffer.from("cm-preview-ticket:v1");
const BODY_PATTERN = /^[A-Za-z0-9_-]+$/;
const KEY_PATTERN = /^[0-9a-fA-F]{64}$/;

export type OpenedPreviewTicket = { token: string; path: string };

/** The key from its setting: exactly 64 hex characters, else `null` (a short or odd text must never become a short key). */
export function parsePreviewKey(value: string | undefined): Buffer | null {
  if (typeof value !== "string" || !KEY_PATTERN.test(value)) return null;
  return Buffer.from(value, "hex");
}

/**
 * Opens a ticket. Returns the preview token and the site path, or `null` for anything
 * that is not a ticket of this key that has not expired (`nowSeconds` is unix seconds).
 */
export function openPreviewTicket(
  ticket: unknown,
  key: Buffer,
  nowSeconds: number
): OpenedPreviewTicket | null {
  if (typeof ticket !== "string" || !ticket.startsWith(PREFIX)) return null;
  const body = ticket.slice(PREFIX.length);
  // Node's base64url decoder skips characters outside the alphabet, so they are refused first.
  if (!BODY_PATTERN.test(body)) return null;
  const bytes = Buffer.from(body, "base64url");
  if (bytes.length < IV_LENGTH + TAG_LENGTH + 1) return null;

  let plain: string;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(0, IV_LENGTH),
      { authTagLength: TAG_LENGTH }
    );
    decipher.setAAD(ASSOCIATED_DATA);
    decipher.setAuthTag(bytes.subarray(bytes.length - TAG_LENGTH));
    plain = Buffer.concat([
      decipher.update(bytes.subarray(IV_LENGTH, bytes.length - TAG_LENGTH)),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }

  let data: unknown;
  try {
    data = JSON.parse(plain);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { token, path, exp } = data as Record<string, unknown>;
  if (
    typeof token !== "string" ||
    typeof path !== "string" ||
    typeof exp !== "number" ||
    !Number.isInteger(exp)
  )
    return null;
  if (exp <= nowSeconds) return null;
  return { token, path };
}
