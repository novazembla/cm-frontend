// Pure lookup of recorded answers by operation key and variables. Shared by the mock API and the jsdom tests.
// An entry matches when its variables are deep-equal to the request's after canonicalising.

/** A stable value: object keys sorted, `undefined` dropped, Date as ISO string. Array order is kept. */
export function canonicalValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value))
    return value.map((v) => (v === undefined ? null : canonicalValue(v)));
  if (value && typeof value === "object") {
    const out = {};
    for (const k of Object.keys(value).sort()) {
      if (value[k] !== undefined) out[k] = canonicalValue(value[k]);
    }
    return out;
  }
  return value;
}

/** The canonical JSON text of a variables object. */
export const canonical = (variables) =>
  JSON.stringify(canonicalValue(variables ?? {}));

/**
 * @param {Record<string, { entries: Array<{ label?: string, variables: any, data?: any, errors?: any, status?: number, body?: any }> }>} files recorded files by operation key
 */
export function createLookup(files) {
  const index = new Map();
  for (const [key, file] of Object.entries(files)) {
    const byVariables = new Map();
    for (const entry of file.entries)
      byVariables.set(canonical(entry.variables), entry);
    index.set(key, byVariables);
  }
  return {
    keys: () => [...index.keys()],
    /** The recorded entry, or undefined. */
    entry(key, variables) {
      return index.get(key)?.get(canonical(variables));
    },
    /** What a mock handler returns: the answer for the variables, or `{ unmatched }` with the canonical variables. */
    answer(key, variables) {
      const entry = index.get(key)?.get(canonical(variables));
      if (!entry)
        return {
          unmatched: `${key}: no recorded answer for variables ${canonical(variables)}`,
        };
      if (entry.status !== undefined && entry.status !== 200)
        return { status: entry.status, body: entry.body ?? "" };
      return entry.errors
        ? { data: entry.data ?? null, errors: entry.errors }
        : { data: entry.data ?? null };
    },
  };
}
