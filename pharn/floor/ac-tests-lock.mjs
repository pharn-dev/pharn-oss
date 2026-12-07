#!/usr/bin/env node
// pharn/floor/ac-tests-lock.mjs — write and check `pharn/features/<name>/AC-TESTS.lock.json`, the record that pins
// the AC tests `/pharn-test` wrote. Contract: pharn/pharn-contracts/ac-tests.md ("The lock").
//
// Every digest in the lock is computed HERE, never typed by a model (PHARN's own build-loop lesson L22). One lock per
// feature, with NAMED sections, so later stages extend this record instead of adding a second one (L35).
//
// SCHEMA `ac-tests-lock/7` (7.29.0) is what `--write` and `--write-bootstrap` write; `ac-tests-lock/6` (6.68.0), `ac-tests-lock/5` (6.36.0),
// `ac-tests-lock/4` (6.31.0), `ac-tests-lock/3` (6.20.0), `ac-tests-lock/2` (6.18.0) and `ac-tests-lock/1` (6.17.0) are
// still READ and checked — a /1 lock never passes `--require-red-run`, /2 and /1 carry no test-infrastructure pin (the
// AC gate reads that as `test-infra-unpinned`), a /5 pin is judged by what it pinned plus every other allowlisted gate
// (and the scripts those chain to) only /6 pins, a /4 pin by that plus a non-empty declared gate exclusion, and a /3
// pin by all of that plus whatever the live tree has that only /4 pins (a chained script, a file a script names, a
// package-manager config, a `jest` key — `--check` RED, the AC gate `test-infra-unpinned`). /2 to /7 share one closed
// key set; they differ only in `test_infra`, and /7 only in `red_run`'s `fix` key (/7 shares /6's pin shape):
//   schema     "ac-tests-lock/7"
//   feature    the slug
//   mode       "test-first" (the AC tests were written before the build and must fail first) | "bootstrap" (a
//              `spec_kind: test-infra` SPEC: no tests before the build — WEAKER, and the record says so)
//   spec       { spec_id, spec_content_hash } — test-first: AC-TESTS.md's frontmatter, bound to the Approved SPEC by
//              the mapping checker; bootstrap: SPEC.md's own frontmatter
//   mapping    test-first { path, sha256 } — AC-TESTS.md's bytes · bootstrap null
//   files      test-first [{ path, sha256 }] — every `## Files` entry, sorted · bootstrap []
//   bootstrap  test-first null · bootstrap { spec_kind: "test-infra", levels: [...] } — the SPEC's AC levels, sorted,
//              which a later stage's post-build evidence is judged against
//   red_run    null, or (test-first only) the red-run evidence `--record-red-run` writes:
//              { stamp_sha256, files_sha256, gates: [{ gate, results_sha256 }], acs: [{ id, tests: [...] }] }, and under
//              /7, ONLY for a SPEC carrying `incident:` (7.29.0, red-run-core.mjs THE FIX REASON), also `fix`: exactly
//              { ac, incident, task_sha256, messages_sha256 } — AC-1 failed naming the fix task's error class and
//              frame-1 file. Absent for every other SPEC, so a non-fix /7 lock differs from /6 in its schema line
//              alone. Both digests are RECORDED, not re-checkable (the next init wipes <out>; the task copy is
//              gitignored run state); `--check` holds only that a SPEC carrying `incident:` has a `fix` naming its id,
//              and that a SPEC without one has none
//   test_infra test-first (/6) { levels, gates, chained, configs, script_files, jest, exclude, other_gates,
//              other_chained } — the TEST-INFRASTRUCTURE PIN ac-test-infra-core.mjs computes: the mapped levels, the
//              package.json scripts and testResults formats of their gates, the scripts those chain to, the root runner
//              and package-manager configs in a closed name set, the files the scripts name, a digest of package.json's
//              `jest` key, the project's declared gate exclusion (pharn.config.json `gates.exclude`) and (6.68.0) the
//              command of every OTHER allowlisted gate the gate runner runs, with the scripts those chain to ·
//              test-first (/5) the same without the two `other_*` sections · (/4) also without `exclude` ·
//              test-first (/3) { levels, gates, configs } · bootstrap, /2 and /1 null
// `--write` always resets `red_run` to null and re-takes the pin: a rewrite means the tests changed, so evidence about
// the old ones is stale by construction. The pin is taken at `--write`, BEFORE the red run, so the red run runs under
// the pinned infrastructure and `--record-red-run` (which requires `--check` GREEN) refuses a pin that no longer holds.
// ROLLING BACK (6.31.0, again at 6.36.0, 6.68.0 and 7.29.0): a floor older than 7.29.0 reads a /7 lock as unusable, one
// older than 6.68.0 a /6 lock (one older
// than 6.36.0 a /5 lock, one older than 6.31.0 a /4 lock) — `lock-unusable` at the test-stage gate,
// `ac-tests-modified` at the AC gate, verify FAIL — never as GREEN; a feature pinned under /6 returns to an older floor
// only by re-running /pharn-test there, which writes its own schema.
//
// THE RED RUN'S EVIDENCE (grill G1/G8). `--record-red-run` re-derives the verdict itself (red-run-core.mjs — never a
// model's report), requires `--check` GREEN and the stamp BOUND to this mapping and the live tree, and records only
// on GREEN. `files_sha256` binds the evidence to the lock's `files` section and `--check` re-verifies it; the stamp
// and results digests are RECORDED, not re-checkable, because the next run-gates `init` wipes `<out>`. `--check`
// GREEN does not mean a red run happened — `--require-red-run` is the question that does, and a bootstrap lock (no red
// run) answers it only when the caller also passes `--allow-bootstrap`. A bootstrap lock is written and checked only
// over an Approved, un-drifted SPEC (check-spec-approved.mjs, shelled; since 6.21.1 its result is read as a verdict by
// shelled-verdict-core.mjs, so a crash of that check is no verdict — `UNUSABLE child-crashed — …` — never a RED).
//
// FLOOR (primitive #2, content-hash): `--check` recomputes every recorded digest, the set of `## Files` paths and the
// test-infrastructure pin, and REDs naming the PATH or gate id, never the file's content. The check is composed of
// named PURE parts (testFirstReds, redRunReds, pinReds, bootstrapReds) so /pharn-verify's AC gate (ac-gate-core.mjs) can
// classify each into one reason without spawning; checkLock is their union plus the bootstrap approval spawn. NOT GUARANTEED (P0): that the tests are good or right, that
// `/pharn-test` wrote them from SPEC + PLAN alone, or who wrote the lock — it is a file in the writable tree, and a
// self-consistent rewrite passes (L43). What `--check` proves is that the files on disk are the ones recorded.
//
// TRUST (P2): the test files are hashed, never read as text; AC-TESTS.md is parsed only for two frontmatter scalars
// (frontmatter-core.mjs `readField`, the reading check-spec.mjs uses: last-wins, quote before comment) and its
// `## Files` paths as the writes-scope setter scopes them (ac-tests-core.mjs `scopedPath`: `clean`, then
// `isConcrete` — the setter's rule, held to it by a parity test). `files[].path` is that scoped spelling (6.20.5).
//
// Usage:
//   node pharn/floor/ac-tests-lock.mjs --write <name> [--base <features-dir>]
//   node pharn/floor/ac-tests-lock.mjs --write-bootstrap <name> [--base <features-dir>]
//   node pharn/floor/ac-tests-lock.mjs --record-red-run <name> --out <run-gates out dir> [--base <features-dir>]
//   node pharn/floor/ac-tests-lock.mjs --check <name> [--require-red-run [--allow-bootstrap]] [--base <features-dir>]
//     <features-dir> defaults to `pharn/features`; test-file paths resolve against the current directory (the
//     project root), exactly as the writes-scope setter resolves them.
//
// Exit: --write  0 written · 2 refused (bad usage, AC-TESTS.md missing / not a regular file / no pin / no
//                  `## Files` / no usable `## Mapping`, a mapping cell naming a file `## Files` does not list
//                  (6.49.3), a listed file missing or not a regular file, a test
//                  infrastructure that cannot be pinned — an unparseable package.json, a symlinked runner or
//                  package-manager config, a symlinked or unreadable file a level gate's script names, a chain deeper
//                  than ac-test-infra-core.mjs's MAX_CHAIN_HOPS, and since 6.68.0 an allowlisted gate's script or a script
//                  it chains to that is not a string or is over the size bound)
//       --write-bootstrap  0 written · 2 refused (the SPEC is not Approved and un-drifted, is not
//                  `spec_kind: test-infra`, has no usable criteria, or an AC-TESTS.md exists; or, since 6.21.1, the
//                  approval check crashed — first line `UNUSABLE child-crashed — …`)
//       --record-red-run  0 recorded · 1 the red run is not GREEN, or `--check` is RED (nothing written) ·
//                  2 unusable (no lock, a bootstrap or /1 lock, no finished stamp, a stamp not bound to the mapping)
//       --check  0 GREEN · 1 RED (a pinned file or AC-TESTS.md changed, went missing or is no longer a regular
//                  file; a `## Files` entry added or dropped; a mapping cell naming a file the lock does not pin
//                  (6.49.3); the spec pin changed; `red_run` no longer bound to
//                  `files`; /5, /4 and /3 test-first: the test-infrastructure pin no longer holds, and /4 or /3: the
//                  tree has test infrastructure only a newer pin covers (/4: a declared gate exclusion; /3: that and
//                  what /4 added); bootstrap: the SPEC's pin, kind or levels changed, or an AC-TESTS.md appeared;
//                  `--require-red-run`: a test-first lock with no `red_run`, any /1 lock, and a bootstrap lock unless
//                  `--allow-bootstrap`; bootstrap: the SPEC is no longer Approved and un-drifted) · 2 unusable (bad
//                  usage, no lock, a lock that is not JSON or not the closed shape; or, since 6.21.1, a bootstrap
//                  lock with no RED whose approval check crashed — first line `UNUSABLE child-crashed — …`, which
//                  check-test-stage.mjs reads as UNUSABLE; beside a RED the exit stays 1 and the crash is named)
// Test-file paths resolve against the CURRENT directory (the project root), as the setter resolves them; `--base`
// moves only where AC-TESTS.md and the lock live, and the mapping path is compared resolved, never as spelled.

