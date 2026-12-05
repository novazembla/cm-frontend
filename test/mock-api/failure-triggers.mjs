// Stateless failure triggers of the mock API. A GraphQL request whose variables carry one of these reserved values
// (a slug, for example `/ort/__fail-500` makes the server ask for the slug `__fail-500`) always fails in the way the
// value names, whatever the test, the scenario or the test id. Nothing is stored, so parallel tests and the Next.js
// server (which sends no test id) can use them at the same time. The reserved values are never real slugs.
// A request with an unknown operation key that carries a reserved slug gets the forced failure instead of being flagged unmatched.
export const FAILURE_SLUGS = {
  http500: "__fail-500",
  graphql: "__fail-graphql",
  drop: "__fail-drop",
};

const KINDS = new Map(
  Object.entries(FAILURE_SLUGS).map(([kind, slug]) => [slug, kind])
);

/** The values of the variables, nested objects and lists included (`where: { slug: ... }`), without a depth limit. */
function* values(variables) {
  if (!variables || typeof variables !== "object") return;
  for (const v of Object.values(variables)) {
    if (v && typeof v === "object") yield* values(v);
    else yield v;
  }
}

/** The kind of failure the variables ask for ("http500", "graphql", "drop"), or null. */
export function failureKind(variables) {
  for (const v of values(variables)) {
    if (typeof v === "string" && KINDS.has(v)) return KINDS.get(v);
  }
  return null;
}
