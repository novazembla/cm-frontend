import { useSyncExternalStore } from "react";

/** The site's origin: the configured address, or the address of the page when none is configured. Browser only. */
export const siteOrigin = (baseUrl: string) =>
  baseUrl || window.location.origin;

// "https://…", "http://…": an address that names its own scheme and host
const hasScheme = (url: string) => /^[a-z][a-z\d+.-]*:\/\//i.test(url);

/**
 * A path as an absolute address on the page's own origin. An address that already is absolute stays exactly as it is
 * (no re-encoding), and nothing here throws on an odd value. Browser only.
 */
export const absoluteUrl = (pathOrUrl: string) => {
  if (hasScheme(pathOrUrl)) return pathOrUrl;
  const separator = pathOrUrl.startsWith("/") ? "" : "/";
  return `${window.location.origin}${separator}${pathOrUrl}`;
};

// nothing changes after the mount, so there is nothing to subscribe to
const subscribeNothing = () => () => undefined;

/**
 * The same as `absoluteUrl` for text that is rendered on the server too. The server and the first browser render show
 * the text as given, so that both match; once the page is mounted the absolute address replaces it.
 */
export const useAbsoluteUrl = (pathOrUrl: string) => {
  // false on the server and while the browser takes the page over, true afterwards
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  );
  return mounted ? absoluteUrl(pathOrUrl) : pathOrUrl;
};
