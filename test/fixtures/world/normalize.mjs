// Pure helpers that turn a raw answer of the recording API into a stable fixture (no I/O).
// Used by scripts/test/record-world.mjs; the fixture check and the tests use them too.

export const API_ORIGIN = "http://127.0.0.1:4599";
export const MOCK_ORIGIN = "http://127.0.0.1:4580";

/** The seed's slug convention for a title: lower case, runs of other characters become one dash. */
export const slugify = (text) =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const isObject = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v);

/** Visits every value with its path: `visit(value, (v, path) => ...)`. */
export function walkValues(value, fn, path = "") {
  fn(value, path);
  if (Array.isArray(value))
    value.forEach((v, i) => {
      walkValues(v, fn, `${path}[${i}]`);
    });
  else if (isObject(value))
    for (const [k, v] of Object.entries(value))
      walkValues(v, fn, path ? `${path}.${k}` : k);
}

/** Maps every value bottom-up: `mapValues(value, (v, path) => replacement)` (objects and arrays are rebuilt). */
export function mapValues(value, fn, path = "") {
  let next = value;
  if (Array.isArray(value))
    next = value.map((v, i) => mapValues(v, fn, `${path}[${i}]`));
  else if (isObject(value))
    next = Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        mapValues(v, fn, path ? `${path}.${k}` : k),
      ])
    );
  return fn(next, path);
}

// ---------------------------------------------------------------- CSV-imported events: random slug suffix

/** The slugs of the CSV-imported events: `<slugified title>-<lang>-<nanoid>` (API scripts/processEventDataImportFile.ts). */
export const CSV_SLUG =
  /^(hofkonzert-im-weitlingkiez|lesung-geschichten-aus-rummelsburg|ausstellung-lichtenberg-in-bildern)-(de|en)-[\w-]{21}$/;

export const csvSlugOf = (raw, id) => raw.replace(/-[\w-]{21}$/, `-csv${id}`);

/**
 * Gives the CSV-imported events a stable slug suffix `csv<id>` (the ids are stable) everywhere, including in variables.
 * @returns {{ value: any, map: Record<string, string>, problems: string[] }}
 */
export function normalizeCsvSlugs(value, knownMap = {}) {
  const map = { ...knownMap };
  walkValues(value, (v) => {
    if (!isObject(v) || typeof v.id !== "number" || !("slug" in v)) return;
    const slugs = isObject(v.slug) ? Object.values(v.slug) : [v.slug];
    for (const s of slugs)
      if (typeof s === "string" && CSV_SLUG.test(s))
        map[s] = csvSlugOf(s, v.id);
  });
  const problems = [];
  const next = mapValues(value, (v, path) => {
    if (typeof v !== "string" || !CSV_SLUG.test(v)) return v;
    if (map[v]) return map[v];
    problems.push(`${path}: CSV event slug without an id to name it by`);
    return v;
  });
  return { value: next, map, problems };
}

// ---------------------------------------------------------------- unordered lists

/**
 * The API returns a tour stop's images in no fixed order (seen: [126,127] and [127,126] on two runs of the same
 * seed), so they are sorted by id to keep re-recordings identical.
 */
export function sortUnorderedImages(value) {
  return mapValues(value, (v, path) =>
    Array.isArray(v) &&
    /tourStops\[\d+\]\.images$/.test(path) &&
    v.every((x) => isObject(x) && typeof x.id === "number")
      ? [...v].sort((a, b) => a.id - b.id)
      : v
  );
}

// ---------------------------------------------------------------- images

/** The original image URL of an image meta, if it has one. */
export const originalUrlOf = (meta) =>
  meta?.availableSizes?.original?.url ?? meta?.originalFileUrl;

const isImageMeta = (v) =>
  isObject(v) &&
  (typeof v.originalFileName === "string" ||
    isObject(v.availableSizes) ||
    typeof v.originalFileUrl === "string");

/** Every image meta in a value (objects with `originalFileName`, `availableSizes` or `originalFileUrl`). */
export function collectImageMetas(value) {
  const metas = [];
  walkValues(value, (v) => {
    if (isImageMeta(v)) metas.push(v);
  });
  return metas;
}

/**
 * Rewrites every image meta so its URLs point at the mock's one file per photo, and `originalFilePath` at a stable path.
 * The photo is `meta.originalFileName`, or what `fileOf(meta)` says (the API may keep that field private).
 * @param {any} value
 * @param {{ fileOf?: (meta: any) => string | undefined }} [options]
 * @returns {{ value: any, photos: string[], problems: string[] }}
 */
