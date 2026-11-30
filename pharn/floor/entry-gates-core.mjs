// pharn/floor/entry-gates-core.mjs — the PURE rules of a delivery run's ENTRY check (loop-entry-preflight, 6.42.0).
// No I/O, no spawning: entry-gates.mjs reads and writes the disk and runs the processes (P3 — this file changes when
// the RULE changes, that one when the storage or the process handling does).
//
// ============================== WHY THIS EXISTS (P7 — the recorded failure) ==============================
// All three real 6.35.0 /pharn-loop runs in a user's project (.dev/measurements/loop-wall-clock-2026-10-05.md §9) had
// project gates red BEFORE any change — a Sentry `typecheck`, unit tests, `build` — and nothing looked until
// /pharn-verify, 28–92 minutes in. /pharn-verify's threshold is absolute, so such a run cannot PASS; with the other two
// entry causes removed (6.36.0's gate exclusion, 6.37.0's pre-run snapshot) a loop would iterate to STOP_CAP on gates no
// build in its plan can fix. So the run now runs verify's discovered gate set ONCE on the tree it starts from, in the
// background while the spec, plan and grill stages work, and reads the verdict before /pharn-test.
//
// ============================== THE VERDICT RULE (`entryVerdict`) ==============================
// Over a stamp `validateStamp` accepted as `{stage: "entry", feature}` and the feature-directory digests the runner
// recorded around each gate:
//   • a gate is UNMEASURED (6.75.0, entry-timeout-unmeasured) when gate-run-core.mjs `unmeasuredRuns` — the ONE owner
//     of "not measured", which check-verify.mjs's stamp path reads too (L35) — lists it: the runner killed it at
//     `--timeout-ms`, or it could not start. It goes into `unmeasured: [{id, cause}]`, never into `red` or
//     `unattributed`, a style gate included: the cause is the clock or a missing program, never front-stage content,
//     so there is nothing to attribute. What "not measured" does and does not establish is that function's header;
//   • otherwise a gate is RED when its recorded exit is non-zero — membership over the stamp, never its output;
//   • a red NON-style gate is ATTRIBUTABLE: it counts;
//   • a red STYLE_SET gate is attributable only when the run's own feature directory held its START digest (`d0`, taken
//     by `--start`) both before and after that gate ran — i.e. nothing the front stages wrote AFTER the start existed
//     yet. In /pharn-loop `d0` is `absent` (S2 makes the directory fresh); in /pharn-ship (review R3) it already holds the
//     SPEC.md the person approved at GATE 1, so a style red there that comes from that SPEC.md is attributed — the
//     approved SPEC is part of the tree the run starts from, and verify will read it too. Otherwise the red is
//     UNATTRIBUTED: reported, never a stop. The style gates run FIRST (gate-run-core.mjs resolveSet orders an `entry`
//     source that way) so this is the normal case; a style gate slow enough to overlap a front-stage write leaves its
//     red to /pharn-verify, exactly as before this check existed.
// status `red` iff at least one attributable red exists, else `unmeasured` iff at least one gate was not measured, else
// `green`. RED FIRST, unlike check-verify.mjs (which ranks unmeasured first so /pharn-loop never rebuilds toward a
// hang): at entry both statuses stop the run and nothing rebuilds, a measured red is the certain claim, and the
// document lists both, so a red stop still names the unmeasured gates.
//
// THE P7 TRIGGER FOR THE SPLIT (6.75.0): two measured 6.73.2 /pharn-loop runs in a user's project stopped S14 "red at
// entry" on a `test` gate the runner killed at 540 s (exit 143, `timed_out: true`), while the base:test slot ran the
// same suite green in about 538 s (.dev/measurements/loop-wall-clock-2026-10-25.md §5). Nothing had been measured red.
//
// THE BASE TEST SLOT (6.49.0, entry-run-as-base-evidence). The set may also hold gate-run-core.mjs ENTRY_BASE_TEST_ID:
// the `test` command handed regress's own default test list, so /pharn-regress can take its BASE `test` result from
// this run (entry-base-evidence-core.mjs). It is EVIDENCE, not a gate /pharn-verify runs: it is listed in `gates` (and
// `mutated` when it moved the tree) but never counted red, unattributed or unmeasured, so it can never cause S14 or S14b.
//
// THE GATES' OWN WRITES (review R1). A gate the stamp marks `mutated` changed the tree itself (`next build` rewriting
// `next-env.d.ts`) AFTER the run's pre-run snapshot. `entryVerdict` returns those paths — from the runner's per-gate
// listings (`gate_changes`: changed-since-HEAD paths outside the feature directory, digested before and after each gate)
// — and `--wait` records them beside the snapshot (pre-run-snapshot.mjs `recordEntryChanges`), so regress reports them
// instead of counting them as the build's escape. Only a `mutated` gate's diff is taken.
//
// THE EARLY READ (7.5.0, entry-verdict-early-read). `--peek` decides the same verdict before the run's last gate, but
// only a RED one: over the runs finished so far (`inProgressStampView`, validated by the same `validateStamp`),
// `entryVerdict` ranks red first and a run already recorded is final, so an attributable red cannot become another
// status as more gates finish. An unmeasured gate so far could still be joined by a red (S14b → S14), and no red yet
// says nothing, so both wait for the finished result. THE P7 TRIGGER: a 7.3.1 /pharn-loop run in a user's project
// (2026-11-10) had `format:check` red minutes after `--start`, but the runner writes its result after its LAST gate
// (a slow `e2e`), so the one read, before /pharn-test, saw it after spec, plan and grill — about 39 minutes, 102
// requests and 19.6M cache-read tokens later.
// ONE ORDERING BOUND, in the safe direction: run-gates rewrites `state.json` when a gate ends, and the runner writes
// that gate's feature-directory digests to `progress.json` just after. A STYLE red read in between has no digest yet,
// so it reads `unattributed` (`continue`), and the next boundary or the final `--wait` decides it. A non-style red
// needs no digest and is read at once.
//
// ============================== WHAT IT DOES NOT CLAIM (P0) ==============================
//   • That the run would have failed verify. A gate red at entry predicts a red verify gate only if the run does not
//     fix it; a gate green at entry may still go red. The stop says "red on the tree the run started from".
//   • That an UNMEASURED gate would fail, or pass, at verify. It says only that the runner's clock ran out or the gate
//     could not start; a hang, a slow machine and a too-small timeout look the same (gate-run-core.mjs, cited).
//   • That a NON-style gate read nothing a front stage wrote. The front writes only markdown under
//     `pharn/features/<name>/`, and that `test` / `typecheck` / `build` / `e2e` do not read it is ADVISORY (the
//     follow-up `entry-gates-nonstyle-overlap` names the extension). `--allow-red-entry` is the person's remedy.
//   • That a style gate read nothing between the two digest samples: a write and a byte-identical restore inside one
//     gate is invisible to two samples.
//   • That an early red is the run's final verdict. A later gate run can break the tree chain
//     (`tree-changed-between-gates`), or the finalize can fail, and the final result is then `unusable`, which a loop's
//     final read lets go on. The early read stops anyway: the red it saw was measured on the tree the run started from.
//   • Provenance (L43). The stamp, the result record and the digests live under `pharn/.run/`, which Bash reaches; a
//     self-consistent forged set passes. Agreement between the stamp, its digest and the result is all that is checked.
//
// ============================== THE BEAT (7.32.2, sandbox-ps-free-liveness — CORE-615) ==============================
// `--abort` signals the runner only once it knows the recorded pid is THIS runner. `ps` showing the nonce in its argv
// is the first way; `ps` cannot run inside Claude Code's Bash sandbox on macOS (`/bin/ps` is setuid root, its exec is
// refused — .dev/measurements/sandbox-probe-2026-11-29.md, L3's stop), so the runner also writes its own witness: a
// worker thread rewrites `beat.json` = {schema, feature, nonce, pid, seq} every 250 ms, `seq` counting up, for as long
// as the process lives (a worker, because the runner's main thread is blocked in `spawnSync` while a gate runs; it
// dies with the process). `beatAdvanced` is the one decision over it: two reads bound to the runner record (same
// nonce, feature and pid), the later with a greater seq. It VERIFIES and never refutes: no beat, a beat that does not
// advance, or one bound to anything else leaves the pid unverifiable, and an unverifiable pid is never signalled.
// `gateChildGroup` reads run-gates' own `lock.child` (the running gate's group) for the abort's `ps`-free path.
// WHAT THIS IS (P0): a tested deterministic rule over UNAUTHENTICATED records — both live under `pharn/.run/`, which
// Bash reaches, so agreement is checked, never provenance. It is WEAKER than `ps` against a forger, and not only
// equal: under `ps` a forged `runner.json` can aim `--abort` only at a process whose kernel-held argv carries the
// nonce, while the beat's `pid` is self-reported, so a writer of `pharn/.run/` (a `runner.json` naming any pid plus a
// beat it keeps advancing for that pid) can aim the `ps`-free `--abort`'s SIGSTOP / SIGKILL at any process group this
// user owns. Such a writer gains nothing it lacks — it can signal that group itself — but the beat is not the kernel's
// word. The liveness it infers is bounded in entry-gates.mjs's header.
//
// TRUST (P2): gate ids are ALLOWLIST members from a validated stamp; digests are hex; `ps` output is read as three
// integer columns; a beat or `lock.child` record contributes only integers and slug/hex strings, compared, never
// quoted. Nothing here is evaluated, spawned or interpolated into a shell. A value quoted into a detail goes
// through `shown()`, which cannot throw (L62).

