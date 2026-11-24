import { MOCK_ORIGIN, NEXT_ORIGIN } from "./ports";

/** Routes the page tests use; later steps add theirs. Compiled once here, so no test pays for a cold compile. */
export const WARM_ROUTES = ["/404", "/veranstaltungen", "/veranstaltung/smoke-event", "/karte"];

const post = async (path: string, body?: unknown) => {
  const res = await fetch(`${MOCK_ORIGIN}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`global setup: POST ${path} answered ${res.status}: ${await res.text()}`);
};

export default async function globalSetup() {
  await post("/__scenario", { name: "smoke", mapStyle: "flat" });
  for (const route of WARM_ROUTES) {
    const started = Date.now();
    const res = await fetch(`${NEXT_ORIGIN}${route}`, { signal: AbortSignal.timeout(180_000) });
    await res.arrayBuffer(); // the status does not matter; the compile does
    if (process.env.CM_TEST_VERBOSE) console.log(`warm-up ${route}: ${Date.now() - started} ms`);
  }
  await post("/__reset");
}
