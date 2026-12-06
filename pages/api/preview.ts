import type { NextApiRequest, NextApiResponse } from "next";
import { openPreviewTicket, parsePreviewKey } from "~/utils/previewTicket";

let keyProblemLogged = false;

// The route stays up without a usable key: it answers 401, and the problem is logged once (never the value).
function previewKey() {
  const key = parsePreviewKey(process.env.PREVIEW_KEY);
  if (!key && !keyProblemLogged) {
    keyProblemLogged = true;
    console.error(
      "PREVIEW_KEY is missing or is not 64 hex characters: preview links are refused"
    );
  }
  return key;
}

let originProblemLogged = false;

/**
 * The admin app's origin from its setting, in the form a browser sends it (lower-case host, no default port),
 * or `null` when the setting is not an http(s) origin: no path (one trailing slash is allowed), query, fragment or user info.
 */
export function parsePreviewOrigin(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.pathname !== "/" || url.search || url.hash) return null;
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

// Without a usable origin every post is refused (403); the site keeps serving and the problem is logged once.
function previewOrigin() {
  const origin = parsePreviewOrigin(process.env.PREVIEW_ORIGIN);
  if (!origin && !originProblemLogged) {
    originProblemLogged = true;
    console.error(
      "PREVIEW_ORIGIN is missing or is not an origin (scheme://host[:port]): preview posts are refused"
    );
  }
  return origin;
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed" });
  }

  // Only the admin app may post a ticket: otherwise any site could post a ticket of its own
  // account and put a visitor into preview mode. A browser sets Origin on every cross-origin post.
  const allowed = previewOrigin();
  if (!allowed || req.headers?.origin !== allowed) {
    return res.status(403).json({ message: "Forbidden origin" });
  }

  const key = previewKey();
  const opened = key
    ? openPreviewTicket(req.body?.ticket, key, Math.floor(Date.now() / 1000))
    : null;
  if (!opened) {
    return res.status(401).json({ message: "Invalid ticket" });
  }

  // Redirect only to a path on this site: one "/" that is not followed by
  // another "/" or a "\" (browsers read both as a host), anything else goes home.
  // Only printable ASCII may follow: tabs and line breaks are dropped by browsers
  // ("/<tab>/host" would become "//host"), and a character the HTTP header cannot
  // carry would make the redirect fail after the cookies were already set.
  const path = opened.path;
  const target = /^\/(?![/\\])[\u0020-\u007e]*$/.test(path) ? path : "/";

  // Enable Preview Mode by setting the cookies
  res.setPreviewData(
    { accessToken: opened.token },
    {
      maxAge: 60 * 15, // The preview mode cookies expire in 15 minutes
    }
  );

  // 303 makes the browser follow the POST with a GET.
  res.redirect(303, target);
}
