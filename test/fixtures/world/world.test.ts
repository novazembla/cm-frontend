// @vitest-environment node
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { addTypenameToDocument, print } from "@apollo/client/utilities";
import { gql } from "@apollo/client";
import { checkFixtures } from "../../../scripts/test/check-fixtures.mjs";
import {
  buildPlan,
  parseArgs,
  request,
  resolveMonorepo,
} from "../../../scripts/test/record-world.mjs";
import { extractDocuments, sha256, validateAnswer } from "./documents.mjs";
import { canonical, createLookup } from "./lookup.mjs";
import {
  berlinDay,
  daysBetween,
  findRealClockLeaks,
  findTies,
  findVolatile,
  originalUrlOf,
  normalizeCsvSlugs,
  rewriteImages,
  scanTextDates,
  shiftIso,
  shiftValue,
  slugify,
} from "./normalize.mjs";
import {
  EXPECTED_KEYS,
  MANUAL_KEYS,
  buildIntents,
  eventsVariables,
  readNavPageSlugs,
  readPin,
} from "./record-set.mjs";
import { world } from "./index";
import { settingsQuery } from "~/graphql/settings";
import {
  locationsIdsQuery,
  locationsQuery,
} from "~/components/modules/locationsShared";
import { locationsSearchGQL } from "~/components/modules/locationEmbedCodeSelect";
import { imageStatusGQL } from "~/hooks/useImageStatusPoll";
import { tourQuery } from "~/components/modules/tourShared";
import { pageQuery } from "~/components/modules/pageQuery";
import { eventCreateMutationGQL } from "~/components/modules/suggest-event";
import { locationCreateMutationGQL } from "~/components/modules/suggest-location";
import { must } from "../../support/must";

const nodeEnv = (extra: Record<string, string> = {}) =>
  ({ PATH: process.env.PATH ?? "", ...extra }) as unknown as NodeJS.ProcessEnv;
const recorder = resolve(__dirname, "../../../scripts/test/record-world.mjs");

describe("the world fixtures against the app's GraphQL documents", () => {
  it("is consistent (without a recording: extraction, keys, record set and manual answers; with one: all answers too)", () => {
    expect(checkFixtures().errors).toEqual([]);
  });

  it("finds every gql template of the app, each under the key of EXPECTED_KEYS", () => {
    const { occurrences, documents, errors } = extractDocuments();
    expect(errors).toEqual([]);
    expect(documents).toHaveLength(occurrences);
    expect(documents.map((d) => d.key).sort()).toEqual(
      [...EXPECTED_KEYS].sort()
    );
    expect(
      documents
        .filter((d) => d.kind === "mutation")
        .map((d) => d.key)
        .sort()
    ).toEqual(["eventSuggestion", "suggestion"]);
  });

  it("adds __typename and prints exactly as Apollo does before it sends a document", () => {
    for (const d of extractDocuments().documents) {
      expect(d.printed, `${d.file} › ${d.name}`).toBe(
        print(addTypenameToDocument(gql(d.source)))
      );
    }
  });

  it("reads the same documents as the app's exports (what the recorder sends is what the app sends)", () => {
    const shas = new Set(extractDocuments().documents.map((d) => d.sha));
    const exported = [
      settingsQuery,
      locationsIdsQuery,
      locationsQuery,
      locationsSearchGQL,
      imageStatusGQL,
      tourQuery,
      pageQuery,
      eventCreateMutationGQL,
      locationCreateMutationGQL,
    ];
    for (const doc of exported)
      expect(shas.has(sha256(print(addTypenameToDocument(doc))))).toBe(true);
  });

  it("walks an answer against its document: a missing field and a missing __typename are reported", () => {
    const doc = must(
      extractDocuments().documents.find((d) => d.key === "locationsIds")
    );
    expect(
      validateAnswer(doc.ast, {
        locationIds: { __typename: "LocationIDsQueryResult", ids: [1] },
      })
    ).toEqual([]);
    expect(validateAnswer(doc.ast, { locationIds: { ids: [1] } })).toEqual([
      "data.locationIds.__typename: missing",
    ]);
    expect(
      validateAnswer(doc.ast, { locationIds: { __typename: "X" } })
    ).toEqual(["data.locationIds.ids: missing"]);
    expect(validateAnswer(doc.ast, null)).toEqual([]);
  });

  it("parses the printed documents again (the recorder sends text the API can parse)", () => {
    for (const d of extractDocuments().documents)
      expect(() => gql(d.printed)).not.toThrow();
  });
});

