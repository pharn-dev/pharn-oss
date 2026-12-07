#!/usr/bin/env node
// pharn/floor/worktree-fingerprint.mjs — a content-hash over the worktree state the gates judged.
//
// One axis: "what tree did this gate see?" (P3). The grammar/coverage half is gate-run-core.mjs and the
// execution half is run-gates.mjs. This file is separate from both because it is the ONLY one that
// touches git, and because the freshness checker (check-loop-fresh.mjs) imports it too.
//
// ============================== WHAT IT IS FOR, AND WHAT IT IS NOT ==============================
//
// USED HERE (increment 1): the runner records `fp_before`/`fp_after` around every gate, and
// gate-run-core.validateStamp() refuses a stamp where entry k's `fp_before` differs from entry k-1's
// `fp_after`. That is the claim "the gates judged ONE tree state" — a content-hash comparison
// (pharn/ARCHITECTURE.md §2 primitive #2).
//
// USED BY check-loop-fresh.mjs (6.10.0): `fingerprint.final` is compared to the LIVE tree when /pharn-loop
// reads a stop and again at its commit gate (FRESHNESS), and a regress head stamp's `final` to the verify
// stamp's `init`. Both are comparisons of this function's digest, so any change to what is hashed must
// bump ALGO — a silently changed digest would read as a moved tree and re-run a stage.
//
// ===================================== THE TWO EXCLUSIONS =====================================
//
// (1) `pharn/.run/` — LOAD-BEARING IN THIS INCREMENT, not merely a convenience for the next one.
//     `enumerate()` derives its set from `git ls-files --cached --others --exclude-standard`, so a
//     git-IGNORED path is already absent. In THIS repo `pharn/.run/` is ignored (.gitignore:3) and the
//     exclusion is inert. In an install that does NOT ignore it, the runner's own logs and state — which
//     live under the state root — would land in the set, `fp_after(k)` would differ from `fp_before(k+1)`
//     for EVERY gate, and every run would refuse `tree-changed-between-gates`. The exclusion is
//     therefore a correctness requirement of the runner, and it is stated that way rather than deferred.
//     This is NOT a second copy of `.gitignore` (lessons-learned L35): it names ONE scratch namespace the
//     runner itself writes, not a mirror of the ignore file. Since 7.2.0 the predicate is
//     reconcile-baseline.mjs's `isStateRootPath`, which check-bash-reconcile.mjs applies to the reconciled set
//     for the same reason (issue #408); the excluded set is unchanged, so ALGO did not move.
//
// (2) The active feature's POST-BUILD pipeline artifacts — a set of its OWN, deliberately NOT
//     reconcile-ignore.json's. The two answer DIFFERENT QUESTIONS (lessons-learned L39: one declaration
//     read by two consumers asking different questions is right for one and silently wrong for the
//     other):
//       reconcile asks — "may this path change after the build anchor without being a Bash escape?"
//       this asks    — "does a change here alter what the gates judged?"
//     They diverge on the INCLUDED names. `SPEC.md`, `PLAN.md`, `GRILL.md` and `BUILD.md` are EXEMPT to
//     reconcile and INCLUDED here, because a `PLAN.md` edit changes build-completeness and the spec->plan
//     chain gate — it changes what a gate would decide. `AC-TESTS.md` and `AC-TESTS.lock.json` (6.17.0) are
//     INCLUDED here too — they pin the AC tests a gate will judge — and so is the spec contract (7.36.0), which a CI
//     reader compares the tree against. Reconcile exempts AC-TESTS.md (a re-plan rewrites it, like PLAN.md) but NOT
//     the lock or the contract (reconcile-ignore.json `pre_anchor_artifacts`). The
//     EXCLUDED names are written AT or AFTER regress, never before the gates they would be bound to, so a
//     change to one cannot alter a gate's verdict.
//
//     A PARTITION TEST pins `EXCLUDED_ARTIFACTS ∪ INCLUDED_ARTIFACTS === reconcile-ignore.json
//     pipeline_artifacts.names ∪ pre_anchor_artifacts.names`, so a NEW pipeline artifact fails CI until
//     someone classifies it for both consumers (L29 — the enumeration is the deliverable; L36 — closure).
//     BOUND, and it is L43's exactly: that test certifies the three stores AGREE, never that the set is
//     CORRECT. All three can be stale together the day a new artifact lands and nobody classifies it.
//
// (3) ENTRY ONLY (6.42.0) — `stage: "entry"` also excludes the WHOLE `pharn/features/<feature>/` and records ENTRY_ALGO.
//     The entry check's gates overlap the front stages, which write only there; see FEATURE_DIR_EXCLUDED_STAGE below.
//     No other stage passes `stage`, so every other digest is byte-identical to before (the golden test pins it).
//
// ================================== BOUNDS, NAMED NOT DISCOVERED ==================================
//   • CONTENT ONLY — a chmod-only change is invisible (inherited from hashFile, which hashes bytes).
//   • A submodule gitlink is not descended (git reports the gitlink path; hashFile returns null for a
//     directory, recorded as absent).
//   • EVERY symlink is hashed by its LINK TEXT, inherited from hashFile (6.17.1 for a link whose target is not
//     an openable regular file; 6.20.8 for a link to a regular file, too). Re-pointing any link moves the
//     digest, even between two targets with identical bytes. A change to a link's TARGET moves it only through
//     the target's own entry — so a gate that reads THROUGH a link to a file outside the reconciled set (outside
//     the repo, or git-ignored) is not re-run when that file changes. Stated, not solved: such a file is outside
//     the set exactly as any other path there is.
//   • UPGRADES. 7.0.0 moved ALGO to /3 (the migration): the excluded state root moved from `.pharn/` to `pharn/.run/`, which changes
//     what is hashed on any tree holding either path untracked and not ignored. Same consumers, same cost as below.
//   • Why ALGO moved to /2 in 6.20.8. 6.17.1 changed what is hashed WITHOUT bumping ALGO (recorded
//     then as a decision): a stamp straddling it read as tree-moved on a tree holding such a link, and as fresh
//     elsewhere. 6.20.8 changed it again, so this time ALGO bumped, and a golden digest in
//     worktree-fingerprint.test.mjs now fails any change to what is hashed that does not bump it. ALGO is NOT part
//     of the digest — on a link-free tree a /1 and a /2 digest are EQUAL — so it is every consumer's `algo`
//     COMPARISON that refuses a pre-upgrade stamp: check-loop-fresh.mjs F (RERUN tree-moved-since-verify) and G
//     (RERUN regress-verify-tree-mismatch), whose reasons name both algos; E, which reads an algo mismatch as a
//     moved tree (it compares only what the stamp alone decides, so an honest report passes it and F names the
//     cause); red-run-core.mjs bindStamp (refused, naming both). The cost is one re-run for a stamp in flight across the upgrade — the
//     fail-closed direction. A stamp straddling it MID-stage (init under /1, a later `run --next` under /2) breaks
//     the fp chain on a link-bearing tree (refused tree-changed-between-gates) and otherwise carries /1, which the
//     comparisons above refuse.
//   • An excluded artifact can still be READ by a whole-repo style gate in a project that lints
//     `pharn/features/**` (lessons-learned L23), so a later change to it is invisible to this hash while
//     remaining visible to that gate. Stated, not solved.
//   • MEASURED on this repo rather than asserted (lessons-learned L24 — a bound inherited from a
//     superseded implementation is an unbacked claim). Re-measured 2026-09-25 for 6.20.8's hashFile (a
//     no-follow open per path, readlink only for a link): 2230 paths, ~442 ms for the first in-process call
//     and ~73-75 ms warm, identical digest across runs (the earlier 1925-path measurement read ~463 ms
//     cold and ~75-85 ms warm). Two fingerprints per gate across ~10 gates is roughly 1.5-9 s added to a
//     verify run. Re-measure if the enumeration or hashFile changes.
//   • NOT a `git status` dirty-set. That would need `assume-unchanged` and `skip-worktree` handling, and
//     it answers "changed since HEAD" rather than "changed since the previous gate".
//
// TRUST (P2): operands are paths and hex digests from deterministic tooling. File CONTENT is hashed,
// never parsed, never interpreted, never executed.
//
// Exit (CLI): 0 digest printed · 2 unusable input — FAIL-CLOSED (P5).

