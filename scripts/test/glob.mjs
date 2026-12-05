// Glob helpers shared by the coverage report and the coverage include set (kept free of a shebang, so Vite can bundle it into a config).

/** Glob (`*`, `**`, `{a,b}`) → RegExp over repo-relative paths with `/` separators. */
export function globToRegExp(glob) {
  let re = "";
  let depth = 0;
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        i += 1;
        if (glob[i + 1] === "/") {
          i += 1;
          re += "(?:.*/)?";
        } else re += ".*";
      } else re += "[^/]*";
    } else if (c === "{") {
      depth += 1;
      re += "(?:";
    } else if (c === "}" && depth > 0) {
      depth -= 1;
      re += ")";
    } else if (c === "," && depth > 0) re += "|";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^$()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

export const parseAreaGlobs = (area) =>
  area
    .split(/,(?![^{]*\})/) // commas inside {a,b} stay
    .map((g) => g.trim())
    .filter(Boolean);