describe("lookup of recorded answers", () => {
  it("canonicalises: key order, undefined, Date versus ISO; array order stays", () => {
    expect(canonical({ b: 1, a: { d: 2, c: undefined } })).toBe(
      canonical({ a: { d: 2 }, b: 1 })
    );
    expect(canonical({ at: new Date("2030-03-28T09:37:00Z") })).toBe(
      canonical({ at: "2030-03-28T09:37:00.000Z" })
    );
    expect(canonical({ orderBy: [{ a: 1 }, { b: 2 }] })).not.toBe(
      canonical({ orderBy: [{ b: 2 }, { a: 1 }] })
    );
    expect(canonical(undefined)).toBe("{}");
  });

  it("answers recorded variables, replays errors and statuses, and names the canonical variables when nothing matches", () => {
    const lookup = createLookup({
      k: {
        entries: [
          { variables: { slug: "a" }, data: { x: 1 } },
          {
            variables: { slug: "gone" },
            data: null,
            errors: [{ message: "Not found" }],
          },
          { variables: { slug: "boom" }, status: 500, body: { error: "x" } },
        ],
      },
    });
    expect(lookup.answer("k", { slug: "a" })).toEqual({ data: { x: 1 } });
    expect(lookup.answer("k", { slug: "gone" })).toEqual({
      data: null,
      errors: [{ message: "Not found" }],
    });
    expect(lookup.answer("k", { slug: "boom" })).toEqual({
      status: 500,
      body: { error: "x" },
    });
    expect(lookup.answer("k", { z: 1, slug: "b" })).toEqual({
      unmatched: 'k: no recorded answer for variables {"slug":"b","z":1}',
    });
    expect(lookup.answer("other", {})).toEqual({
      unmatched: "other: no recorded answer for variables {}",
    });
  });

  it("the jsdom loader answers through the same lookup", () => {
    expect(world.answer("frontendSettings", { impossible: true })).toEqual({
      unmatched:
        'frontendSettings: no recorded answer for variables {"impossible":true}',
    });
  });
});

