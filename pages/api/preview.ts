import { timingSafeEqual } from "node:crypto";
import type { NextApiRequest, NextApiResponse } from "next";

// The secret must be configured and given once as text; an unset secret never matches a missing one.
const isSecretValid = (given: unknown) => {
  const expected = process.env.PREVIEW_SECRET;
  if (!expected || typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isSecretValid(req.query.secret) || !req.query.slug || !req.query.token) {
    return res.status(401).json({ message: "Invalid token" });
  }

  // Enable Preview Mode by setting the cookies
  res.setPreviewData(
    {
      accessToken: req.query.token,
    },
    {
      maxAge: 60 * 15, // The preview mode cookies expires in 15 minutes hour
    }
  );

  // Redirect only to a path on this site: one "/" that is not followed by
  // another "/" or a "\" (browsers read both as a host), anything else goes home.
  const slug = req.query.slug;
  // Tabs and line breaks are dropped by browsers ("/<tab>/host" would become "//host").
  const isSitePath =
    // biome-ignore lint/suspicious/noControlCharactersInRegex: the control characters are exactly what the path must not contain
    typeof slug === "string" && /^\/(?![/\\])[^\u0000-\u001f]*$/.test(slug);

  res.redirect(isSitePath ? slug : "/");
}
