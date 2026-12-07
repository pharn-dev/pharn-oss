#!/usr/bin/env node
// pharn/floor/check-regress.mjs — the deterministic REGRESSION CORE for the /regress stage.
//
// Floor/eval infrastructure — NOT a Capability (no `role:`; the floor capability count stays 1, exactly
// like .dev/floor/check-variance.mjs and pharn/floor/check-structural.mjs, which live in this floor-ignored dir).
// It owns the WHOLE deterministic verdict of /regress so the maximum surface is in tested Node, not in
// the command's Bash. The commands (.claude/commands/pharn-regress.md, through pharn/floor/stage-regress.mjs, and
// .claude/commands/pharn-dev-regress.md) own only the I/O side-effects (git,
// worktree, running the suite, writing artifacts); this helper does the set math and the comparison.
//
// One cohesive axis — "the regress verdict" — exposed as two subcommands (ARCHITECTURE §2, floor
// primitive #3: enum / path-membership / exit-code comparison):
//
//   scope   (PARTITION, runs BEFORE the suite) — pure path-set membership over PASSED-IN lists. No git,
//           no network, no filesystem. `inside` = the changed files; assert `inside ⊆ declared writes`
//           (a changed path outside the declared `writes:` is a BLOCKING fix#7 finding — the build
//           escaped its scope); derive the OUTSIDE gate inputs (test files + committed eval pairs whose
//           files are all outside the feature).
//
//   verdict (COMPARE, runs AFTER the suite) — over two { "<gate-id>": <exit-code int> } maps captured by
//           the command at the base commit and at HEAD. Per gate-id present in BOTH:
//             base != 0                 → PRE-EXISTING (already red at baseline — EXCLUDED, never blamed
//                                          on the feature, mirroring check-variance's errored-exclusion).
//             base == 0 && head != 0    → REGRESSION (a pass→fail flip OUTSIDE the feature).
//             base == 0 && head == 0    → OK.
//           TWO overrides, on the stamp path only: a gate whose BASE run timed out and whose head is red makes the whole
//           verdict INCONCLUSIVE (`base-timed-out`, regress-base-integrity) — a killed base is not a base result; and
//           (6.59.0) a gate whose HEAD run timed out over a base that is not a measured red makes it INCONCLUSIVE
//           (`head-timed-out`) — a killed head is not a head result.
//           A model detects regressions UNRELIABLY; this exit-code comparison detects them RELIABLY —
//           that is the entire reason /regress has ZERO LLM-judge in its core.
//
// HONEST SCOPE (P0/P7): the verdict is a deterministic function of the gate exit codes the command
// captures. /regress therefore catches EXACTLY what its suite catches — nothing more. A regression that
// NO deterministic check covers (a broken behavior with no test/rule/eval) is INVISIBLE here. The
// guarantee is "deterministically-detectable breakage outside the feature is caught," NOT "nothing
// broke." Said plainly, not hidden.
//
// TRUST (P2): every operand is produced by deterministic tooling — gate-ids (strings), exit codes
// (ints), and file paths (git diff / path membership): the enum-gated / floor-verifiable class. NO
// free-text (`problem`/`evidence`) is ever read by the verdict. Inputs are JSON.parsed and used ONLY as
// string/int operands and set members — never eval'd, executed, spawned, imported, or sent anywhere.
// No child process, no network. No guaranteed decision rests on a tainted field.
//
// THE OPT-IN STAMP SURFACE ON `verdict` (gate-run-stamp increment) — PROVENANCE, not semantics:
//   Without the stamp flags this file behaves BYTE-IDENTICALLY to before: `verdict` reads the two
//   positional results.json maps the command assembled. With `--base-stamp` / `--head-stamp` it reads the
//   SAME two maps out of gate-run-records that pharn/floor/run-gates.mjs produced, so neither map's KEYS
//   nor its VALUES were typed by a model (lessons-learned L5). THE COMPARISON TABLE IS UNCHANGED.
//
//   Two checks exist only on this path, because only a stamp can support them:
//     • the BASE stamp's recorded `head` must equal the `--base` SHA, so the base map provably came from
//       the commit the verdict names — the positional form can only take the caller's word for it;
//     • the two sides' SPECS must AGREE (same `required` set, same ordered run ids), which is the same
//       fail-closed intent as the existing gate-set-mismatch check, moved one step earlier.
//   `--base` must be a 40-hex SHA on this path, never a symbolic ref: a ref is re-resolvable and a stamp
//   is not, so comparing a stamp's recorded id against a moving name would prove nothing.
//
//   THE BOUND (lessons-learned L43): a stamp certifies INTERNAL CONSISTENCY, never provenance. A
//   self-consistent FABRICATED pair of stamps passes, and a test builds one to prove it. Stamps live in
//   the writable tree, which `Bash` reaches unhooked (pharn/LIMITS.md §6). No child process is spawned — the
//   stamp grammar is imported from gate-run-core.mjs, so the "no child process" property above holds.
//
// Usage:
//   node pharn/floor/check-regress.mjs scope   --changed <list> --declared <list> [--tests <list>] [--eval-pairs <list>] [--feature <name>]
//     --feature    : the increment's slug. Exempts THIS feature's own pipeline artifacts (PLAN.md,
//                    GRILL.md, …) from the escape set — they are written by their own stages, not by the
//                    build (the L17 floor check). Omit it and nothing is exempt on that axis (fail-closed).
//                    Exemptions are always REPORTED in `escape_exempt`, never silently dropped.
//   node pharn/floor/check-regress.mjs verdict <base-results.json> <head-results.json> [--base <ref>] [--inside <list>]
//        [--per-test <gate-id> --base-tests <file> --head-tests <file>]
//   node pharn/floor/check-regress.mjs verdict --base-stamp <p> --head-stamp <p> --base <40-hex> [--inside <list>]
//     --per-test   : the positional path only (6.72.0; all three flags or none): compare one gate PER TEST, below.
//                    Refused on the stamp path, which reads its stamps' own records instead (7.17.0, below).
//     <list>       : comma/whitespace-separated repo-relative paths
//     <eval-pairs> : comma/whitespace-separated "EXPECTED::ACTUAL" tokens (the committed eval pairs)
//     results.json : a flat { "<gate-id>": <exit-code int>, ... } map written by the command
//
// Exit (both subcommands): 0 clean · 1 blocking (scope: escaped path | verdict: >=1 regression) ·
//   2 inconclusive / bad input — FAIL-CLOSED (P5), never a silent pass.
//
// THE SCOPE RULE IS ALSO AN EXPORT (6.28.0, loop-quick-mode GATE 2, review F1). `partitionScope` is the rule `scope`
// applies, as a pure function over ARRAYS; `runScope` parses its two comma lists and calls it, so the CLI's output is
// unchanged. pharn/floor/check-quick-scope.mjs — the scope check `/pharn-ship --quick` and `/pharn-loop --quick` keep —
// calls it, through its checker quick-scope-core.mjs, with arrays built by code from NUL-separated git listings, so a
// path there never passes through this CLI's
// list grammar. That grammar is lossy for an attacker-nameable path, and stated rather than hidden: a comma or newline
// splits one path into two, surrounding spaces are trimmed, and a lone changed path spelled `--declared` is found by
// the flag scan before the real flag — each can turn an undeclared path into a declared or exempt one (a false pass).
// `stage-regress.mjs`'s partition phase now calls `partitionScope` the same way (6.28.0, closing the follow-up
// `regress-scope-list-grammar`), so no stage decision reads that grammar; the CLI keeps it for a caller that types its
// lists. What still travels as a list is the verdict's `--inside`: the report's `inside` echo, ADVISORY, read by no
// floor op. stage-regress.mjs refuses a comma or newline path before building it — the named residual
// `regress-inside-echo-list`. The CLI runs only under `import.meta.main`, so importing this file runs nothing.
//
// THE OPT-IN PER-TEST COMPARISON (6.72.0, load-flake-regress). One gate's exit code says nothing about WHICH tests
// failed, so a gate red at base hid every NEW failure at head behind `pre_existing`: a load-red base masked 11 real head
// failures in one recorded /pharn-dev-regress run (.dev/features/frontmatter-parser-parity/REGRESSION.md). With
// `--per-test <gate> --base-tests <b> --head-tests <h>` the two files are `pharn-test-results/1` documents
// (test-results-record.md's `pharn-json`), read and checked by per-test-results-core.mjs's `readResultsFile` +
// `buildRecord` and per-test-results-formats.mjs's `parseResults` — one grammar (L35), with the gate's exit from each map as that record's exit. For
// that gate only, base != 0 && head != 0 becomes a REGRESSION when some test FAILED at head whose base status is not
// `failed` (passed, skipped, or absent from the base record), or head reports more suite errors than base; otherwise it
// stays `pre_existing`. Every other row of the table is unchanged, and the report adds `per_test`. FAIL-CLOSED (P5),
// exit 2: the flags not all present, the gate missing from either map, a record the builder refuses (unreadable,
// malformed, over a cap, failures under exit 0), a record with anomalies (ambiguous identity), and — L34 — a gate that
// exited non-zero whose record holds no failed test and no suite error: its red is not accounted for, so no comparison
// over that record may claim it. The direction is deliberate: under load a test red at head only, or one absent at
// base because its file died there, now reads as a regression where the gate used to read `pre_existing` — a false
// RED in place of a false GREEN. BOUND (P0): the records are unauthenticated files the caller names (L43); the
// comparison is floor over what they say, never proof of what ran. Test ids are repository text, carried in
// `per_test.new_failures` as untrusted DATA that no floor op reads. Without `--per-test` the output is unchanged.
//
// THE PER-TEST COMPARISON ON THE STAMP PATH (7.17.0, regress-per-test-product — the named follow-up of 6.72.0). When the
// project's `pharn.config.json` declares `testResults.test` (test-results-record.md's opt-in) and `test` is red at BOTH
// sides, the stamp path compares `test` test by test, from the results file the runner wrote beside each stamp and bound
// to it by `results_sha256` (per-test-results-core.mjs `gateResults` re-hashes it: absent, `null`, changed or from a
// timed-out run is a refusal). Only that row, because it is the only one a per-test view can change: base 0 / head != 0
// is a regression already, and base != 0 / head 0 is not. The rule is the positional one (`comparePerTest`), over a
// DOMAIN: the files the HEAD stamp's `test` run was given (`outside_tests`), so a test whose file is inside the feature is
// ignored by FILE MEMBERSHIP, never by name. A BASE checkout's absolute report paths are mapped back to repo-relative ones
// by base-worktree.mjs `baseCheckoutRelative`. Refusals — inconclusive, exit 2: `per-test-record-refused` (a config that
// exists but cannot be read, a record refused, an anomaly in a compared file) and `per-test-unaccounted-red` (a red side
// whose record holds no failed test in a compared file and no suite error, L34); both are gate-run-core.mjs UNMEASURED_CODES, so
// check-loop-fresh B passes them and check-loop.mjs stops STOP_TERMINAL / unmeasured. The step runs after both timed-out
// rules, so their reports keep their bytes; a head that timed out over a measured-red base, `pre_existing` before, is now a
// refusal (a killed run has no record). Not declared → nothing is read and the output is byte-identical to before. No new
// argument: config from the working directory, records beside the stamps, the domain from the HEAD stamp, the temp root
// from the process (base-worktree.mjs `tempRoot`) — so check-loop-fresh E's re-run, under the same TMPDIR, reproduces the
// verdict, and its check J binds each results file. The import of base-worktree.mjs (which imports stage-runtime.mjs and
// so node:child_process) is deliberate: the base-checkout naming rule keeps its one owner (L35); importing is not
// spawning, and this file still spawns nothing. THE TRADE (PR #381's,
// stated): under machine load a test red at head only reads as a regression where the exit code read `pre_existing` — a
// false RED in place of a false GREEN. BOUNDS (P0, L43): agreement between record and stamp, never what ran; "failed" is
// the reporter's word, the reporter config and pharn.config.json are project files a build can edit, and the verdict
// depends on that config staying unchanged until check E re-reads it (as the AC gate does).
//
// THE WHOLE-SUITE MODE (7.18.0, head-test-single-run — CORE-89). When the project declares `testResults.test`,
// /pharn-regress runs `test` at HEAD as the WHOLE suite (so /pharn-verify can reuse that one execution) and records the
// outside tests as the run's `compare_files` (gate-run-core.mjs wholeSuiteTestRun); the BASE side still runs exactly those
// files. The HEAD exit then counts inside tests too, so the per-test step (`wholeSuitePerTest`) applies whenever HEAD
// `test` is red, over the domain `compare_files`, decided from the HEAD STAMP alone (check E re-derives it): (1) the HEAD
// record's L34 is judged over the WHOLE record; (2) a HEAD red with no failed test in a compared file and no suite error
// is NOT a regression — every failure is in a file inside the feature, which /pharn-verify judges — and the BASE record is
// not read (`per_test.base: null`); (3) otherwise the BASE record is read (a `no-files` BASE run as an empty record) and
// `comparePerTest` decides, as above. A base-green row that is not a regression leaves both lists; the block gains
// `head_run: "whole-suite"`. Refusals: `per-test-record-refused` (also when the stamp is whole-suite and the declaration is
// off or unreadable — never the raw exit table), `per-test-unaccounted-red` (a red with no failed test in any file and no
// suite error). TRADE: suite errors carry no file, and HEAD counts them over every file while BASE ran only the compared
// ones, so an inside-file suite error reads as a regression — a false RED, stated.

