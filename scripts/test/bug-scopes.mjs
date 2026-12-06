/**
 * bug-scopes – named sets of bug entries for `check-bugs --scope <name>` and
 * `run-suite --bugs --scope <name>` (one data module; the scripts need no change
 * when a round, WP or module is added – add an entry here).
 *
 * A scope is any combination of (an entry is in scope if it matches ANY of them):
 *   ids:      explicit heading IDs, e.g. ["FE-1", "SEC-1"]
 *   ranges:   "<PREFIX>-<from>..<to>" strings, e.g. "FE-101..119", "SEC-101..119"
 *             (numeric, inclusive; matches only IDs with that prefix and number range)
 *   patterns: RegExp objects tested against the ID, e.g. /^FE-1\d\d$/
 *   modules:  module names (bug policy §3.5) matched against the entry's **Module:** bullet
 *   exclude:  IDs removed from the scope after matching
 *
 * `--wp WPn` is a short alias for `<CURRENT_ROUND>-wpN`. A round's WP0 sets CURRENT_ROUND
 * and adds its scopes (docs/runbook.md §6).
 * SEC entries (docs/known-security-issues.md) are in a scope if their own ID matches
 * or if a bug entry in the scope references them ("see SEC-n").
 *
 * Taken over from the CultureMap monorepo; the module list and the ID form are the frontend's.
 */

/** The round `--wp WPn` refers to. Change this one constant when a new round starts. */
export const CURRENT_ROUND = "share-access";

/** Module names of bug policy §3.5 (used in **Module:** bullets). */
export const MODULES = [
  "app-shell",
  "homepage",
  "map",
  "locations",
  "events",
  "tours",
  "pages",
  "suggestions",
  "embed",
  "server-routes",
];

/**
 * New-bug ID block of a WP: FE-n01…n19 and SEC-n01…n19. Rounds take the next free n above
 * the highest ID in use (docs/runbook.md §6), e.g. block(1) for the first round's WP1.
 */
export const block = (n) => [`FE-${n}01..${n}19`, `SEC-${n}01..${n}19`];

