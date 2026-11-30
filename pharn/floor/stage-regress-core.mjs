// pharn/floor/stage-regress-core.mjs — the PURE rules for the /pharn-regress stage script. No
// `child_process`, no filesystem, no network, no clock. The execution half lives in
// pharn/floor/stage-regress.mjs (P3, one axis per file: this module changes when a RULE changes, not
// when an execution detail does).
//
// ================================ LOAD-GRAPH CONSTRAINT (GRILL G8) ================================
// This module imports NOTHING but `gate-run-core.mjs` — already in `loop-fresh-core.mjs`'s import graph —
// so importing `REGRESS_PATHS` from here (below) adds exactly one small, already-present module to the
// freshness checker's load graph. Since 6.21.1 a module that cannot load there is `checker-crashed`; every
// added import is one more way to reach it. `stage-regress-core.test.mjs` pins this module's import list.
//
// ==================================== THE FOUR CLOSED RULES ====================================
// Moved here from command prose (GRILL architecture finding): TEST_FILE_RULE, STYLE_CONFIG_RULE,
// INSTALL_RULE and BASE_RULE. Each is a pure membership/decision function over inputs the CLI reads live
// (git, the filesystem) — never a judgment call, and every terminal fallback is a closed `question`
// reason_code the CLI's stage-exit object carries, never a guess (P5).
//
// TEST_FILE_RULE — the union of vitest's and Jest's default test-file include conventions, plus
// `node --test`'s `*.test.{js,mjs,cjs}` files (GRILL G15): OTHER ecosystems (pytest, go) need `--tests`.
//
// STYLE_CONFIG_RULE — the config-touch skip (`/pharn-regress`'s existing prose rule, now tested code):
// eligible ONLY for a DISCOVERED source (an explicit `--gates` string is run as written); skips the style
// gates iff no `inside` path's basename is an eslint/prettier/markdownlint config. Bound: a config outside
// the closed name set (`package.json#eslintConfig`, `biome.json`, …) does not trigger the style gates at
// regress — `/pharn-verify`'s absolute gate still runs them at HEAD.
//
// INSTALL_RULE — read at the BASE commit (GATE 1 Q3: npm, pnpm, yarn and bun families, ALL included). The
// pnpm/yarn/bun LINES ARE UNMEASURED: nobody has run that command against that tool from this stage. The
// label is carried on the resolved decision (`unmeasured: true`) so a caller can render it honestly.
// Since 6.66.0 (regress-install-config, audit LOOP-11) a project may DECLARE the answer the table cannot give —
// `pharn.config.json` `regress.install`, read by regress-install-config-core.mjs, whose header owns the declaration's
// grammar and bounds. Precedence: `--install`/`--no-install` > the declaration > the lockfile table; a no-manifest base
// still needs no install. The declared values are DECLARED_INSTALL_VALUES below (this module owns them, so the reader
// imports them and never keeps a second list — L35).
//
// BASE_RULE — a pure decision over git results the CLI passes in: explicit `--base` wins; else a dirty
// working tree resolves to `HEAD`; else `git merge-base HEAD origin/main`; else `ask`. The CLI turns the
// chosen SOURCE into the actual 40-hex SHA (a `git rev-parse` the CLI performs, never this module). The source is a
// BASE_SOURCES member the report records (regress-base-integrity): the two implicit branches put a COMMITTED build inside
// its own base (audit P1-B), which is why the delivery runs pass `--base` and why an empty changed-set-under-test is
// refused by the stage (`no-change-under-test`).
//
// ==================================== THE PROGRESS RECORD ====================================
// `pharn/.run/pharn-regress/stage.json` (REGRESS_PATHS.stageJson) is the in-progress record `--resume` reads.
// It carries EXACTLY what a resumed invocation needs and nothing re-derivable more cheaply elsewhere:
// the resolved `base` (a git rev-parse the CLI must not repeat, since the working tree/remote state that
// produced it may have moved by the time `--resume` runs — re-deriving it could silently pick a DIFFERENT
// commit), the resolved INSTALL decision (so a resumed run does not need to re-read the base commit's tree
// a second time), and the NEXT phase to execute. Everything else a resumed run needs — the discovered gate
// set, the test-file universe, the scope partition — is ALREADY durable on disk by the time a progress
// record can exist (run-gates.mjs's own stamps, `pharn/.run/pharn-regress/scope.json`), so it is read from
// there rather than duplicated here (one owner of each fact, L35).
//
// Since `/2` (6.33.0) it also carries `baseReuse`, the BASE-reuse decision made once the HEAD side is done, because a
// resumed invocation must know whether to run the base phases at all and what to report. It is never TRUSTED as a
// HIT: `stage-regress.mjs` re-decides a persisted HIT in full at the verdict (the record is ordinary `pharn/.run/` state
// the write tools reach, `regress-base-reuse.mjs`, header). A persisted MISS keeps the delivery run it saw, which a
// later publication must see again.
//
// Since `/3` (6.49.0, entry-run-as-base-evidence) it also carries `installOverride` (the invocation passed --install or
// --no-install) and `entryReuse`, the entry-derived BASE decision made when the retained one misses. A persisted entry
// HIT is never trusted either: stage-regress.mjs re-decides it in full at the verdict, from the git-dir offer and the
// entry source, before anything is materialized.
//
// TRUST (P2): every field here is a string/int/bool the CLI derived from deterministic tooling (git, a
// shelled checker's exit code) or from argv already shape-gated at the CLI layer. Nothing here is
// untrusted free text; a value that FAILS to validate is refused (`progress-malformed`), never repaired.