export function rewriteImages(value, { fileOf = () => undefined } = {}) {
  const photos = new Set();
  const problems = [];
  const next = mapValues(value, (v, path) => {
    if (!isImageMeta(v)) return v;
    const file = v.originalFileName ?? fileOf(v);
    if (typeof file !== "string" || !/^[\w.-]+$/.test(file)) {
      problems.push(
        `${path}: image meta without a usable photo file name (${String(file)})`
      );
      return v;
    }
    photos.add(file);
    const url = `${MOCK_ORIGIN}/images/${file}`;
    const out = { ...v };
    if ("originalFileUrl" in out) out.originalFileUrl = url;
    if ("originalFilePath" in out) out.originalFilePath = `/seed/img/${file}`;
    if (isObject(out.availableSizes)) {
      out.availableSizes = Object.fromEntries(
        Object.entries(out.availableSizes).map(([k, size]) => [
          k,
          isObject(size) && "url" in size ? { ...size, url } : size,
        ])
      );
    }
    return out;
  });
  return { value: next, photos: [...photos].sort(), problems };
}

const VOLATILE_KEYS = new Set(["createdAt", "updatedAt", "lastUpdate"]);

/** Everything that must not be in a fixture: the recording API's origin, temp paths, volatile timestamps. */
export function findVolatile(value) {
  const problems = [];
  walkValues(value, (v, path) => {
    if (typeof v === "string") {
      if (v.includes("127.0.0.1:4599"))
        problems.push(`${path}: still points at the recording API`);
      else if (
        v.includes("cm-serve-api-") ||
        /(^|[\s"'(=])\/(?:var\/folders|tmp|private|Users|home)\//.test(v)
      )
        problems.push(`${path}: contains a local path`);
    } else if (isObject(v)) {
      for (const k of Object.keys(v))
        if (VOLATILE_KEYS.has(k))
          problems.push(`${path ? `${path}.` : ""}${k}: volatile field`);
    }
  });
  return problems;
}

// ---------------------------------------------------------------- dates (fallback mode `--date-mode shift`)

const TZ = "Europe/Berlin";
export const ISO_INSTANT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

const partsFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Wall-clock parts of an instant in Europe/Berlin. */
export function berlinParts(ms) {
  const p = Object.fromEntries(
    partsFormat.formatToParts(new Date(ms)).map((x) => [x.type, x.value])
  );
  return {
    y: +p.year,
    mo: +p.month,
    d: +p.day,
    h: +p.hour,
    mi: +p.minute,
    s: +p.second,
  };
}

/** The calendar day (YYYY-MM-DD) of an instant in Europe/Berlin. */
export const berlinDay = (ms) => {
  const p = berlinParts(ms);
  return `${p.y}-${String(p.mo).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
};

/** The instant of a Berlin wall time; in the spring-forward gap it moves forward by one hour (as the seed's `berlin()`). */
export function berlinWallToInstant({ y, mo, d, h, mi, s }) {
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  for (const offsetH of [1, 2]) {
    const ms = wallAsUtc - offsetH * 3600000;
    const back = berlinParts(ms);
    if (
      Date.UTC(back.y, back.mo - 1, back.d, back.h, back.mi, back.s) ===
      wallAsUtc
    )
      return ms;
  }
  return wallAsUtc - 3600000; // in the gap: 02:30 does not exist; CET reading puts it at 03:30 CEST
}

const pad = (n, w = 2) => String(n).padStart(w, "0");

/** Shifts an ISO instant string by whole Berlin calendar days, keeping the wall time and the string's style (Z or offset). */
export function shiftIso(text, days) {
  if (!days) return text;
  const ms = Date.parse(text);
  const p = berlinParts(ms);
  const moved = new Date(Date.UTC(p.y, p.mo - 1, p.d + days, p.h, p.mi, p.s));
  const target = berlinWallToInstant({
    y: moved.getUTCFullYear(),
    mo: moved.getUTCMonth() + 1,
    d: moved.getUTCDate(),
    h: p.h,
    mi: p.mi,
    s: p.s,
  });
  const frac = /\.(\d+)/.exec(text)?.[1];
  const base = new Date(target + (frac ? Number(`0.${frac}`) * 1000 : 0));
  if (text.endsWith("Z")) {
    const iso = base.toISOString(); // always .mmm
    return frac ? iso : iso.replace(".000", "");
  }
  const q = berlinParts(target);
  const offsetMin =
    (Date.UTC(q.y, q.mo - 1, q.d, q.h, q.mi, q.s) - target) / 60000;
  const sign = offsetMin >= 0 ? "+" : "-";
  const fraction = frac ? `.${frac}` : "";
  return `${q.y}-${pad(q.mo)}-${pad(q.d)}T${pad(q.h)}:${pad(q.mi)}:${pad(q.s)}${fraction}${sign}${pad(Math.floor(Math.abs(offsetMin) / 60))}:${pad(Math.abs(offsetMin) % 60)}`;
}

/** Shifts every ISO instant string in a value (answers by +N, variables by -N). */
export const shiftValue = (value, days) =>
  days
    ? mapValues(value, (v) =>
        typeof v === "string" && ISO_INSTANT.test(v) ? shiftIso(v, days) : v
      )
    : value;

/** Whole Berlin days from `fromDay` to `toDay` (both YYYY-MM-DD). */
export const daysBetween = (fromDay, toDay) =>
  Math.round(
    (Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) /
      86400000
  );

/** Dates in text (`d.m.yyyy`, `yyyy-mm-dd`) within `range` days of `day`: a shift cannot move those, so they are reported. */
export function scanTextDates(value, day, range = 400) {
  const base = Date.parse(`${day}T00:00:00Z`);
  const near = (y, m, d) =>
    Math.abs(Date.UTC(y, m - 1, d) - base) <= range * 86400000;
  const problems = [];
  walkValues(value, (v, path) => {
    if (typeof v !== "string" || ISO_INSTANT.test(v)) return;
    for (const m of v.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g))
      if (near(+m[3], +m[2], +m[1]))
        problems.push(`${path}: date in text ${m[0]}`);
    for (const m of v.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g))
      if (near(+m[1], +m[2], +m[3]))
        problems.push(`${path}: date in text ${m[0]}`);
  });
  return problems;
}

/**
 * Ordered list answers whose sort keys tie although the request has no unique tie-breaker (`id` in `orderBy`):
 * the API may return such items in either order, and paging over them may skip or repeat one.
 * @param {Record<string, Array<{ label?: string, variables?: any, data?: any }>>} files entries per operation key
 * @returns {string[]} one line per tie group
 */
export function findTies(files) {
  const out = [];
  const valueOfKey = (item, key) => {
    const m = /^(\w+)_(de|en)$/.exec(key);
    return m ? item?.[m[1]]?.[m[2]] : item?.[key];
  };
  for (const [key, entries] of Object.entries(files)) {
    for (const entry of entries) {
      const orderBy = entry.variables?.orderBy;
      if (!Array.isArray(orderBy) || !orderBy.length) continue;
      const sortKeys = orderBy.flatMap((o) => Object.keys(o));
      if (sortKeys.includes("id")) continue;
      for (const container of Object.values(entry.data ?? {})) {
        if (
          !container ||
          typeof container !== "object" ||
          Array.isArray(container)
        )
          continue;
        for (const list of Object.values(container)) {
          if (!Array.isArray(list)) continue;
          const groups = new Map();
          for (const item of list) {
            const values = sortKeys.map((k) => valueOfKey(item, k));
            if (values.some((v) => v === undefined)) continue;
            const id = JSON.stringify(values);
            groups.set(id, (groups.get(id) ?? 0) + 1);
          }
          for (const [id, n] of groups)
            if (n > 1)
              out.push(
                `${key} › ${entry.label}: ${n} items share ${sortKeys.join(", ")} = ${id}`
              );
        }
      }
    }
  }
  return out;
}

/** ISO instants within one day of `atMs` (the real clock at the start of the run): a leak of the real clock into a fixture. */
export function findRealClockLeaks(value, atMs = Date.now()) {
  const problems = [];
  const day = 24 * 60 * 60 * 1000;
  walkValues(value, (v, path) => {
    if (
      typeof v === "string" &&
      ISO_INSTANT.test(v) &&
      Math.abs(Date.parse(v) - atMs) <= day
    ) {
      problems.push(`${path}: ${v} is within a day of the real clock`);
    }
  });
  return problems;
}