import "./runtime-floor.mjs";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { matchFrontmatter, readField } from "./frontmatter-core.mjs";
import { pathsFromPlanFiles } from "./plan-files-core.mjs";
import { LEVELS, acRowsOf, scopedPath } from "./ac-tests-core.mjs";
import { INCIDENT_ID_RE, specAcceptanceCriteria, specIncident } from "./spec-template-core.mjs";
import { RESULTS_GATES } from "./per-test-results-core.mjs";
import { evaluateRedRun } from "./red-run-core.mjs";
import { computeTestInfra, pinShapeError, sha256RegularFile, testInfraReds } from "./ac-test-infra-core.mjs";
import { childCrashedLine, crashedDetail, shelledVerdict } from "./shelled-verdict-core.mjs";
import { FEATURE_SLUG_RE } from "./gate-run-core.mjs";

export { sha256RegularFile };

/** The schema `--write` / `--write-bootstrap` write (7.29.0: `red_run.fix`). */
export const SCHEMA = "ac-tests-lock/7";
/** The 6.68.0 schema: /7's keys and pin shape, a `red_run` without `fix`. Still read and checked. */
export const SCHEMA_V6 = "ac-tests-lock/6";
/** The 6.36.0 schema: /6's keys, a test-infrastructure pin without `other_gates` / `other_chained`. Still read and
 *  checked — and every other allowlisted gate the live tree has reads `unpinned` against it (6.68.0). */
