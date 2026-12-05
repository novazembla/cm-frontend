// The GraphQL documents of the app, read from the source text (pure, no network).
// Shared by the recorder (scripts/test/record-world.mjs) and the fixture check (scripts/test/check-fixtures.mjs).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Kind, parse, print, visit } from "graphql";
import { operationKey } from "../../mock-api/operation-key.mjs";

export const FRONTEND_ROOT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  ".."
);
export const SOURCE_DIRS = [
  "components",
  "pages",
  "hooks",
  "graphql",
  "services",
  "provider",
  "utils",
  "config",
];
const SHARED_CONSTS_FILES = ["graphql/settings.ts"];

export const sha256 = (text) => createHash("sha256").update(text).digest("hex");

function sourceFiles(root) {
  const out = [];
  const walk = (dir) => {
    let names;
    try {
      names = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names.sort()) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (name !== "node_modules" && name !== "__tests__") walk(full);
      } else if (
        /\.tsx?$/.test(name) &&
        !/\.(test|spec)\.tsx?$/.test(name) &&
        !name.endsWith(".d.ts")
      ) {
        out.push(full);
      }
    }
  };
  for (const dir of SOURCE_DIRS) walk(join(root, dir));
  return out;
}

const COUNT_SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  "test",
  "work",
  "scripts",
  "test-results",
  "docs",
  "planning",
  "coverage",
  "out",
]);

/**
 * An independent count of every `gql` use in the repo (tagged and call form), over every source extension and every
 * folder except the skipped ones, so a document in a folder or a form the extraction does not read is not missed silently.
 * @returns {Array<{ file: string, count: number }>}
 */
