// Runs before the mock API starts and stops the run early, with a plain message, when
// something the page tests need is missing.
import net from "node:net";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const MOCK_PORT = 4580;
const NEXT_PORT = 4501;

const fail = (message) => {
  process.stderr.write(`\npreflight: ${message}\n\n`);
  process.exit(1);
};

const portFree = (port) =>
  new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
  });

if (!(await portFree(MOCK_PORT))) {
  fail(`port ${MOCK_PORT} (mock API) is already in use. Stop the process that holds it: lsof -iTCP:${MOCK_PORT} -sTCP:LISTEN`);
}
if (!(await portFree(NEXT_PORT))) {
  fail(`port ${NEXT_PORT} (Next.js for page tests) is already in use. Stop the process that holds it: lsof -iTCP:${NEXT_PORT} -sTCP:LISTEN`);
}

const mapOk = await new Promise((resolve) => {
  const req = http.get("http://127.0.0.1:4590/culturemap.json", { timeout: 3000 }, (res) => {
    res.resume();
    resolve(res.statusCode === 200);
  });
  req.on("timeout", () => req.destroy());
  req.on("error", () => resolve(false));
});
if (!mapOk) {
  fail(
    "the map container from cm-map is not running on 127.0.0.1:4590; run `docker compose up -d` in cm-map (Docker must be running)"
  );
}

// `next dev` keeps .next/trace open; a second Next process in this repo would corrupt the shared .next.
const trace = join(root, ".next", "trace");
if (existsSync(trace)) {
  let holders = "";
  try {
    holders = execFileSync("lsof", ["-t", trace], { encoding: "utf8" }).trim();
  } catch {
    // lsof exits 1 when nothing holds the file open
  }
  if (holders) {
    fail(
      `another process (pid ${holders.split("\n").join(", ")}) has .next/trace open: a Next.js dev server of this repo is running. Stop it; page tests share .next/ and cannot run beside \`npm run dev\`.`
    );
  }
}