describe("normalising a recording", () => {
  const csv = "hofkonzert-im-weitlingkiez-de-V1StGXR8_Z5jdHi6B-myT";

  it("names a CSV-imported event's slug by its id, in answers and in variables, and leaves the others", () => {
    expect(csv).toHaveLength("hofkonzert-im-weitlingkiez-de-".length + 21);
    const out = normalizeCsvSlugs({
      events: [{ __typename: "Event", id: 42, slug: { de: csv, en: "other" } }],
      where: { slug: csv },
    });
    expect(out.problems).toEqual([]);
    expect(out.value.events[0].slug).toEqual({
      de: "hofkonzert-im-weitlingkiez-de-csv42",
      en: "other",
    });
    expect(out.value.where.slug).toBe("hofkonzert-im-weitlingkiez-de-csv42");
    expect(normalizeCsvSlugs(out.value).value).toEqual(out.value); // stable
    expect(normalizeCsvSlugs({ where: csv }).problems).toHaveLength(1); // no id to name it by
  });

  it("points an image's URLs at the one file per photo and hides the temp path", () => {
    const meta = {
      originalFileName: "01-mural.jpg",
      originalFileUrl: "http://127.0.0.1:4599/img/seed/devseed00011.jpg",
      originalFilePath:
        "/var/folders/xx/cm-serve-api-1/public/img/seed/devseed00011.jpg",
      availableSizes: {
        "480": {
          width: 480,
          height: 320,
          url: "http://127.0.0.1:4599/img/seed/devseed00011-480-320.jpg",
          isJpg: true,
          isWebP: false,
        },
        original: {
          width: 1600,
          height: 1067,
          url: "http://127.0.0.1:4599/img/seed/devseed00011.jpg",
          isJpg: true,
          isWebP: false,
        },
      },
    };
    const out = rewriteImages({ heroImage: { id: 1, meta } });
    const url = "http://127.0.0.1:4580/images/01-mural.jpg";
    expect(out.photos).toEqual(["01-mural.jpg"]);
    expect(out.value.heroImage.meta.originalFileUrl).toBe(url);
    expect(out.value.heroImage.meta.originalFilePath).toBe(
      "/seed/img/01-mural.jpg"
    );
    expect(out.value.heroImage.meta.availableSizes["480"]).toEqual({
      width: 480,
      height: 320,
      url,
      isJpg: true,
      isWebP: false,
    });
    expect(findVolatile(out.value)).toEqual([]);
    expect(
      rewriteImages({ meta: { originalFileName: "../x.jpg" } }).problems
    ).toHaveLength(1);
  });

  it("finds the photo of a meta whose originalFileName is private by the original's URL", () => {
    const api = "http://127.0.0.1:4599/img/seed/devseed00012.jpg";
    const meta = {
      availableSizes: {
        original: { width: 1, height: 1, url: api },
        "480-278-jpg": {
          width: 480,
          height: 278,
          url: `${api}?s=480`,
          isJpg: true,
          isWebP: false,
        },
      },
    };
    const fileOf = (m: unknown) =>
      originalUrlOf(m) === api ? "02-mural.jpg" : undefined;
    const out = rewriteImages({ images: [{ id: 1, meta }] }, { fileOf });
    expect(out.photos).toEqual(["02-mural.jpg"]);
    expect(
      Object.values<{ url: string }>(
        out.value.images[0].meta.availableSizes
      ).map((s) => s.url)
    ).toEqual(Array(2).fill("http://127.0.0.1:4580/images/02-mural.jpg"));
    expect(rewriteImages({ meta }).problems).toHaveLength(1); // no way to name the photo: reported, not guessed
  });

  it("reports what must not be in a fixture: the recording API, local paths, volatile timestamps", () => {
    expect(findVolatile({ a: "http://127.0.0.1:4599/img/x.jpg" })).toHaveLength(
      1
    );
    expect(
      findVolatile({ a: "/var/folders/xx/cm-serve-api-9/x" })
    ).toHaveLength(1);
    expect(findVolatile({ list: [{ createdAt: "x" }] })).toEqual([
      "list[0].createdAt: volatile field",
    ]);
    expect(findVolatile({ a: "see /img/ and /karte" })).toEqual([]);
  });

  it("slugifies as the seed does", () => {
    expect(slugify("Location: complete")).toBe("location-complete");
    expect(slugify("Event: no location (address only)")).toBe(
      "event-no-location-address-only"
    );
    expect(slugify("Über Straße")).toBe("uber-strasse");
  });
});

describe("date shift (the fallback of the recorder)", () => {
  it("keeps the Berlin wall time and moves by calendar days across the DST change of 2030-03-31", () => {
    // 18:00 CET on Saturday 30 March; seven days on it is 18:00 CEST
    expect(shiftIso("2030-03-30T17:00:00.000Z", 7)).toBe(
      "2030-04-06T16:00:00.000Z"
    );
    expect(shiftIso("2030-04-06T16:00:00.000Z", -7)).toBe(
      "2030-03-30T17:00:00.000Z"
    );
    expect(shiftIso("2030-03-30T18:00:00+01:00", 7)).toBe(
      "2030-04-06T18:00:00+02:00"
    );
    expect(shiftIso("2030-03-30T17:00:00Z", 7)).toBe("2030-04-06T16:00:00Z");
    expect(shiftIso("2030-03-30T17:00:00Z", 0)).toBe("2030-03-30T17:00:00Z");
  });

  it("moves a wall time inside the spring-forward gap one hour forward, as the seed's berlin() does", () => {
    expect(shiftIso("2030-03-24T01:30:00.000Z", 7)).toBe(
      "2030-03-31T01:30:00.000Z"
    ); // 02:30 does not exist on the 31st: 03:30 CEST
  });

  it("shifts every instant in a value and nothing else, and counts days between Berlin days", () => {
    expect(
      shiftValue(
        { a: ["2030-03-28T09:37:00.000Z", "x", 3], b: "2030-03-28" },
        7
      )
    ).toEqual({ a: ["2030-04-04T08:37:00.000Z", "x", 3], b: "2030-03-28" });
    expect(daysBetween("2030-03-21", "2030-03-28")).toBe(7);
    expect(berlinDay(Date.parse("2030-03-27T23:30:00Z"))).toBe("2030-03-28");
  });

  it("reports dates in text near the record day, which a shift cannot move", () => {
    expect(
      scanTextDates({ t: "Am 28.3.2030 um 19 Uhr" }, "2030-03-28")
    ).toHaveLength(1);
    expect(
      scanTextDates(
        { t: "Gegründet am 1.1.1990, siehe 2030-03-29" },
        "2030-03-28"
      )
    ).toHaveLength(1);
    expect(
      scanTextDates({ t: "2030-03-28T09:37:00.000Z" }, "2030-03-28")
    ).toEqual([]);
  });
});