import { FEATURE_SLUG_RE, SHA_RE } from "./gate-run-core.mjs";

/** ------------------------------------------------------------------------------------------------
 *  Small helpers (this floor's repeated per-module pattern — see gate-run-core.mjs's own copy).
 *  ---------------------------------------------------------------------------------------------- */
function isCleanToken(v, max = 4096) {
  if (typeof v !== "string" || v.length === 0 || v.length > max) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return false;
  }
  return true;
}

/** ------------------------------------------------------------------------------------------------
 *  REGRESS_PATHS — the ONE owner of the stage's scratch layout, so `loop-fresh-core.mjs`'s
 *  `DEFAULT_STAMPS.regressHead`/`regressBase` are DERIVED from it rather than a second literal (L35).
 *  ---------------------------------------------------------------------------------------------- */
export const REGRESS_PATHS = Object.freeze({
  root: "pharn/.run/pharn-regress",
  head: "pharn/.run/pharn-regress/head",
  baseGates: "pharn/.run/pharn-regress/base-gates",
  // LEGACY (regress-base-integrity): the BASE worktree's location until 6.49.x, nested in the project. It is never created
  // now (base-worktree.mjs puts the checkout in the temp root); it is CLEARED at every fresh start as an upgrade
  // leftover, and entry-gates.mjs still refuses its base slot while one stands there.
  legacyBase: ".pharn/pharn-regress/base", // migration: the pre-7.0.0, pre-6.50 nested base; never created now
  scopeJson: "pharn/.run/pharn-regress/scope.json",
  stageJson: "pharn/.run/pharn-regress/stage.json",
  // 6.40.0 — the HEAD install check's result (install-drift.mjs), written at head-init and re-read at render, so a
  // resumed chain reports it without a progress-record field (the scope.json precedent).
  headInstall: "pharn/.run/pharn-regress/head-install.json",
});

/** ------------------------------------------------------------------------------------------------
 *  THE PHASE ENUM, in EXECUTION ORDER. A progress record may only ever be PERSISTED at one of
 *  RESUMABLE_PHASES — everything before "drain-head" is fast work that completes within one invocation or
 *  ends in a `question`/`refused`/`unusable` exit before any progress record is written (GRILL G1: the
 *  stale-report removal happens in "fresh", before any step that can fail).
 *  ---------------------------------------------------------------------------------------------- */
export const PHASES = Object.freeze([
  "fresh",
  "chain",
  "base",
  "partition",
  "head-init",
  "drain-head",
  "worktree",
  "install",
  "base-init",
  "drain-base",
  "verdict",
  "cleanup",
  "render",
]);

// M9 (GATE 2 review): "cleanup" and "render" are execution-machine phases, but the script never PERSISTS
// either one — both complete inline, in the same invocation as "verdict", and the record is left parked
// at "verdict" (never advanced past it) until the whole tail finishes and the record is removed (see
// stage-regress.mjs's persistProgress call sites). A record naming either is therefore never a LEGITIMATE
// one; admitting them here meant a hand-edited or otherwise-malformed record naming "render" crashed with
// a raw TypeError instead of the clean, fail-closed `progress-malformed` every other malformed record
// gets. Narrowed to the phases the script actually checkpoints.
export const RESUMABLE_PHASES = Object.freeze(
  PHASES.filter((p) => PHASES.indexOf(p) >= PHASES.indexOf("drain-head") && p !== "cleanup" && p !== "render")
);

