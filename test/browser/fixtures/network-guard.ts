import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import type { BrowserContext } from "@playwright/test";

/** Loopback ports page tests may reach: Next.js (4501, 4502 for e2e), the mock API and the map container. */
const ALLOWED_PORTS = new Set(["4501", "4502", "4580", "4590"]);

export function isAllowedUrl(href: string): boolean {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "ws:") return false;
  return url.hostname === "127.0.0.1" && ALLOWED_PORTS.has(url.port);
}

export type Guard = {
  /** Returns the refused server-side connections (lines of the preload's log) not taken yet and forgets them. */
  takeServerRefused(): string[];
  /** Returns the blocked URLs seen so far and forgets them, so the teardown check passes. */
  takeBlocked(): string[];
};

/**
 * Aborts every request and WebSocket that does not go to 127.0.0.1 on an allowed port.
 * `fallback` lets a spec's own routes keep working; call it before any page exists.
 */
export async function installGuard(
  context: BrowserContext,
  server: { serial: boolean; newLines(): string[] }
): Promise<{ guard: Guard; blocked: string[] }> {
  const blocked: string[] = [];

  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (isAllowedUrl(url)) return route.fallback();
    blocked.push(url);
    return route.abort("blockedbyclient");
  });

  await context.routeWebSocket(
    (url) => !isAllowedUrl(url.href),
    (ws) => {
      blocked.push(ws.url());
      return ws.close();
    }
  );

  const guard: Guard = {
    takeBlocked: () => blocked.splice(0, blocked.length),
    takeServerRefused: () => {
      if (!server.serial)
        throw new Error(
          "the server's refusals carry no test id: only a serial project can take them"
        );
      return server.newLines();
    },
  };
  return { guard, blocked };
}

/** Closes every page of the context, so no late request can escape the checks that follow. */
export async function closePages(context: BrowserContext) {
  await Promise.all(
    context.pages().map((page) => page.close().catch(() => undefined))
  );
}

/** Where the lines that a serial test read and answered for are copied to; the run-level check leaves them out. */
export const claimedLogFile = (file: string) => `${file}.claimed`;

/**
 * Reads what the server-side guard (net-guard-preload.cjs) appended to its log file since `start()`.
 * The server's refusals carry no test id, so only a serial test (it owns the Next.js server while it runs) can
 * take them as its own, and the lines it reads count as taken. In a parallel project nothing is attributable:
 * the lines stay for the run-level check (global-teardown.ts), and `newLines` returns none.
 */
export function serverGuardLog(serial = true) {
  const file = process.env.CM_NET_GUARD_LOG;
  const size = () => (file && existsSync(file) ? statSync(file).size : 0);
  let from = size();
  return {
    serial,
    newLines(): string[] {
      if (!serial) return [];
      const to = size();
      if (!file || to <= from) return [];
      const start = from;
      from = to;
      const lines = readFileSync(file)
        .subarray(start, to)
        .toString("utf8")
        .split("\n")
        .filter(Boolean);
      if (lines.length)
        appendFileSync(claimedLogFile(file), `${lines.join("\n")}\n`);
      return lines;
    },
  };
}
