import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { NEXT_ORIGIN } from "../fixtures/ports";
import { expect, test } from "../fixtures";

const preload = resolve(__dirname, "../net-guard-preload.cjs");

test.use({ scenario: "smoke" });

test.describe("network guard", { tag: ["@desktop"] }, () => {
  test("a request to a non-loopback host is aborted and reported", async ({
    page,
    guard,
  }) => {
    await page.setContent("<!doctype html><title>guard</title>");

    const outcome = await page.evaluate(() =>
      fetch("http://example.invalid/x").then(
        () => "reached",
        (e) => `failed: ${e.message}`
      )
    );

    expect(outcome).toMatch(/^failed/);
    expect(guard.takeBlocked()).toEqual(["http://example.invalid/x"]);
  });

  test("a WebSocket to a non-loopback host is closed", async ({
    page,
    guard,
  }) => {
    await page.setContent("<!doctype html><title>guard</title>");

    const outcome = await page.evaluate(
      () =>
        new Promise<string>((done) => {
          const ws = new WebSocket("ws://example.invalid/socket");
          ws.onopen = () => undefined; // routed sockets may open before the guard closes them
          ws.onclose = () => done("closed");
          ws.onerror = () => done("error");
        })
    );

    expect(["closed", "error"]).toContain(outcome);
    expect(guard.takeBlocked()).toEqual(["ws://example.invalid/socket"]);
  });

  test("the dev server's HMR socket passes the guard and stays open", async ({
    page,
    guard,
  }) => {
    const hmrLogs: string[] = [];
    page.on("console", (m) => hmrLogs.push(m.text()));
    // listen from the moment the socket exists, so the first frame cannot be missed
    const firstFrame = new Promise<{ closed: () => boolean }>((done) => {
      page.on("websocket", (ws) => {
        if (ws.url() === "ws://127.0.0.1:4501/_next/hmr") {
          ws.on("framereceived", () => done({ closed: () => ws.isClosed() }));
        }
      });
    });

    await page.goto(`${NEXT_ORIGIN}/404`);
    const socket = await firstFrame;

    expect(socket.closed()).toBe(false);
    expect(
      hmrLogs.filter((t) => /\[HMR\].*(disconnect|connection lost)/i.test(t))
    ).toEqual([]);
    expect(guard.takeBlocked()).toEqual([]);
  });

  test("the guard is active in the Next.js server process, and its refusals reach the test", async ({
    request,
    mock,
    guard,
  }) => {
    // the sitemap route fetches from the API server-side; the mock redirects that fetch to a remote host
    await mock.override("GET /sitemap/sitemap_index.xml", {
      status: 302,
      body: "",
      headers: { location: "http://192.0.2.1/sitemap.xml" },
    });

    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(500); // the route caught the refusal, as an app may; the log still shows it

    expect(guard.takeServerRefused()).toEqual([
      "network guard (server): 192.0.2.1:80",
    ]);
  });

  test("the server-side guard refuses a non-loopback connect", () => {
    // The script replaces net.Socket.prototype.connect by a stub, loads the preload on top of it
    // and tries several connects. No real socket is opened: the stub only records its calls.
    const script = `
      const net = require("node:net");
      const reached = [];
      net.Socket.prototype.connect = function (...args) { reached.push(args); return this; };
      require(${JSON.stringify(preload)});
      const outcome = {};
      const attempts = {
        remotePortHost: () => new net.Socket().connect(80, "192.0.2.1"),
        remoteOptions: () => new net.Socket().connect({ host: "example.invalid", port: 443 }),
        httpsGet: () => new Promise((done, fail) => require("node:https").get("https://example.invalid/", () => done()).on("error", fail)),
        tlsConnect: () => require("node:tls").connect({ host: "example.invalid", port: 443 }),
        undiciFetch: () => fetch("http://192.0.2.1/"),
        loopback: () => new net.Socket().connect(4580, "127.0.0.1"),
        ipc: () => new net.Socket().connect({ path: "/tmp/cm-guard-test.sock" }),
      };
      (async () => {
        let reachedAfterRemote = 0;
        for (const [name, run] of Object.entries(attempts)) {
          try { await run(); outcome[name] = "allowed"; } catch (e) { outcome[name] = (e.cause && e.cause.message) || e.message; }
          if (name === "undiciFetch") reachedAfterRemote = reached.length;
        }
        process.stdout.write(JSON.stringify({ outcome, reachedAfterRemote, reached: reached.length }));
      })();
    `;
    const run = spawnSync(process.execPath, ["-e", script], {
      encoding: "utf8",
      env: { PATH: process.env.PATH ?? "", NODE_ENV: "test" },
    });

    expect(run.status).toBe(0);
    const { outcome, reachedAfterRemote, reached } = JSON.parse(run.stdout);
    expect(outcome).toEqual({
      remotePortHost: "network guard (server): 192.0.2.1:80",
      remoteOptions: "network guard (server): example.invalid:443",
      httpsGet: "network guard (server): example.invalid:443",
      tlsConnect: "network guard (server): example.invalid:443",
      undiciFetch: "network guard (server): 192.0.2.1:80",
      loopback: "allowed",
      ipc: "allowed",
    });
    expect(reachedAfterRemote).toBe(0); // no remote connect, whatever the client library, got to the stub
    expect(reached).toBe(2); // only the loopback and the IPC connect did
    expect(run.stderr).toContain("network guard (server): 192.0.2.1:80");
    expect(run.stderr).toContain("network guard (server): example.invalid:443");
  });
});