export const SCOPES = {
  /* ---- add one block per round: "<round>-wp0": { ranges: block(n) }, … ---- */
  /* ---- round test-rig: WP1–WP3 share block(1); WPn uses block(n) from WP4 on ---- */
  "test-rig-wp1": { ranges: block(1) },
  "test-rig-wp2": { ranges: block(1) },
  "test-rig-wp3": { ranges: block(1) },
  "test-rig-wp4": { ranges: block(4) },
  "test-rig-wp5": { ranges: block(5) },
  "test-rig-wp6": { ranges: block(6) },
  "test-rig-wp7": { ranges: block(7) },
  "test-rig-wp8": { ranges: block(8) },
  "test-rig-wp9": { ranges: block(9) },
  "test-rig-wp10": { ranges: block(10) },
  "test-rig-wp11": { ranges: block(11) },
  "test-rig-wp12": { ranges: block(12) },
  "test-rig-wp13": { ranges: block(13) },
  "test-rig-wp14": { ranges: block(14) },
  /* ---- round chakra-3: WP0 has no block; WPn uses block(15+n), WP1 = block(16) … WP10 = block(25) ---- */
  "chakra-3-wp1": { ranges: block(16) },
  "chakra-3-wp2": { ranges: block(17) },
  "chakra-3-wp3": { ranges: block(18) },
  "chakra-3-wp4": { ranges: block(19) },
  "chakra-3-wp5": { ranges: block(20) },
  "chakra-3-wp6": { ranges: block(21) },
  "chakra-3-wp7": { ranges: block(22) },
  "chakra-3-wp8": { ranges: block(23) },
  "chakra-3-wp9": { ranges: block(24) },
  "chakra-3-wp10": { ranges: block(25) },
  /* ---- round next-16: WP0 = block(26), WP1 = block(27), WP2 = block(28) ---- */
  "next-16-wp0": { ranges: block(26) },
  "next-16-wp1": { ranges: block(27) },
  "next-16-wp2": { ranges: block(28) },
  /* ---- round deps: WP1 = block(29), WP2 = block(30), WP3 = block(31) ---- */
  "deps-wp1": { ranges: block(29) },
  "deps-wp2": { ranges: block(30) },
  "deps-wp3": { ranges: block(31) },
  /* ---- round deps-2: WP1 = block(32), WP2 = block(33) ---- */
  "deps-2-wp1": { ranges: block(32) },
  "deps-2-wp2": { ranges: block(33) },
  /* ---- round ics: WP0 = block(34), WP1 = block(35) ---- */
  "ics-wp0": { ranges: block(34) },
  "ics-wp1": { ranges: block(35) },
  /* ---- round joint-1: WP0 = block(36), WP1 = block(37), WP2 = block(38) ---- */
  "joint-1-wp0": { ranges: block(36) },
  "joint-1-wp1": {
    ids: ["FE-3601", "FE-3602", "FE-3603", "FE-3501"],
    ranges: block(37),
  },
  "joint-1-wp2": { ranges: block(38) },
  /* ---- round event-place: WP0 = block(39) … WP4 = block(43); FE-110 and FE-1003 are fixed in WP1 ---- */
  "event-place-wp0": { ranges: block(39) },
  "event-place-wp1": { ids: ["FE-110", "FE-1003"], ranges: block(40) },
  "event-place-wp2": { ranges: block(41) },
  "event-place-wp3": { ranges: block(42) },
  "event-place-wp4": { ranges: block(43) },
  /* ---- round bugs-1: WP0 = block(44) … WP10 = block(54); ids = the planned closures ---- */
  "bugs-1-wp0": { ranges: block(44) },
  "bugs-1-wp1": { ids: ["FE-709", "FE-1", "FE-710"], ranges: block(45) },
  "bugs-1-wp2": { ids: ["FE-1315"], ranges: block(46) },
  "bugs-1-wp3": {
    ids: [
      "FE-1301",
      "FE-1302",
      "FE-1303",
      "FE-1304",
      "FE-1306",
      "FE-1307",
      "FE-1308",
      "FE-1309",
      "FE-1310",
      "FE-1311",
      "FE-402",
      "FE-701",
    ],
    ranges: block(47),
  },
  "bugs-1-wp4": {
    ids: [
      "FE-705",
      "FE-706",
      "FE-707",
      "FE-708",
      "FE-711",
      "FE-712",
      "FE-713",
      "FE-714",
      "FE-715",
      "FE-3502",
      "FE-716",
      "FE-718",
      "FE-703",
      "FE-704",
    ],
    ranges: block(48),
  },
  "bugs-1-wp5": {
    ids: [
      "FE-501",
      "FE-502",
      "FE-503",
      "FE-2903",
      "FE-905",
      "FE-1313",
      "FE-504",
      "FE-505",
      "FE-506",
      "FE-507",
      "FE-508",
      "FE-512",
      "FE-513",
      "FE-1002",
      "FE-509",
      "FE-510",
      "FE-511",
      "FE-909",
    ],
    ranges: block(49),
  },
  "bugs-1-wp6": {
    ids: [
      "FE-906",
      "FE-904",
      "FE-907",
      "FE-912",
      "FE-913",
      "FE-2911",
      "FE-901",
      "FE-902",
      "FE-903",
      "FE-1204",
    ],
    ranges: block(50),
  },
  "bugs-1-wp7": {
    ids: [
      "FE-719",
      "FE-1101",
      "FE-1102",
      "FE-1105",
      "FE-702",
      "FE-1103",
      "FE-1104",
      "FE-1106",
    ],
    ranges: block(51),
  },
  "bugs-1-wp8": {
    ids: [
      "FE-401",
      "FE-403",
      "FE-801",
      "FE-802",
      "FE-805",
      "FE-406",
      "FE-407",
      "FE-408",
      "FE-409",
      "FE-410",
      "FE-411",
      "FE-910",
      "FE-412",
      "FE-803",
      "FE-804",
      "FE-2301",
    ],
    ranges: block(52),
  },
  "bugs-1-wp9": {
    ids: [
      "FE-601",
      "FE-602",
      "FE-603",
      "FE-604",
      "FE-605",
      "FE-2401",
      "FE-606",
      "FE-608",
      "FE-2902",
      "FE-2001",
      "FE-717",
      "FE-1206",
      "FE-2901",
    ],
    ranges: block(53),
  },
  "bugs-1-wp10": { ranges: block(54) },
  "bugs-1-wp11": { ranges: block(55) },
  /* ---- round event-place, WP7 (accessibility with an own place) = block(56) ---- */
  "event-place-wp7": { ranges: block(56) },
  /* ---- round cluster-zoom: WP1 = block(57) … WP7 = block(63); ids = the planned closures ---- */
  "cluster-zoom-wp1": { ranges: block(57) },
  "cluster-zoom-wp2": { ids: ["FE-912"], ranges: block(58) },
  "cluster-zoom-wp3": { ranges: block(59) },
  "cluster-zoom-wp4": { ranges: block(60) },
  "cluster-zoom-wp5": { ids: ["FE-906"], ranges: block(61) },
  "cluster-zoom-wp6": {
    ids: ["FE-5501", "FE-5502", "FE-5503"],
    ranges: block(62),
  },
  "cluster-zoom-wp7": { ranges: block(63) },

  /* ---- round lint: WPn uses block(64 + n) ---- */
  "lint-wp0": { ranges: block(64) },
  "lint-wp1": { ranges: block(65) },
  "lint-wp2": { ranges: block(66) },
  "lint-wp3": { ranges: block(67) },
  "lint-wp4": { ranges: block(68) },
  "lint-wp5": { ranges: block(69) },
  "lint-wp6": { ranges: block(70) },
  "lint-wp7": { ranges: block(71) },
  "lint-wp8": { ranges: block(72) },
  "lint-wp9": { ranges: block(73) },
  "lint-wp10": { ranges: block(74) },
  "lint-wp11": { ranges: block(75) },
  "lint-wp12": { ranges: block(76) },
  /* ---- round leads: WPn uses block(77 + n); ids = the planned closures ---- */
  "leads-wp0": { ranges: block(77) },
  "leads-wp1": {
    ids: ["FE-5701", "FE-5901", "FE-5902", "FE-5903", "FE-5904"],
    ranges: block(78),
  },
  "leads-wp2": { ids: ["FE-5801"], ranges: block(79) },
  "leads-wp3": { ids: ["FE-5201"], ranges: block(80) },
  "leads-wp4": { ranges: block(81) },
  "leads-wp5": { ranges: block(82) },
  "leads-wp6": { ranges: block(83) },
  "listrestore-wp1": { ranges: block(84) },
  "listrestore-wp2": { ranges: block(85) },
  "listrestore-wp3": { ranges: block(86) },
  "highlights-wp1": { ranges: block(87) },
  "highlights-wp2": { ranges: block(88) },
  "highlights-wp3": { ranges: block(89) },
  "highlights-wp4": { ranges: block(90) },
  "biome-recommended-wp1": { ranges: block(91) },
  /* ---- round share-access: WP0 = block(92), WP1 = block(93), WP2 = block(94) ---- */
  "share-access-wp0": { ranges: block(92) },
  "share-access-wp1": { ranges: block(93) },
  "share-access-wp2": { ranges: block(94) },
};