export const SCHEMA_V5 = "ac-tests-lock/5";
/** The 6.31.0 schema: /6's keys, a test-infrastructure pin without `exclude` or the `other_*` sections. Still read and checked. */
export const SCHEMA_V4 = "ac-tests-lock/4";
/** The 6.20.0 schema: /6's keys, a test-infrastructure pin of `{levels, gates, configs}` only. Still read and checked. */
export const SCHEMA_V3 = "ac-tests-lock/3";
/** The 6.18.0 schema: /6's keys, no test-infrastructure pin. Still read and checked. */
export const SCHEMA_V2 = "ac-tests-lock/2";
/** The 6.17.0 schema, still read and checked. */
export const SCHEMA_V1 = "ac-tests-lock/1";
export const MODES = Object.freeze(["bootstrap", "test-first"]);
export const LOCK_NAME = "AC-TESTS.lock.json";
export const MAPPING_NAME = "AC-TESTS.md";
export const DEFAULT_BASE = "pharn/features";
export const SPEC_NAME = "SPEC.md";
const CHECK_SPEC_APPROVED = join(dirname(fileURLToPath(import.meta.url)), "check-spec-approved.mjs");
/** The lock's closed top-level key set, per schema (L36 — a presence set would admit a variant spelling). */
export const LOCK_KEYS = Object.freeze(["bootstrap", "feature", "files", "mapping", "mode", "red_run", "schema", "spec", "test_infra"]);
export const LOCK_KEYS_V1 = Object.freeze(["feature", "files", "mapping", "red_run", "schema", "spec", "test_infra"]);
/** `red_run`'s closed key set: these four under every schema, plus `fix` under /7 for a SPEC carrying `incident:`. */
export const RED_RUN_KEYS = Object.freeze(["acs", "files_sha256", "gates", "stamp_sha256"]);
export const RED_RUN_KEYS_FIX = Object.freeze(["acs", "files_sha256", "fix", "gates", "stamp_sha256"]);
/** The one AC the fix reason is about (red-run-core.mjs, THE FIX REASON): `red_run.fix.ac` must be exactly this. */
export const FIX_AC = "AC-1";
/** `red_run.fix`'s closed key set (7.29.0). */
export const FIX_KEYS = Object.freeze(["ac", "incident", "messages_sha256", "task_sha256"]);

const AC_ID_RE = /^AC-[1-9][0-9]*$/;
const MAX_TEST_ID = 4096;
const HEX64_RE = /^[0-9a-f]{64}$/;
/** A frontmatter file's `spec_id` / `spec_content_hash`, read with frontmatter-core.mjs's `readField` — the reading
 *  check-spec.mjs and check-plan-spec-agree.mjs use: LAST-wins across a duplicated key, the quote resolved before an
 *  inline comment. Until 6.20.5 a private `scalar()` read the FIRST copy, so a SPEC re-approved by appending a new pin
 *  kept its bootstrap lock GREEN, and an AC-TESTS.md with stale-then-current pins locked the stale one. */
function pinOf(text) {
  const fm = matchFrontmatter(text);
  return fm ? { spec_id: readField(fm[1], "spec_id"), spec_content_hash: readField(fm[1], "spec_content_hash") } : {};
}

/** AC-TESTS.md's `## Files` as the writes-scope setter scopes them (ac-tests-core.mjs `scopedPath`: `clean`, then
 *  `isConcrete`), de-duplicated and sorted — `{ok, paths}` — or a refusal naming the first entry the setter would not scope.
 *  Until 6.20.5 the lock pinned the RAW entry, so `tests/a.test.js (new)` — GREEN at check-ac-tests and scoped by the
 *  setter as the bare path — made `--write` refuse "… (new) is missing". Exported (7.37.0) for spec-contract.mjs, whose
 *  scope lists the same AC test files the lock pins. */
export function scopedFilesOf(text) {
  const parsed = pathsFromPlanFiles(text);
  if (!parsed.ok || parsed.value.length === 0) return { ok: false, reason: "has no `## Files` entries" };
  const paths = [];
  for (const entry of parsed.value) {
    const p = scopedPath(entry);
    if (p === null)
      return {
        ok: false,
        reason: `has a \`## Files\` entry ${JSON.stringify(entry.slice(0, 80))} that is a placeholder or glob — run check-ac-tests.mjs`,
      };
    paths.push(p);
  }
  return { ok: true, paths: [...new Set(paths)].sort() };
}

/** AC-TESTS.md's recorded facts — its spec pin, its `## Files` digests, its own digest, and the mapped levels — without
 *  the test-infrastructure pin. Returns `{ok, spec, files, mapping, levels}` or a refusal. `levels` is null when the
 *  `## Mapping` is not usable (acRowsOf); only `buildLock` needs it. */
function mappingFacts(name, base, root) {
  if (typeof name !== "string" || !FEATURE_SLUG_RE.test(name))
    return { ok: false, reason: `<name> must be a plain slug matching ${FEATURE_SLUG_RE}` };
  const mappingPath = join(base, name, MAPPING_NAME);
  let text;
  try {
    text = readFileSync(resolve(root, mappingPath), "utf8");
  } catch (e) {
    return { ok: false, reason: `${mappingPath} is not readable: ${e.code ?? e.message}` };
  }
  const { spec_id, spec_content_hash } = pinOf(text);
  if (!spec_id || !spec_content_hash || !HEX64_RE.test(spec_content_hash)) {
    return { ok: false, reason: `${mappingPath} carries no spec_id / 64-hex spec_content_hash frontmatter` };
  }
  const scoped = scopedFilesOf(text);
  if (!scoped.ok) return { ok: false, reason: `${mappingPath} ${scoped.reason}` };
  const files = [];
  for (const path of scoped.paths) {
    const sha256 = sha256RegularFile(resolve(root, path));
    if (sha256 === null) return { ok: false, reason: `${path} (listed in ${MAPPING_NAME}) is missing or not a regular file` };
    files.push({ path, sha256 });
  }
  const mappingSha = sha256RegularFile(resolve(root, mappingPath));
  if (mappingSha === null) return { ok: false, reason: `${mappingPath} is not a regular file (a symlink is refused)` };
  const rows = acRowsOf(text);
  const levels = rows.ok ? [...new Set(rows.rows.map((r) => r.level))].sort() : null;
  return {
    ok: true,
    spec: { spec_id, spec_content_hash },
    files,
    mapping: { path: mappingPath, sha256: mappingSha },
    levels,
    rows: rows.ok ? rows.rows : null,
  };
}

/** PURE: the `## Mapping` rows whose test-file cell names a file `pinned` does not hold — `[{id, file}]`, in mapping
 *  order. Compared BYTE FOR BYTE, the comparison check-ac-tests.mjs's `unlisted-file` makes, because the red run hands
 *  the cell to the runner verbatim and red-run-core.mjs matches results on it unfolded. Until 6.49.3 the lock pinned
 *  `## Files` only: a mapped file absent from `## Files` was run by the red run, matched by the AC gate, and pinned by
 *  nothing, so the build could rewrite it and every lock check stayed GREEN (audit P3-K — reachable only past a RED
 *  `unlisted-file`, so this is defence in depth). */
export function unpinnedMappedFiles(rows, pinned) {
  const set = new Set(pinned);
  return rows.filter((r) => !set.has(r.file)).map((r) => ({ id: r.id, file: r.file }));
}

/** Build the test-first lock for feature `name`: AC-TESTS.md's facts plus the test-infrastructure pin over the tree at
 *  `root` (ac-test-infra-core.mjs). Returns `{ok, lock}` or a refusal. `root` is required (L41). */