import "./runtime-floor.mjs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { enumerate, hashFile, STATE_ROOT_SEGMENT, isStateRootPath } from "./reconcile-baseline.mjs";
import { FEATURE_SLUG_RE } from "./gate-run-core.mjs";

/** The algorithm identity, recorded in every stamp. Bump on ANY change to what is hashed or how the
 *  digest is composed — check-loop-fresh.mjs compares digests across runs (and refuses a stamp whose
 *  algo differs from the live one), so an unversioned change would read as a tree mutation. Pinned: the
 *  golden digest in worktree-fingerprint.test.mjs is keyed by this value (/2 since 6.20.8 — every symlink
 *  hashed by its link text; see the header's UPGRADES bound). */
export const ALGO = "worktree-fingerprint/3+sha256";

/** The ENTRY stage's algo (6.42.0, loop-entry-preflight) — ALGO plus the one extra exclusion below. Its own token so
 *  an entry digest can never be compared equal to any other stage's: every consumer compares `algo` first, and
 *  gate-reuse-core.mjs's execution identity includes it. */
export const ENTRY_ALGO = `${ALGO}+entry-feature-dir`;

/** The one stage whose fingerprint excludes the run's WHOLE product feature directory (6.42.0). Its gates run in the
 *  background while /pharn-spec, /pharn-plan and /pharn-grill write `pharn/features/<name>/**` and nothing else a gate
 *  reads, so those writes must not read as a tree change between gates. An entry stamp is never /pharn-verify's reuse
 *  evidence (gate-reuse-core.mjs `findReusable` accepts only a regress/head stamp, and ENTRY_ALGO differs). Since 6.49.0
 *  (entry-run-as-base-evidence) it CAN become /pharn-regress's BASE evidence, through entry-base-evidence-core.mjs only:
 *  that rule requires the directory `absent` before, during and after every reused STYLE gate, and keeps the 6.42.0
 *  ADVISORY assumption that a NON-style gate does not read it — an assumption whose failure there can hide a HEAD
 *  regression as `pre_existing` (stated in that module's header). The derived stamp keeps ENTRY_ALGO, so the derivation
 *  stays visible. Every other stage keeps the digest and ALGO it had. */
