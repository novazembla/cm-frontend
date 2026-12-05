// Preloaded into every Node process of the page-test Next.js server (via NODE_OPTIONS).
// Refuses every socket connection that does not go to 127.0.0.1 or a unix socket: undici fetch, http(s),
// tls and everything else end up in net.Socket.prototype.connect.
const net = require("node:net");
const fs = require("node:fs");
const path = require("node:path");

// Only the IPv4 loopback address (and unix sockets, below). A connection without a host counts as "localhost" and is refused too.
// If Next.js turns out to need another name, add it here: it is the one line that decides.
const LOOPBACK = new Set(["127.0.0.1"]);
const originalConnect = net.Socket.prototype.connect;

/** Returns "ipc" or the host a connect() call is aimed at. */
function targetOf(args) {
  let first = args[0];
  if (Array.isArray(first)) first = first[0]; // the internal normalised form [options, cb]
  if (first !== null && typeof first === "object") {
    if (first.path) return { ipc: true };
    return { host: first.host ?? "localhost", port: first.port };
  }
  if (
    typeof first === "number" ||
    (typeof first === "string" && /^\d+$/.test(first))
  ) {
    return {
      host: typeof args[1] === "string" ? args[1] : "localhost",
      port: first,
    };
  }
  return { ipc: true }; // a path string
}

net.Socket.prototype.connect = function guardedConnect(...args) {
  const target = targetOf(args);
  if (
    !target.ipc &&
    !LOOPBACK.has(String(target.host).replace(/^\[|\]$/g, ""))
  ) {
    const message = `network guard (server): ${target.host}:${target.port}`;
    process.stderr.write(`${message}\n`);
    // The app may catch the error; the test run reads this file and fails the test anyway.
    const logFile = process.env.CM_NET_GUARD_LOG;
    if (logFile) {
      try {
        fs.mkdirSync(path.dirname(logFile), { recursive: true });
        fs.appendFileSync(logFile, `${message}\n`);
      } catch {
        // the stderr line above stays
      }
    }
    throw new Error(message);
  }
  return originalConnect.apply(this, args);
};

// Next.js's dev server asks the npm registry which Next.js version is the latest, when the first browser connects to its
// HMR socket (the "version staleness" of the dev overlay). No setting turns that off, and the guard above refuses the
// connection. That one request is answered here with "the installed version is the latest" before any socket exists, so
// the guard itself stays as strict as it was and every other request still reaches it.
const VERSION_CHECK_URL = "https://registry.npmjs.org/-/package/next/dist-tags";
const originalFetch = globalThis.fetch;
if (typeof originalFetch === "function") {
  globalThis.fetch = function fetchWithVersionCheckAnswered(input, init) {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input?.url;
    if (url === VERSION_CHECK_URL) {
      let installed = "0.0.0";
      try {
        installed = require(
          require.resolve("next/package.json", { paths: [process.cwd()] })
        ).version;
      } catch {
        // the answer then says 0.0.0
      }
      return Promise.resolve(
        new Response(JSON.stringify({ latest: installed, canary: installed }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    }
    return originalFetch.call(this, input, init);
  };
}