import {
  STYLE_SET,
  FEATURE_SLUG_RE,
  ENTRY_BASE_TEST_ID,
  UNMEASURED_CAUSES,
  unmeasuredRuns,
  REASON_CODES as RUNNER_REASON_CODES,
} from "./gate-run-core.mjs";

/** The one scratch root of the entry check — ONE per tree (L38): a new `--start` supersedes an earlier runner. */
export const ENTRY_ROOT = "pharn/.run/pharn-entry";
export const ENTRY_PATHS = Object.freeze({
  root: ENTRY_ROOT,
  gates: `${ENTRY_ROOT}/gates`,
  stamp: `${ENTRY_ROOT}/gates/stamp.json`,
  // 7.5.0 — run-gates' in-progress record (the stamp before its last gate), read by `--peek` and the takeover test.
  state: `${ENTRY_ROOT}/gates/state.json`,
  runner: `${ENTRY_ROOT}/runner.json`,
  progress: `${ENTRY_ROOT}/progress.json`,
  result: `${ENTRY_ROOT}/result.json`,
  log: `${ENTRY_ROOT}/runner.log`,
  // 6.49.0 — the base:test slot's file list, handed to run-gates init (`--base-tests`).
  baseTests: `${ENTRY_ROOT}/base-tests.json`,
  // 7.32.2 (CORE-615) — the runner's beat (header, "THE BEAT"), and run-gates' record of the gate it is running
  // (run-gates.mjs `lock.child`, read only — its writer and shape are run-gates').
  beat: `${ENTRY_ROOT}/beat.json`,
  gateChild: `${ENTRY_ROOT}/gates/lock.child`,
});

