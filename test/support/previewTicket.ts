import { createCipheriv, randomBytes } from "node:crypto";

/** The test value of PREVIEW_KEY, the same in the API's test setup and in every server this repo starts for tests. */
export const TEST_PREVIEW_KEY =
  "7e577e577e577e577e577e577e577e577e577e577e577e577e577e577e577e57";

/** The test value of PREVIEW_ORIGIN: the origin the admin app posts from. Nothing listens there; the tests only name it. */
export const TEST_PREVIEW_ORIGIN = "http://127.0.0.1:4503";

type Claims = { token: string; path: string; exp: number };

/**
 * Seals a preview ticket the way the API does: "v1." and base64url of iv + ciphertext + tag,
 * AES-256-GCM with the associated data "cm-preview-ticket:v1", over the claims as JSON.
 * `exp` is unix seconds, so a test that talks to a server with a pinned clock passes its own.
 */
export function sealPreviewTicket(
  claims: Partial<Claims> & { exp: number },
  keyHex = TEST_PREVIEW_KEY
): string {
  return sealRaw(
    JSON.stringify({ token: "preview-token", path: "/", ...claims }),
    keyHex
  );
}

/** Seals any text, for the tickets whose content is wrong. */
export function sealRaw(plain: string, keyHex = TEST_PREVIEW_KEY): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(keyHex, "hex"), iv);
  cipher.setAAD(Buffer.from("cm-preview-ticket:v1"));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1.${Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url")}`;
}