/** ------------------------------------------------------------------------------------------------
 *  BASE-EVIDENCE REUSE (6.33.0, regress-base-reuse) — the stage's two closed vocabularies for it, owned HERE with
 *  the phase enum because the progress record below carries a reuse decision and its validator checks membership;
 *  this module's G8 pin keeps its imports at `gate-run-core.mjs`, so the rules that USE them live in
 *  `regress-base-reuse-core.mjs`, which imports these.
 *
 *  DELIVERY_COMMANDS — the delivery runs that invoke /pharn-regress, whose run markers (`pharn/.run/<command>/<feature>/
 *  active.json`, written by require-loop-record.cjs and run-marker.mjs) bound a reuse to ONE run.
 *  BASE_REUSE_MISSES — why a base run was NOT reused, in the predicate's evaluation order (first failure decides).
 *  The one owner of each member's meaning (the contract cites this list rather than restating it, P4):
 *    requirement-unknown  the head record gives no spec, so no requirement can be built;
 *    no-delivery-run      not exactly one open /pharn-loop or /pharn-ship marker for the feature (presence + 24 h age,
 *                         never parsed — so a marker an interrupted run left makes a standalone invocation part of it);
 *    no-record            no reuse record in the git dir;
 *    record-malformed     the record is not a regular file of the closed pharn-regress-base-reuse/1 shape;
 *    other-run            the record names another feature, command or marker digest;
 *    evidence-missing     no retained base stamp;
 *    evidence-unbound     the stamp is not the bytes the record bound;
 *    evidence-invalid     the stamp fails validateStamp, or a log / results file it hashed changed;
 *    version-changed      another stamp schema or fingerprint algorithm;
 *    base-changed         another base SHA;
 *    gates-changed        another gate spec (set, command, files, style skip, source);
 *    execution-changed    another install decision, timeout, or root-level HEAD file;
 *    evidence-unreliable  no install, a failed or timed-out install, or a timed-out base gate.
 *  ---------------------------------------------------------------------------------------------- */
export const DELIVERY_COMMANDS = Object.freeze(["pharn-loop", "pharn-ship"]);

export const BASE_REUSE_MISSES = Object.freeze([
  "requirement-unknown",
  "no-delivery-run",
  "no-record",
  "record-malformed",
  "other-run",
  "evidence-missing",
  "evidence-unbound",
  "evidence-invalid",
  "version-changed",
  "base-changed",
  "gates-changed",
  "execution-changed",
  "evidence-unreliable",
]);

/** ------------------------------------------------------------------------------------------------
 *  ENTRY-DERIVED BASE EVIDENCE (6.49.0, entry-run-as-base-evidence) — why this delivery run's ENTRY execution was NOT
 *  used as the BASE evidence, in the predicate's evaluation order (first failure decides; entry-base-evidence-core.mjs
 *  `decideEntryBase`). Owned HERE for the reason BASE_REUSE_MISSES is: the progress record carries the decision and
 *  this module's validator checks membership (G8: this module imports gate-run-core.mjs alone). A miss is DATA — the
 *  BASE side then runs exactly as before. The one owner of each member's meaning (the contract cites this list):
 *    requirement-unknown   the head record gives no spec, so nothing can be mapped;
 *    no-delivery-run       not exactly one open /pharn-loop or /pharn-ship marker for the feature (6.33.0's rule);
 *    install-override      the invocation passed --install or --no-install: a BASE environment entry did not sample;
 *    no-offer              no entry offer in the git dir (no validated --wait published one in this run);
 *    offer-malformed       the offer is not a regular file of the closed pharn-entry-base-offer/1 shape;
 *    other-run             the offer names another feature or another run marker;
 *    no-snapshot           no pre-run snapshot in the git dir;
 *    snapshot-malformed    the snapshot is not a regular file of its closed shape;
 *    snapshot-other-run    the snapshot is bound to another feature or run;
 *    start-not-base        the snapshot's or the offer's base commit is not this invocation's BASE SHA;
 *    start-dirty           the snapshot lists a path outside this run's own pharn/features/<name>/;
 *    source-missing        no entry stamp at its path;
 *    source-unusable       the entry stamp is a link, a non-regular file, oversize, unreadable or not JSON;
 *    source-unbound        the entry stamp is not the bytes the offer bound;
 *    source-invalid        the entry stamp fails validateStamp as this feature's entry stamp, its fingerprint algo is not
 *                          ENTRY_ALGO, or its head is not the offer's base;
 *    timeout-incompatible  the entry timeout exceeds this invocation's --timeout-ms;
 *    structural-gate       a required BASE entry is a regress-only structural: gate;
 *    gate-missing          a required BASE entry has no entry run under its mapped id;
 *    shape-mismatch        the spec source, or a mapped pair's shell, argv or ordered files, differ;
 *    not-completed         a mapped entry run did not run, timed out, or is not a completed process exit;
 *    style-unattributed    a mapped style run's feature-directory digests are not all `absent`;
 *    mutated-prefix        an entry run up to the last mapped one moved the tree, or a mapped run did not judge the
 *                          stamp's init fingerprint;
 *    nothing-mapped        every BASE slot is a regress no-files slot, so no entry evidence would be used (L34);
 *    log-unverified        a mapped run's log is missing, a link, oversize, or not the stamp's digest (at the copy).
 *  ---------------------------------------------------------------------------------------------- */
export const ENTRY_BASE_MISSES = Object.freeze([
  "requirement-unknown",
  "no-delivery-run",
  "install-override",
  "no-offer",
  "offer-malformed",
  "other-run",
  "no-snapshot",
  "snapshot-malformed",
  "snapshot-other-run",
  "start-not-base",
  "start-dirty",
  "source-missing",
  "source-unusable",
  "source-unbound",
  "source-invalid",
  "timeout-incompatible",
  "structural-gate",
  "gate-missing",
  "shape-mismatch",
  "not-completed",
  "style-unattributed",
  "mutated-prefix",
  "nothing-mapped",
  "log-unverified",
]);

