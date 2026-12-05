// The recorded world for jsdom tests: what the seed's API answered, looked up by operation key and variables.
// Loaded on first use, so importing this file before a recording exists does no harm until a lookup is made.
import type { GraphQLFormattedError } from "graphql";
import type { FrontendSettings } from "~/types/api";
import { isRecord } from "~/utils/apiJson";
import { createLookup } from "./lookup.mjs";
import { readRecorded } from "./files.mjs";
import type { WorldData, WorldKey } from "./types";

export type WorldAnswer =
  | {
      data?: unknown;
      errors?: GraphQLFormattedError[];
      status?: number;
      body?: unknown;
    }
  | { unmatched: string };

type RecordedEntry = {
  label?: string;
  variables: unknown;
  data?: unknown;
  errors?: unknown[];
  status?: number;
  body?: unknown;
};

let lookup: ReturnType<typeof createLookup> | null = null;
let files: Record<string, { entries: RecordedEntry[] }> = {};

function load() {
  if (!lookup) {
    files = readRecorded() as typeof files;
    lookup = createLookup(files);
  }
  return lookup;
}

const hasRecording = () => load().keys().length > 0;

function requireRecording(what: string) {
  if (!hasRecording())
    throw new Error(
      `world: no recording yet, cannot read ${what} (test/fixtures/world/recorded/ is empty)`
    );
}

/** Every object of the recorded answers that has the given __typename. */
function objectsOf(typename: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const stack: unknown[] = [];
  for (const file of Object.values(files))
    for (const e of file.entries) stack.push(e.data);
  while (stack.length) {
    const v = stack.pop();
    if (Array.isArray(v)) stack.push(...v);
    else if (isRecord(v)) {
      if (v.__typename === typename) out.push(v);
      stack.push(...Object.values(v));
    }
  }
  return out;
}

export const world = {
  /** The recorded answer for an operation key and variables; `{ unmatched }` when nothing was recorded for them. */
  answer(key: string, variables: unknown): WorldAnswer {
    return load().answer(key, variables);
  },

  /** The recorded `frontendSettings` object (what every page's getStaticProps passes as settings). */
  get settings(): FrontendSettings {
    requireRecording("settings");
    const hit = load().entry("frontendSettings", {});
    const data: unknown = hit?.data;
    if (!isRecord(data) || !data.frontendSettings)
      throw new Error("world: the recording has no frontendSettings answer");
    // the recording is the API's answer to the settings document (record-set checks the document hash)
    return data.frontendSettings as FrontendSettings;
  },

  /** The data of a recorded answer, typed by its key; throws when nothing is recorded or the answer has no data. */
  data<K extends WorldKey>(key: K, variables: unknown): WorldData[K] {
    const answer: WorldAnswer = load().answer(key, variables);
    if ("unmatched" in answer) throw new Error(`world: ${answer.unmatched}`);
    if (!isRecord(answer.data))
      throw new Error(`world: the answer for ${key} has no data`);
    // the recording is the API's answer to exactly this document (record-set checks the document hash)
    return answer.data as WorldData[K];
  },

  /** The first recorded object of a type whose title (either language) is the given seed title, e.g. `("Location", "Location: complete")`. */
  byTitle(typename: string, title: string): Record<string, unknown> {
    requireRecording(`${typename} "${title}"`);
    load();
    for (const o of objectsOf(typename)) {
      const t = isRecord(o.title) ? o.title : {};
      // feature locations carry an "AAA " lead in the seed so they sort first; records are named without it
      const strip = (s: unknown) =>
        typeof s === "string"
          ? s.replace(/^AAA /, "").replace(/ \((DE|EN)\)$/, "")
          : s;
      if (strip(t.de) === title || strip(t.en) === title) return o;
    }
    throw new Error(`world: no recorded ${typename} titled "${title}"`);
  },
};
