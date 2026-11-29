// The recorded world for jsdom tests: what the seed's API answered, looked up by operation key and variables.
// Loaded on first use, so importing this file before a recording exists does no harm until a lookup is made.
import { createLookup } from "./lookup.mjs";
import { readRecorded } from "./files.mjs";

export type WorldAnswer =
  | { data?: any; errors?: any[]; status?: number; body?: any }
  | { unmatched: string };

let lookup: ReturnType<typeof createLookup> | null = null;
let files: Record<
  string,
  { entries: Array<{ label?: string; variables: any; data?: any }> }
> = {};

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
function objectsOf(typename: string): any[] {
  const out: any[] = [];
  const stack: any[] = [];
  for (const file of Object.values(files))
    for (const e of file.entries) stack.push(e.data);
  while (stack.length) {
    const v = stack.pop();
    if (Array.isArray(v)) stack.push(...v);
    else if (v && typeof v === "object") {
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
  get settings(): any {
    requireRecording("settings");
    const hit = load().entry("frontendSettings", {});
    if (!hit?.data?.frontendSettings)
      throw new Error("world: the recording has no frontendSettings answer");
    return hit.data.frontendSettings;
  },

  /** The first recorded object of a type whose title (either language) is the given seed title, e.g. `("Location", "Location: complete")`. */
  byTitle(typename: string, title: string): any {
    requireRecording(`${typename} "${title}"`);
    load();
    for (const o of objectsOf(typename)) {
      const t = o.title ?? {};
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