export const FEATURE_DIR_EXCLUDED_STAGE = "entry";

/** The product feature directory the entry stage excludes — a literal prefix for a slug FEATURE_SLUG_RE accepted. */
export function productFeatureDir(feature) {
  return `pharn/features/${feature}/`;
}

/** The scratch namespace the runner itself writes. See exclusion (1) in the header. Owned by reconcile-baseline.mjs
 *  since 7.2.0 (reconcile excludes the same root, L35) and re-exported here under the same name. */
export { STATE_ROOT_SEGMENT };

/** POST-BUILD artifacts: written at or after regress, so a change cannot alter what a gate judged. */
export const EXCLUDED_ARTIFACTS = Object.freeze([
  "REGRESSION.md",
  "regression-report.json",
  "VERIFY.md",
  "verify-report.json",
  "REVIEW.md",
  "findings.json",
  "assignments.json",
  "merge-report.json",
  "SHIP.md",
  "ship-record.json",
  "BRIEFING.md",
  "LOOP.md",
  "cost.json",
  "RUN-REPORT.md",
]);

/** PRE-GATE artifacts: reconcile exempts these, this INCLUDES them. The divergence is the point (L39). */
// grill-findings.json (7.6.0) is written by the grill beside GRILL.md, before any gate runs, so it is classified with it;
// grill-triage.json (7.7.0) is written by the triage stage right after the grill, also before any gate runs; the
// re-plan round archives (7.8.0, grill-round-core.mjs ARCHIVE_NAMES) are written by grill-round.mjs in the front too.
// The amend archive (7.10.0, spec-amend-core.mjs AMEND_NAMES) is written by spec-amend.mjs begin, also in the front.
export const INCLUDED_ARTIFACTS = Object.freeze([
  "SPEC.md",
  "PLAN.md",
  "GRILL.md",
  "grill-findings.json",
  "grill-triage.json",
  "PLAN.r1.md",
  "GRILL.r1.md",
  "grill-findings.r1.json",
  "grill-triage.r1.json",
  "PLAN.r2.md",
  "GRILL.r2.md",
  "grill-findings.r2.json",
  "grill-triage.r2.json",
  "SUPERVISOR.json",
  // The amend archive (7.10.0): spec-amend-core.mjs AMEND_NAMES, written out; a test binds the two.
  "SPEC.a1.md",
  "PLAN.a1.md",
  "GRILL.a1.md",
  "grill-findings.a1.json",
  "grill-triage.a1.json",
  "PLAN.r1.a1.md",
  "GRILL.r1.a1.md",
  "grill-findings.r1.a1.json",
  "grill-triage.r1.a1.json",
  "PLAN.r2.a1.md",
  "GRILL.r2.a1.md",
  "grill-findings.r2.a1.json",
  "grill-triage.r2.a1.json",
  "SUPERVISOR.a1.json",
  "BUILD.md",
  "AC-TESTS.md",
  "AC-TESTS.lock.json",
  "spec-contract.json",
]);

/** /pharn-review writes one findings.json per lens, NESTED. An exact-filename set cannot express that,
 *  so it gets its own narrow shape: exactly one segment for the lens name, filename still findings.json.
 *  Anything deeper, or any other filename under lenses/, is NOT excluded — it stays in the fingerprint. */
const LENS_FINDINGS_RE = /^lenses\/[A-Za-z0-9._-]+\/findings\.json$/;