describe("the record set and the recorder (offline)", () => {
  it("covers every query key of the app except the manual ones, and names no mutation", () => {
    const plan = buildPlan();
    const recorded = plan.rows
      .filter((r) => !r.manual)
      .map((r) => r.key)
      .sort();
    expect(recorded).toEqual(
      EXPECTED_KEYS.filter((k) => !MANUAL_KEYS.includes(k)).sort()
    );
    expect(plan.rows.map((r) => r.key)).not.toContain("suggestion");
    expect(plan.rows.map((r) => r.key)).not.toContain("eventSuggestion");
    expect(plan.rows.filter((r) => r.manual).map((r) => r.key)).toEqual([
      "imageStatus",
    ]);
    expect(plan.pin).toBe(readPin());
  });

  it("lists every nav and footer page of the config in both languages", () => {
    const nav = readNavPageSlugs();
    expect(nav.de).toEqual(
      expect.arrayContaining([
        "impressum",
        "nutzungshinweise",
        "datenschutzinformation",
      ])
    );
    expect(nav.en).toEqual(
      expect.arrayContaining([
        "imprint",
        "usage-guidance",
        "privacy-information",
      ])
    );
    const labels = buildIntents()
      .filter((i) => i.key === "frontendSettings+page")
      .map((i) => i.label);
    expect(labels).toContain("nav impressum (de)");
    expect(labels).toContain("nav imprint (en)");
    expect(labels).toContain("does-not-exist");
  });

  it("builds the events variables the app sends on the pinned day (midnight Berlin plus 100 days, as an instant)", () => {
    const v = eventsVariables("en", 2, "2030-03-28T10:37:00+01:00");
    expect(v.where.dates.some.date.lt).toBe("2030-07-05T22:00:00.000Z");
    expect(v.orderBy).toEqual([
      { firstEventDate: "asc" },
      { title_en: "asc" },
      { id: "asc" },
    ]);
    expect(v).toMatchObject({ pageSize: 50, pageIndex: 2 });
  });

  it("reads the monorepo directory from the argument, then CM_MONOREPO_DIR, then the sibling checkout", () => {
    expect(
      resolveMonorepo(
        parseArgs(["--monorepo", "/a/b"]),
        { CM_MONOREPO_DIR: "/c" },
        "/x/frontend"
      )
    ).toBe("/a/b");
    expect(
      resolveMonorepo(parseArgs([]), { CM_MONOREPO_DIR: "/c" }, "/x/frontend")
    ).toBe("/c");
    expect(resolveMonorepo(parseArgs([]), {}, "/x/frontend")).toBe(
      "/x/cm-monorepo"
    );
    expect(() => parseArgs(["--monorepo"])).toThrow("needs a value");
    expect(() => parseArgs(["--nope"])).toThrow("unknown argument");
  });

  it("reaches only 127.0.0.1:4599", () => {
    expect(() => request("http://127.0.0.1:4580/graphql")).toThrow(
      "refusing to reach"
    );
    expect(() => request("http://example.invalid/x")).toThrow(
      "refusing to reach"
    );
    expect(() => request("//127.0.0.1:9/x")).toThrow("refusing to reach");
  });

  it("--plan runs without the monorepo and without a network", () => {
    const run = spawnSync(process.execPath, [recorder, "--plan"], {
      encoding: "utf8",
      env: nodeEnv({ CM_MONOREPO_DIR: "/does/not/exist" }),
    });
    expect(run.status).toBe(0);
    for (const key of EXPECTED_KEYS.filter(
      (k) => !["suggestion", "eventSuggestion"].includes(k)
    ))
      expect(run.stdout).toContain(key.padEnd(28));
    expect(run.stdout).toContain("/geojson");
  });

  it("lists ordered answers whose sort keys tie without an id tie-breaker", () => {
    const entry = (orderBy: unknown[]) => ({
      label: "l",
      variables: { orderBy },
      data: {
        events: {
          totalCount: 3,
          events: [
            { title: { de: "A" } },
            { title: { de: "A" } },
            { title: { de: "B" } },
          ],
        },
      },
    });
    expect(findTies({ events: [entry([{ title_de: "asc" }])] })).toHaveLength(
      1
    );
    expect(
      findTies({ events: [entry([{ title_de: "asc" }, { id: "asc" }])] })
    ).toEqual([]);
  });

  it("finds an instant within a day of the real clock, and nothing on the pinned day", () => {
    const now = Date.parse("2026-11-25T12:00:00Z");
    expect(
      findRealClockLeaks({ a: "2026-11-25T20:00:00.000Z" }, now)
    ).toHaveLength(1);
    expect(findRealClockLeaks({ a: "2030-03-28T09:37:00.000Z" }, now)).toEqual(
      []
    );
  });

  describe("refusals before anything starts", () => {
    const git = (dir: string, ...args: string[]) =>
      spawnSync(
        "git",
        [
          "-c",
          "user.name=t",
          "-c",
          "user.email=t@example.invalid",
          "-C",
          dir,
          ...args,
        ],
        { encoding: "utf8" }
      );
    const record = (dir: string) =>
      spawnSync(process.execPath, [recorder, "--monorepo", dir], {
        encoding: "utf8",
        env: nodeEnv(),
      });
    const cleanup: string[] = [];
    afterEach(() => {
      for (const d of cleanup.splice(0))
        rmSync(d, { recursive: true, force: true });
    });

    /** A main checkout on `staging` with one commit, and a detached linked worktree of it. */
    const makeRepo = () => {
      const main = mkdtempSync(join(tmpdir(), "cm-record-test-"));
      const worktree = join(
        mkdtempSync(join(tmpdir(), "cm-record-test-wt-")),
        "wt"
      );
      cleanup.push(main, join(worktree, ".."));
      git(main, "init", "-q", "-b", "staging");
      writeFileSync(join(main, "package.json"), "{}");
      git(main, "add", ".");
      git(main, "commit", "-q", "-m", "one");
      git(main, "worktree", "add", "-q", "--detach", worktree, "staging");
      return { main, worktree };
    };

    it("refuses a directory that is no monorepo", () => {
      const dir = mkdtempSync(join(tmpdir(), "cm-record-test-"));
      cleanup.push(dir);
      expect(record(dir).stderr).toContain("is not a monorepo checkout");
    });

    it("accepts the main checkout on staging: it passes the checkout check (the throwaway repo then has no API to start)", () => {
      const { main } = makeRepo();
      const run = record(main);
      expect(run.stdout).toContain(`monorepo ${main}`);
      expect(run.stderr).not.toContain("main checkout");
      expect(run.stderr).not.toContain("uncommitted changes");
      expect(run.stderr).not.toContain("HEAD is not the commit of staging");
    });

    it("refuses a worktree with uncommitted changes", () => {
      const { worktree } = makeRepo();
      writeFileSync(join(worktree, "stray.txt"), "x");
      const run = record(worktree);
      expect(run.status).toBe(1);
      expect(run.stderr).toContain("uncommitted changes");
    });

    it("refuses a worktree whose HEAD is not the commit of staging", () => {
      const { worktree } = makeRepo();
      writeFileSync(join(worktree, "other.txt"), "x");
      git(worktree, "add", ".");
      git(worktree, "commit", "-q", "-m", "two");
      const run = record(worktree);
      expect(run.status).toBe(1);
      expect(run.stderr).toContain("HEAD is not the commit of staging");
    });

    it("refuses when 127.0.0.1:4599 is busy", async () => {
      const { worktree } = makeRepo();
      const blocker = net.createServer();
      // when another process holds the port already, it is busy all the same
      await new Promise<void>((done) => {
        blocker.once("error", () => done());
        blocker.listen(4599, "127.0.0.1", () => done());
      });
      try {
        const run = await new Promise<{
          status: number | null;
          stderr: string;
        }>((done) => {
          const child = spawn(
            process.execPath,
            [recorder, "--monorepo", worktree],
            { env: nodeEnv() }
          );
          let stderr = "";
          child.stderr.on("data", (c: Buffer) => (stderr += c));
          child.on("close", (status: number | null) =>
            done({ status, stderr })
          );
        });
        expect(run.status).toBe(1);
        expect(run.stderr).toContain("127.0.0.1:4599 is busy");
      } finally {
        if (blocker.listening) await new Promise((done) => blocker.close(done));
      }
    });
  });
});
