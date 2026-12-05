import { chromium, type Page } from "@playwright/test";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import { claimedLogFile } from "./network-guard";
import { MOCK_ORIGIN, NEXT_ORIGIN } from "./ports";

/**
 * One URL per page file the page tests visit (route twins included). `next dev` compiles a page on its first
 * request, and a compile that lands while another page is open can reload that page; with several workers that
 * would hit a test. The slug does not matter: the page is compiled before it asks for its data.
 */
export const WARM_ROUTES = [
  "/",
  "/en",
  "/gibt-es-nicht",
  "/en/does-not-exist",
  "/karte",
  "/en/map",
  "/touren",
  "/en/tours",
  "/ort/location-complete-de",
  "/en/location/location-complete-en",
  "/tour/tour-complete-de",
  "/en/tour/tour-complete-en",
  "/veranstaltung/event-complete-de",
  "/en/event/event-complete-en",
  "/veranstaltungen",
  "/en/events",
  "/seite/impressum",
  "/en/page/imprint",
  "/ort-vorschlagen",
  "/en/suggest-a-location",
  "/veranstaltung-vorschlagen",
  "/sitemap.xml",
  "/embed/create/search",
];

/**
 * What loads code on demand (`dynamic(`, `import(`): the quick search form (opened from the map's button, the
 * toolbar and the header), the embed code search, and the menu panel. `next dev` compiles such a chunk when it is
 * first asked for and then rebuilds the open page ("Fast Refresh", sometimes a full reload), which would hit whichever
 * test is open. One headless page opens each of them once; the pass is repeated until a whole pass is quiet: it asks
 * for no script or style file under `/_next/static/` that an earlier pass did not ask for, and the dev server pushes
 * no update to the open page over its HMR socket `/_next/hmr` (frames of the kinds `turbopack-message` and
 * `reloadPage`; Turbopack makes no `hot-update` requests, and a Fast Refresh arrives as such a frame).
 */
async function warmBrowser() {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      baseURL: NEXT_ORIGIN,
      locale: "de-DE",
      viewport: { width: 1280, height: 800 },
      proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(120_000);
    const known = new Set<string>();
    let fresh = 0;
    let pushed = 0; // updates the dev server pushed to the open page during the pass
    page.on("websocket", (ws) => {
      if (new URL(ws.url()).pathname !== "/_next/hmr") return;
      ws.on("framereceived", ({ payload }) => {
        if (typeof payload !== "string") return;
        try {
          const { type } = JSON.parse(payload) as { type?: string };
          // `built` is not counted: the server sends it on every connect, whatever changed
          if (type === "turbopack-message" || type === "reloadPage")
            pushed += 1;
        } catch {
          // not a JSON frame
        }
      });
    });
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (!/^\/_next\/static\/.+\.(js|css)$/.test(url.pathname)) return;
      if (!known.has(url.pathname)) {
        known.add(url.pathname);
        fresh += 1;
      }
    });

    const settled = async (p: Page) => p.waitForLoadState("networkidle");

    let consentAnswered = false;
    const pass = async () => {
      // consent banner, map, quick search and a result (a client-side navigation to a page)
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto("/gibt-es-nicht");
      const banner = page.getByRole("region", { name: "Nutzungsverlauf" });
      // the first pass answers the banner; the choice is stored in the context, so later passes find none
      if (!consentAnswered) {
        await banner.getByRole("button", { name: "Nein, danke" }).click();
        consentAnswered = true;
      }
      await page
        .locator(".maplibregl-canvas")
        .first()
        .waitFor({ state: "visible" });
      await page
        .locator('button[aria-controls="search"][aria-expanded="false"]')
        .click();
      await page.getByRole("textbox", { name: "Search" }).fill("Location:");
      await page.locator('a[href="/ort/location-complete-de"]').click();
      await page.waitForURL(/\/ort\/location-complete-de$/);
      await settled(page);

      // the embed code search and the mobile menu
      await page.goto("/embed/create/search");
      await settled(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/en/does-not-exist");
      await page
        .getByRole("navigation", { name: "toolbar" })
        .getByRole("button", { name: "Open menu" })
        .click();
      await page
        .getByRole("navigation", { name: "primary navigation" })
        .waitFor({ state: "visible" });
      await settled(page);
    };

    for (let attempt = 1; attempt <= 6; attempt++) {
      fresh = 0;
      pushed = 0;
      await pass();
      // the first pass asks for every file for the first time, so it cannot show that the compile has settled
      if (attempt > 1 && fresh === 0 && pushed === 0) return;
    }
    throw new Error(
      "global setup: the dev server kept rebuilding pages in six warm-up passes"
    );
  } finally {
    await browser.close();
  }
}

const post = async (path: string, body?: unknown) => {
  const res = await fetch(`${MOCK_ORIGIN}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok)
    throw new Error(
      `global setup: POST ${path} answered ${res.status}: ${await res.text()}`
    );
};

/** What the Next.js server asked of the mock, and what the server-side guard refused, since the log was last emptied. */
async function serverProblems(): Promise<string[]> {
  const problems: string[] = [];
  const res = await fetch(`${MOCK_ORIGIN}/__run-unmatched`);
  if (!res.ok)
    throw new Error(
      `global setup: GET /__run-unmatched answered ${res.status}`
    );
  for (const r of (await res.json()) as {
    method: string;
    path: string;
    key: string;
  }[]) {
    problems.push(
      `mock-api: unmatched request from the server: ${r.method} ${r.path} [${r.key}]`
    );
  }
  const guardLog = process.env.CM_NET_GUARD_LOG;
  if (guardLog && existsSync(guardLog))
    problems.push(
      ...readFileSync(guardLog, "utf8").split("\n").filter(Boolean)
    );
  return problems;
}

export default async function globalSetup() {
  if (process.env.CM_PAGE_SERVER === "prod") {
    // The production build rendered its pages through the mock before this runs (the web server command emptied the
    // guard log first): whatever it asked in vain or was refused would leave an empty or missing page unnoticed.
    const problems = await serverProblems();
    if (problems.length) {
      throw new Error(
        `the production build made requests that nothing answered (${problems.length}):\n  ${problems.join("\n  ")}`
      );
    }
    return; // the world is loaded since the mock started; a production build has nothing to compile on demand
  }

  // the dev pass: what the warm-up asks does not count for the run-level check (global-teardown.ts)
  const emptyGuardLog = () => {
    const guardLog = process.env.CM_NET_GUARD_LOG;
    if (!guardLog) return;
    mkdirSync(dirname(guardLog), { recursive: true });
    writeFileSync(guardLog, "");
    rmSync(claimedLogFile(guardLog), { force: true });
  };
  emptyGuardLog();
  for (const route of WARM_ROUTES) {
    const started = Date.now();
    const res = await fetch(`${NEXT_ORIGIN}${route}`, {
      signal: AbortSignal.timeout(180_000),
    });
    await res.arrayBuffer(); // the status does not matter; the compile does
    if (process.env.CM_TEST_VERBOSE)
      console.log(`warm-up ${route}: ${Date.now() - started} ms`);
  }
  await warmBrowser();
  await post("/__reset", { clearServerRows: true }); // the world is loaded for the pass
  emptyGuardLog();
}