/** Resolve `--wp WPn` to a scope name. */
export const wpScope = (wp) => `${CURRENT_ROUND}-${String(wp).toLowerCase()}`;

const parseRange = (r) => {
  const m = /^([A-Z]+)-(\d+)\.\.(\d+)$/.exec(r);
  if (!m)
    throw new Error(`bug-scopes: bad range "${r}" (expected e.g. FE-101..119)`);
  return { prefix: m[1], from: Number(m[2]), to: Number(m[3]) };
};

/** Build a predicate (id, modules[]) => boolean for one scope definition. */
export function scopeMatcher(def) {
  const ids = new Set(def.ids ?? []);
  const ranges = (def.ranges ?? []).map(parseRange);
  const patterns = def.patterns ?? [];
  const modules = new Set(def.modules ?? []);
  const exclude = new Set(def.exclude ?? []);
  return (id, entryModules = []) => {
    if (exclude.has(id)) return false;
    if (ids.has(id)) return true;
    const m = /^([A-Z]+)-(\d+)$/.exec(id);
    if (
      m &&
      ranges.some(
        (r) =>
          r.prefix === m[1] && Number(m[2]) >= r.from && Number(m[2]) <= r.to
      )
    )
      return true;
    if (patterns.some((re) => re.test(id))) return true;
    return entryModules.some((x) => modules.has(x));
  };
}

/**
 * A Vitest `-t` pattern selecting the `[BUG]` tests of the given scopes, or null when a
 * scope cannot be expressed by IDs alone (module-based scopes).
 */
export function scopeTestPattern(names) {
  const alts = [];
  for (const name of names) {
    const def = SCOPES[name];
    if (!def) throw new Error(`unknown scope ${name}`);
    if (def.modules?.length) return null;
    for (const id of def.ids ?? []) alts.push(id.replace(/[-]/g, "\\-"));
    for (const r of (def.ranges ?? []).map(parseRange)) {
      for (let n = r.from; n <= r.to; n += 1) alts.push(`${r.prefix}\\-${n}`);
    }
    for (const re of def.patterns ?? [])
      alts.push(re.source.replace(/^\^/, "").replace(/\$$/, ""));
  }
  return alts.length ? `\\[BUG\\] (?:${alts.join("|")})(?![\\w-])` : null;
}