/** ------------------------------------------------------------------------------------------------
 *  TEST_FILE_RULE (GRILL G15).
 *  ---------------------------------------------------------------------------------------------- */
const TEST_FILE_BASENAME_RE = /\.(test|spec)\.[cm]?[jt]sx?$/;
const JS_TS_EXT_RE = /\.[cm]?[jt]sx?$/;

export function isTestFile(path) {
  if (typeof path !== "string" || path.length === 0) return false;
  const segments = path.split("/");
  const base = segments[segments.length - 1];
  if (TEST_FILE_BASENAME_RE.test(base)) return true;
  return segments.slice(0, -1).includes("__tests__") && JS_TS_EXT_RE.test(base);
}

/** ------------------------------------------------------------------------------------------------
 *  STYLE_CONFIG_RULE — the config-touch skip.
 *  ---------------------------------------------------------------------------------------------- */
const STYLE_CONFIG_BASENAME_RE =
  /^(eslint\.config\..+|\.eslintrc.*|\.eslintignore|\.prettierrc.*|prettier\.config\..+|\.prettierignore|\.markdownlint.*)$/;

/** Does any `inside` path touch a shared eslint/prettier/markdownlint config, by BASENAME membership? */
export function styleConfigTouched(insidePaths) {
  if (!Array.isArray(insidePaths)) return false;
  return insidePaths.some((p) => typeof p === "string" && STYLE_CONFIG_BASENAME_RE.test(p.split("/").pop() ?? p));
}

/** Should `--skip-style` be passed to `run-gates.mjs init`? Eligible ONLY for a discovered source — an
 *  explicit `--gates` string is run exactly as written, never style-filtered. */
export function shouldSkipStyle({ source, insidePaths }) {
  if (source !== "discover") return false;
  return !styleConfigTouched(insidePaths);
}

/** ------------------------------------------------------------------------------------------------
 *  INSTALL_RULE (GATE 1 Q3 — all four families included; pnpm/yarn/bun are UNMEASURED).
 *  ---------------------------------------------------------------------------------------------- */
const UNMEASURED_FAMILY = Object.freeze({ npm: false, pnpm: true, yarn: true, bun: true });

/** LOCKFILE_FAMILIES — the file names that mean each family, the ONE owner (L35) of what `stage-regress.mjs`'s
 *  `lockfilesAtBase` reads at the BASE commit and what `install-drift.mjs` reads in the HEAD working tree (6.40.0).
 *  Two names in one family are the SAME family (npm's lock and shrinkwrap; bun's text and binary lockfile). */
export const LOCKFILE_FAMILIES = Object.freeze({
  npm: Object.freeze(["package-lock.json", "npm-shrinkwrap.json"]),
  pnpm: Object.freeze(["pnpm-lock.yaml"]),
  yarn: Object.freeze(["yarn.lock"]),
  bun: Object.freeze(["bun.lock", "bun.lockb"]),
});

/** The frozen install command per family — the ONE table (a declared family maps through it too). */
const FAMILY_COMMAND = Object.freeze({
  npm: "npm ci",
  pnpm: "pnpm install --frozen-lockfile",
  yarn: "yarn install --frozen-lockfile",
  bun: "bun install --frozen-lockfile",
});

/** THE DECLARATION'S VALUES (6.66.0) — `pharn.config.json` `regress.install` (regress-install-config-core.mjs reads it):
 *    none               no base install (a `--no-install` the project declares once);
 *    head-node-modules  no base install; the base worktree's `node_modules` is a link to the project's own installed
 *                       `node_modules`, so the BASE is measured with HEAD's dependency tree (an APPROXIMATION — a
 *                       regression caused purely by a dependency change is red on both sides and is not attributed);
 *    <family>           that family's frozen command from FAMILY_COMMAND, only when its lockfile is present at BASE.
 *  CLOSED: no other value, and never a command string (a config-sourced shell command is the SEC-4 class). */
export const HEAD_MODULES_LINK = "head-node-modules";
export const DECLARED_INSTALL_VALUES = Object.freeze(["none", HEAD_MODULES_LINK, ...Object.keys(LOCKFILE_FAMILIES)]);
/** Where a declared decision came from — carried on the decision (`declaredIn`) and in the report's `base_install`. */
export const INSTALL_DECLARED_IN = "pharn.config.json#regress.install";

/** `lockfiles` — `{npm, pnpm, yarn, bun}` booleans, read at the BASE commit (`git ls-tree`). `npm` is true
 *  whenever EITHER `package-lock.json` OR `npm-shrinkwrap.json` is present — both are the SAME family, so
 *  having both is not "two lockfile families".
 *  `declared` (6.66.0) — the project's validated `regress.install` value, or null (none declared). It is consulted
 *  only when argv gave no answer and the base has a manifest. A declared family whose lockfile is absent at BASE
 *  returns `{kind: "unmatched", family}`, which the CLI refuses (`install-config-invalid`) — never a non-frozen install.
 *  `unmatched` and `ask` are never persisted. */