export const RUNNER_SCHEMA = "pharn-entry-runner/1";
export const RESULT_SCHEMA = "pharn-entry-result/1";
export const PROGRESS_SCHEMA = "pharn-entry-progress/1";
export const BEAT_SCHEMA = "pharn-entry-beat/1";
export const DOC_SCHEMA = "pharn-entry-gates/1";

/** `--wait`'s statuses and their exit codes. `1` is never chosen, so node's own crash exit is never a verdict. */
export const STATUSES = Object.freeze(["green", "red", "unmeasured", "no-gates", "continue", "unusable"]);
export const EXIT = Object.freeze({ green: 0, red: 4, unmeasured: 6, "no-gates": 3, continue: 5, unusable: 2 });
/** The statuses decided over a completed run (a verdict): each carries a CHANGES_RECORD member. */
const VERDICT_STATUSES = Object.freeze(["green", "red", "unmeasured"]);

/** The closed reasons of an `unusable` exit (and of a `--start` refusal). */
export const REASON_CODES = Object.freeze([
  "usage-error",
  "path-containment",
  "child-refused",
  "no-runner",
  "runner-died",
  "result-unbound",
  "stamp-invalid",
  "aborted",
  "spawn-failed",
  "runner-unverifiable",
  "crashed",
  // gate-evidence-cache: the result a `--start` leaves when it stopped on cached red evidence (no runner was spawned).
  "cached-red",
  // 7.16.0 (gate-timeout-above-bash-cap): `pharn.config.json` `gates.timeoutMs` is below the pinned `--timeout-ms`.
  "bad-gate-timeout",
]);