// A FIFTH BOUND ON THE SCOPE RULE, for its two callers (6.37.0, regress-pre-run-snapshot). Inside an open `/pharn-loop`
// or `/pharn-ship` run, `stage-regress.mjs` and `quick-scope-core.mjs` pass `partitionScope` the changed paths the run's
// PRE-RUN SNAPSHOT recorded with the bytes they still hold (pre-run-snapshot-core.mjs). An undeclared one is REPORTED
// (`pre_run_snapshot.unchanged`), not counted as an escape — so a build that writes such a path back to its pre-run
// bytes is not seen, a path an earlier run escaped with is pre-run state for a re-run, and the record (in the git dir,
// out of the write tools' reach) can be forged through Bash. The `scope` CLI below passes no such list.

import "./runtime-floor.mjs";
import { readFileSync, existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import { validateStamp, stampToMap, gateRunBlock, timedOutRunIds, wholeSuiteTestRun, SHA_RE, FEATURE_SLUG_RE } from "./gate-run-core.mjs";
import { isConcrete } from "./plan-files-core.mjs";
import { buildRecord, readResultsFile, gateResults, loadResultsConfig, formatFor } from "./per-test-results-core.mjs";
import { parseResults, RECORD_STATUSES } from "./per-test-results-formats.mjs";
import { baseCheckoutRelative } from "./base-worktree.mjs";

// --- The ESCAPE-EXEMPT sets (the floor check for lessons-learned L17). -----------------------------
// `scope` computes `escaped` over `git diff <base>`, which answers "what CHANGED since base" — but it is
// REPORTED as "what the BUILD wrote". With `base = HEAD` on a working-tree dogfood those two questions
// diverge, and every sibling stage's own artifact lands in `escaped` as a BLOCKING P0 fix#7 finding on
// the correct, designed workflow. That is worse than a missing check: it trains an operator to wave
// through the one finding that must never be waved through. Measured before this fix: 11 recorded runs
// applied the exclusion BY HAND (`grep -rl 'L17' .dev/features/*/REGRESSION.md` → 12 files, one of which
// records the class not firing). L20's rule — a lesson whose only remedy is discipline WILL recur, and
// the SECOND occurrence is the trigger to give it a floor check — was 9 occurrences past due.
//
// Both exemptions are CLOSED ENUMS (ARCHITECTURE §2 primitive #3 — exact membership, no glob, no
// judgment), and neither is silent: every exempted path is reported in `escape_exempt`.
//
// NOT taken: L17's other suggested remedy — deriving "written by the build" from
// `pharn/.run/writes-scope.json` — is UNIMPLEMENTABLE as stated, which is a discovery, not a preference.
// That file is a single MUTABLE record every stage's Step 0 overwrites, so by the time /pharn-dev-regress
// runs it holds the regress stage's own scope, not the build's (verified live). It would require a
// durable per-build scope record, which does not exist.
//
// The pipeline's own audit artifacts, by EXACT filename. Each is written by ITS OWN stage under that
// stage's own Step-0 writes-scope — never by /pharn-dev-build — so finding one in the diff is evidence the
// PIPELINE ran, not that the build escaped its `## Files`. Exact names, deliberately NOT a `**` glob over
// the feature dir: a stray or unexpected file under the same directory is still REPORTED as an escape.
// DERIVED, not recalled: this list must cover every `pharn/features/<name>/<artifact>` any command declares.
//   grep -hoE 'pharn/features/<name>/[A-Za-z0-9._-]+' .claude/commands/*.md | sort -u
// A test pins enum ⊇ that enumeration, so a newly-added artifact fails a TEST rather than REDding a
// user's pipeline. The first cut of this enum was written from the dev loop's artifacts alone and omitted
// BUILD.md / SPEC.md / findings.json — which made /pharn-regress RED on 100% of PRODUCT runs, because
// /pharn-build writes pharn/features/<name>/BUILD.md under a SEPARATE re-scope and `--declared` is the plan's
// `## Files`, so that artifact is STRUCTURALLY never declared.
const PIPELINE_ARTIFACTS = [
  "SPEC.md",
  "PLAN.md",
  "GRILL.md",
  "grill-findings.json",
  "grill-triage.json",
  // The re-plan round archives (7.8.0): grill-round-core.mjs ARCHIVE_NAMES, written out; a test binds the two.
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
  "cost.json",
  "LOOP.md",
  "RUN-REPORT.md",
  // Written BEFORE the build (by /pharn-plan and /pharn-test, 6.17.0): exempt HERE because they changed since base by
  // design. For RECONCILE, AC-TESTS.md is exempt like PLAN.md (a re-plan rewrites it), but the LOCK is not —
  // reconcile-ignore.json lists it under `pre_anchor_artifacts`. The spec contract (7.36.0, written by /pharn-spec and
  // /pharn-test through spec-contract.mjs) is classified like the lock.
  "AC-TESTS.md",
  "AC-TESTS.lock.json",
  "spec-contract.json",
];

// /pharn-review writes one findings.json per lens, NESTED: pharn/features/<name>/lenses/<lens>/findings.json.
// An exact-filename enum structurally cannot express that, so it gets its own narrow shape: exactly one
// path segment for the lens name, and the filename must still be `findings.json`. Anything deeper, or any
// other filename under lenses/, is still an escape.
const LENS_FINDINGS_RE = /^lenses\/[A-Za-z0-9._-]+\/findings\.json$/;

// A `--feature` must be a plain slug. REJECTED fail-closed otherwise (exit 2) rather than reasoned about:
// the previous code claimed a crafted value "yields a prefix that matches no path", but `--feature ..`
// builds `.dev/features/../`, which DOES match and exempted a path outside every feature directory.
// Refusing the value is what makes the claim true instead of nearly true.
// The grammar is gate-run-core.mjs's exported FEATURE_SLUG_RE (regress-base-integrity, P3-O(a) of the 2026-10-07 audit):
// this file used to keep a private, looser copy (`/^(?!\.\.?$)[A-Za-z0-9._-]+$/`), so `check-regress scope` accepted
// slugs (`My_Feat`, `a.b`) that every other floor module refuses. One owner now (L35); its first character is
// `[a-z0-9]`, so `.` and `..` cannot match at all.

// The four hook-protected trusted docs. `protect-trusted-paths.cjs` DENIES every Write|Edit|MultiEdit to
// them (exit 2), so the build cannot have produced the change — the denial is the disproof, not an
// assumption. BOUNDED, and stated: the hook gates the Write-tool surface only, so a Bash-tool write
// bypasses both it and this exemption (the L19 escape). The claim is "the build could not have written
// this WITH THE WRITE TOOL", never "no process changed it".
const TRUSTED_DOCS = ["pharn/CONSTITUTION.md", "pharn/ARCHITECTURE.md", "pharn/THREAT-MODEL.md", "pharn/LIMITS.md"];

// THE NARROWING THIS EXEMPTION INTRODUCES — the honest cost, stated because it is not obvious (P0/P7).
// A build that rewrites its OWN `pharn/features/<name>/PLAN.md` `## Files` to retroactively authorize a path it
// already wrote is NO LONGER DETECTED here: the plan edit is exempt, and the added path then reads as
// declared. Before the exemption, the plan edit itself was the tell and `scope` exited 1. Nothing else
// catches it — check-plan-spec-agree.mjs reads only `spec_content_hash` from the PLAN, and a `## Files`
// edit does not move that. This matters most for a Bash-tool write, which bypasses enforce-writes-scope.cjs
// entirely (L19) and leaves this check as the last detector. It is an ADVISORY GAP, not a guarantee.
// FOLLOW-UP (the deterministic remedy, deliberately not smuggled into this increment): have `scope` compare
// `git show <base>:pharn/features/<name>/PLAN.md`'s `## Files` against HEAD's and RED on any difference —
// primitive #3, and it restores the tell without re-opening the false positives this exemption removes.
//
// Is `file` one of THIS feature's own pipeline artifacts? Requires an explicit `--feature <name>`: with no
// feature named, nothing is exempt on this axis (fail-closed — the exemption is opt-in, never inferred).
// The slug is SHAPE-GATED before use (FEATURE_SLUG_RE), so a crafted value cannot build a traversing
// prefix; matching is then literal `startsWith` + exact membership, never a glob.
function isPipelineArtifact(file, feature) {
  if (!feature || !FEATURE_SLUG_RE.test(feature)) return false;
  for (const root of [`.dev/features/${feature}/`, `pharn/features/${feature}/`]) {
    if (!file.startsWith(root)) continue;
    const rest = file.slice(root.length);
    if (PIPELINE_ARTIFACTS.includes(rest) || LENS_FINDINGS_RE.test(rest)) return true;
  }
  return false;
}

// --- emit one JSON document to stdout, then END. The command captures this verbatim. ---
// THE FLUSH RULE (6.20.4, the check-verify.mjs rule — its header says why): set process.exitCode and unwind with a
// module-private sentinel only the top-level catch swallows, so Node drains stdout before the process ends — a
// spawnSync caller (check-loop-fresh.mjs check E) JSON.parses this output. Any other throw still escapes: a crash
// stays a crash. pharn/floor/cli-stdout-flush.test.mjs pins both.
const EMITTED = Symbol("check-regress: emitted");
function emit(obj, code) {
  console.log(JSON.stringify(obj, null, 2));
  // The BOUND, on stdout and not only in the header (lessons-learned L43, in check-cost-ledger.mjs's
  // words — cited, not restated, P4).
  if (obj && obj.gate_run) {
    console.error(
      "NOTE (P0): a gate-run stamp certifies INTERNAL CONSISTENCY, never provenance — a self-consistent fabricated stamp passes."
    );
  }
  process.exitCode = code;
  throw EMITTED;
}

// --- comma/newline list -> normalized, de-duplicated path array. -----------------------------------
// Split on COMMA or NEWLINE only, never on spaces. A space is a legal filename character and
// `git diff --name-only` does NOT quote it, so a whitespace split turns ONE real path into TWO tokens.
// That is not cosmetic: composed with the escape-exempt sets it LAUNDERS an escape — a single undeclared
// file named `pharn/THREAT-MODEL.md pharn/LIMITS.md` split into two tokens that are each separately exempt, and
// `scope` exited 0 where it had exited 1 before the exemption existed. `normPath` already trims each
// token, so surrounding spaces around a comma are still tolerated (`a.ts, b.ts`).
function parseList(s) {
  if (s === undefined || s === null) return [];
  const out = [];
  for (const tok of String(s).split(/[,\n\r]+/)) {
    const p = normPath(tok);
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

// --- strip a leading "./" and trailing slashes; trim. Repo-relative, forward-slash. ---
// Exported for quick-scope-core.mjs (check-quick-scope.mjs's checker) and stage-regress.mjs, which apply it to the
// DECLARED patterns exactly as `parseList` does here —
// never to a git path, which may legitimately begin or end with a space.
export function normPath(p) {
  return String(p).trim().replace(/^\.\//, "").replace(/\/+$/, "");
}

// --- tiny stdlib glob matcher (same dialect as the writes-scope hooks): `**` spans segments
//     (incl. `/`), `*` matches within one segment, everything else is a LITERAL char — a path with no
//     glob chars therefore reduces to exact equality. Matched by deterministic O(glob·file) dynamic
//     programming, NOT by compiling the pattern into a `new RegExp(...)`: the pattern is an untrusted
//     CLI operand, so it is never handed to the regex engine — no regex-injection / ReDoS sink (P2/P5).
//     `dp[j]` = "the remaining glob tokens match file[j..]"; the table is filled token-by-token from
//     the end, so total work is bounded by tokens × (file length + 1). ---
function globToTokens(glob) {
  const tokens = [];
  for (let i = 0; i < glob.length; i++) {
    if (glob[i] === "*") {
      if (glob[i + 1] === "*") {
        tokens.push({ t: "globstar" }); // matches any run, including "/"
        i++;
      } else {
        tokens.push({ t: "star" }); // matches any run WITHIN one segment (no "/")
      }
    } else {
      tokens.push({ t: "lit", c: glob[i] }); // exact char — would-be regex metachars are inert
    }
  }
  return tokens;
}

function globMatch(glob, file) {
  const tokens = globToTokens(glob);
  const m = file.length;
  // next[j] — can the tokens after the current one match file[j..m) ? Seeded with the empty suffix:
  // only an exhausted file (j === m) matches zero remaining tokens.
  let next = new Array(m + 1).fill(false);
  next[m] = true;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const cur = new Array(m + 1).fill(false);
    const tok = tokens[i];
    for (let j = m; j >= 0; j--) {
      if (tok.t === "lit") {
        cur[j] = j < m && file[j] === tok.c && next[j + 1];
      } else if (tok.t === "star") {
        cur[j] = next[j] || (j < m && file[j] !== "/" && cur[j + 1]);
      } else {
        cur[j] = next[j] || (j < m && cur[j + 1]); // globstar
      }
    }
    next = cur;
  }
  return next[0];
}

function matchesAny(file, patterns) {
  return patterns.some((pat) => globMatch(pat, file));
}

// --- read a flag value (`--flag value`) from an argv slice; undefined if absent. ---
function flag(args, name) {
  const i = args.indexOf(name);
  return i !== -1 && i + 1 < args.length ? args[i + 1] : undefined;
}

// ---------------------------------------------------------------------------------------------------
// THE SCOPE RULE — pure, over arrays (exported; `runScope` below, quick-scope-core.mjs and stage-regress.mjs call it).
// `inside` is compared EXACTLY as given and `declared` entries are glob patterns (see globMatch); each caller parses its
// own input into those two arrays. Returns the undeclared paths split into the REPORTED exempt set, the REPORTED
// pre-run set and the escaped set, plus the OUTSIDE gate inputs.
//
// `preRunUnchanged` (6.37.0, regress-pre-run-snapshot; default empty) — the changed paths the open delivery run's
// pre-run snapshot recorded with the bytes they still hold (pre-run-snapshot-core.mjs `decidePreRun`, whose header
// owns the rule and its bounds). An UNDECLARED path in it that is not already exempt is not this run's escape: it is
// returned in `preRun` and REPORTED by every caller, never dropped. Applied AFTER the closed exemptions, so
// `escapeExempt` is unchanged; `inside` is unchanged too, so the outside gate inputs below are what they were. The
// `scope` CLI passes nothing, so its output is byte-identical. Bound: the subtraction never attributes — a path an
// earlier run escaped with is pre-run state for the next run (pre-run-snapshot-core.mjs, "HONEST SCOPE").
// ---------------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------------
// THE DECLARED PATTERNS' TWO READERS (regress-base-integrity, P2-E of the 2026-10-07 audit; lessons-learned L39, L71).
// A PLAN's `## Files` is read by `set-writes-scope.cjs` (what the write hook allows) and by this partition (what the plan
// authorized). The setter scopes CONCRETE entries only — it dropped anything holding `*`, `?`, `<` or `>` without a word
// until 7.22.0, and since then REFUSES the plan, naming each such entry — while this partition matches every entry as a
// glob. So a `**` entry made this check (and check-quick-scope.mjs) count
// EVERY changed path as declared while the hook denied the same writes: reproduced, `src/evil.js` and a root file passed
// both scope checks. Two closed answers, both deterministic (regex over the normalized entry, P5):
//   • a TOTAL glob — after normPath, an entry made only of `*` and `/` (`**`, `*`, `**/*`, `*/**`, …), or the entry `.`
//     ("everything", in a plan's words; it matches no real path in either reader, and is refused for its intent) —
//     covers nothing here (excluded from matching, so a caller that forgets to refuse still sees the escapes) and is
//     returned in `totalGlobs`, which every caller REFUSES (exit 2 / refused, a closed reason code);
//   • an UNENFORCED entry — one the setter does not scope (`isConcrete` false; since 7.22.0 the setter refuses a plan
//     holding one, so it reaches this partition only from a plan the setter never judged — edited after the build's
//     Step 0, or a run that skipped that advisory Bash step, L19 — plan-files-core.mjs's existing byte-faithful copy of
//     the setter's predicate, imported rather than copied a third time, L35; check-regress.test.mjs pins the two
//     function sources equal, L31) — keeps its glob meaning here and is returned in
//     `unenforcedGlobs`, which callers REPORT (advisory): the write hook allows none of it, so a Write-tool write it
//     covers is denied, and only this partition honors it.
// A narrow glob (`src/foo/*.ts`, `vendor/**`) is unenforced, never total. BOUND: a broad-but-not-total glob (`**/*.js`) is
// allowed and still diverges from the hook — reported, never refused.
const TOTAL_GLOB_RE = /^[*/]+$/;

/** Split DECLARED patterns (already `normPath`-ed) into the two classes above. Pure; order kept, duplicates kept once. */
export function declaredClasses(declared) {
  const totalGlobs = [];
  const unenforcedGlobs = [];
  for (const p of declared) {
    if (typeof p !== "string") continue;
    if (p === "." || TOTAL_GLOB_RE.test(p)) {
      if (!totalGlobs.includes(p)) totalGlobs.push(p);
    } else if (!isConcrete(p) && !unenforcedGlobs.includes(p)) {
      unenforcedGlobs.push(p);
    }
  }
  return { totalGlobs, unenforcedGlobs };
}

/** THE CHANGED SET UNDER TEST (regress-base-integrity, P1-B): the changed paths minus EXACTLY the closed exemptions this
 *  file owns (the four trusted docs + this feature's pipeline artifacts — L17's sets, never re-listed). Empty means the
 *  HEAD side differs from the base only in paths no gate is attributed to, so no comparison outcome can be the feature's
 *  — a base that collapsed onto HEAD (a committed build, `merge-base == HEAD`) is the recorded instance (lessons-learned
 *  L34: a verdict quantified over "gates that flipped" is vacuously clean over an empty domain). stage-regress.mjs refuses
 *  `no-change-under-test` on an empty result, before any gate runs. */
export function changedUnderTest(inside, feature) {
  return inside.filter((f) => !TRUSTED_DOCS.includes(f) && !isPipelineArtifact(f, feature));
}

export function partitionScope({ inside, declared, tests = [], evalPairs = [], feature, preRunUnchanged = [] }) {
  // fix #7 cross-check: every changed file must be covered by a declared `writes:` pattern. A changed
  // path matching none means the build wrote OUTSIDE its declared `## Files` — a blocking escape.
  //
  // ...EXCEPT the two closed exempt sets above (the L17 floor check): this feature's own pipeline
  // artifacts, and the hook-protected trusted docs. Neither can be a build escape, and reporting them as
  // one is a false BLOCKING finding on the correct workflow. The exemption is SUBTRACTIVE and REPORTED —
  // `escape_exempt` is always emitted, so a suppressed path is visible, never silently dropped.
  //
  // A TOTAL glob covers nothing (see declaredClasses): it is excluded before matching and returned for the caller to refuse.
  const { totalGlobs, unenforcedGlobs } = declaredClasses(declared);
  const matchable = declared.filter((p) => !totalGlobs.includes(p));
  const undeclared = inside.filter((f) => !matchesAny(f, matchable));
  const escapeExempt = undeclared.filter((f) => TRUSTED_DOCS.includes(f) || isPipelineArtifact(f, feature));
  const exemptSet = new Set(escapeExempt);
  const preRunSet = new Set(preRunUnchanged);
  const preRun = undeclared.filter((f) => !exemptSet.has(f) && preRunSet.has(f));
  const escaped = undeclared.filter((f) => !exemptSet.has(f) && !preRunSet.has(f));

  // Derive the OUTSIDE gate inputs by path membership (NOT classification, P5): a test/eval is "inside"
  // iff its file is in the changed set; everything else is outside and must not regress.
  const insideSet = new Set(inside);
  const outsideTests = tests.filter((t) => !insideSet.has(t));
  const outsideEvalPairs = evalPairs.filter((p) => !insideSet.has(p.expected) && !insideSet.has(p.actual));
  return { escaped, escapeExempt, preRun, outsideTests, outsideEvalPairs, totalGlobs, unenforcedGlobs };
}

// Dogfood the finding object (fix #1): type/rule_id/severity/file are enum-gated (this helper's own
// deterministic assertions → trusted); `problem` is free-text DATA. rule_id cites P0 — the
// writes-scope is a floor guarantee (fix #7; the enforce-writes-scope hook cites P0 the same way).
export function scopeFindings(escaped) {
  return escaped.map((f) => ({
    type: "FINDING",
    rule_id: "P0",
    severity: "blocking",
    file: f,
    problem: `changed file '${f}' is outside the declared writes-scope (fix #7) — the build escaped its plan's \`## Files\``,
  }));
}

// ---------------------------------------------------------------------------------------------------
// scope — partition the changed files into inside/outside; assert inside ⊆ declared (fix #7).
// ---------------------------------------------------------------------------------------------------
function runScope(args) {
  const changedRaw = flag(args, "--changed");
  const declaredRaw = flag(args, "--declared");
  if (changedRaw === undefined || declaredRaw === undefined) {
    emit(
      {
        verdict: "inconclusive",
        reason: "scope requires --changed <list> and --declared <list>",
      },
      2
    );
  }

  const inside = parseList(changedRaw); // the changed files (from `git diff` — the command's job)
  const declared = parseList(declaredRaw); // the plan's `## Files` declared writes (patterns allowed)
  const tests = parseList(flag(args, "--tests")); // the FULL test-file universe (the command's job)

  // --tests is a LIST of REAL file paths — the command expands any globs (e.g. via `git ls-files`)
  // BEFORE calling. The partition below is exact-set membership, so a raw glob string would never
  // match an inside path and would silently bypass the inside/outside coverage. Reject glob
  // metacharacters up front (fail-closed, P5) — never a silent pass.
  const globbyTest = tests.find((t) => t.includes("*"));
  if (globbyTest !== undefined) {
    emit(
      {
        verdict: "inconclusive",
        reason: `--tests must be an expanded list of real file paths, not a glob: '${globbyTest}' (expand it first, e.g. via \`git ls-files\`)`,
      },
      2
    );
  }
  // --eval-pairs tokens are "EXPECTED::ACTUAL". A token missing the `::` separator is malformed input:
  // fail closed (P5, exit 2) rather than silently dropping it from the outside-gate set — a dropped
  // pair would silently shrink coverage, the exact silent pass this core forbids.
  const evalPairTokens = (flag(args, "--eval-pairs") || "")
    .split(/[,\n\r]+/) // comma/newline only — a space is a legal filename char (see parseList)
    .map((t) => t.trim())
    .filter(Boolean);
  const malformedPair = evalPairTokens.find((tok) => !tok.includes("::"));
  if (malformedPair !== undefined) {
    emit(
      {
        verdict: "inconclusive",
        reason: `--eval-pairs token '${malformedPair}' is missing the 'EXPECTED::ACTUAL' separator '::' — fail-closed, never silently dropped`,
      },
      2
    );
  }
  const evalPairs = evalPairTokens
    .map((tok) => {
      const cut = tok.indexOf("::");
      return { expected: normPath(tok.slice(0, cut)), actual: normPath(tok.slice(cut + 2)) };
    })
    .filter((p) => p.expected && p.actual);

  const feature = flag(args, "--feature");
  if (feature !== undefined && !FEATURE_SLUG_RE.test(feature)) {
    emit(
      {
        verdict: "inconclusive",
        reason: `--feature must be a plain slug matching ${FEATURE_SLUG_RE} (no '/', no '..', no glob): got ${JSON.stringify(feature)}`,
      },
      2
    );
  }
  const part = partitionScope({ inside, declared, tests, evalPairs, feature });
  const { escaped, escapeExempt, outsideTests, outsideEvalPairs, totalGlobs, unenforcedGlobs } = part;
  if (totalGlobs.length) {
    emit(
      {
        verdict: "inconclusive",
        reason: `--declared holds a total glob (${totalGlobs.map((g) => JSON.stringify(g)).join(", ")}): it would declare every path here while the write hook drops it — name the files instead`,
        reason_code: "total-glob-declared",
        total_globs: totalGlobs,
      },
      2
    );
  }
  // Reported only when present, so every output over concrete declarations keeps its bytes.
  const unenforced = unenforcedGlobs.length ? { unenforced_globs: unenforcedGlobs } : {};

  if (escaped.length) {
    const findings = scopeFindings(escaped);
    emit(
      {
        inside,
        declared,
        ...unenforced,
        escaped,
        escape_exempt: escapeExempt,
        findings,
        outside_tests: outsideTests,
        outside_eval_pairs: outsideEvalPairs,
      },
      1
    );
  }

  emit(
    {
      inside,
      declared,
      ...unenforced,
      escaped: [],
      escape_exempt: escapeExempt,
      outside_tests: outsideTests,
      outside_eval_pairs: outsideEvalPairs,
    },
    0
  );
}

// ---------------------------------------------------------------------------------------------------
// verdict — compare two captured { gate-id: exit-code } maps; flag pass→fail flips outside the feature.
// ---------------------------------------------------------------------------------------------------
function readResultsMap(path, label) {
  if (!path) return { ok: false, reason: `${label} path not provided` };
  if (!existsSync(path)) return { ok: false, reason: `${label} not found: ${path}` };
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    return { ok: false, reason: `${label} is not valid JSON (${path}): ${e.message}` };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: `${label} must be a { "<gate-id>": <int> } object (${path})` };
  }
  const keys = Object.keys(parsed);
  if (keys.length === 0) return { ok: false, reason: `${label} is empty — no gates captured (${path})` };
  for (const k of keys) {
    if (!Number.isInteger(parsed[k])) {
      return { ok: false, reason: `${label} gate "${k}" is not an integer exit code: ${JSON.stringify(parsed[k])} (${path})` };
    }
  }
  return { ok: true, value: parsed };
}

// --- read + validate ONE side's stamp. Every refusal carries a CLOSED reason_code from gate-run-core,
//     so check-loop-fresh.mjs routes the orchestration-lapse codes (LAPSE_CODES) to "re-run the stage"
//     (an enum, not prose). Returns the parsed stamp and its own sha256. ---
function readSideStamp(path, side, label) {
  if (!existsSync(path)) return { ok: false, reason_code: "stamp-missing", reason: `${label} not found: ${path}` };
  let raw;
  let parsed;
  try {
    raw = readFileSync(path, "utf8");
    parsed = JSON.parse(raw);
  } catch (e) {
    return { ok: false, reason_code: "stamp-malformed", reason: `${label} is not valid JSON (${path}): ${e.message}` };
  }
  const v = validateStamp(parsed, { stage: "regress", side });
  if (!v.ok) return { ok: false, reason_code: v.reason_code, reason: `${label}: ${v.reason}` };
  return { ok: true, stamp: parsed, sha256: createHash("sha256").update(raw).digest("hex") };
}

// --- THE PER-TEST COMPARISON (6.72.0) — see the header, THE OPT-IN PER-TEST COMPARISON. ---------------------------
const PER_TEST_FLAGS = ["--per-test", "--base-tests", "--head-tests"];

/** One side's per-test record for gate `gate`, whose exit in that side's map is `exit`: per-test-results-core.mjs's
 *  read + build and per-test-results-formats.mjs's parse over a `pharn-test-results/1` document, then the two refusals only a COMPARISON needs (an
 *  ambiguous test, and a red the record does not account for — L34). `{ok, record}` or `{ok: false, reason_code,
 *  reason}`. No child process; the file is read under the builder's byte cap, never followed or evaluated. */
function readTestsRecord(path, gate, exit, label) {
  const f = readResultsFile(path);
  if (!f.ok) return { ok: false, reason_code: "per-test-record-refused", reason: `${label} (${path}): ${f.reason}` };
  let doc;
  try {
    doc = JSON.parse(f.bytes.toString("utf8"));
  } catch (e) {
    return { ok: false, reason_code: "per-test-record-refused", reason: `${label} (${path}) is not valid JSON: ${e.message}` };
  }
  const parsed = parseResults("pharn-json", doc, []);
  if (!parsed.ok) return { ok: false, reason_code: "per-test-record-refused", reason: `${label} (${path}): ${parsed.reason}` };
  const sha = createHash("sha256").update(f.bytes).digest("hex");
  const record = buildRecord({ gate, format: "pharn-json", exit, sha, parsed });
  if (!record.ok) return { ok: false, reason_code: "per-test-record-refused", reason: `${label} (${path}): ${record.reason}` };
  if (record.anomalies.length) {
    return {
      ok: false,
      reason_code: "per-test-record-refused",
      reason: `${label} (${path}) holds ${record.anomalies.length} test(s) whose identity or status is ambiguous (first: ${record.anomalies[0].reason_code}) — a per-test comparison needs every test given plainly`,
    };
  }
  if (exit !== 0 && record.counts.failed === 0 && record.suite_errors === 0) {
    return {
      ok: false,
      reason_code: "per-test-unaccounted-red",
      reason: `gate ${JSON.stringify(gate)} exited ${exit} on the ${label.split(" ")[0]} side, but ${label} records no failed test and no suite error — that red is not accounted for, so no per-test comparison can classify it`,
    };
  }
  return { ok: true, record };
}

/** The per-test comparison of two records of ONE gate (pure). `new_failures` = every test FAILED at head whose base
 *  status is not `failed` (`passed`, `skipped`, or `absent` from the base record), in head-record (id) order;
 *  `still_failing` counts the tests failed on both sides; `suite_errors_added` is head's count above base's.
 *  `domain` (7.17.0, regress-per-test-product): a Set of repo-relative test files, or null. With a Set, only tests whose
 *  `file` is a member are compared or counted — FILE MEMBERSHIP, never a name match — and the result adds `ignored`,
 *  the number of tests each side left out. The positional path passes none, so its result is unchanged. Suite errors
 *  carry no file in any supported format, so they stay whole-record. */
export function comparePerTest(base, head, domain = null) {
  const inDomain = (t) => domain === null || domain.has(t.file);
  const baseTests = base.tests.filter(inDomain);
  const headTests = head.tests.filter(inDomain);
  const baseStatus = new Map(baseTests.map((t) => [t.id, t.status]));
  const newFailures = [];
  let stillFailing = 0;
  for (const t of headTests) {
    if (t.status !== "failed") continue;
    const was = baseStatus.has(t.id) ? baseStatus.get(t.id) : "absent";
    if (was === "failed") stillFailing++;
    else newFailures.push({ id: t.id, base: was });
  }
  const countsOf = (tests) => Object.fromEntries(RECORD_STATUSES.map((s) => [s, tests.filter((t) => t.status === s).length]));
  const side = (r, tests) => ({ ...(domain === null ? r.counts : countsOf(tests)), suite_errors: r.suite_errors });
  return {
    base: side(base, baseTests),
    head: side(head, headTests),
    new_failures: newFailures,
    still_failing: stillFailing,
    suite_errors_added: head.suite_errors > base.suite_errors,
    ...(domain === null ? {} : { ignored: { base: base.tests.length - baseTests.length, head: head.tests.length - headTests.length } }),
  };
}

// --- THE STAMP-PATH PER-TEST COMPARISON (7.17.0) — see the header, THE PER-TEST COMPARISON ON THE STAMP PATH. ---------
/** The gate the stamp path compares test by test: `test` alone (the e2e gates are not run at regress). */
const STAMP_PER_TEST_GATE = "test";

/** Is the stamp path's per-test comparison declared? `{state: "off"}` (no `pharn.config.json`, no `testResults`, or no
 *  `testResults.test` — today's behaviour), `{state: "on"}`, or `{state: "refused", reason}` (a config that exists but
 *  does not parse or validate — an attempted opt-in that cannot be read is never read as "off"). */
function stampPerTestDeclared(root) {
  const f = formatFor(loadResultsConfig(root), STAMP_PER_TEST_GATE);
  if (f.ok) return { state: "on" };
  if (f.reason_code === "not-configured") return { state: "off" };
  return { state: "refused", reason: `pharn.config.json's testResults cannot be read (${f.reason_code}): ${f.reason}` };
}

/** One side's per-test record of `test`, from the results file beside its stamp: per-test-results-core.mjs `gateResults`
 *  (the stamp's `results_sha256` binding, the configured format, the timed-out and no-file refusals), every file still
 *  absolute mapped out of this project's BASE checkout (base-worktree.mjs `baseCheckoutRelative`), then `buildRecord`
 *  (one id rule), then the two refusals only a comparison needs: an anomaly in a `domain` file, and a red no failed test in
 *  a `domain` file and no suite error accounts for (L34 — a comparison over zero failed tests is never a classification). Reasons
 *  name the side and a closed code, never a path (REGRESSION.md is committed). */
function stampTestsRecord({ stamp, stampPath, side, root, projectReal, domain, wholeRecord = false }) {
  const g = gateResults({ stamp, outDir: dirname(stampPath), gateId: STAMP_PER_TEST_GATE, root });
  if (!g.ok)
    return {
      ok: false,
      reason_code: "per-test-record-refused",
      reason: `the ${side} record of "test" is refused (${g.reason_code}): ${g.reason}`,
    };
  const entries = g.parsed.entries.map((e) =>
    typeof e.file === "string" && isAbsolute(e.file) ? { ...e, file: baseCheckoutRelative(e.file, projectReal) } : e
  );
  const record = buildRecord({ gate: STAMP_PER_TEST_GATE, format: g.format, exit: g.exit, sha: g.sha, parsed: { ...g.parsed, entries } });
  if (!record.ok)
    return {
      ok: false,
      reason_code: "per-test-record-refused",
      reason: `the ${side} record of "test" is refused (${record.reason_code}): ${record.reason}`,
    };
  const anomalies = record.anomalies.filter((a) => domain.has(a.file));
  if (anomalies.length) {
    return {
      ok: false,
      reason_code: "per-test-record-refused",
      reason: `the ${side} record of "test" holds ${anomalies.length} test(s) in a compared file whose identity or status is ambiguous (first: ${anomalies[0].reason_code}) — a per-test comparison needs every compared test given plainly`,
    };
  }
  // L34 over the COMPARED files (review F2): this run was given the domain files only, so a red owned by no compared test
  // — every failure in an ignored file, or reporter paths that never match the stamp's `files` — would compare nothing
  // and read `pre_existing` for free. A WHOLE-SUITE HEAD run (7.18.0, `wholeRecord`) was given every file, so a failed
  // test in ANY file accounts for its red — an inside-only red is accounted for (and is not a regression); a red with no
  // failed test anywhere and no suite error still refuses.
  const accounts = (t) => t.status === "failed" && (wholeRecord || domain.has(t.file));
  if (record.exit !== 0 && !record.tests.some(accounts) && record.suite_errors === 0) {
    return {
      ok: false,
      reason_code: "per-test-unaccounted-red",
      reason: wholeRecord
        ? `gate "test" ran the whole suite and exited ${record.exit} on the ${side} side, but its record holds no failed test in any file and no suite error — that red is not accounted for, so no per-test comparison can classify it`
        : `gate "test" exited ${record.exit} on the ${side} side, but its record holds no failed test in a compared file and no suite error — that red is not accounted for, so no per-test comparison can classify it`,
    };
  }
  return { ok: true, record };
}

/** The record of a BASE `test` run that ran nothing (`no-files`: an empty comparison set) — truthfully empty, so a
 *  comparison against it needs no file that was never written (7.18.0, grill L107). */
function emptyTestsRecord() {
  return { tests: [], counts: Object.fromEntries(RECORD_STATUSES.map((s) => [s, 0])), suite_errors: 0, anomalies: [] };
}

/** THE WHOLE-SUITE MODE (7.18.0, head-test-single-run) — the HEAD stamp's `test` run is a whole-suite execution
 *  (gate-run-core.mjs wholeSuiteTestRun), so its exit counts inside tests too. Read only when HEAD `test` is red. The
 *  domain is its `compare_files` (the outside tests, what the BASE side ran). The HEAD record is read first, its L34
 *  judged over the WHOLE record. When it holds no failed test in a compared file and no suite error, nothing at HEAD can
 *  be new, so the BASE record is not read and the result is a comparison with no new failure (`base: null`): an
 *  inside-only red is NOT a regression. Otherwise the BASE record is read as in CORE-77's rule — a `no-files` BASE run
 *  as an empty record — and the same `comparePerTest` decides. A whole-suite stamp whose project no longer declares
 *  `testResults.test` (or whose declaration cannot be read) cannot have its red attributed: `per-test-record-refused`,
 *  never the raw exit table. */
function wholeSuitePerTest({ baseStamp, headStamp, baseStampPath, headStampPath, headRun, headMap, root }) {
  const id = STAMP_PER_TEST_GATE;
  if (headMap[id] === 0) return { state: "off" };
  const declared = stampPerTestDeclared(root);
  if (declared.state !== "on") {
    const reason =
      declared.state === "off"
        ? `the HEAD side ran "test" as the whole suite, but pharn.config.json no longer declares testResults.test — its record cannot be read, so its red cannot be attributed to an outside test`
        : declared.reason;
    return { state: "refused", reason_code: "per-test-record-refused", reason };
  }
  const domain = new Set(headRun.compare_files);
  const common = { root, projectReal: realpathSync(root), domain };
  const h = stampTestsRecord({ ...common, stamp: headStamp, stampPath: headStampPath, side: "head", wholeRecord: true });
  if (!h.ok) return { state: "refused", reason_code: h.reason_code, reason: h.reason };
  const canBeNew = h.record.suite_errors > 0 || h.record.tests.some((t) => t.status === "failed" && domain.has(t.file));
  if (!canBeNew) return { state: "compared", cmp: { ...comparePerTest(emptyTestsRecord(), h.record, domain), base: null } };
  const baseRun = baseStamp.runs.find((r) => r.id === id);
  const baseRanNothing = baseRun.ran === false && baseRun.reason === "no-files";
  const base = baseRanNothing
    ? { ok: true, record: emptyTestsRecord() }
    : stampTestsRecord({ ...common, stamp: baseStamp, stampPath: baseStampPath, side: "base" });
  if (!base.ok) return { state: "refused", reason_code: base.reason_code, reason: base.reason };
  return { state: "compared", cmp: comparePerTest(base.record, h.record, domain) };
}

/** The stamp path's per-test step for two validated stamps and the two maps. Returns `{state: "off"}` when it does not
 *  apply (`test` is not red at BOTH sides, or the comparison is not declared), `{state: "refused", reason_code, reason}`,
 *  or `{state: "compared", cmp}`. The domain is the HEAD stamp's `test` run `files` (the outside tests). */
export function stampPerTest({ baseStamp, headStamp, baseStampPath, headStampPath, baseMap, headMap, root }) {
  const id = STAMP_PER_TEST_GATE;
  if (!Object.hasOwn(baseMap, id) || !Object.hasOwn(headMap, id)) return { state: "off" };
  const headRun = headStamp.runs.find((r) => r.id === id);
  // 7.18.0 — a whole-suite HEAD run has its own mode (above), decided from the stamp alone.
  if (wholeSuiteTestRun(headRun)) {
    return wholeSuitePerTest({ baseStamp, headStamp, baseStampPath, headStampPath, headRun, headMap, root });
  }
  if (baseMap[id] === 0 || headMap[id] === 0) return { state: "off" };
  const declared = stampPerTestDeclared(root);
  if (declared.state === "off") return declared;
  if (declared.state === "refused") return { state: "refused", reason_code: "per-test-record-refused", reason: declared.reason };
  const domain = new Set(headRun && Array.isArray(headRun.files) ? headRun.files : []);
  // The working directory exists (the checker runs in it), so its realpath does too — base-worktree.mjs names a base
  // checkout by the project's realpath, exactly as stage-regress.mjs computes it.
  const common = { root, projectReal: realpathSync(root), domain };
  const b = stampTestsRecord({ ...common, stamp: baseStamp, stampPath: baseStampPath, side: "base" });
  if (!b.ok) return { state: "refused", reason_code: b.reason_code, reason: b.reason };
  const h = stampTestsRecord({ ...common, stamp: headStamp, stampPath: headStampPath, side: "head" });
  if (!h.ok) return { state: "refused", reason_code: h.reason_code, reason: h.reason };
  return { state: "compared", cmp: comparePerTest(b.record, h.record, domain) };
}

function runVerdict(positional, args) {
  const basePath = positional[0];
  const headPath = positional[1];
  const baseRef = flag(args, "--base");
  const inside = parseList(flag(args, "--inside"));
  const baseStampPath = flag(args, "--base-stamp");
  const headStampPath = flag(args, "--head-stamp");
  const perTestGiven = PER_TEST_FLAGS.filter((f) => args.includes(f));
  const perTest = perTestGiven.length
    ? { gate: flag(args, "--per-test"), basePath: flag(args, "--base-tests"), headPath: flag(args, "--head-tests") }
    : null;
  if (perTest) {
    const values = [perTest.gate, perTest.basePath, perTest.headPath];
    if (perTestGiven.length !== PER_TEST_FLAGS.length || values.some((v) => v === undefined || v === "" || v.startsWith("--"))) {
      emit(
        {
          verdict: "inconclusive",
          reason: "--per-test <gate-id>, --base-tests <file> and --head-tests <file> must be supplied together, each with a value",
          reason_code: "usage-error",
        },
        2
      );
    }
    if (baseStampPath !== undefined || headStampPath !== undefined) {
      emit(
        {
          verdict: "inconclusive",
          reason:
            "--per-test compares the positional results maps only; the stamp path reads each stamp's own per-test record when pharn.config.json declares testResults.test (regress-per-test-product, 7.17.0)",
          reason_code: "usage-error",
        },
        2
      );
    }
  }

  let base;
  let head;
  let gate_run = null;
  let stamps = null; // stamp path only: {base, head} parsed stamps, for the per-test step (7.17.0)
  let baseTimedOut = []; // stamp path only: the positional maps carry exits alone
  let headTimedOut = []; // the same, for the HEAD side (6.59.0)

  if (baseStampPath !== undefined || headStampPath !== undefined) {
    if (baseStampPath === undefined || headStampPath === undefined) {
      emit({ verdict: "inconclusive", reason: "--base-stamp and --head-stamp must be supplied together", reason_code: "usage-error" }, 2);
    }
    if (positional.length) {
      emit(
        {
          verdict: "inconclusive",
          reason: "the stamp flags are mutually exclusive with the positional results maps",
          reason_code: "usage-error",
        },
        2
      );
    }
    if (baseRef === undefined || !SHA_RE.test(baseRef)) {
      emit(
        {
          verdict: "inconclusive",
          reason: `--base must be a 40-hex SHA on the stamp path (a symbolic ref is re-resolvable; a stamp is not): got ${JSON.stringify(baseRef)}`,
          reason_code: "base-not-sha",
        },
        2
      );
    }
    const b = readSideStamp(baseStampPath, "base", "base stamp");
    if (!b.ok) emit({ verdict: "inconclusive", reason: b.reason, reason_code: b.reason_code }, 2);
    const h = readSideStamp(headStampPath, "head", "head stamp");
    if (!h.ok) emit({ verdict: "inconclusive", reason: h.reason, reason_code: h.reason_code }, 2);

    if (b.stamp.feature !== h.stamp.feature) {
      emit(
        {
          verdict: "inconclusive",
          reason: `the two stamps name different features: ${JSON.stringify(b.stamp.feature)} vs ${JSON.stringify(h.stamp.feature)}`,
          reason_code: "feature-mismatch",
        },
        2
      );
    }
    if (b.stamp.head !== baseRef) {
      emit(
        {
          verdict: "inconclusive",
          reason: `the base stamp records head ${JSON.stringify(b.stamp.head)} but --base is ${JSON.stringify(baseRef)} — the base map did not come from the named commit`,
          reason_code: "base-head-mismatch",
        },
        2
      );
    }
    // The set is decided ONCE and applied to both sides (stage-regress.mjs's "head-init" phase, copied
    // verbatim onto "base-init" via run-gates.mjs's `--spec-from`). A spec divergence is
    // caught here rather than surfacing later as a gate-set mismatch, so the reason names the cause.
    const bIds = b.stamp.runs.map((r) => r.id).join("\u0000");
    const hIds = h.stamp.runs.map((r) => r.id).join("\u0000");
    if (bIds !== hIds || b.stamp.required.join("\u0000") !== h.stamp.required.join("\u0000")) {
      emit(
        {
          verdict: "inconclusive",
          reason: "the two sides' specs differ — the gate set must be decided once and applied to both",
          reason_code: "spec-mismatch",
        },
        2
      );
    }
    base = { ok: true, value: stampToMap(b.stamp) };
    head = { ok: true, value: stampToMap(h.stamp) };
    baseTimedOut = timedOutRunIds(b.stamp);
    headTimedOut = timedOutRunIds(h.stamp);
    gate_run = { base: gateRunBlock(b.stamp, b.sha256), head: gateRunBlock(h.stamp, h.sha256) };
    stamps = { base: b.stamp, head: h.stamp };
  } else {
    base = readResultsMap(basePath, "base-results.json");
    head = readResultsMap(headPath, "head-results.json");
  }
  if (!base.ok || !head.ok) {
    emit({ verdict: "inconclusive", reason: [base.ok ? null : base.reason, head.ok ? null : head.reason].filter(Boolean).join("; ") }, 2);
  }

  // Fail-closed (P5): the command captures the SAME scoped gates at base and head by construction. If
  // the key sets differ, a gate ran on one side only — we cannot classify it and must NOT silently
  // pass (an uncompared gate could hide a regression). Inconclusive, naming the difference.
  const baseKeys = Object.keys(base.value);
  const headKeys = Object.keys(head.value);
  // `Object.hasOwn`, never `k in obj` (lessons-learned L15): `in` walks the prototype chain, so a gate
  // id colliding with an Object.prototype member (`toString`, `valueOf`, `constructor`) reads as PRESENT
  // in a map that does not have it. That made a genuine gate-set mismatch look shared, and the verdict
  // came back `no-regressions` at exit 0 where the contract requires inconclusive/exit 2 — a silent pass
  // in the checker whose whole promise is that there is never one.
  const onlyBase = baseKeys.filter((k) => !Object.hasOwn(head.value, k));
  const onlyHead = headKeys.filter((k) => !Object.hasOwn(base.value, k));
  if (onlyBase.length || onlyHead.length) {
    emit(
      {
        verdict: "inconclusive",
        reason: `gate set mismatch between base and head — only in base: [${onlyBase.join(", ")}], only in head: [${onlyHead.join(", ")}]`,
      },
      2
    );
  }

  // The per-test gate's two records (positional path only — the stamp path refused the flags above). Read after the
  // gate-set check, so a missing gate is named as such rather than as a mismatch.
  let perTestBlock = null;
  let perTestCmp = null;
  if (perTest) {
    if (!Object.hasOwn(base.value, perTest.gate)) {
      emit(
        {
          verdict: "inconclusive",
          reason: `--per-test names gate ${JSON.stringify(perTest.gate)}, which is not in the results maps`,
          reason_code: "usage-error",
        },
        2
      );
    }
    const br = readTestsRecord(perTest.basePath, perTest.gate, base.value[perTest.gate], "base tests record");
    if (!br.ok) emit({ verdict: "inconclusive", reason: br.reason, reason_code: br.reason_code }, 2);
    const hr = readTestsRecord(perTest.headPath, perTest.gate, head.value[perTest.gate], "head tests record");
    if (!hr.ok) emit({ verdict: "inconclusive", reason: hr.reason, reason_code: hr.reason_code }, 2);
    perTestCmp = comparePerTest(br.record, hr.record);
    perTestBlock = {
      gate: perTest.gate,
      base: perTestCmp.base,
      head: perTestCmp.head,
      new_failures: perTestCmp.new_failures,
      still_failing: perTestCmp.still_failing,
    };
  }

  const outsideGates = {};
  const regressions = [];
  const preExisting = [];
  for (const id of baseKeys.sort()) {
    const b = base.value[id];
    const h = head.value[id];
    outsideGates[id] = { base: b, head: h };
    if (b !== 0 && h !== 0 && perTest && id === perTest.gate && (perTestCmp.new_failures.length || perTestCmp.suite_errors_added))
      regressions.push(id); // red at both sides, but a test failed at head that did not fail at base — never masked
    else if (b !== 0)
      preExisting.push(id); // already red at baseline — not the feature's fault
    else if (h !== 0) regressions.push(id); // GREEN → RED outside the feature = regression
    // else b === 0 && h === 0 → OK
  }

  // A TIMED-OUT BASE RUN IS NOT A BASE VERDICT (regress-base-integrity, P2-C of the 2026-10-07 audit). The runner records a
  // gate it killed at --timeout-ms as `timed_out: true` with whatever exit the kill produced (node's test runner exits 1 on
  // the group signal, measured — not 124), so the table above files it under `pre_existing`. When that gate is ALSO red at
  // head, the classification hides exactly what this checker exists to find: reproduced, a fast, wrong head beside a slow
  // base read `no-regressions`. Such a gate makes the verdict `inconclusive` (`base-timed-out`, exit 2) — nothing about it
  // was measured at base. A timed-out base under a GREEN head masks nothing (no head failure to hide) and stays as before;
  // `base_timed_out` names every timed-out base run either way. Read from the BASE STAMP alone, so check-loop-fresh.mjs's
  // check E, which re-derives this verdict from the two stamps, reaches the same answer. Precedence: a masked gate wins
  // over a regression elsewhere — the run is not a clean measurement, and it stops either way.
  const masked = baseTimedOut.filter((id) => Object.hasOwn(head.value, id) && head.value[id] !== 0);
  const timedOutBlock = {
    ...(baseTimedOut.length ? { base_timed_out: baseTimedOut } : {}),
    ...(headTimedOut.length ? { head_timed_out: headTimedOut } : {}),
  };
  if (masked.length) {
    emit(
      {
        base: baseRef !== undefined ? baseRef : null,
        inside,
        outside_gates: outsideGates,
        regressions,
        pre_existing: preExisting,
        ...timedOutBlock,
        verdict: "inconclusive",
        reason: `the base run of ${masked.map((id) => JSON.stringify(id)).join(", ")} timed out, and the same gate is red at head — a timed-out base is not a base result, so it cannot be classified pre_existing`,
        reason_code: "base-timed-out",
        ...(gate_run ? { gate_run } : {}),
      },
      2
    );
  }

  // A TIMED-OUT HEAD RUN IS NOT A HEAD RESULT EITHER (6.59.0, unmeasured-gates-inconclusive — the 2026-10-12 review's
  // LOOP-1: the base rule above had no head twin, so a head killed at --timeout-ms over a green base read `regressions`
  // and /pharn-loop rebuilt toward a hang, and one that trapped the group signal and exited 0 read OK). A gate whose HEAD
  // run timed out can be classified only when its BASE is a MEASURED red — then it is `pre_existing` whatever head did,
  // and nothing is masked. Over a base that is green, or itself timed out, the head says neither OK nor regression, so
  // the verdict is `inconclusive` (`head-timed-out`, exit 2), the table still reported. After the base rule, so a
  // base-timed-out report keeps its bytes; before the plain table, so it wins over a regression elsewhere, as the base
  // rule does. Read from the two STAMPS alone, so check-loop-fresh.mjs check E re-derives the same verdict. Exit 126/127
  // at either side is compared as before — a head-only 127 after a build that removed a binary is a real regression
  // (stated in the regression-report contract).
  const unclassified = headTimedOut.filter((id) => Object.hasOwn(base.value, id) && (base.value[id] === 0 || baseTimedOut.includes(id)));
  if (unclassified.length) {
    emit(
      {
        base: baseRef !== undefined ? baseRef : null,
        inside,
        outside_gates: outsideGates,
        regressions,
        pre_existing: preExisting,
        ...timedOutBlock,
        verdict: "inconclusive",
        reason: `the head run of ${unclassified.map((id) => JSON.stringify(id)).join(", ")} timed out over a base that is not a measured red — a timed-out head is not a head result, so it is neither OK nor a regression`,
        reason_code: "head-timed-out",
        ...(gate_run ? { gate_run } : {}),
      },
      2
    );
  }

  // THE PER-TEST STEP ON THE STAMP PATH (7.17.0, regress-per-test-product) — the header's section of that name. After
  // both timed-out rules, so their reports keep their bytes; only `test` red at BOTH sides, only when declared.
  if (stamps) {
    const pt = stampPerTest({
      baseStamp: stamps.base,
      headStamp: stamps.head,
      baseStampPath,
      headStampPath,
      baseMap: base.value,
      headMap: head.value,
      root: process.cwd(),
    });
    if (pt.state === "refused") {
      emit(
        {
          base: baseRef !== undefined ? baseRef : null,
          inside,
          outside_gates: outsideGates,
          regressions,
          pre_existing: preExisting,
          ...timedOutBlock,
          verdict: "inconclusive",
          reason: pt.reason,
          reason_code: pt.reason_code,
          ...(gate_run ? { gate_run } : {}),
        },
        2
      );
    }
    if (pt.state === "compared") {
      const wholeSuite = wholeSuiteTestRun(stamps.head.runs.find((r) => r.id === STAMP_PER_TEST_GATE));
      perTestBlock = {
        gate: STAMP_PER_TEST_GATE,
        ...(wholeSuite ? { head_run: "whole-suite" } : {}),
        base: pt.cmp.base,
        head: pt.cmp.head,
        new_failures: pt.cmp.new_failures,
        still_failing: pt.cmp.still_failing,
        ignored: pt.cmp.ignored,
      };
      // The per-test result REPLACES the exit-code row for `test`: a regression when a compared test failed at head that
      // did not fail at base (or head has more suite errors) — never masked; otherwise `pre_existing` when base was red,
      // and (whole-suite mode, 7.18.0) neither when base was green: every head failure is in a file inside the feature.
      const isRegression = pt.cmp.new_failures.length > 0 || pt.cmp.suite_errors_added;
      for (const list of [preExisting, regressions]) {
        const at = list.indexOf(STAMP_PER_TEST_GATE);
        if (at !== -1) list.splice(at, 1);
      }
      if (isRegression) regressions.push(STAMP_PER_TEST_GATE);
      else if (base.value[STAMP_PER_TEST_GATE] !== 0) preExisting.push(STAMP_PER_TEST_GATE);
      regressions.sort();
      preExisting.sort();
    }
  }

  const verdict = regressions.length ? "regressions" : "no-regressions";
  emit(
    {
      base: baseRef !== undefined ? baseRef : null,
      inside,
      outside_gates: outsideGates,
      regressions,
      pre_existing: preExisting,
      ...timedOutBlock,
      verdict,
      ...(gate_run ? { gate_run } : {}),
      ...(perTestBlock ? { per_test: perTestBlock } : {}),
    },
    regressions.length ? 1 : 0
  );
}

function main() {
  const sub = process.argv[2];
  const rest = process.argv.slice(3);
  // Leading positionals = args before the first `--flag` (so a flag VALUE like `--base abc123` never
  // leaks in as a positional). The command always passes the two results files first, then flags.
  const positional = [];
  for (const a of rest) {
    if (a.startsWith("--")) break;
    positional.push(a);
  }

  if (sub === "scope") return runScope(rest);
  if (sub === "verdict") return runVerdict(positional, rest);

  emit(
    {
      verdict: "inconclusive",
      reason:
        "usage: check-regress.mjs scope --changed <list> --declared <list> [--tests <list>] [--eval-pairs <list>] | verdict <base-results.json> <head-results.json> [--base <ref>] [--inside <list>] [--per-test <gate-id> --base-tests <file> --head-tests <file>] | verdict --base-stamp <p> --head-stamp <p> --base <40-hex> [--inside <list>]",
    },
    2
  );
}

// Swallow ONLY the emit sentinel; anything else is a real crash and must still end the process non-zero. The CLI runs
// only when this file is the entry point (6.28.0): quick-scope-core.mjs and stage-regress.mjs import `partitionScope`
// and run nothing here.
if (import.meta.main) {
  try {
    main();
  } catch (e) {
    if (e !== EMITTED) throw e;
  }
}