export function resolveInstall({ explicitInstall = null, noInstall = false, hasPackageJson, lockfiles, declared = null }) {
  // `kind: "none"` ALWAYS carries `cmd: null, unmeasured: false` too — a stable, self-describing shape a
  // caller (the progress-record validator, the renderer) never needs to special-case by omission.
  if (noInstall) return { kind: "none", cmd: null, unmeasured: false };
  if (typeof explicitInstall === "string" && explicitInstall.length > 0) {
    if (!isCleanToken(explicitInstall, 4096)) throw new Error("internal: resolveInstall requires a clean explicitInstall token");
    return { kind: "cmd", cmd: explicitInstall, unmeasured: false };
  }
  if (!hasPackageJson) return { kind: "none", cmd: null, unmeasured: false, reason: "no-manifest" };
  if (declared !== null) {
    if (!DECLARED_INSTALL_VALUES.includes(declared)) throw new Error("internal: resolveInstall requires a validated declaration");
    if (declared === "none") return { kind: "none", cmd: null, unmeasured: false, declaredIn: INSTALL_DECLARED_IN };
    if (declared === HEAD_MODULES_LINK) {
      return { kind: "none", cmd: null, unmeasured: false, link: HEAD_MODULES_LINK, declaredIn: INSTALL_DECLARED_IN };
    }
    if (!(lockfiles && lockfiles[declared] === true)) return { kind: "unmatched", family: declared };
    return {
      kind: "cmd",
      cmd: FAMILY_COMMAND[declared],
      unmeasured: UNMEASURED_FAMILY[declared],
      family: declared,
      declaredIn: INSTALL_DECLARED_IN,
    };
  }
  const families = Object.keys(LOCKFILE_FAMILIES).filter((f) => lockfiles && lockfiles[f]);
  if (families.length !== 1) return { kind: "ask" };
  const family = families[0];
  return { kind: "cmd", cmd: FAMILY_COMMAND[family], unmeasured: UNMEASURED_FAMILY[family], family };
}

/** ------------------------------------------------------------------------------------------------
 *  BASE_RULE — a pure decision over git results the CLI already gathered. The CLI turns the chosen SOURCE
 *  into the resolved 40-hex SHA (a `git rev-parse`/`git merge-base` call), never this function.
 *  ---------------------------------------------------------------------------------------------- */
/** BASE_SOURCES — how the base commit was chosen, the closed set the report's `base_source` and the progress record carry
 *  (regress-base-integrity, 6.50.x). `dirty-head` is the rule that lets a COMMITTED build sit inside its own base (audit
 *  P1-B): REGRESSION.md warns under it, and `/pharn-ship` and `/pharn-loop` pass `--base`, so their runs read `explicit`. */
export const BASE_SOURCES = Object.freeze(["explicit", "dirty-head", "merge-base"]);

/** BASE_CHECKOUTS — how the base checkout was made (7.32.0, CORE-616), the closed set the progress record's optional
 *  `baseCheckout` carries: `worktree` (`git worktree add`) or `clone` (base-worktree.mjs's fallback when that `add`
 *  fails). The report carries `base_checkout: "clone"` only for the second. */
export const BASE_CHECKOUTS = Object.freeze(["worktree", "clone"]);

export function resolveBaseSource({ explicitBase = null, workingTreeDirty, hasMergeBase }) {
  if (typeof explicitBase === "string" && explicitBase.length > 0) return { kind: "explicit" };
  if (workingTreeDirty) return { kind: "dirty-head" };
  if (hasMergeBase) return { kind: "merge-base" };
  return { kind: "ask" };
}

/** ------------------------------------------------------------------------------------------------
 *  THE UNRELIABLE-INSTALL MASK (regress-base-integrity, P2-D's second half). A BASE side produced by THIS invocation with
 *  an install that cannot be trusted to have prepared it — `--no-install` over a project with a manifest, or an install
 *  that did not run to exit 0 in time — leaves the base without dependencies (its worktree sits outside the project since
 *  6.50.x, so it no longer borrows HEAD's), and a gate red on BOTH sides then reads `pre_existing`. That was the named
 *  `regress-failed-install-false-green` residual; the move made `--no-install` reach it too. Returns the ids masked that
 *  way (base ≠ 0 ∧ head ≠ 0), or [] — the stage refuses `base-install-unreliable` over a `no-regressions` verdict when it
 *  is non-empty. A `no-manifest` install (nothing to install at the base commit), a skipped install where the base
 *  commit has nothing an install would materialize (`installNeeded` false — `baseInstallNeeded` below), and BASE evidence
 *  that was reused or came from the entry gates (no install ran here), are not unreliable. Pure.
 *  ---------------------------------------------------------------------------------------------- */

