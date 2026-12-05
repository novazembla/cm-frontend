import { describe, expect, it } from "vitest";
import {
  NextHoldersUnavailable,
  nextHolders,
} from "../../scripts/test/next-holders.mjs";

const ROOT = "/repo";
const none = {
  lockHolders: () => [],
  listeners: () => [],
  serverPids: () => [],
  cwdOf: () => ROOT,
  distDirOf: () => null,
  parentOf: () => "1",
};
const holders = (probes: object, distDir = ".next-pagetest"): string[] =>
  nextHolders(ROOT, distDir, { ...none, ...probes });

describe("next-holders: a running `next start`", () => {
  it("reports nothing when no server runs", () => {
    expect(holders({})).toEqual([]);
  });

  it("reports a server found by its command line when its environment names this folder", () => {
    expect(
      holders({ serverPids: () => ["41"], distDirOf: () => ".next-pagetest" })
    ).toEqual(["41"]);
  });

  it("reads the folder from the parent when the server's own environment is unreadable", () => {
    const env: Record<string, string | null> = {
      "41": null,
      "40": ".next-pagetest",
    };
    const probes = {
      serverPids: () => ["41"],
      parentOf: (pid: string) => (pid === "41" ? "40" : "1"),
      distDirOf: (pid: string) => env[pid] ?? null,
    };
    expect(holders(probes)).toEqual(["41"]);
    env["40"] = ".next-e2e";
    expect(holders(probes)).toEqual([]);
    env["40"] = "";
    expect(holders(probes, ".next")).toEqual(["41"]);
  });

  it("does not count a server when no environment is readable and it is not on a rig port", () => {
    expect(holders({ serverPids: () => ["41"], parentOf: () => "1" })).toEqual(
      []
    );
  });

  it("counts a server on a rig port when no environment is readable", () => {
    expect(
      holders({
        serverPids: () => ["41"],
        listeners: (port: number) => (port === 4502 ? ["41"] : []),
      })
    ).toEqual(["41"]);
  });

  it("reports a node process that listens on a rig port", () => {
    const listeners = (port: number) => (port === 4501 ? ["52"] : []);
    expect(holders({ listeners })).toEqual(["52"]);
    const e2e = (port: number) => (port === 4502 ? ["53"] : []);
    expect(holders({ listeners: e2e })).toEqual(["53"]);
  });

  it("ignores a server whose working folder is another repo", () => {
    expect(
      holders({ serverPids: () => ["41"], cwdOf: () => "/other" })
    ).toEqual([]);
  });

  it("ignores a server whose environment names another build folder", () => {
    expect(
      holders({ serverPids: () => ["41"], distDirOf: () => ".next-e2e" })
    ).toEqual([]);
  });

  it("reports a server whose environment names this build folder", () => {
    expect(
      holders({ serverPids: () => ["41"], distDirOf: () => ".next-pagetest" })
    ).toEqual(["41"]);
  });

  it("takes a server without NEXT_DIST_DIR for the default folder .next", () => {
    const probes = { serverPids: () => ["41"], distDirOf: () => "" };
    expect(holders(probes, ".next")).toEqual(["41"]);
    expect(holders(probes, ".next-pagetest")).toEqual([]);
  });

  it("lists a process once when the lock and the process list both find it", () => {
    expect(
      holders(
        {
          serverPids: () => ["41"],
          listeners: (port: number) => (port === 4501 ? ["41"] : []),
        },
        ".next-nolockfile"
      )
    ).toEqual(["41"]);
  });
});

describe("next-holders: the command line", () => {
  it("matches node running `next start` and the next-server title, not a shell that mentions it", async () => {
    const { nextServerCommand } = await import(
      "../../scripts/test/next-holders.mjs"
    );
    expect(
      nextServerCommand(
        "/usr/local/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 4501"
      )
    ).toBe(true);
    expect(nextServerCommand("next-server (v16.0.0)")).toBe(true);
    expect(nextServerCommand(`zsh -c git grep 'next start'`)).toBe(false);
  });

  it("stops with a clear error type when ps or lsof cannot be used", () => {
    const failing = {
      serverPids: () => {
        throw new NextHoldersUnavailable("cannot check");
      },
    };
    expect(() => holders(failing)).toThrow(NextHoldersUnavailable);
  });
});
