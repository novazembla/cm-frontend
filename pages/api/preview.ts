import type { NextApiRequest, NextApiResponse } from "next";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (
    req.query.secret !== process.env.PREVIEW_SECRET ||
    !req.query.slug ||
    !req.query.token
  ) {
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