export function countGqlUses(root = FRONTEND_ROOT) {
  const out = [];
  const walk = (dir) => {
    let names;
    try {
      names = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names.sort()) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (
          !name.startsWith(".") &&
          !COUNT_SKIP_DIRS.has(name) &&
          name !== "__tests__"
        )
          walk(full);
      } else if (
        /\.(ts|tsx|js|jsx|mjs)$/.test(name) &&
        !/\.(test|spec)\./.test(name) &&
        !name.endsWith(".d.ts")
      ) {
        const count = [
          ...readFileSync(full, "utf8").matchAll(/\bgql\s*(`|\()/g),
        ].length;
        if (count) out.push({ file: relative(root, full), count });
      }
    }
  };
  walk(root);
  return out;
}

/** `const NAME = \`...\`` without interpolation: the strings a gql template may interpolate. */
function stringConsts(text) {
  const consts = {};
  for (const m of text.matchAll(
    /(?:export\s+)?const\s+(\w+)\s*=\s*`([^`$]*)`\s*;/g
  ))
    consts[m[1]] = m[2];
  return consts;
}

/** The end of the template literal that starts after the backtick at `start`, honouring `${ ... }`. */
function templateEnd(text, start) {
  let i = start + 1;
  while (i < text.length) {
    const c = text[i];
    if (c === "\\") i += 2;
    else if (c === "`") return i;
    else if (c === "$" && text[i + 1] === "{") {
      let depth = 1;
      i += 2;
      while (i < text.length && depth > 0) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}") depth--;
        i++;
      }
    } else i++;
  }
  throw new Error("unterminated template literal");
}

/** Adds `__typename` to every selection set below the operation root, as Apollo's addTypenameToDocument does. */
export function addTypename(doc) {
  const typenameField = {
    kind: Kind.FIELD,
    name: { kind: Kind.NAME, value: "__typename" },
  };
  return visit(doc, {
    SelectionSet: {
      enter(node, _key, parent) {
        if (parent && parent.kind === Kind.OPERATION_DEFINITION)
          return undefined;
        const skip = node.selections.some(
          (s) => s.kind === Kind.FIELD && s.name.value.startsWith("__")
        );
        if (skip) return undefined;
        return { ...node, selections: [...node.selections, typenameField] };
      },
    },
  });
}

/**
 * Every `gql` template of the app.
 * `occurrences` is the count by text search; `documents.length` must equal it, so none is missed silently.
 * @returns {{ occurrences: number, documents: Array<{ file: string, name: string, kind: string, source: string, printed: string, key: string, sha: string, ast: any, operationName: string | null }>, errors: string[] }}
 */
export function extractDocuments(root = FRONTEND_ROOT) {
  const errors = [];
  const documents = [];
  let occurrences = 0;
  const shared = {};
  for (const f of SHARED_CONSTS_FILES)
    Object.assign(shared, stringConsts(readFileSync(join(root, f), "utf8")));

  for (const file of sourceFiles(root)) {
    const text = readFileSync(file, "utf8");
    const rel = relative(root, file);
    const consts = { ...shared, ...stringConsts(text) };
    for (const m of text.matchAll(/\bgql`/g)) {
      occurrences += 1;
      try {
        const open = m.index + m[0].length - 1;
        const close = templateEnd(text, open);
        const raw = text.slice(open + 1, close);
        const source = raw.replace(/\$\{\s*(\w+)\s*\}/g, (_all, name) => {
          if (!(name in consts))
            throw new Error(`unresolved interpolation \${${name}}`);
          return consts[name];
        });
        if (source.includes("${")) throw new Error("unresolved interpolation");
        const name =
          /(?:const|let)\s+(\w+)\s*=\s*$/.exec(text.slice(0, m.index))?.[1] ??
          "(anonymous)";
        const ast = parse(source);
        const ops = ast.definitions.filter(
          (d) => d.kind === Kind.OPERATION_DEFINITION
        );
        if (ops.length > 1)
          throw new Error(
            `a template holds ${ops.length} operations; the world keys one operation per document`
          );
        const op = ops[0];
        const withTypename = addTypename(ast);
        const printed = print(withTypename);
        const operationName = op?.name?.value ?? null;
        documents.push({
          file: rel,
          name,
          kind: op?.operation ?? "unknown",
          source,
          printed,
          operationName,
          key: operationKey({ operationName, query: printed }),
          sha: sha256(printed),
          ast: withTypename,
        });
      } catch (err) {
        errors.push(`${rel}: ${err.message}`);
      }
    }
  }
  if (occurrences !== documents.length + errors.length)
    errors.push("gql occurrence count does not add up");
  const independent = countGqlUses(root);
  const independentTotal = independent.reduce((n, f) => n + f.count, 0);
  if (independentTotal !== documents.length + errors.length) {
    const extracted = new Set(sourceFiles(root).map((f) => relative(root, f)));
    const stray = independent
      .filter((f) => !extracted.has(f.file))
      .map((f) => `${f.file} (${f.count})`);
    errors.push(
      `an independent count finds ${independentTotal} gql uses in the repo, the extraction ${documents.length + errors.length}` +
        (stray.length
          ? `; files the extraction does not read: ${stray.join(", ")}`
          : "")
    );
  }
  return { occurrences, documents, errors };
}

/**
 * Walks an answer against its document: every selected field present, `__typename` on every object.
 * @returns {string[]} problems, each with the path
 */
export function validateAnswer(documentAst, data) {
  const problems = [];
  const op = documentAst.definitions.find(
    (d) => d.kind === Kind.OPERATION_DEFINITION
  );
  const walk = (selectionSet, value, path) => {
    if (Array.isArray(value)) {
      value.forEach((v, i) => {
        walk(selectionSet, v, `${path}[${i}]`);
      });
      return;
    }
    if (value === null || value === undefined) return;
    if (typeof value !== "object") {
      problems.push(`${path}: expected an object, got ${typeof value}`);
      return;
    }
    for (const sel of selectionSet.selections) {
      if (sel.kind !== Kind.FIELD) {
        problems.push(`${path}: fragments are not supported by the check`);
        continue;
      }
      const responseKey = sel.alias?.value ?? sel.name.value;
      if (!(responseKey in value)) {
        problems.push(`${path}.${responseKey}: missing`);
        continue;
      }
      const child = value[responseKey];
      if (sel.name.value === "__typename") {
        if (typeof child !== "string" || !child)
          problems.push(`${path}.__typename: not a string`);
      } else if (sel.selectionSet) {
        walk(sel.selectionSet, child, `${path}.${responseKey}`);
      }
    }
  };
  if (data === null || data === undefined) return problems;
  walk(op.selectionSet, data, "data");
  return problems;
}
