import type { BrowserContext } from "@playwright/test";
import { apiPort, MAP_PORT, NEXT_PORT } from "./env";

/** The only places an e2e browser may talk to: the dev server, the API and the map container, all on 127.0.0.1. */
export function allowedPorts(): Set<string> {
  return new Set([String(NEXT_PORT), apiPort(), String(MAP_PORT)]);
}

export function isAllowedUrl(href: string, ports = allowedPorts()): boolean {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "ws:") return false;
  return url.hostname === "127.0.0.1" && ports.has(url.port);
}

/** Aborts every request and WebSocket that does not go to an allowed 127.0.0.1 port and returns what it refused. */
export async function installGuard(context: BrowserContext): Promise<string[]> {
  const ports = allowedPorts();
  const blocked: string[] = [];
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (isAllowedUrl(url, ports)) return route.fallback();
    blocked.push(url);
    return route.abort("blockedbyclient");
  });
  await context.routeWebSocket(
    (url) => !isAllowedUrl(url.href, ports),
    (ws) => {
      blocked.push(ws.url());
      return ws.close();
    }
  );
  return blocked;
}
