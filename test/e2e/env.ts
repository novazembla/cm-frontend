/**
 * What the e2e config and the specs share: the ports, the mode of the run and the address of the API.
 * `scripts/test/run-e2e.mjs` sets CM_E2E_MODE and CM_E2E_API_URL (and, in source mode, CM_E2E_MONOREPO_DIR)
 * after its own checks; the config checks the address again.
 */
export const NEXT_PORT = 4502;
export const MAP_PORT = 4590;
/** The port `npm run e2e:serve-api` of the monorepo serves on. */
export const SOURCE_API_PORT = 4599;

/** The API's CORS allows only the origin `http://127.0.0.1:4502` (not `localhost`). */
export const NEXT_ORIGIN = `http://127.0.0.1:${NEXT_PORT}`;
export const MAP_ORIGIN = `http://127.0.0.1:${MAP_PORT}`;
/** The key that opens preview tickets, the same test value as in the API that serves the e2e tests. */
export const PREVIEW_KEY =
  "7e577e577e577e577e577e577e577e577e577e577e577e577e577e577e577e57";

/**
 * The origin the admin app posts from: PREVIEW_ORIGIN of the e2e server. Nothing listens there; a test serves a page
 * for it (a routed response), so the browser sends this Origin with the form post, as it does from the admin app.
 */
export const ADMIN_ORIGIN = "http://127.0.0.1:4503";

export type E2eMode = "source" | "url";

export function e2eMode(): E2eMode {
  const mode = process.env.CM_E2E_MODE;
  if (mode !== "source" && mode !== "url") {
    throw new Error(
      "CM_E2E_MODE is not set: start the e2e tests with `npm run test:e2e` or `npm run test:e2e:url`"
    );
  }
  return mode;
}

/** The API's origin: `http://127.0.0.1:<port>` and nothing else. */
export function apiOrigin(): string {
  const raw = process.env.CM_E2E_API_URL;
  if (!raw)
    throw new Error(
      "CM_E2E_API_URL is not set: start the e2e tests with `npm run test:e2e` or `npm run test:e2e:url`"
    );
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`CM_E2E_API_URL is not a URL: ${JSON.stringify(raw)}`);
  }
  if (
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    url.port === ""
  ) {
    throw new Error(
      `CM_E2E_API_URL must be http://127.0.0.1:<port> (the API allows only that origin), not ${raw}`
    );
  }
  return url.origin;
}

export const apiPort = (): string => new URL(apiOrigin()).port;
