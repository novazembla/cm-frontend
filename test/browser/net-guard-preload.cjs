// Preloaded into every Node process of the page-test Next.js server (via NODE_OPTIONS).
// Refuses every socket connection that does not go to this machine: undici fetch, http(s),
// tls and everything else end up in net.Socket.prototype.connect.
const net = require("node:net");
const fs = require("node:fs");
const path = require("node:path");

const LOOPBACK = new Set(["127.0.0.1", "::1", "localhost"]);
const originalConnect = net.Socket.prototype.connect;

/** Returns "ipc" or the host a connect() call is aimed at. */
function targetOf(args) {
  let first = args[0];
  if (Array.isArray(first)) first = first[0]; // the internal normalised form [options, cb]
  if (first !== null && typeof first === "object") {
    if (first.path) return { ipc: true };
    return { host: first.host ?? "localhost", port: first.port };
  }
  if (typeof first === "number" || (typeof first === "string" && /^\d+$/.test(first))) {
    return { host: typeof args[1] === "string" ? args[1] : "localhost", port: first };
  }
  return { ipc: true }; // a path string
}

net.Socket.prototype.connect = function guardedConnect(...args) {
  const target = targetOf(args);
  if (!target.ipc && !LOOPBACK.has(String(target.host).replace(/^\[|\]$/g, ""))) {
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
