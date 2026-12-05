// The key under which the mock API looks up a GraphQL operation (pure, no I/O).
//   1. operationName, if the document has one
//   2. otherwise the root field names in document order, joined with "+"
//   3. exception: the two documents named "locations" are told apart by whether
//      the operation declares $pageIndex; the one that does not is "locations:embedSearch"

/** Replaces comments and string literals by spaces, keeping everything else. */
function strip(source) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (c === "#") {
      while (i < source.length && source[i] !== "\n") i++;
      out += " ";
    } else if (source.startsWith('"""', i)) {
      const end = source.indexOf('"""', i + 3);
      i = end === -1 ? source.length : end + 3;
      out += " ";
    } else if (c === '"') {
      i++;
      while (i < source.length && source[i] !== '"')
        i += source[i] === "\\" ? 2 : 1;
      i++;
      out += " ";
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** The header (text before the selection set) and the root field names of the first operation. */
function parseOperation(query) {
  const text = strip(query);
  let parenDepth = 0;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "(") parenDepth++;
    else if (c === ")") parenDepth--;
    else if (c === "{" && parenDepth === 0) {
      start = i;
      break;
    }
  }
  if (start === -1) return { header: text, fields: [] };

  const header = text.slice(0, start);
  const fields = [];
  let braceDepth = 0;
  parenDepth = 0;
  let afterAt = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === "{") braceDepth++;
    else if (c === "}") {
      braceDepth--;
      if (braceDepth === 0) break;
    } else if (c === "(") parenDepth++;
    else if (c === ")") parenDepth--;
    else if (c === "@") afterAt = true;
    else if (braceDepth === 1 && parenDepth === 0 && /[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < text.length && /[\w]/.test(text[j])) j++;
      const name = text.slice(i, j);
      i = j - 1;
      if (afterAt) {
        afterAt = false;
        continue;
      }
      const next = /^\s*(:)?/.exec(text.slice(j))[1];
      if (next) {
        // `alias: field`: the field name itself comes next
        continue;
      }
      if (name !== "__typename" && name !== "on") fields.push(name);
    }
  }
  return { header, fields };
}

/** @param {{ operationName?: string | null, query?: string }} body */
export function operationKey(body) {
  const query = typeof body?.query === "string" ? body.query : "";
  const { header, fields } = parseOperation(query);
  const name =
    body?.operationName ||
    /^\s*(?:query|mutation|subscription)\s+([A-Za-z_]\w*)/.exec(header)?.[1];
  if (name) {
    if (name === "locations" && !/\$pageIndex\s*:/.test(header))
      return "locations:embedSearch";
    return name;
  }
  return fields.join("+") || "unknown";
}
