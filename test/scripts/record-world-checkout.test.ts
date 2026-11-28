// @vitest-environment node
import { describe, expect, it } from "vitest";
import { assertRecordableCheckout } from "../../scripts/test/record-world.mjs";

// The rule for the monorepo checkout the recorder reads from: where the checkout lives does not matter
// (main checkout or linked worktree), its state does (clean tree, HEAD = staging unless allowed).

const STAGING = "a".repeat(40);
const OTHER = "b".repeat(40);
const state = (over: Record<string, unknown> = {}) => ({
  dir: "/repos/cm-monorepo",
  dirty: false,
  head: STAGING,
  staging: STAGING,
  ...over,
});

describe("record-world checkout check", () => {
  it("accepts a clean checkout at the commit of staging (the main checkout)", () => {
    expect(() =>
      assertRecordableCheckout(state({ dir: "/repos/cm-monorepo" }))
    ).not.toThrow();
  });

  it("accepts the same state in a linked worktree", () => {
    expect(() =>
      assertRecordableCheckout(state({ dir: "/work/cm-monorepo-record" }))
    ).not.toThrow();
  });

  it("refuses a checkout with uncommitted changes", () => {
    expect(() => assertRecordableCheckout(state({ dirty: true }))).toThrow(
      /uncommitted changes/
    );
  });

  it("refuses a HEAD that is not the commit of staging", () => {
    expect(() => assertRecordableCheckout(state({ head: OTHER }))).toThrow(
      /not the commit of staging/
    );
  });

  it("accepts a foreign HEAD only when it is the commit passed with --allow-commit", () => {
    expect(() =>
      assertRecordableCheckout(state({ head: OTHER, allowCommit: OTHER }))
    ).not.toThrow();
    expect(() =>
      assertRecordableCheckout(state({ head: OTHER, allowCommit: STAGING }))
    ).toThrow(/not the commit of staging/);
  });
});