const EXCLUDED_SET = new Set(EXCLUDED_ARTIFACTS);

/** The two feature roots, in the order check-regress.mjs and reconcile-ignore.json use. */
export function featureRoots(feature) {
  return [`.dev/features/${feature}/`, `pharn/features/${feature}/`];
}

/**
 * Is `file` excluded from the fingerprint?
 *
 * The feature-artifact half requires an explicit, SHAPE-GATED `feature`: with no feature named, nothing
 * is excluded on that axis (fail-closed — the exclusion is opt-in, never inferred). The slug is gated
 * before use so a crafted value cannot build a traversing prefix; matching is then literal `startsWith`
 * plus exact membership, never a glob.
 */
export function isExcluded(file, feature) {
  if (typeof file !== "string" || file.length === 0) return false;
  if (isStateRootPath(file)) return true;
  if (!feature || !FEATURE_SLUG_RE.test(feature)) return false;
  for (const root of featureRoots(feature)) {
    if (!file.startsWith(root)) continue;
    const rest = file.slice(root.length);
    if (EXCLUDED_SET.has(rest) || LENS_FINDINGS_RE.test(rest)) return true;
  }
  return false;
}

/**
 * The fingerprint: sha256 over the sorted `(path, content-sha256 | DELETED)` pairs of the reconciled set,
 * minus the two exclusions.
 *
 * HEAD is deliberately NOT part of the digest. It is recorded separately on the stamp, so committing
 * identical content does not read as a tree change.
 *
 * Returns `{ok: true, digest, algo, paths}` or `{ok: false, reason}`; the caller maps the failure onto a
 * closed reason_code. Fail-closed: an enumeration this module cannot trust is never hashed partially.
 */
export function fingerprint(baseDir, { feature = null, stage = null, alsoExclude = null } = {}) {
  // The entry exclusion needs a slug the shape gate accepts; without one there is no directory to exclude, and an
  // entry fingerprint is refused rather than computed over a set it could not narrow (fail-closed).
  const entry = stage === FEATURE_DIR_EXCLUDED_STAGE;
  if (entry && !(typeof feature === "string" && FEATURE_SLUG_RE.test(feature))) {
    return { ok: false, reason: "an entry fingerprint requires a feature slug" };
  }
  // gate-evidence-cache: `alsoExclude` names a SECOND feature whose directories the entry digest leaves out the same way
  // — the source run of a cached red (entry-gate-cache-core.mjs, "FEATURE-NEUTRAL"). Entry stage only, slug-gated; equal
  // to `feature` or null it changes nothing, so every existing digest is byte-identical (the golden test pins it).
  if (alsoExclude !== null && !(entry && typeof alsoExclude === "string" && FEATURE_SLUG_RE.test(alsoExclude))) {
    return { ok: false, reason: "alsoExclude requires the entry stage and a feature slug" };
  }
  const e = enumerate(baseDir);
  if (!e.ok) return { ok: false, reason: e.reason };
  const dir = entry ? productFeatureDir(feature) : null;
  const also = alsoExclude !== null && alsoExclude !== feature ? alsoExclude : null;
  const alsoDir = also !== null ? productFeatureDir(also) : null;
  const kept = e.paths
    .filter((p) => !isExcluded(p, feature) && !(dir !== null && p.startsWith(dir)))
    .filter((p) => also === null || !(isExcluded(p, also) || p.startsWith(alsoDir)))
    .sort();
  const h = createHash("sha256");
  for (const rel of kept) {
    // The length-prefixed field separator is load-bearing: without it the pairs
    // ("a", "bc") and ("ab", "c") would produce the same stream, so two different trees could share a
    // digest. A path may legally contain any byte but NUL and "/", so a plain delimiter is not enough.
    h.update(String(rel.length));
    h.update("\0");
    h.update(rel);
    h.update("\0");
    h.update(hashFile(resolve(baseDir, rel)) ?? "DELETED");
    h.update("\0");
  }
  return { ok: true, digest: h.digest("hex"), algo: entry ? ENTRY_ALGO : ALGO, paths: kept.length };
}

function main(argv) {
  const args = argv.slice(2);
  const i = args.indexOf("--feature");
  const feature = i !== -1 && i + 1 < args.length ? args[i + 1] : null;
  const b = args.indexOf("--base");
  const base = b !== -1 && b + 1 < args.length ? args[b + 1] : ".";
  const r = fingerprint(base, { feature });
  if (!r.ok) {
    console.error(`worktree-fingerprint: ${r.reason}`);
    process.exit(2);
  }
  console.log(JSON.stringify({ algo: r.algo, digest: r.digest, paths: r.paths }, null, 2));
}

if (import.meta.main) main(process.argv);