/** Would an install at the base commit materialize anything? True when any lockfile family is present there, or the
 *  base `package.json` declares at least one dependency (`dependencies`, `devDependencies`, `optionalDependencies`,
 *  `peerDependencies`), or that manifest is unreadable (`manifest === null` — fail closed: npm would not run cleanly
 *  either). A project with no lockfile and no declared dependency has nothing to install, so skipping it changes nothing.
 *  Bound: a dependency resolved some other way (a vendored tree, a global tool a gate calls) is not seen. Pure. */
export function baseInstallNeeded({ lockfiles, manifest }) {
  if (lockfiles && Object.values(lockfiles).some(Boolean)) return true;
  if (manifest === null || typeof manifest !== "object" || Array.isArray(manifest)) return true;
  return ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"].some((k) => {
    const v = manifest[k];
    return v !== null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0;
  });
}
// A declared `head-node-modules` base (6.66.0) is NOT unreliable here: the dependencies ARE present (HEAD's), so a gate
// red on both sides reads `pre_existing` — the disclosed approximation (DECLARED_INSTALL_VALUES), never this refusal.
export function unreliableInstallMasking({ install, installResult, installNeeded, freshBase, outsideGates }) {
  if (!freshBase || install === null || typeof install !== "object") return [];
  const unreliable =
    install.kind === "none"
      ? install.reason !== "no-manifest" && install.link !== HEAD_MODULES_LINK && installNeeded === true
      : !installResult || installResult.ran !== true || installResult.exit !== 0 || installResult.timedOut === true;
  if (!unreliable || outsideGates === null || typeof outsideGates !== "object") return [];
  return Object.keys(outsideGates)
    .sort()
    .filter((id) => {
      const g = outsideGates[id];
      return g && g.base !== 0 && g.head !== 0;
    });
}

/** ------------------------------------------------------------------------------------------------
 *  THE PROGRESS RECORD — schema + validator.
 *  ---------------------------------------------------------------------------------------------- */
// `/2` since 6.33.0: the record carries `baseReuse` (below). `/3` since 6.49.0: `installOverride` and `entryReuse`. `/4`
// (regress-base-integrity): `baseSource` (a BASE_SOURCES member), `baseWorktree` (the temp-root checkout, or null;
// base-worktree.mjs re-validates it against this project before any use) and `installNeeded` (baseInstallNeeded's answer
// at the base commit). An older record is refused as
// `progress-malformed` — a run straddling the upgrade stops and is re-run fresh, never resumed under rules it was not
// started with.
export const PROGRESS_SCHEMA = "pharn-stage-regress-progress/4";

const INSTALL_KIND_SET = new Set(["none", "cmd"]);
const HEX64_RE = /^[0-9a-f]{64}$/;
const REUSE_DECISION_KEYS = Object.freeze(["reused", "miss", "requirementSha256", "stampSha256", "run"]);
const ENTRY_DECISION_KEYS = Object.freeze(["reused", "miss", "offerSha256", "sourceStampSha256", "run"]);

function isHex64(v) {
  return typeof v === "string" && HEX64_RE.test(v);
}

/**
 * The reuse DECISION a progress record carries once the HEAD side is done (`regress-base-reuse-core.mjs`
 * `decideBaseReuse`'s result): closed keys; `run` is the delivery run seen when it was made, or null. A HIT names the
 * stamp it decided on and can only sit at `verdict` (a HIT never visits the base phases); a miss names its category,
 * no stamp, and a requirement digest unless the requirement itself was unknown.
 */
export function validateReuseDecision(d, phase) {
  if (d === null || typeof d !== "object" || Array.isArray(d)) return { ok: false, reason: "progress.baseReuse must be an object" };
  const keys = Object.keys(d);
  if (keys.length !== REUSE_DECISION_KEYS.length || !REUSE_DECISION_KEYS.every((k) => Object.hasOwn(d, k))) {
    return { ok: false, reason: `progress.baseReuse keys must be exactly ${REUSE_DECISION_KEYS.join(", ")}` };
  }
  if (typeof d.reused !== "boolean") return { ok: false, reason: "progress.baseReuse.reused must be a boolean" };
  if (d.run !== null) {
    const r = d.run;
    if (r === null || typeof r !== "object" || Array.isArray(r) || Object.keys(r).length !== 2) {
      return { ok: false, reason: "progress.baseReuse.run must be null or {command, markerSha256}" };
    }
    if (!DELIVERY_COMMANDS.includes(r.command) || !isHex64(r.markerSha256)) {
      return { ok: false, reason: "progress.baseReuse.run must name a delivery command and a sha256" };
    }
  }
  if (d.reused) {
    if (d.miss !== null || !isHex64(d.stampSha256) || !isHex64(d.requirementSha256) || d.run === null) {
      return { ok: false, reason: "a reused decision has no miss, and names its stamp, requirement and run" };
    }
    if (phase !== "verdict") return { ok: false, reason: "a reused decision can only sit at the verdict phase" };
    return { ok: true };
  }
  if (!BASE_REUSE_MISSES.includes(d.miss))
    return { ok: false, reason: `progress.baseReuse.miss must be one of ${BASE_REUSE_MISSES.join(" | ")}` };
  if (d.stampSha256 !== null) return { ok: false, reason: "a miss names no stamp" };
  if (d.miss === "requirement-unknown" ? d.requirementSha256 !== null : !isHex64(d.requirementSha256)) {
    return { ok: false, reason: "progress.baseReuse.requirementSha256 must be a sha256 (null only when the requirement was unknown)" };
  }
  return { ok: true };
}