export function buildLock(name, base, root) {
  if (typeof root !== "string" || root === "") throw new TypeError("buildLock: `root` must be a non-empty string");
  const f = mappingFacts(name, base, root);
  if (!f.ok) return f;
  if (f.levels === null) return { ok: false, reason: `${f.mapping.path} has no usable \`## Mapping\` — run check-ac-tests.mjs` };
  const unpinned = unpinnedMappedFiles(
    f.rows,
    f.files.map((x) => x.path)
  );
  if (unpinned.length) {
    const u = unpinned[0];
    return {
      ok: false,
      reason: `${u.id} is mapped to ${JSON.stringify(u.file.slice(0, 80))}, which is not in ${MAPPING_NAME} \`## Files\`, so the lock would not pin it — run check-ac-tests.mjs (unlisted-file)`,
    };
  }
  const pin = computeTestInfra({ root, levels: f.levels });
  if (!pin.ok) return { ok: false, reason: `the test infrastructure cannot be pinned: ${pin.reason}` };
  return {
    ok: true,
    lock: {
      schema: SCHEMA,
      feature: name,
      mode: "test-first",
      spec: f.spec,
      mapping: f.mapping,
      files: f.files,
      bootstrap: null,
      red_run: null,
      test_infra: pin.pin,
    },
  };
}

/** Read SPEC.md's pin and its bootstrap facts: `{ok, spec, kind, levels}` or a refusal. The kind and the levels come
 *  from spec-template-core.mjs — the readings check-spec.mjs and check-ac-tests.mjs use — never re-parsed here. */
export function readSpecFacts(name, base, root) {
  const specPath = join(base, name, SPEC_NAME);
  let text;
  try {
    text = readFileSync(resolve(root, specPath), "utf8");
  } catch (e) {
    return { ok: false, reason: `${specPath} is not readable: ${e.code ?? e.message}` };
  }
  const { spec_id, spec_content_hash } = pinOf(text);
  if (!spec_id || !spec_content_hash || !HEX64_RE.test(spec_content_hash)) {
    return { ok: false, reason: `${specPath} carries no spec_id / 64-hex spec_content_hash (is it Approved?)` };
  }
  const ac = specAcceptanceCriteria(text);
  const levels = [...new Set(ac.items.map((i) => i.level))].sort();
  const usable = ac.templated && ac.sections === 1 && ac.items.length > 0 && !levels.includes(null);
  return { ok: true, spec: { spec_id, spec_content_hash }, kind: ac.templated ? ac.kind : "legacy", levels: usable ? levels : null };
}

/** Is SPEC.md Approved and un-drifted? SHELLED to check-spec-approved.mjs (P3 — the one implementation of that
 *  verdict), because a bootstrap lock has no AC-TESTS.md for check-ac-tests.mjs to bind the pin through (REVIEW
 *  finding 3: without this, a Draft with an invented pin got a GREEN bootstrap lock). `{red, crash}`, both null when
 *  it is. Since 6.21.1 the result is read as a VERDICT (shelled-verdict-core.mjs): a crash is no verdict on the
 *  approval, never a RED — check-test-stage.mjs reads this script's RED as `lock-red`, which /pharn-loop stops on as
 *  S13. */
function specApproval(name, base, root) {
  const specPath = join(base, name, SPEC_NAME);
  const r = spawnSync(process.execPath, [CHECK_SPEC_APPROVED, resolve(root, specPath)], { encoding: "utf8" });
  const verdict = shelledVerdict(r);
  if (verdict === "green") return { red: null, crash: null };
  if (verdict === "red") return { red: `${specPath} is not an Approved, un-drifted SPEC (check-spec-approved.mjs exit 1)`, crash: null };
  return { red: null, crash: crashedDetail("check-spec-approved.mjs", r, "the SPEC's approval was not checked") };
}

/** The BOOTSTRAP lock for a `spec_kind: test-infra` SPEC: no mapping, no files, no red run — the levels the setup
 *  increment is for, and SPEC.md's pin. Refuses when the SPEC is not test-infra, or when an AC-TESTS.md exists. */
export function buildBootstrapLock(name, base, root) {
  if (typeof root !== "string" || root === "") throw new TypeError("buildBootstrapLock: `root` must be a non-empty string");
  if (typeof name !== "string" || !FEATURE_SLUG_RE.test(name))
    return { ok: false, reason: `<name> must be a plain slug matching ${FEATURE_SLUG_RE}` };
  const facts = readSpecFacts(name, base, root);
  if (!facts.ok) return facts;
  const approval = specApproval(name, base, root);
  if (approval.crash) return { ok: false, crashed: true, reason: approval.crash };
  if (approval.red) return { ok: false, reason: approval.red };
  if (facts.kind !== "test-infra")
    return { ok: false, reason: `the SPEC is not \`spec_kind: test-infra\` (${facts.kind ?? "an invalid spec_kind"}) — use --write` };
  if (facts.levels === null)
    return { ok: false, reason: "the SPEC's Acceptance Criteria are absent or a verify level is malformed — run check-spec.mjs" };
  if (readFileSafe(resolve(root, join(base, name, MAPPING_NAME))) !== null)
    return { ok: false, reason: `a bootstrap increment has no ${MAPPING_NAME}, but one exists` };
  return {
    ok: true,
    lock: {
      schema: SCHEMA,
      feature: name,
      mode: "bootstrap",
      spec: facts.spec,
      mapping: null,
      files: [],
      bootstrap: { spec_kind: "test-infra", levels: facts.levels },
      red_run: null,
      test_infra: null,
    },
  };
}

/** The digest `red_run.files_sha256` binds the evidence to: the lock's `files` section, one `path\0sha256\n` per entry. */
export function filesDigest(files) {
  return createHash("sha256")
    .update(files.map((f) => `${f.path}\0${f.sha256}\n`).join(""))
    .digest("hex");
}

const exactKeys = (o, keys) =>
  o !== null && typeof o === "object" && !Array.isArray(o) && Object.keys(o).sort().join(",") === [...keys].sort().join(",");

const isSorted = (xs) => xs.join("\n") === [...xs].sort().join("\n");
const isUnique = (xs) => new Set(xs).size === xs.length;
const acNum = (id) => Number(id.slice(3));

function cleanString(v, max) {
  if (typeof v !== "string" || v.length === 0 || v.length > max) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return false;
  }
  return true;
}