/** What `--wait` did with the gates' own writes (review R1): `none` (no `mutated` gate changed a listed path), `recorded`
 *  (written beside the pre-run snapshot), or why it could not be (pre-run-snapshot.mjs `recordEntryChanges`'s codes).
 *  7.5.0: `deferred` — a `--peek` document, which records nothing; the run's final `--wait` does. */
export const CHANGES_RECORD = Object.freeze([
  "none",
  "recorded",
  "no-delivery-run",
  "git-failed",
  "git-dir-unresolved",
  "write-failed",
  "deferred",
]);

/** 7.5.0 (entry-verdict-early-read): the in-progress `state.json` of an entry run as a stamp `validateStamp` can judge,
 *  or null. run-gates writes that record atomically after every gate and replaces it with the finalized stamp at the
 *  last one (run-gates.mjs header, "SINGLE STORE"), so it holds the gates finished so far. The view is a copy of the
 *  record with `finalized: true`, `fingerprint.final` = the last run's `fp_after`, and `required` narrowed to the
 *  required ids that have already run — completeness is exactly what a partial run lacks; every other check
 *  `validateStamp` makes (each run's shape, `runs[0].fp_before === init`, the between-gates chain, the stage and
 *  feature) still runs over the runs so far. The record's in-progress-only keys are carried as they are: `validateStamp`
 *  reads none of them, so no list of them is kept here (a second copy of run-gates' detail, L35). null when the record
 *  is not an object, has no runs, or carries no fingerprint object. */
export function inProgressStampView(state) {
  if (!isPlainObject(state) || !Array.isArray(state.runs) || state.runs.length === 0) return null;
  if (!isPlainObject(state.fingerprint)) return null;
  const last = state.runs[state.runs.length - 1];
  if (!isPlainObject(last)) return null;
  const ran = new Set(state.runs.map((r) => (isPlainObject(r) ? r.id : undefined)));
  return {
    ...state,
    finalized: true,
    fingerprint: { ...state.fingerprint, final: last.fp_after },
    required: Array.isArray(state.required) ? state.required.filter((id) => ran.has(id)) : state.required,
  };
}

/** The "k of n gates" a partial `--peek` names: runs so far and entries in all, the evidence-only base:test slot left
 *  out of both (it is never a gate a person counts — 6.49.0). `n` falls back to `k` when the record lists no entries. */
export function partialGateCount(state) {
  const gate = (x) => isPlainObject(x) && x.id !== ENTRY_BASE_TEST_ID;
  const ran = Array.isArray(state?.runs) ? state.runs.filter(gate).length : 0;
  const total = Array.isArray(state?.entries) ? state.entries.filter(gate).length : ran;
  return { ran, total };
}

/** What the runner (or `--start`, or `--abort`) recorded as the run's outcome. */
export const RESULT_STATUSES = Object.freeze(["done", "no-gates", "unusable", "aborted"]);
const RESULT_KEYS = Object.freeze({
  done: ["schema", "status", "feature", "nonce", "stamp_sha256", "feature_dir", "gate_changes"],
  "no-gates": ["schema", "status", "feature", "nonce", "detail"],
  unusable: ["schema", "status", "feature", "nonce", "reason_code", "runner_reason", "detail"],
  aborted: ["schema", "status", "feature", "nonce"],
});
const RUNNER_KEYS = Object.freeze(["schema", "feature", "nonce", "pid", "timeout_ms", "d0"]);
const DOC_KEYS = Object.freeze([
  "schema",
  "status",
  "feature",
  "gates",
  "red",
  "unattributed",
  "unmeasured",
  "mutated",
  "changed_paths",
  "changes_record",
  "excluded",
  "reason_code",
  "runner_reason",
  "detail",
]);