function isRunOrNull(r) {
  if (r === null) return true;
  if (typeof r !== "object" || Array.isArray(r) || Object.keys(r).length !== 2) return false;
  return DELIVERY_COMMANDS.includes(r.command) && isHex64(r.markerSha256);
}

/**
 * The ENTRY-derived BASE decision a progress record carries (6.49.0, entry-base-evidence-core.mjs `decideEntryBase`'s
 * result): closed keys; `run` the delivery run seen, or null. A HIT names the offer and the entry stamp it decided on
 * and can only sit at `verdict`; a miss names its ENTRY_BASE_MISSES category and no digests.
 */
export function validateEntryDecision(d, phase) {
  if (d === null || typeof d !== "object" || Array.isArray(d)) return { ok: false, reason: "progress.entryReuse must be an object" };
  const keys = Object.keys(d);
  if (keys.length !== ENTRY_DECISION_KEYS.length || !ENTRY_DECISION_KEYS.every((k) => Object.hasOwn(d, k))) {
    return { ok: false, reason: `progress.entryReuse keys must be exactly ${ENTRY_DECISION_KEYS.join(", ")}` };
  }
  if (typeof d.reused !== "boolean") return { ok: false, reason: "progress.entryReuse.reused must be a boolean" };
  if (!isRunOrNull(d.run)) return { ok: false, reason: "progress.entryReuse.run must be null or {command, markerSha256}" };
  if (d.reused) {
    if (d.miss !== null || !isHex64(d.offerSha256) || !isHex64(d.sourceStampSha256) || d.run === null) {
      return { ok: false, reason: "a reused entry decision has no miss, and names its offer, source and run" };
    }
    if (phase !== "verdict") return { ok: false, reason: "a reused entry decision can only sit at the verdict phase" };
    return { ok: true };
  }
  if (!ENTRY_BASE_MISSES.includes(d.miss))
    return { ok: false, reason: `progress.entryReuse.miss must be one of ${ENTRY_BASE_MISSES.join(" | ")}` };
  if (d.offerSha256 !== null || d.sourceStampSha256 !== null) return { ok: false, reason: "an entry miss names no digests" };
  return { ok: true };
}

function isValidInstall(v) {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  if (!INSTALL_KIND_SET.has(v.kind)) return false;
  if (typeof v.unmeasured !== "boolean") return false;
  // 6.66.0 — optional, and exact when present (an older record has neither, so no schema bump): `declaredIn` names the
  // declaration; `link` only on a declared `none`.
  if (Object.hasOwn(v, "declaredIn") && v.declaredIn !== INSTALL_DECLARED_IN) return false;
  if (Object.hasOwn(v, "link") && !(v.link === HEAD_MODULES_LINK && v.kind === "none" && v.declaredIn === INSTALL_DECLARED_IN)) {
    return false;
  }
  // A DECLARED family's decision is exactly the table's: its `family` a LOCKFILE_FAMILIES key (own property — L15) and its
  // command that family's line, so the report's `base_install.value` is never a string a paused record supplied.
  if (v.kind === "cmd" && Object.hasOwn(v, "declaredIn")) {
    if (typeof v.family !== "string" || !Object.hasOwn(FAMILY_COMMAND, v.family) || v.cmd !== FAMILY_COMMAND[v.family]) return false;
  }
  if (v.kind === "none") return v.cmd === null;
  return isCleanToken(v.cmd, 4096) && !v.cmd.startsWith("-");
}

/**
 * Validate a persisted progress record (`REGRESS_PATHS.stageJson`). Fail-closed: a record this rejects is
 * `unusable progress-malformed` to the CLI, never patched or partially trusted.
 */