/** `red_run`'s shape, closed at every level, per schema. A reason string, or null. */
function redRunShapeError(r, schema) {
  const withFix = schema === SCHEMA && r !== null && typeof r === "object" && Object.hasOwn(r, "fix");
  const keys = withFix ? RED_RUN_KEYS_FIX : RED_RUN_KEYS;
  if (!exactKeys(r, keys))
    return `red_run is not exactly {${keys.join(", ")}}${schema === SCHEMA ? " (plus `fix` for an incident SPEC)" : ""}`;
  if (withFix) {
    const x = r.fix;
    if (
      !exactKeys(x, FIX_KEYS) ||
      x.ac !== FIX_AC ||
      typeof x.incident !== "string" ||
      !INCIDENT_ID_RE.test(x.incident) ||
      typeof x.task_sha256 !== "string" ||
      !HEX64_RE.test(x.task_sha256) ||
      typeof x.messages_sha256 !== "string" ||
      !HEX64_RE.test(x.messages_sha256)
    )
      return `red_run.fix is not exactly {${FIX_KEYS.join(", ")}} (ac ${JSON.stringify(FIX_AC)}, an incident id, two sha256)`;
  }
  for (const k of ["stamp_sha256", "files_sha256"]) if (!HEX64_RE.test(r[k] ?? "")) return `red_run.${k} is not a sha256`;
  if (!Array.isArray(r.gates) || r.gates.length === 0) return "red_run.gates is not a non-empty array";
  for (const g of r.gates) {
    if (!exactKeys(g, ["gate", "results_sha256"]) || !RESULTS_GATES.includes(g.gate) || !HEX64_RE.test(g.results_sha256 ?? ""))
      return "a red_run.gates entry is not exactly {gate ∈ the results gates, results_sha256}";
  }
  const gates = r.gates.map((g) => g.gate);
  if (!isUnique(gates) || !isSorted(gates)) return "red_run.gates is not unique and sorted by gate";
  if (!Array.isArray(r.acs) || r.acs.length === 0) return "red_run.acs is not a non-empty array";
  for (const a of r.acs) {
    if (!exactKeys(a, ["id", "tests"]) || typeof a.id !== "string" || !AC_ID_RE.test(a.id))
      return "a red_run.acs entry is not exactly {id: AC-<n>, tests}";
    if (!Array.isArray(a.tests) || a.tests.length === 0 || !a.tests.every((t) => cleanString(t, MAX_TEST_ID)))
      return `red_run.acs ${a.id}: tests is not a non-empty array of clean test ids`;
    if (!isUnique(a.tests) || !isSorted(a.tests)) return `red_run.acs ${a.id}: tests are not unique and sorted`;
  }
  const ids = r.acs.map((a) => a.id);
  if (
    !isUnique(ids) ||
    ids.map(acNum).join(",") !==
      ids
        .map(acNum)
        .sort((x, y) => x - y)
        .join(",")
  )
    return "red_run.acs is not unique and sorted by AC number";
  return null;
}

function filesShapeError(files) {
  if (!Array.isArray(files) || files.length === 0) return "files is not a non-empty array";
  for (const f of files) {
    if (!exactKeys(f, ["path", "sha256"]) || typeof f.path !== "string" || !HEX64_RE.test(f.sha256 ?? ""))
      return "a files entry is not exactly {path, sha256}";
  }
  const paths = files.map((f) => f.path);
  if (!isUnique(paths)) return "files lists a path twice";
  if (!isSorted(paths)) return "files is not sorted by path";
  return null;
}

/** Shape-check a parsed lock — closed at EVERY level (L36), per schema and mode. Returns a reason string, or null when
 *  well-formed. A section a schema or mode does not fill must be `null` (or `[]` for a bootstrap's `files`), so a
 *  forged section cannot pass as this version's. */
export function lockShapeError(lock, name) {
  if (lock === null || typeof lock !== "object" || Array.isArray(lock)) return "the lock is not a JSON object";
  const v1 = lock.schema === SCHEMA_V1;
  const known = [SCHEMA, SCHEMA_V6, SCHEMA_V5, SCHEMA_V4, SCHEMA_V3, SCHEMA_V2, SCHEMA_V1];
  if (!known.includes(lock.schema))
    return `schema is ${JSON.stringify(lock.schema)}, not one of ${known.map((x) => JSON.stringify(x)).join(", ")}`;
  const keys = v1 ? LOCK_KEYS_V1 : LOCK_KEYS;
  if (!exactKeys(lock, keys)) return `the lock's keys are {${Object.keys(lock).sort().join(", ")}}, not {${keys.join(", ")}}`;
  if (lock.feature !== name) return `the lock is for feature ${JSON.stringify(lock.feature)}, not ${JSON.stringify(name)}`;
  if (
    !exactKeys(lock.spec, ["spec_id", "spec_content_hash"]) ||
    typeof lock.spec.spec_id !== "string" ||
    !HEX64_RE.test(lock.spec.spec_content_hash ?? "")
  )
    return "spec is not exactly {spec_id, spec_content_hash}";
  const mode = v1 ? "test-first" : lock.mode;
  if (!MODES.includes(mode)) return `mode is ${JSON.stringify(lock.mode)}, not one of {${MODES.join(", ")}}`;
  // The pin exists only on a /6, /5, /4 or /3 test-first lock, and there it is REQUIRED, in THAT schema's shape — a
  // test-first lock without it would read as "pinned" to a reader that checks the schema alone, and an older-shaped pin
  // under a newer schema would read as covering what the older one never pinned.
  // A Map, never an object literal indexed by the lock's own string (L15).
  const pinVersion =
    new Map([
      [SCHEMA, 6],
      [SCHEMA_V6, 6],
      [SCHEMA_V5, 5],
      [SCHEMA_V4, 4],
      [SCHEMA_V3, 3],
    ]).get(lock.schema) ?? null;
  if (pinVersion !== null && mode === "test-first") {
    const pe = pinShapeError(lock.test_infra, { version: pinVersion });
    if (pe) return pe;
  } else if (lock.test_infra !== null) return `test_infra must be null under ${lock.schema} ${mode}`;
  if (mode === "bootstrap") {
    if (lock.mapping !== null) return "a bootstrap lock's mapping must be null";
    if (!Array.isArray(lock.files) || lock.files.length !== 0) return "a bootstrap lock's files must be []";
    if (lock.red_run !== null) return "a bootstrap lock has no red_run";
    const b = lock.bootstrap;
    if (!exactKeys(b, ["levels", "spec_kind"]) || b.spec_kind !== "test-infra")
      return 'bootstrap is not exactly {spec_kind: "test-infra", levels}';
    if (
      !Array.isArray(b.levels) ||
      b.levels.length === 0 ||
      !b.levels.every((l) => LEVELS.includes(l)) ||
      !isUnique(b.levels) ||
      !isSorted(b.levels)
    )
      return `bootstrap.levels is not a non-empty, sorted, unique subset of {${LEVELS.join(", ")}}`;
    return null;
  }
  if (!exactKeys(lock.mapping, ["path", "sha256"]) || typeof lock.mapping.path !== "string" || !HEX64_RE.test(lock.mapping.sha256 ?? ""))
    return "mapping is not exactly {path, sha256}";
  const fe = filesShapeError(lock.files);
  if (fe) return fe;
  if (v1) return lock.red_run === null ? null : `red_run must be null under ${SCHEMA_V1}`;
  if (lock.bootstrap !== null) return "a test-first lock's bootstrap must be null";
  return lock.red_run === null ? null : redRunShapeError(lock.red_run, lock.schema);
}