/** The feature directory's digest tokens: `absent`, `unhashable`, or `sha256:<hex>`. */
export const DIGEST_ABSENT = "absent";
export const DIGEST_UNHASHABLE = "unhashable";
const DIGEST_RE = /^(absent|unhashable|sha256:[0-9a-f]{64})$/;
const NONCE_RE = /^[0-9a-f]{32}$/;
const HEX64_RE = /^[0-9a-f]{64}$/;
const DETAIL_MAX = 600;

/** A value as quoted text, never a throw (L62): `String()` throws on `{"toString":1}`. */
export function shown(v) {
  try {
    const s = typeof v === "string" ? v : JSON.stringify(v);
    return (s === undefined ? String(v) : s).slice(0, DETAIL_MAX);
  } catch {
    return Object.prototype.toString.call(v);
  }
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function exactKeys(o, keys) {
  const k = Object.keys(o);
  return k.length === keys.length && keys.every((x) => Object.hasOwn(o, x));
}

/** Why `r` is not a runner record, or null. Closed both ways. `pid` is null between the record and the spawn. */
export function runnerRecordDefect(r) {
  if (!isPlainObject(r)) return "is not an object";
  if (!exactKeys(r, RUNNER_KEYS)) return `does not have exactly the keys ${RUNNER_KEYS.join(", ")}`;
  if (r.schema !== RUNNER_SCHEMA) return `schema is not ${RUNNER_SCHEMA}`;
  if (typeof r.feature !== "string" || !FEATURE_SLUG_RE.test(r.feature)) return "feature is not a slug";
  if (typeof r.nonce !== "string" || !NONCE_RE.test(r.nonce)) return "nonce is not 32 hex characters";
  if (r.pid !== null && !(Number.isInteger(r.pid) && r.pid > 1)) return "pid is not null or a process id above 1";
  if (!Number.isInteger(r.timeout_ms) || r.timeout_ms < 100 || r.timeout_ms > 999999999) return "timeout_ms is out of range";
  if (typeof r.d0 !== "string" || !DIGEST_RE.test(r.d0)) return "d0 is not a digest token";
  return null;
}

/** Why `fd` is not a list of per-gate feature-directory digests, or null: `{id, before, after}`, ids distinct. */
function featureDirDefect(fd) {
  if (!Array.isArray(fd)) return "feature_dir is not an array";
  const seen = new Set();
  for (const x of fd) {
    if (!isPlainObject(x) || !exactKeys(x, ["id", "before", "after"])) return "a feature_dir entry is not {id, before, after}";
    if (typeof x.id !== "string" || x.id === "" || seen.has(x.id)) return "a feature_dir id is empty or repeated";
    seen.add(x.id);
    if (!DIGEST_RE.test(x.before) || !DIGEST_RE.test(x.after)) return "a feature_dir digest is not a digest token";
  }
  return null;
}

/** A path-digest token as pre-run-snapshot.mjs `pathDigest` writes it: `absent`, `unhashable`, or 64 hex. */
const PATH_DIGEST_RE = /^(absent|unhashable|[0-9a-f]{64})$/;

/** Why `gc` is not a list of per-gate changes, or null: `{id, paths: [[path, digest], …]}`, ids distinct. */
function gateChangesDefect(gc) {
  if (!Array.isArray(gc)) return "gate_changes is not an array";
  const seen = new Set();
  for (const x of gc) {
    if (!isPlainObject(x) || !exactKeys(x, ["id", "paths"])) return "a gate_changes entry is not {id, paths}";
    if (typeof x.id !== "string" || x.id === "" || seen.has(x.id)) return "a gate_changes id is empty or repeated";
    seen.add(x.id);
    if (!Array.isArray(x.paths)) return "a gate_changes paths is not an array";
    for (const e of x.paths) {
      if (!Array.isArray(e) || e.length !== 2 || typeof e[0] !== "string" || e[0] === "" || !PATH_DIGEST_RE.test(e[1])) {
        return "a gate_changes path is not [path, digest]";
      }
    }
  }
  return null;
}

/** Why `p` is not the runner's progress record (the digests so far, so a `--wait` takeover keeps them), or null. */
export function progressRecordDefect(p) {
  if (!isPlainObject(p) || !exactKeys(p, ["schema", "feature", "nonce", "feature_dir", "gate_changes"]))
    return "is not {schema, feature, nonce, feature_dir, gate_changes}";
  if (p.schema !== PROGRESS_SCHEMA) return `schema is not ${PROGRESS_SCHEMA}`;
  if (typeof p.feature !== "string" || !FEATURE_SLUG_RE.test(p.feature)) return "feature is not a slug";
  if (typeof p.nonce !== "string" || !NONCE_RE.test(p.nonce)) return "nonce is not 32 hex characters";
  return featureDirDefect(p.feature_dir) ?? gateChangesDefect(p.gate_changes);
}

/** The paths that changed between two listings (Map path → digest, over the changed-since-HEAD set): every path whose
 *  digest differs, a path missing from one side counting as "as at HEAD". Returns `[[path, digest after], …]`, sorted.
 *  A path listed before but not after went back to its HEAD bytes; it is recorded with `digestNow(p)`, its digest now. */
export function listingDiff(before, after, digestNow) {
  const paths = new Set([...before.keys(), ...after.keys()]);
  const out = [];
  for (const p of paths) {
    if (before.get(p) === after.get(p)) continue;
    out.push([p, after.has(p) ? after.get(p) : digestNow(p)]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

/** Why `r` is not a result record, or null. Closed both ways, per status. */
export function resultRecordDefect(r) {
  if (!isPlainObject(r)) return "is not an object";
  if (!RESULT_STATUSES.includes(r.status)) return "status is not a result status";
  const keys = RESULT_KEYS[r.status];
  if (!exactKeys(r, keys)) return `a ${r.status} result does not have exactly the keys ${keys.join(", ")}`;
  if (r.schema !== RESULT_SCHEMA) return `schema is not ${RESULT_SCHEMA}`;
  if (typeof r.feature !== "string" || !FEATURE_SLUG_RE.test(r.feature)) return "feature is not a slug";
  if (typeof r.nonce !== "string" || !NONCE_RE.test(r.nonce)) return "nonce is not 32 hex characters";
  if (r.status === "done") {
    if (typeof r.stamp_sha256 !== "string" || !HEX64_RE.test(r.stamp_sha256)) return "stamp_sha256 is not a sha256 digest";
    const fd = featureDirDefect(r.feature_dir) ?? gateChangesDefect(r.gate_changes);
    if (fd !== null) return fd;
  }
  if (r.status === "unusable") {
    if (!REASON_CODES.includes(r.reason_code)) return "reason_code is not one of REASON_CODES";
    if (r.runner_reason !== null && !RUNNER_REASON_CODES.includes(r.runner_reason)) return "runner_reason is not run-gates' reason";
  }
  if ((r.status === "unusable" || r.status === "no-gates") && typeof r.detail !== "string") return "detail is not a string";
  return null;
}

/** The verdict over a validated entry stamp. `featureDir` is the result's `feature_dir`; `d0` the runner record's;
 *  `gateChanges` the result's `gate_changes`. `changed` is every path a `mutated` gate changed, with the digest the LAST
 *  such gate (in run order) left — a non-mutated gate's listing diff is never taken (review R1). */
export function entryVerdict({ stamp, featureDir, d0, gateChanges = [] }) {
  const byId = new Map((featureDir ?? []).map((x) => [x.id, x]));
  const changesById = new Map((gateChanges ?? []).map((x) => [x.id, x.paths]));
  const changedMap = new Map();
  const gates = [];
  const red = [];
  const unattributed = [];
  const mutated = [];
  // 6.75.0: the runs that are not a measurement, from the ONE owner (L35) — the base:test slot is evidence, never listed.
  const unmeasured = unmeasuredRuns(stamp).filter((u) => u.id !== ENTRY_BASE_TEST_ID);
  const unmeasuredIds = new Set(unmeasured.map((u) => u.id));
  for (const r of stamp.runs) {
    gates.push({ id: r.id, exit: r.exit, timed_out: r.timed_out, mutated: r.mutated });
    if (r.mutated === true) {
      mutated.push(r.id);
      for (const [p, d] of changesById.get(r.id) ?? []) changedMap.set(p, d);
    }
    if (r.id === ENTRY_BASE_TEST_ID) continue; // evidence only (6.49.0): never a red the run stops on
    if (unmeasuredIds.has(r.id)) continue; // listed in `unmeasured`, never red (6.75.0)
    if (r.exit === 0) continue;
    if (!STYLE_SET.includes(r.id)) {
      red.push(r.id);
      continue;
    }
    const fd = byId.get(r.id);
    const untouched = d0 !== DIGEST_UNHASHABLE && fd !== undefined && fd.before === d0 && fd.after === d0;
    (untouched ? red : unattributed).push(r.id);
  }
  const excluded = isPlainObject(stamp.excluded) && Array.isArray(stamp.excluded.ids) ? [...stamp.excluded.ids] : [];
  const changed = [...changedMap.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const status = red.length ? "red" : unmeasured.length ? "unmeasured" : "green";
  return { status, gates, red, unattributed, unmeasured, mutated, changed, excluded };
}

/** The ONE document `--wait` prints, closed keys for every status. `changesRecord` is a CHANGES_RECORD member on a
 *  green, red or unmeasured verdict, else null. Every status's document carries `unmeasured` (`[]` off a verdict). */
export function entryDocument({
  status,
  feature,
  verdict = null,
  changesRecord = null,
  reasonCode = null,
  runnerReason = null,
  detail = null,
}) {
  const doc = {
    schema: DOC_SCHEMA,
    status,
    feature,
    gates: verdict ? verdict.gates : [],
    red: verdict ? verdict.red : [],
    unattributed: verdict ? verdict.unattributed : [],
    unmeasured: verdict ? verdict.unmeasured : [],
    mutated: verdict ? verdict.mutated : [],
    changed_paths: verdict ? verdict.changed.map(([p]) => p) : [],
    changes_record: changesRecord,
    excluded: verdict ? verdict.excluded : [],
    reason_code: reasonCode,
    runner_reason: runnerReason,
    detail: detail === null ? null : shown(detail),
  };
  return doc;
}

/** Why `d` is not a document `--wait` may print, or null. Closed both ways (the tests run it over every exit). */
export function documentDefect(d) {
  if (!isPlainObject(d)) return "is not an object";
  if (!exactKeys(d, DOC_KEYS)) return `does not have exactly the keys ${DOC_KEYS.join(", ")}`;
  if (d.schema !== DOC_SCHEMA) return "schema";
  if (!STATUSES.includes(d.status)) return "status";
  if (d.status === "unusable" ? !REASON_CODES.includes(d.reason_code) : d.reason_code !== null) return "reason_code";
  for (const k of ["gates", "red", "unattributed", "unmeasured", "mutated", "changed_paths", "excluded"])
    if (!Array.isArray(d[k])) return k;
  for (const u of d.unmeasured) {
    if (!isPlainObject(u) || !exactKeys(u, ["id", "cause"])) return "unmeasured";
    if (typeof u.id !== "string" || u.id === "" || !UNMEASURED_CAUSES.includes(u.cause)) return "unmeasured";
  }
  // 6.75.0: an `unmeasured` status is the one with no attributable red and at least one gate not measured.
  if (d.status === "unmeasured" && (d.unmeasured.length === 0 || d.red.length !== 0)) return "unmeasured";
  // …and the converse: a green document names no unmeasured gate (GATE 2 review finding 4).
  if (d.status === "green" && d.unmeasured.length !== 0) return "unmeasured";
  const verdict = VERDICT_STATUSES.includes(d.status);
  if (verdict ? !CHANGES_RECORD.includes(d.changes_record) : d.changes_record !== null) return "changes_record";
  return null;
}

/** A process id this module will act on: a safe integer above 1 (never 0, 1 or a negative, which `kill` reads as a
 *  group or as every process). */
function isPid(v) {
  return Number.isSafeInteger(v) && v > 1;
}

const BEAT_KEYS = Object.freeze(["schema", "feature", "nonce", "pid", "seq"]);

/** Why `b` is not a beat record, or null. Closed both ways; total over any parsed JSON (L62). */
export function beatRecordDefect(b) {
  if (!isPlainObject(b)) return "is not an object";
  if (!exactKeys(b, BEAT_KEYS)) return `does not have exactly the keys ${BEAT_KEYS.join(", ")}`;
  if (b.schema !== BEAT_SCHEMA) return `schema is not ${BEAT_SCHEMA}`;
  if (typeof b.feature !== "string" || !FEATURE_SLUG_RE.test(b.feature)) return "feature is not a slug";
  if (typeof b.nonce !== "string" || !NONCE_RE.test(b.nonce)) return "nonce is not 32 hex characters";
  if (!isPid(b.pid)) return "pid is not a process id above 1";
  if (!Number.isSafeInteger(b.seq) || b.seq < 1) return "seq is not a positive integer";
  return null;
}

/** Is beat `b` well-formed AND written by the runner `rec` names — its nonce, feature and pid? */
export function beatBound(b, rec) {
  return (
    beatRecordDefect(b) === null &&
    isPlainObject(rec) &&
    isPid(rec.pid) &&
    b.nonce === rec.nonce &&
    b.feature === rec.feature &&
    b.pid === rec.pid
  );
}

/** THE BEAT'S ONE DECISION: two reads, both bound to `rec`, the later with a greater `seq` — the runner wrote between
 *  them, so it was alive then. It can only VERIFY; nothing here ever says "not this runner" (header, "THE BEAT"). */
export function beatAdvanced(first, next, rec) {
  return beatBound(first, rec) && beatBound(next, rec) && next.seq > first.seq;
}

/** What run-gates' `lock.child` record names for the gate it is running — `{pgid, runnerPid}` (the gate's process group
 *  and the run-gates process that spawned it) — or null: both integers above 1, and a `pgid` that is not the entry
 *  runner's own group (killed anyway). Total over parsed JSON. */
export function gateChildGroup(v, rec) {
  if (!isPlainObject(v) || !isPid(v.pgid) || !isPid(v.runner_pid)) return null;
  if (!isPlainObject(rec) || v.pgid === rec.pid) return null;
  return { pgid: v.pgid, runnerPid: v.runner_pid };
}

/** `ps -A -o pid=,ppid=,pgid=` → rows of three positive integers; any other line is skipped (never guessed). */
export function parsePsTable(stdout) {
  const rows = [];
  for (const line of String(stdout).split("\n")) {
    const parts = line.trim().split(/\s+/);
    if (parts.length !== 3 || !parts.every((p) => /^\d{1,10}$/.test(p))) continue;
    const [pid, ppid, pgid] = parts.map(Number);
    rows.push({ pid, ppid, pgid });
  }
  return rows;
}

/** The process groups of every DESCENDANT of `root` (by ppid, transitively) other than root's own group, sorted.
 *  A group id at or below 1 is never returned. */
export function descendantGroups(rows, root) {
  const children = new Map();
  for (const r of rows) {
    if (!children.has(r.ppid)) children.set(r.ppid, []);
    children.get(r.ppid).push(r);
  }
  const groups = new Set();
  const seen = new Set([root]);
  const queue = [root];
  while (queue.length) {
    const p = queue.shift();
    for (const c of children.get(p) ?? []) {
      if (seen.has(c.pid)) continue;
      seen.add(c.pid);
      queue.push(c.pid);
      if (c.pgid > 1 && c.pgid !== root) groups.add(c.pgid);
    }
  }
  return [...groups].sort((a, b) => a - b);
}

/** The groups of `groups` it is still safe to SIGKILL (review R4): those with at least one live process whose exact
 *  `(pid, ppid, pgid)` was in the frozen snapshot — so a group id the system has since reused for an unrelated process
 *  (whose triple cannot match: its parent is not the frozen one) is never signalled. */
export function killableGroups(snapshotRows, nowRows, groups) {
  const known = new Set(snapshotRows.map((r) => `${r.pid}:${r.ppid}:${r.pgid}`));
  return groups.filter((g) => nowRows.some((r) => r.pgid === g && known.has(`${r.pid}:${r.ppid}:${r.pgid}`)));
}