export function validateProgress(rec) {
  if (rec === null || typeof rec !== "object" || Array.isArray(rec)) return { ok: false, reason: "progress record must be a JSON object" };
  if (rec.schema !== PROGRESS_SCHEMA) return { ok: false, reason: `progress.schema must be ${JSON.stringify(PROGRESS_SCHEMA)}` };
  if (!isCleanToken(rec.feature, 64) || !FEATURE_SLUG_RE.test(rec.feature))
    return { ok: false, reason: "progress.feature must be a plain slug" };
  if (!Number.isInteger(rec.timeoutMs) || rec.timeoutMs <= 0) return { ok: false, reason: "progress.timeoutMs must be a positive integer" };
  if (rec.budgetMs !== null && !(Number.isInteger(rec.budgetMs) && rec.budgetMs >= 0)) {
    return { ok: false, reason: "progress.budgetMs must be null or a non-negative integer" };
  }
  if (!isCleanToken(rec.base, 40) || !SHA_RE.test(rec.base)) return { ok: false, reason: "progress.base must be a 40-hex SHA" };
  if (!RESUMABLE_PHASES.includes(rec.phase)) return { ok: false, reason: `progress.phase must be one of ${RESUMABLE_PHASES.join(" | ")}` };
  // `/4`: how the base was chosen, and where its checkout lives (an absolute path; null before the worktree phase made one).
  if (!BASE_SOURCES.includes(rec.baseSource))
    return { ok: false, reason: `progress.baseSource must be one of ${BASE_SOURCES.join(" | ")}` };
  if (rec.baseWorktree !== null && !(isCleanToken(rec.baseWorktree, 4096) && rec.baseWorktree.startsWith("/"))) {
    return { ok: false, reason: "progress.baseWorktree must be null or an absolute path" };
  }
  if (typeof rec.installNeeded !== "boolean") return { ok: false, reason: "progress.installNeeded must be a boolean (schema /4)" };
  // 7.32.0 (CORE-616): how the checkout was made — OPTIONAL, so a `/4` record persisted before it still resumes (it was a
  // worktree: absent reads as `worktree`, the `installResult.ms` precedent); when present, null or a BASE_CHECKOUTS member.
  if (Object.hasOwn(rec, "baseCheckout") && rec.baseCheckout !== null && !BASE_CHECKOUTS.includes(rec.baseCheckout)) {
    return { ok: false, reason: `progress.baseCheckout must be absent, null or one of ${BASE_CHECKOUTS.join(" | ")}` };
  }
  if (["install", "base-init", "drain-base"].includes(rec.phase) && rec.baseWorktree === null) {
    return { ok: false, reason: `progress.baseWorktree is required at ${rec.phase} — the base checkout exists from the worktree phase on` };
  }
  if (!isValidInstall(rec.install))
    return { ok: false, reason: "progress.install must be {kind: none|cmd, cmd, unmeasured, declaredIn?, link?}" };
  if (!Array.isArray(rec.e2eExcluded) || !rec.e2eExcluded.every((s) => typeof s === "string")) {
    return { ok: false, reason: "progress.e2eExcluded must be a string array" };
  }
  if (typeof rec.styleSkipped !== "boolean") return { ok: false, reason: "progress.styleSkipped must be a boolean" };
  if (
    rec.installResult !== null &&
    (typeof rec.installResult !== "object" ||
      Array.isArray(rec.installResult) ||
      typeof rec.installResult.ran !== "boolean" ||
      !Number.isInteger(rec.installResult.exit) ||
      typeof rec.installResult.timedOut !== "boolean" ||
      // `ms` (6.35.0): the install's measured interval for the cost ledger's work record — optional, so a record
      // persisted before it still resumes; when present, a non-negative safe integer or null.
      (Object.hasOwn(rec.installResult, "ms") &&
        rec.installResult.ms !== null &&
        !(Number.isSafeInteger(rec.installResult.ms) && rec.installResult.ms >= 0)))
  ) {
    return { ok: false, reason: "progress.installResult must be null or {ran, exit, timedOut, ms?}" };
  }
  if (
    rec.cleanupResult !== null &&
    (typeof rec.cleanupResult !== "object" || Array.isArray(rec.cleanupResult) || typeof rec.cleanupResult.ok !== "boolean")
  ) {
    return { ok: false, reason: "progress.cleanupResult must be null or {ok, error}" };
  }
  // `baseReuse` — null while the HEAD side drains (the decision is made after it), the decision from then on.
  if (!Object.hasOwn(rec, "baseReuse")) return { ok: false, reason: "progress.baseReuse is required (schema /2)" };
  // `installOverride` and `entryReuse` (/3): the entry decision is made only when the retained one misses.
  if (typeof rec.installOverride !== "boolean") return { ok: false, reason: "progress.installOverride must be a boolean (schema /3)" };
  if (!Object.hasOwn(rec, "entryReuse")) return { ok: false, reason: "progress.entryReuse is required (schema /3)" };
  if (rec.phase === "drain-head") {
    if (rec.baseReuse !== null)
      return { ok: false, reason: "progress.baseReuse must be null at drain-head — the decision follows the HEAD side" };
    if (rec.entryReuse !== null) return { ok: false, reason: "progress.entryReuse must be null at drain-head" };
  } else {
    const d = validateReuseDecision(rec.baseReuse, rec.phase);
    if (!d.ok) return d;
    if (rec.baseReuse.reused) {
      if (rec.entryReuse !== null) return { ok: false, reason: "progress.entryReuse must be null after a retained HIT (never evaluated)" };
    } else {
      const e = validateEntryDecision(rec.entryReuse, rec.phase);
      if (!e.ok) return e;
    }
  }
  return { ok: true };
}