/** A path's real location when it exists (so `/var/…` and `/private/var/…` agree on macOS), else its resolved form. */
function canon(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

/** A lock's mode: `test-first` for a /1 lock (it had no other), else its `mode` field. */
export function modeOf(lock) {
  return lock.schema === SCHEMA_V1 ? "test-first" : lock.mode;
}

/** PURE: a BOOTSTRAP lock against SPEC.md — the pin, the kind and the levels it recorded, and no AC-TESTS.md. The
 *  approval half (a spawn) is checkLock's, not this part's. */
export function bootstrapReds(lock, name, base, root) {
  const reds = [];
  const facts = readSpecFacts(name, base, root);
  if (!facts.ok) return [facts.reason];
  if (facts.kind !== "test-infra") reds.push(`${SPEC_NAME} is no longer \`spec_kind: test-infra\` — the bootstrap lock does not apply`);
  if (facts.spec.spec_id !== lock.spec.spec_id || facts.spec.spec_content_hash !== lock.spec.spec_content_hash)
    reds.push(`${SPEC_NAME}'s spec_id / spec_content_hash changed since the lock was written`);
  if (JSON.stringify(facts.levels) !== JSON.stringify(lock.bootstrap.levels))
    reds.push(`${SPEC_NAME}'s criteria levels changed since the lock was written`);
  if (readFileSafe(resolve(root, join(base, name, MAPPING_NAME))) !== null)
    reds.push(`${join(base, name, MAPPING_NAME)} exists, but a bootstrap increment has no mapping`);
  return reds;
}

/** PURE: a TEST-FIRST lock's files half — AC-TESTS.md's bytes and path, every pinned test file, the `## Files` set, and
 *  the spec pin AC-TESTS.md carries. Each RED names a PATH, never content. */
export function testFirstReds(lock, name, base, root) {
  const reds = [];
  const fresh = mappingFacts(name, base, root);
  const mappingPath = join(base, name, MAPPING_NAME);
  if (sha256RegularFile(resolve(root, mappingPath)) !== lock.mapping.sha256) reds.push(`${mappingPath} changed since the lock was written`);
  if (canon(resolve(root, lock.mapping.path)) !== canon(resolve(root, mappingPath)))
    reds.push(`the lock's mapping path ${JSON.stringify(lock.mapping.path)} is not ${mappingPath}`);
  const recorded = new Map(lock.files.map((f) => [f.path, f.sha256]));
  for (const [path, sha] of recorded) {
    const now = sha256RegularFile(resolve(root, path));
    if (now === null) reds.push(`${path} is missing or no longer a regular file`);
    else if (now !== sha) reds.push(`${path} changed since the lock was written`);
  }
  // The set of test files is part of the pin: a `## Files` entry added or removed without a rewrite is a RED. Each
  // entry is compared as the setter scopes it (scopedPath) — the spelling `--write` recorded; one the setter does
  // not scope (a placeholder or glob, which it refuses since 7.22.0) is named.
  const listed = pathsFromPlanFiles(readFileSafe(resolve(root, mappingPath)) ?? "");
  const now = new Set();
  for (const entry of listed.ok ? listed.value : []) {
    const p = scopedPath(entry);
    if (p === null) reds.push(`${MAPPING_NAME} \`## Files\` entry ${JSON.stringify(entry.slice(0, 80))} is a placeholder or glob`);
    else now.add(p);
  }
  for (const p of now) if (!recorded.has(p)) reds.push(`${p} is in ${MAPPING_NAME} \`## Files\` but not in the lock`);
  for (const p of recorded.keys()) if (!now.has(p)) reds.push(`${p} is in the lock but no longer in ${MAPPING_NAME} \`## Files\``);
  // Every file a mapping cell names is one the lock pins (6.49.3, audit P3-K): the red run and the AC gate read the
  // cell, so a cell outside `files` is a test nothing pins. A mapping that does not parse is left to the reds above.
  const rows = acRowsOf(readFileSafe(resolve(root, mappingPath)) ?? "");
  if (rows.ok) {
    for (const u of unpinnedMappedFiles(rows.rows, recorded.keys()))
      reds.push(`${JSON.stringify(u.file.slice(0, 80))} is mapped to ${u.id} in ${MAPPING_NAME} but is not pinned in the lock's files`);
  }
  if (fresh.ok && fresh.spec.spec_content_hash !== lock.spec.spec_content_hash)
    reds.push(`${MAPPING_NAME}'s spec_content_hash changed since the lock was written`);
  return reds;
}

/** PURE: a test-first lock's `red_run` — bound to the lock's files and to the mapped ACs when present; with
 *  `requireRedRun`, present at all. */
export function redRunReds(lock, name, base, root, { requireRedRun = false } = {}) {
  const reds = [];
  if (lock.red_run) {
    if (lock.red_run.files_sha256 !== filesDigest(lock.files)) reds.push("red_run is not bound to the lock's files (files_sha256 differs)");
    const mapped = [...new Set(mappingIds(readFileSafe(resolve(root, join(base, name, MAPPING_NAME))) ?? ""))];
    if (JSON.stringify(lock.red_run.acs.map((a) => a.id)) !== JSON.stringify(mapped))
      reds.push(`red_run's ACs are not ${MAPPING_NAME}'s mapped ACs`);
    reds.push(...fixReds(lock, name, base, root));
  }
  if (requireRedRun && !lock.red_run) {
    reds.push(
      lock.schema === SCHEMA_V1
        ? `the lock is ${SCHEMA_V1}, which has no red run — re-run /pharn-test`
        : "no red_run is recorded — the AC tests have not been shown to fail before the build (run /pharn-test's red run)"
    );
  }
  return reds;
}

/** 7.29.0 — the fix rule over a recorded `red_run`: a SPEC carrying `incident:` (spec-template-core.mjs specIncident, the
 *  reading the pin hashes) needs `red_run.fix` naming its id — a /6 or older lock, or a /7 one without `fix`, is RED; a SPEC without
 *  the line needs no fix evidence, so a `fix` there is RED too. An unreadable SPEC adds nothing here (the spec pin's
 *  own checks own it). */
export function fixReds(lock, name, base, root) {
  const text = readFileSafe(resolve(root, join(base, name, SPEC_NAME)));
  if (text === null || !lock.red_run) return [];
  const inc = specIncident(text);
  const fix = lock.schema === SCHEMA && Object.hasOwn(lock.red_run, "fix") ? lock.red_run.fix : null;
  if (inc.present && fix === null)
    return ["the SPEC carries an `incident:` line, but red_run records no fix-reason match — re-run /pharn-test's red run"];
  if (inc.present && (!inc.valid || fix.incident !== inc.id)) return ["red_run's fix evidence names an incident other than the SPEC's"];
  if (!inc.present && fix !== null) return ["red_run carries fix evidence, but the SPEC has no `incident:` line"];
  return [];
}

/** PURE: the test-infrastructure pin, recomputed over `root` (ac-test-infra-core.mjs): `{changed, unpinned}` — two fields,
 *  never one list split by prefix (L6). `changed`: what differs from the recorded pin. `unpinned` (a /5, /4 or /3 pin,
 *  6.31.0 / 6.36.0 / 6.68.0): what the live tree has that a newer pin covers and this one never recorded. A lock with no pin (/2, /1)
 *  has nothing to hold here — the AC gate names that absence `test-infra-unpinned`; `--check` does not. */
export function pinReds(lock, root) {
  if (lock.test_infra === null) return { changed: [], unpinned: [] };
  const r = testInfraReds({ recorded: lock.test_infra, root });
  return {
    changed: r.changed.map((d) => `test infrastructure changed — ${d}`),
    unpinned: r.unpinned.map((d) => `test infrastructure unpinned — ${d}`),
  };
}

/** Compare a recorded lock with the tree. Returns `{reds, crash}`: the RED lines (empty = GREEN), each naming a PATH or
 *  a gate id, never content; and, for a BOOTSTRAP lock whose approval check crashed (6.21.1), that crash's detail —
 *  no verdict on the approval, never a RED. The union of the pure parts above, plus the bootstrap APPROVAL spawn; a
 *  test-first lock spawns nothing, so its `crash` is always null. `requireRedRun`: a test-first lock must carry
 *  `red_run` (a /1 lock never can), and a BOOTSTRAP lock — which has no red run at all — fails it too unless
 *  `allowBootstrap` says the caller accepts the weaker evidence (REVIEW finding 2: exit 0 must never let a caller
 *  mistake a bootstrap for a recorded red run). Test-file paths and the pin resolve against the current directory. */
export function checkLock(lock, name, base, { requireRedRun = false, allowBootstrap = false, root } = {}) {
  if (typeof root !== "string" || root === "") throw new TypeError("checkLock: `root` must be a non-empty string");
  if (modeOf(lock) === "bootstrap") {
    const facts = readSpecFacts(name, base, root);
    const approval = facts.ok ? specApproval(name, base, root) : { red: null, crash: null };
    const reds = bootstrapReds(lock, name, base, root);
    if (approval.red) reds.unshift(approval.red);
    if (requireRedRun && !allowBootstrap) {
      reds.push("the lock is a BOOTSTRAP lock: no red run exists — pass --allow-bootstrap only where a bootstrap is accepted");
    }
    return { reds, crash: approval.crash };
  }
  const infra = pinReds(lock, root);
  return {
    reds: [
      ...testFirstReds(lock, name, base, root),
      ...redRunReds(lock, name, base, root, { requireRedRun }),
      ...infra.changed,
      ...infra.unpinned,
    ],
    crash: null,
  };
}

/** The mapped AC ids in AC-number order (the order `red_run.acs` is written in). */
function mappingIds(text) {
  const rows = acRowsOf(text);
  return rows.ok ? rows.rows.map((r) => r.id).sort((a, b) => acNum(a) - acNum(b)) : [];
}

/** A file's text, or null when it cannot be read (absent included). */
function readFileSafe(p) {
  try {
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
}

function writeLock(lockPath, lock) {
  const tmp = `${lockPath}.tmp-${process.pid}`;
  writeFileSync(tmp, JSON.stringify(lock, null, 2) + "\n");
  renameSync(tmp, lockPath);
}

/** Read and shape-check the lock: `{ok, lock}` or `{ok: false, line}` (the UNUSABLE line to print, exit 2). */
function loadLock(lockPath, name) {
  let lock;
  try {
    lock = JSON.parse(readFileSync(lockPath, "utf8"));
  } catch (e) {
    return { ok: false, line: `UNUSABLE — ${lockPath} is missing or not JSON: ${e.code ?? e.message}` };
  }
  const shape = lockShapeError(lock, name);
  if (shape) return { ok: false, line: `UNUSABLE — ${lockPath}: ${shape}` };
  return { ok: true, lock };
}

/** The RED lines and the closing summary. A crash beside them (6.21.1) is named before the summary, never counted: the
 *  REDs are a verdict whatever the crashed check would have said. */
function printReds(reds, what, crash = null) {
  for (const r of reds) console.log(`RED — ${r}`);
  if (crash) console.log(childCrashedLine(crash));
  console.log(`\nRED — ${reds.length} ${what} failed`);
}

/** `--record-red-run`: re-derive the red run's verdict over `<out>` and, only when it is GREEN and the lock checks
 *  GREEN, write the evidence into `red_run`. The tree root is the current directory, as for the test files. */
function recordRedRun(name, base, lockPath, out) {
  const loaded = loadLock(lockPath, name);
  if (!loaded.ok) {
    console.log(loaded.line);
    return 2;
  }
  const lock = loaded.lock;
  if (lock.schema !== SCHEMA || lock.mode !== "test-first") {
    // A /2 test-first lock has no test-infrastructure pin, so a red run recorded on it could never pass /pharn-verify's
    // AC gate (`test-infra-unpinned`), and a /5, /4 or /3 pin covers less than this floor pins (6.31.0, 6.36.0, 6.68.0): all refused
    // here, where re-running --write is still cheap.
    console.log(
      `UNUSABLE — ${lockPath} is ${lock.schema}${lock.mode ? ` ${lock.mode}` : ""}; a red run is recorded on an ${SCHEMA} test-first lock — re-run --write`
    );
    return 2;
  }
  // A test-first lock's check spawns nothing, so it has no crash to report (checkLock returns `crash: null` for it).
  const { reds } = checkLock(lock, name, base, { root: process.cwd() });
  if (reds.length) {
    printReds(reds, "AC-tests lock check(s)");
    return 1;
  }
  const r = evaluateRedRun({ acTestsPath: join(base, name, MAPPING_NAME), outDir: out, root: process.cwd() });
  if (!r.ok) {
    console.log(`UNUSABLE — ${r.reason}`);
    return 2;
  }
  const bad = r.acs.filter((a) => a.reason !== null);
  if (bad.length) {
    printReds(
      bad.map((a) => `${a.reason}: ${a.id} (${a.level}) — ${a.detail}`),
      "AC(s) not red as required — nothing recorded"
    );
    return 1;
  }
  lock.red_run = {
    stamp_sha256: r.stamp_sha256,
    files_sha256: filesDigest(lock.files),
    gates: r.gates,
    acs: [...r.acs].sort((a, b) => acNum(a.id) - acNum(b.id)).map((a) => ({ id: a.id, tests: a.tests })),
    ...(r.fix ? { fix: r.fix } : {}),
  };
  const shape = lockShapeError(lock, name);
  if (shape) {
    // A matched test id the lock cannot hold (a control character, over-long) — refused rather than truncated.
    console.log(`UNUSABLE — the red run's evidence does not fit the lock: ${shape}`);
    return 2;
  }
  writeLock(lockPath, lock);
  console.log(`RECORDED — ${lockPath}: red_run for ${r.acs.length} AC(s) over gate(s) ${r.gates.map((g) => g.gate).join(", ")}`);
  return 0;
}

function main(argv) {
  const args = argv.slice(2);
  const mode = args[0];
  const name = args[1];
  const value = (flagName) => {
    const i = args.indexOf(flagName);
    if (i === -1) return undefined;
    const v = args[i + 1];
    return v && !v.startsWith("--") ? v : null;
  };
  const base = value("--base") === undefined ? DEFAULT_BASE : value("--base");
  const MODES_CLI = ["--write", "--write-bootstrap", "--record-red-run", "--check"];
  const usage = () => {
    console.log(
      "usage: ac-tests-lock.mjs (--write | --write-bootstrap) <name> [--base <features-dir>] | --record-red-run <name> --out <dir> " +
        "[--base <features-dir>] | --check <name> [--require-red-run [--allow-bootstrap]] [--base <features-dir>]"
    );
    return 2;
  };
  if (!MODES_CLI.includes(mode) || !name || name.startsWith("--") || !base) return usage();
  if (args.includes("--require-red-run") && mode !== "--check") return usage();
  if (args.includes("--allow-bootstrap") && !args.includes("--require-red-run")) return usage();
  const lockPath = join(base, name, LOCK_NAME);
  if (mode === "--write" || mode === "--write-bootstrap") {
    const built = mode === "--write" ? buildLock(name, base, process.cwd()) : buildBootstrapLock(name, base, process.cwd());
    if (!built.ok) {
      console.log(built.crashed ? childCrashedLine(built.reason) : `UNUSABLE — ${built.reason}`);
      return 2;
    }
    writeLock(lockPath, built.lock);
    console.log(
      mode === "--write"
        ? `WROTE — ${lockPath}: ${built.lock.files.length} test file(s) pinned against ${MAPPING_NAME}, and the test infrastructure: ` +
            `${built.lock.test_infra.gates.length} gate(s), ${built.lock.test_infra.chained.length} chained script(s), ` +
            `${built.lock.test_infra.configs.length} root config(s), ${built.lock.test_infra.script_files.length} script-named file(s), ` +
            `package.json jest key ${built.lock.test_infra.jest === null ? "absent" : "pinned"}; ` +
            `${built.lock.test_infra.other_gates.length} other allowlisted gate(s) and ${built.lock.test_infra.other_chained.length} script(s) they chain to`
        : `WROTE — ${lockPath}: BOOTSTRAP (spec_kind: test-infra) for level(s) ${built.lock.bootstrap.levels.join(", ")} — no tests before the build, WEAKER than test-first`
    );
    return 0;
  }
  if (mode === "--record-red-run") {
    const out = value("--out");
    if (!out) return usage();
    return recordRedRun(name, base, lockPath, out);
  }
  const loaded = loadLock(lockPath, name);
  if (!loaded.ok) {
    console.log(loaded.line);
    return 2;
  }
  const lock = loaded.lock;
  const { reds, crash } = checkLock(lock, name, base, {
    root: process.cwd(),
    requireRedRun: args.includes("--require-red-run"),
    allowBootstrap: args.includes("--allow-bootstrap"),
  });
  if (reds.length) {
    printReds(reds, "AC-tests lock check(s)", crash);
    return 1;
  }
  if (crash) {
    // No RED and no approval verdict: unusable, the report FIRST — check-test-stage.mjs reads it there (6.21.1).
    console.log(childCrashedLine(crash));
    return 2;
  }
  if (modeOf(lock) === "bootstrap") {
    console.log(
      `GREEN — ${lockPath}: BOOTSTRAP for level(s) ${lock.bootstrap.levels.join(", ")}; SPEC.md still test-infra with the same pin. ` +
        `NOTE (P0): no AC test ran before the build — weaker than test-first.`
    );
    return 0;
  }
  const red = lock.red_run ? `; red_run recorded for ${lock.red_run.acs.length} AC(s)` : "; no red_run recorded";
  const infra = lock.test_infra ? "; the test-infrastructure pin holds" : `; no test-infrastructure pin (${lock.schema})`;
  console.log(
    `GREEN — ${lockPath}: ${lock.files.length} test file(s) and ${MAPPING_NAME} match the lock${red}${infra}. NOTE (P0): the files are the recorded ones — never that the tests are right.`
  );
  return 0;
}

if (import.meta.main) process.exit(main(process.argv));
