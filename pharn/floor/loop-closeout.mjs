// pharn/floor/loop-closeout.mjs — /pharn-loop's close after the model has written LOOP.md (6.44.0,
// loop-closeout-script): the deterministic tail of Steps 6b–6c, Step 7's freshness-ledger print and the Final step's
// two releases, in the order the close part's pinned lines ran them, returning ONE closed outcome by exit code.
//
//   node pharn/floor/loop-closeout.mjs --feature '<name>' --base '<base sha>' [--after-repair]
//
// ================================ WHY (P7 — the recorded trigger) ================================
// The green close was 16 pinned blocks plus a mandated `git rev-parse HEAD`, each its own Bash call and so its own
// model request re-sending the orchestrator's whole context (498k–503k tokens per request in the 2026-10-05
// 92-minute pharn-starter run; 2.1–5.8 s per non-Write request). This script replaces 15 of those requests with one
// (net −14).
// The second reason stands on its own: the commit's branch, staging list and undo were model-executed prose that only
// an unattended run reached (L44's recorded failure: a variable carried between blocks emptied a branch delete). Here
// they are tested code the suite executes. The audit's own confirm-first bar for this candidate (orchestrator requests
// >= 20% of a run's) was met by 1 of 3 real runs (15.2 / 14.9 / 21.2%); it was adopted at the user's request
// (.dev/features/loop-closeout-script/PLAN.md, "Why" and "GATE 1").
//
// ================================ THE SEQUENCE (each step exactly as the line it replaced) ================================
//  0. argv: --feature a FEATURE_SLUG_RE member, --base a SHA_RE member (both gate-run-core.mjs, the one owner),
//     --after-repair optional, nothing else, no repeat; then pharn/features/<name>/ must be an lstat directory under
//     the INVOKING directory, and the checkout must NOT already be on pharn-loop/<name> or pharn-loop/<name>-<n> — a
//     second run after a commit (or after a crash that left the branch) would commit again (independent review R2,
//     reproduced). Any refusal → exit 2, nothing run. Never re-run the closeout after a crash or after exit 0/3/4.
//     From the branch step on, the step about to run is written to pharn/.run/pharn-loop/<name>/closeout-phase
//     (`branch`, `add`, `commit`, `undo`, `committed`, then `finished`), so a crash can be classified (review R1). The closeout runs from the project root, as every
//     pinned line did: floor children resolve from this file's directory, the two hooks and every path operand from
//     the invoking directory.
//  1. check-loop-record.mjs <LOOP.md>. RED without --after-repair → exit 5, NOTHING else run (the ≤1 repair; still
//     advisory — the flag is the model's to pass). With it, a RED is reported and the close goes on.
//  2. The envelope, read with the checkers' own grammar (FM_RE after stripBom; `key: value`, surrounding quotes
//     stripped; cleanScalar before every enum/regex — L14). A value outside its enum/regex reads as null; so does
//     every field when any envelope key repeats (6.71.3 — frontmatter-core.mjs `frontmatterEntries`).
//  3. A blocked stop (decision INCONCLUSIVE + a `blocked` key — check-loop-decision.mjs's own skip rule) → `N/A`.
//     Every other → check-loop-decision.mjs <LOOP.md>: exit 0 GREEN, anything else RED.
//  4–7. closeout-core.mjs: run-stop marker, render-cost-ledger --command /pharn-loop --base-sha <base>,
//     check-cost-ledger (only if emitted), render-run-report (skipped when the record's `mode` is quick — the record's
//     mode IS the invocation, Step 6b's capture rule — unless the run is a fix run (7.35.0, CORE-655: `isFixRun`, the
//     run's witness present in any state or an `incident:` line in SPEC.md), whose report names the incident).
//  8. The green gate — enum membership over the record:
//     • decision unreadable → `not committed: decision unverifiable`, exit 4;
//     • decision not in {STOP_GREEN, STOP_GREEN_QUICK}, or a `blocked` key present → `not committed: <decision>`,
//       exit 3 — or exit 4 when SPEC.md's `state` still reads Approved (6a did not run: the model read the stop as
//       green and the record says otherwise, or the revert failed); today that case reached 6c, where the decision
//       check RED'd and 6d reverted, so exit 4 keeps the revert (GRILL G1);
//     • a green token whose decision check is RED, or that disagrees with the record's mode (STOP_GREEN ⇔ full,
//       STOP_GREEN_QUICK ⇔ quick), or whose `iterations` is unreadable → `not committed: decision unverifiable`, exit 4.
//     • (7.9.0, loop-supervisor) with a SUPERVISOR.json in the feature directory: `knownRisk` checks it through
//       supervisor.mjs `readSupervision`; a file that does not check, a `stop` decision or an id outside the finding-id
//       grammar → `not committed: decision unverifiable`, exit 4. A checked `proceed-at-risk` puts its ids in the
//       document's `known_risk` and one paragraph in the commit message (step 13). No file → `known_risk` null.
//     • (7.10.0, loop-amend-spec) with a SPEC.a1.md in the feature directory: `specAmend` checks the amend through
//       spec-amend.mjs `readAmend` (append-only, Approved and pinned); a failing amend → `not committed: decision
//       unverifiable`, exit 4. A checked amend adds one paragraph naming the added AC ids (step 13). No archive → none.
//     • (7.35.0, CORE-655 loop-fix-wiring) a fix run: `fixIncident` requires the decision STOP_GREEN_QUICK, then runs
//       fix-task.mjs --check-spec --feature <name> (exit 0), re-reads the witnessed task through fix-task-core.mjs
//       `readWitnessed` (state ok) and requires SPEC.md's `incident:` line to name the witnessed id. Any failure →
//       `not committed: incident unverifiable`, exit 4. A checked id goes to the document's `incident` and opens the
//       message's trailer block (step 13). Not a fix run → `incident` null, nothing spawned.
//  9. check-loop-fresh.mjs --feature <name> --base <base> --commit-gate --front; non-zero → `evidence stale`, exit 4.
// 10. set-writes-scope.cjs --from-plan pharn/features/<name>/PLAN.md; non-zero → `stage failed`, exit 4. Then
//     reconcile-baseline.mjs --amend-scope — reported, never gating (exit 2 "no baseline" is harmless, as before).
// 11. The staging list: the close part's inline builder moved into `buildStageList`, its rules unchanged — the scope
//     file must be set_by this plan, the lock and every test it pins must be regular non-ignored files, then scope ∪
//     artifacts ∪ pinned, each kept if a regular file or a tracked deletion and not git-ignored, de-duplicated in
//     order. ONE stated difference (L54): absence is an lstat ENOENT, never existsSync, so a dangling symlink at a
//     listed path is skipped instead of being staged as a deletion, and a dangling-link lock refuses. Any refusal →
//     `stage failed`; empty → `nothing staged`; both exit 4. Written NUL-separated to
//     pharn/.run/pharn-loop/<name>/stage.list after a containmentWalk (lstat, no symlink component). Since 7.3.0 a
//     scope path the run's pre-run snapshot recorded and the run left unchanged is left OUT of the list and named in
//     the document's `left_dirty` ({status, paths}; see `buildStageList`) — a user's uncommitted edit is not the run's.
// 12. The first of pharn-loop/<name>, pharn-loop/<name>-2, … that `git show-ref --verify --quiet` reports absent,
//     then `git switch -c`; non-zero → `branch failed`, exit 4.
// 13. GIT_LITERAL_PATHSPECS=1 git add -A / git commit, both --pathspec-from-file=<list> --pathspec-file-nul; the
//     commit message is `pharn-loop(<name>): <decision> after <N> iteration(s)` plus the fixed second paragraph, with
//     <decision> and <N> the record's enum token and digits — and, since 6.65.0 (audit LOOP-4), a third paragraph
//     naming the gates the project's `gates.exclude` removed from the final verify / regress (`excludedGates`, read
//     after step 3 into the document's `excluded_gates`; ALLOWLIST tokens and digits only), when there were any. Since
//     7.1.0 (loop-isolation-stop) a paragraph after the fixed one ALWAYS names the run's Step 1a isolation outcome,
//     read from the witness `pharn/.run/pharn-loop/<name>/isolation.json` (`isolationWitness`, the core's grammar), never
//     from the record: `isolation: <outcome>`, plus ` (host execution accepted by operator)`, or the not-recorded line.
//     Since 7.9.0 a `proceed-at-risk` run adds the KNOWN RISK paragraph after it (supervisor-core.mjs `knownRiskLine`:
//     ids, a count and the slug — no reason or finding text reaches the message, P2). Since 7.10.0 an amended run adds
//     the amend paragraph after that (spec-amend-core.mjs `amendLine`: AC ids and the slug — no criterion text, P2).
//     The last paragraph is the agent trailer (7.27.0); since 7.35.0 a fix run's last paragraph is
//     `Pharn-Incident: <id>` then the agent trailer (`incidentTrailers`), two trailers git reads as one block.
//     Hooks run (never --no-verify; nothing is pushed or merged). A failed add → `stage failed`, a failed commit → `commit failed`, each followed by the undo the close
//     part prescribed — reset of the list, `git checkout - --`, `git branch -d <branch>` — exit 4. Success → the SHA
//     from `git rev-parse HEAD`, `committed <branch>`, exit 0.
// 14. The freshness ledger (pharn/.run/pharn-loop/<name>/freshness.jsonl, read only as an lstat regular file), or
//     `no re-runs`.
// 15. Exit 0 or 3 only (no model write follows): set-writes-scope.cjs --clear, then require-loop-record.cjs --close
//     <name> — the Final step's order; `released` says whether both exited 0.
//
// ================================ OUTPUT AND EXIT CODES ================================
// stdout: every step under a `── <step> (exit N)` header, child output indented (closeout-core.mjs `echo`); the LAST
// line is one JSON document whose keys are exactly DOC_KEYS. `outcome` is a member of the close part's closed set or
// null. Exit: 0 committed · 3 not committed, final · 4 not committed with a model write still owed (Step 6d's revert
// and Outcome rewrite, then the Final step) · 5 record RED, repair it and re-run with --after-repair · 2 refused before
// anything ran · ANY OTHER (1 included) a crash: no closing line, the phase reached on stderr — never a commit
// decision. Every child and git call returns a status object; the one top-level catch sets exit 1.
//
// THE KEPT DOCUMENT (7.28.0, CORE-535 loop-publish). Once the preflight passes (so a refused re-run touches nothing),
// the close removes pharn/.run/pharn-loop/<name>/closeout.json if present; a crash from then on leaves none. Every
// closing document returned past that point (exit 0, 3, 4, 5) is also written there by `recordDoc`, byte-equal to the
// closing line, before that line is printed. It is the input `loop-publish.mjs` reads: a decision re-derivation cannot
// run after the close, whose `--close` removes the Stop-guard marker it needs. A write that fails is reported and never
// changes the exit. Bash-side state outside fix #7 (L19); protect-trusted-paths.cjs denies the write tools
// pharn/.run/pharn-loop/** (7.3.0).
//
// ================================ BOUNDS (P0) ================================
// • FLOOR (tested code over floor verdicts): the commit happens only on a green token that agrees with the record's
//   mode, a GREEN decision re-derivation and an exit-0 commit-gate freshness check; the order above; what the list
//   holds. ADVISORY: that a run invokes this script rather than typing git itself; the ≤1 repair; the model's reading
//   of the exit code.
// • Every git step, the list file, the ledger and the report are Bash-side writes outside fix #7 (L19), as the lines
//   they replaced were, and the commit runs after /pharn-verify's reconcile gate.
// • `git checkout - --` is right only while nothing checks out between the branch step and the undo (a commit hook
//   that checks out sends it elsewhere — the same stated bound the close part carried).
// • A crash after the commit step (a kill) cannot be told from one before it; the close part says to check by hand.
// • A floor or hook CHILD (closeout-core.mjs `runNode`) that hangs regardless of stdin runs until the Bash tool's
//   timeout kills the whole process (a crash). A GIT call is bounded since 6.72.3 (audit LOOP-9): past
//   `GIT_TIMEOUT_MS` git is sent SIGTERM and the call reads non-zero, so a stuck commit hook ends as `commit failed`
//   (exit 4, the undo run) and a stuck switch as `branch failed` — the existing outcomes. The bound is per call, not
//   per close (several slow calls can still sum past the Bash timeout); the hook process git started is not killed
//   and runs on, orphaned; a hook slower than the bound reads `commit failed` even when it would have passed.
//
// NON-LLM. Node stdlib + floor cores. TRUST (P2): LOOP.md's envelope reaches a branch or an argv only as enum tokens
// and digits; the body and Handoff are never read. Paths reach git NUL-separated through a file with
// GIT_LITERAL_PATHSPECS=1, never through a shell. Child output is echoed as DATA; no branch reads it.

import "./runtime-floor.mjs";
import { mkdirSync, readFileSync, writeFileSync, openSync, fstatSync, readSync, closeSync, constants } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { FEATURE_SLUG_RE, SHA_RE, ALLOWLIST, excludedFacts } from "./gate-run-core.mjs";
import { FM_RE, frontmatterEntries, stripBom, readField } from "./frontmatter-core.mjs";
import { LOOP_MODES } from "./loop-mode-core.mjs";
import { cleanScalar } from "./mark-phase.mjs";
import { atomicWrite, containmentWalk, lstatSafe, removeIfPresent } from "./stage-runtime.mjs";
import { closingLine, echo, floorScript, indent, ledgerSteps, runLedgerTail, runStep, runStop, shownExit, step } from "./closeout-core.mjs";
import { isolationLine, parseIsolationLine } from "./check-run-isolation-core.mjs";
import { preRunUnchanged } from "./pre-run-snapshot.mjs";
import { readWitnessed } from "./fix-task-core.mjs";
import { amendLine } from "./spec-amend-core.mjs";
import { INCIDENT_ID_RE, specIncident } from "./spec-template-core.mjs";
import { readAmend } from "./spec-amend.mjs";
import { knownRiskLine } from "./supervisor-core.mjs";
import { readSupervision } from "./supervisor.mjs";

export const SCHEMA = "pharn-loop-closeout/1";

/** The exit-code classes, one per outcome class. Anything else (1 included) is a crash. */
export const EXIT = Object.freeze({ COMMITTED: 0, UNUSABLE: 2, NOT_COMMITTED: 3, OWED: 4, REPAIR: 5 });

/** The `not committed:` reasons a green stop can end on — the close part's closed set (Step 7), never a new spelling. */
export const NOT_COMMITTED_REASONS = Object.freeze([
  "decision unverifiable",
  "evidence stale",
  "nothing staged",
  "branch failed",
  "stage failed",
  "commit failed",
  "incident unverifiable",
]);

/** The green token of each record mode. */
export const GREEN_TOKENS = Object.freeze({ full: "STOP_GREEN", quick: "STOP_GREEN_QUICK" });

// The record's `decision` vocabulary — check-loop-record.mjs's and check-loop-decision.mjs's own, held equal by a test.
const DECISION_ENUM = new Set(["STOP_GREEN", "STOP_GREEN_QUICK", "STOP_CAP", "STOP_TERMINAL", "INCONCLUSIVE"]);
const MODE_ENUM = new Set(LOOP_MODES);
const ITER_RE = /^\d+$/;
const BLOCKED_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The feature's own artifacts, staged by name — moved verbatim from the close part's Step 6c builder. */
export const STAGE_ARTIFACTS = Object.freeze([
  "SPEC.md",
  "PLAN.md",
  "AC-TESTS.md",
  "AC-TESTS.lock.json",
  // The spec contract (7.36.0, spec-contract.mjs CONTRACT_NAME): /pharn-spec and /pharn-test write it beside the lock.
  "spec-contract.json",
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
  "REGRESSION.md",
  "VERIFY.md",
  "regression-report.json",
  "verify-report.json",
  "LOOP.md",
  "cost.json",
  "RUN-REPORT.md",
]);

/** The commit message's fixed second paragraph. 7.3.0 (loop-record-honesty) dropped the parenthetical
 *  "(approved_by: model)": the closeout never reads the SPEC's `approved_by`, so the message cited a field value it
 *  had not seen. What remains is true of every /pharn-loop run by construction — S2 makes the run create the feature
 *  directory, and Step 3 approves its SPEC with --model-approve. */
export const COMMIT_BODY =
  "The SPEC was approved by the model, not by a person. Nothing was merged or pushed; review this branch before merging.";

/** 7.27.0 (CORE-531): the trailer that marks the green commit as an agent's, always the message's LAST paragraph,
 *  because `git interpret-trailers` (and every tool that reads trailers the way git does) reads only the last one.
 *  It is the form Claude Code writes, the one harness /pharn-loop runs under, without a model name: a model name is a
 *  value from the session, and no value from the environment, the session or a file reaches the message (P2).
 *  pharn-ci counts a `Co-authored-by` trailer whose e-mail it knows, and lists this one for Claude Code, so a pull
 *  request from the branch is judged an agent's. It is a claim the tool writes, not proof of who wrote the code: anyone
 *  can add or remove it. Follow-ups, not built: CORE-326 (a harness facts module could let it name another harness),
 *  pharn-ci CORE-480 (an agent self-declaration; this trailer stays for older pharn-ci). */
export const AGENT_TRAILER = "Co-Authored-By: Claude <noreply@anthropic.com>";

/** The closing document's keys, closed both ways. */
export const DOC_KEYS = Object.freeze([
  "schema",
  "feature",
  "exit",
  "refusal",
  "outcome",
  "decision",
  "mode",
  "blocked",
  "record_check",
  "decision_check",
  "run_stop",
  "ledger",
  "ledger_check",
  "report",
  "freshness",
  "excluded_gates",
  "known_risk",
  "incident",
  "left_dirty",
  "branch",
  "commit",
  "checkout",
  "released",
]);

const featureDir = (f) => `pharn/features/${f}`;
const recordPath = (f) => `pharn/features/${f}/LOOP.md`;
const specPath = (f) => `pharn/features/${f}/SPEC.md`;
const lockPath = (f) => `pharn/features/${f}/AC-TESTS.lock.json`;
export const stageListPath = (f) => `pharn/.run/pharn-loop/${f}/stage.list`;
/** The kept closing document (7.28.0) — the one input loop-publish.mjs reads. */
export const closeoutDocPath = (f) => `pharn/.run/pharn-loop/${f}/closeout.json`;
export const phasePath = (f) => `pharn/.run/pharn-loop/${f}/closeout-phase`;

/** The closed set of phases written to `phasePath` (review R1). */
export const PHASES = Object.freeze(["branch", "add", "commit", "undo", "committed", "finished"]);

/** The branch a run of `feature` creates (pharn-loop/<name> or pharn-loop/<name>-<n>). */
export function isLoopBranchOf(feature, branch) {
  if (typeof branch !== "string") return false;
  const stem = `pharn-loop/${feature}`;
  return branch === stem || (branch.startsWith(`${stem}-`) && /^\d+$/.test(branch.slice(stem.length + 1)));
}

/** Record the step about to run, best effort (a write that fails is reported, never fatal): containment first. */
function writePhase(feature, phase, log) {
  const root = process.cwd();
  const rel = phasePath(feature);
  const walk = containmentWalk(root, join(root, rel));
  try {
    if (!walk.ok) throw new Error(walk.reason);
    mkdirSync(join(root, "pharn", ".run", "pharn-loop", feature), { recursive: true });
    writeFileSync(rel, `${phase}\n`);
  } catch (e) {
    log(`── closeout-phase not written (${phase}): ${e && typeof e.message === "string" ? e.message : "write failed"}\n`);
  }
}
const freshnessPath = (f) => `pharn/.run/pharn-loop/${f}/freshness.jsonl`;

/** The commit-gate freshness argv — exported so check-loop-fresh.test.mjs EXECUTES exactly what this script passes. */
export function commitGateArgs(feature, base) {
  return ["--feature", feature, "--base", base, "--commit-gate", "--front"];
}

/** Every child step, with the argv each pinned line carried. */
export function loopSteps(feature, base) {
  return Object.freeze({
    recordCheck: step("check-loop-record.mjs", floorScript("check-loop-record.mjs"), [recordPath(feature)]),
    decisionCheck: step("check-loop-decision.mjs", floorScript("check-loop-decision.mjs"), [recordPath(feature)]),
    ...ledgerSteps({ feature, command: "/pharn-loop", baseSha: base }),
    fresh: step("check-loop-fresh.mjs --commit-gate --front", floorScript("check-loop-fresh.mjs"), commitGateArgs(feature, base)),
    setScope: step("set-writes-scope.cjs --from-plan", ".claude/hooks/set-writes-scope.cjs", [
      "--from-plan",
      `${featureDir(feature)}/PLAN.md`,
    ]),
    amend: step("reconcile-baseline.mjs --amend-scope", floorScript("reconcile-baseline.mjs"), ["--amend-scope"]),
    fixCheck: step("fix-task.mjs --check-spec", floorScript("fix-task.mjs"), ["--check-spec", "--feature", feature]),
    clear: step("set-writes-scope.cjs --clear", ".claude/hooks/set-writes-scope.cjs", ["--clear"]),
    closeGuard: step("require-loop-record.cjs --close", ".claude/hooks/require-loop-record.cjs", ["--close", feature]),
  });
}

// ── git ──────────────────────────────────────────────────────────────────────────────────────────────────────
const GIT_MAX_BUFFER = 1 << 28; // 256 MiB — the stage-runtime.mjs ceiling (a hook's output, a long list)

/**
 * The bound on ONE git call (6.72.3, audit LOOP-9). A commit runs the project's hooks, which may legitimately take
 * minutes, so this is not stage-direct.mjs's 60 s setter bound; it is derived from the 600 s Bash timeout the close
 * part pins: two stuck calls in a row (the commit, then the undo's `checkout -` with its post-checkout hook) end by
 * 480 s, leaving 120 s for every other step. A call past it reads `status: null` — `branch failed`, `stage failed` or
 * `commit failed` at its caller, exit 4 — never a new outcome.
 */
export const GIT_TIMEOUT_MS = 240_000;

/** One git call as an argument vector, stdin ignored. Never throws; `status` is a number or null (a spawn error, a
 *  signal, or `timeoutMs` passed). Killed with SIGTERM, not SIGKILL: git removes its `index.lock` on SIGTERM, and a
 *  SIGKILLed commit left the lock behind so the undo's reset and checkout both failed (measured, 6.72.3). */
export function gitRun(args, { literal = false, timeoutMs = GIT_TIMEOUT_MS } = {}) {
  const env = literal ? { ...process.env, GIT_LITERAL_PATHSPECS: "1" } : process.env;
  let r;
  try {
    r = spawnSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env,
      maxBuffer: GIT_MAX_BUFFER,
      timeout: timeoutMs,
      killSignal: "SIGTERM",
    });
  } catch (e) {
    return { status: null, stdout: "", stderr: "", error: e && typeof e.message === "string" ? e.message : "spawn failed" };
  }
  return {
    status: typeof r.status === "number" ? r.status : null,
    stdout: typeof r.stdout === "string" ? r.stdout : "",
    stderr: typeof r.stderr === "string" ? r.stderr : "",
    error: r.error && typeof r.error.message === "string" ? r.error.message : null,
  };
}

/** The add, commit and undo argv — exported so the tests pin them as the close part carried them. */
export function addArgs(list) {
  return ["add", "-A", `--pathspec-from-file=${list}`, "--pathspec-file-nul"];
}
export function commitArgs(
  list,
  feature,
  decision,
  iterations,
  excluded = null,
  isolation = null,
  knownRiskText = null,
  amendText = null,
  incident = null
) {
  const note = exclusionNote(excluded);
  return [
    "commit",
    "-q",
    `--pathspec-from-file=${list}`,
    "--pathspec-file-nul",
    "-m",
    `pharn-loop(${feature}): ${decision} after ${iterations} iteration(s)`,
    "-m",
    COMMIT_BODY,
    // 7.1.0 (loop-isolation-stop): ALWAYS a paragraph — the outcome, the accepted suffix when the flag was used, or
    // the not-recorded line. Built from the WITNESS by the core's one line (only enum tokens and the slug reach it,
    // P2), so a committed branch names the outcome whatever the record says (the record check does not gate the commit).
    "-m",
    isolationLine(isolation, feature),
    // 7.9.0 (loop-supervisor): the KNOWN RISK paragraph, only as supervisor-core.mjs `knownRiskLine` built it (ids that
    // match ID_RE, a count and the slug — P2); any other value adds nothing.
    ...(typeof knownRiskText === "string" && knownRiskText.startsWith("known risk: ") ? ["-m", knownRiskText] : []),
    // 7.10.0 (loop-amend-spec): the amend paragraph, only as spec-amend-core.mjs `amendLine` built it (AC ids and the
    // slug — P2); any other value adds nothing.
    ...(typeof amendText === "string" && amendText.startsWith("spec amended once ") ? ["-m", amendText] : []),
    ...(note === null ? [] : ["-m", note]),
    // 7.27.0 (CORE-531): the agent trailer, a constant, after every other paragraph. 7.35.0 (CORE-655): a fix run's
    // trailer block opens with `Pharn-Incident: <id>` in the same last paragraph, so `git interpret-trailers --parse`
    // reads exactly the two. Only an id inside INCIDENT_ID_RE reaches it (P2); any other value adds nothing.
    "-m",
    incidentTrailers(incident),
  ];
}

/** 7.35.0 (CORE-655) — the message's last paragraph: the agent trailer alone, or `Pharn-Incident: <id>` then the agent
 *  trailer when `incident` is an id inside INCIDENT_ID_RE (fixIncident's checked id). */
export function incidentTrailers(incident) {
  return typeof incident === "string" && INCIDENT_ID_RE.test(incident) ? `Pharn-Incident: ${incident}\n${AGENT_TRAILER}` : AGENT_TRAILER;
}

/** 7.35.0 (CORE-655) — is this a fix run? Yes when the run's witness exists in any state (fix-task-core.mjs
 *  readWitnessed, the one reader of the run state) or SPEC.md carries an `incident:` line (spec-template-core.mjs
 *  specIncident). An absent witness is decided before the schema is read, so a run that is not a fix run never loads
 *  `fix-task.v1.json` (GRILL, architecture finding). */
export function isFixRun(feature) {
  if (readWitnessed(process.cwd(), feature).state !== "absent") return true;
  const text = readRegular(specPath(feature));
  return text !== null && specIncident(text).present;
}

/** 7.35.0 (CORE-655) — the incident a green fix commit names, or why none can be named. `{ok: true, id: null}` when the
 *  run is not a fix run (nothing spawned). For a fix run: the decision must be STOP_GREEN_QUICK (a fix run is a quick
 *  run), `fix-task.mjs --check-spec` must exit 0, the witnessed task must re-read `ok`, and SPEC.md's `incident:` line
 *  must name the witnessed id; otherwise `{ok: false, why}` and the green gate refuses to commit (`incident
 *  unverifiable`). Agreement between run-writable files, never provenance (fix-task contract, R6). */
export function fixIncident(feature, { decision, fix, run = runStep, steps, log = () => {} }) {
  if (!fix) return { ok: true, id: null };
  if (decision !== GREEN_TOKENS.quick) return { ok: false, why: `a fix run stopped on ${decision}, not ${GREEN_TOKENS.quick}` };
  const r = run(steps.fixCheck);
  echo(log, steps.fixCheck, r);
  if (r.status !== 0) return { ok: false, why: `fix-task.mjs --check-spec exited ${shownExit(r)}` };
  const w = readWitnessed(process.cwd(), feature);
  if (w.state !== "ok") return { ok: false, why: `the witnessed task is ${w.state}${w.code ? ` (${w.code})` : ""}` };
  const text = readRegular(specPath(feature));
  const inc = text === null ? null : specIncident(text);
  if (inc === null || !inc.valid || inc.id !== w.incident)
    return { ok: false, why: "SPEC.md's incident line does not name the witnessed id" };
  return { ok: true, id: w.incident };
}

/** 7.9.0 — the carried findings of a `proceed-at-risk` decision, read and checked through supervisor.mjs
 *  `readSupervision` (the CLI's own derivation, L35). `{ok: true, ids: null, line: null}` with no SUPERVISOR.json;
 *  `{ok: true, ids, line}` for a checked `proceed-at-risk`; `{ok: false, why}` for a file that does not check, a `stop`
 *  decision, or ids outside the grammar — the green gate then refuses to commit (`decision unverifiable`). */
export function knownRisk(feature) {
  const s = readSupervision(featureDir(feature));
  if (s.state === "absent") return { ok: true, ids: null, line: null };
  if (s.state !== "ok") return { ok: false, why: `SUPERVISOR.json is ${s.state}` };
  if (s.verdict.decision !== "proceed-at-risk") return { ok: false, why: "SUPERVISOR.json records a decision other than proceed-at-risk" };
  const line = knownRiskLine(feature, s.verdict.known_risk);
  if (line === null) return { ok: false, why: "a carried id is outside the finding-id grammar" };
  return { ok: true, ids: s.verdict.known_risk, line };
}

/** 7.10.0 — the run's SPEC amend, read and checked through spec-amend.mjs `readAmend` (L35: one reader).
 *  `{ok: true, added: null, line: null}` with no SPEC.a1.md; `{ok: true, added, line}` for a checked amend; `{ok: false,
 *  why}` for an amend that does not check — the green gate then refuses to commit (`decision unverifiable`). */
export function specAmend(feature) {
  const a = readAmend(featureDir(feature));
  if (a.state === "absent") return { ok: true, added: null, line: null };
  if (a.state !== "ok") return { ok: false, why: `the SPEC amend is ${a.state}${a.codes ? ` (${a.codes.join(", ")})` : ""}` };
  const line = amendLine(feature, a.added);
  return line === null ? { ok: false, why: "an added id is outside the AC-id grammar" } : { ok: true, added: a.added, line };
}

/** 7.1.0 — the run's Step 1a isolation witness, `pharn/.run/pharn-loop/<name>/isolation.json`, as a record, or null (absent,
 *  a link, not a regular file, over 4096 bytes, unreadable, or outside the core's witness grammar). Opened once with
 *  O_NOFOLLOW and read through that descriptor, capped — the same read check-loop-record.mjs and render-run-report.mjs
 *  make (review finding 6). */
export function isolationWitness(feature) {
  let fd;
  try {
    fd = openSync(
      join("pharn", ".run", "pharn-loop", feature, "isolation.json"),
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
    );
  } catch {
    return null;
  }
  try {
    if (!fstatSync(fd).isFile()) return null;
    const buf = Buffer.alloc(4097);
    let n = 0;
    for (;;) {
      const got = readSync(fd, buf, n, buf.length - n, null);
      n += got;
      if (got === 0 || n >= buf.length) break;
    }
    return n >= buf.length ? null : parseIsolationLine(buf.subarray(0, n).toString("utf8"));
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

/** 6.65.0 (audit LOOP-4) — the commit message's third paragraph when the final verify or regress ran without gates the
 *  project's `gates.exclude` removed, so a green over fewer gates never reads as a full one. Only ALLOWLIST tokens and
 *  digits reach it (P2). null (no paragraph, a message byte-identical to before) when nothing was excluded. */
export function exclusionNote(excluded) {
  if (excluded === null || typeof excluded !== "object") return null;
  const ids = Array.isArray(excluded.ids) ? excluded.ids.filter((id) => ALLOWLIST.includes(id)) : [];
  const unlisted = Number.isSafeInteger(excluded.unlisted) && excluded.unlisted > 0 ? excluded.unlisted : 0;
  if (ids.length === 0 && unlisted === 0) return null;
  const named = [ids.join(", "), unlisted > 0 ? `+${unlisted} id(s) outside the allowlist` : ""].filter(Boolean).join(", ");
  return (
    `Gates excluded by the project's pharn.config.json gates.exclude, NOT run by the final verify or regress: ${named}. ` +
    "The green covers only the gates that ran."
  );
}

/**
 * 6.65.0 (audit LOOP-4) — the gates the project excluded from this run's final verify and, in full mode, its regress
 * (the quick table never reads the regression report, so neither does this), from the reports' `excluded` blocks read
 * through gate-run-core.mjs excludedFacts. `null` when no report was readable (lstat-regular, JSON), else
 * `{ ids, unlisted }`: `ids` the UNION of the allowlisted ids, in ALLOWLIST order; `unlisted` the LARGER side's count of
 * ids outside the allowlist — a lower bound, since those ids are never read to be compared (L62). Never a commit
 * decision: it names, it gates nothing.
 */
export function excludedGates(feature, mode) {
  const read = (file, pick) => {
    const text = readRegular(`${featureDir(feature)}/${file}`);
    if (text === null) return { read: false, facts: null };
    try {
      const doc = JSON.parse(text);
      if (doc === null || typeof doc !== "object" || Array.isArray(doc)) return { read: false, facts: null };
      return { read: true, facts: excludedFacts(pick(doc)) };
    } catch {
      return { read: false, facts: null };
    }
  };
  const obj = (v) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v : null);
  const sides = [read("verify-report.json", (d) => obj(d.gate_run)?.excluded ?? null)];
  if (mode !== "quick") sides.push(read("regression-report.json", (d) => obj(obj(d.gate_run)?.head)?.excluded ?? null));
  if (!sides.some((s) => s.read)) return null;
  const facts = sides.map((s) => s.facts).filter((f) => f !== null);
  return {
    ids: ALLOWLIST.filter((id) => facts.some((f) => f.ids.includes(id))),
    unlisted: facts.reduce((n, f) => Math.max(n, f.unlisted), 0),
  };
}
export function undoArgs(list, branch) {
  return [
    { args: ["reset", "-q", `--pathspec-from-file=${list}`, "--pathspec-file-nul"], literal: true },
    { args: ["checkout", "-", "--"], literal: false },
    { args: ["branch", "-d", branch], literal: false },
  ];
}

// ── the record ───────────────────────────────────────────────────────────────────────────────────────────────

/** The envelope as check-loop-decision.mjs reads it: frontmatter-core.mjs `frontmatterEntries` (FM_RE after
 *  stripBom, `key: value`), surrounding quotes stripped. A Map (L15). null when there is no frontmatter, the input is
 *  not a string, or — 6.71.3 — any key repeats: a repeated key is never resolved to one copy, so `recordFacts` reads
 *  all-null, the green gate stops at `decision unverifiable` (exit 4, no commit), and a null `mode` reads as full in
 *  the non-gate steps (a regress side is read, a report is rendered) — the path an invalid `mode` already took. */
export function readEnvelope(text) {
  const fm = frontmatterEntries(text);
  if (fm === null || fm.repeated.length > 0) return null;
  const fields = new Map();
  for (const { key, raw } of fm.entries) {
    fields.set(key, raw.trim().replace(/^(["'])(.*)\1$/, "$2"));
  }
  return fields;
}

/** The four facts the close reads, each null when outside its enum/regex. `mode` absent reads `full`. */
export function recordFacts(text) {
  const f = readEnvelope(text);
  if (f === null) return { decision: null, mode: null, blocked: null, hasBlocked: false, iterations: null };
  const d = f.get("decision");
  const decision = cleanScalar(d, 32) && DECISION_ENUM.has(d) ? d : null;
  let mode = "full";
  if (f.has("mode")) {
    const m = f.get("mode");
    mode = cleanScalar(m, 16) && MODE_ENUM.has(m) ? m : null;
  }
  const hasBlocked = f.has("blocked");
  const b = f.get("blocked");
  const blocked = hasBlocked && cleanScalar(b, 64) && BLOCKED_RE.test(b) ? b : null;
  const it = f.get("iterations");
  const iterations = cleanScalar(it, 16) && ITER_RE.test(it) && Number(it) >= 1 ? it : null;
  return { decision, mode, blocked, hasBlocked, iterations };
}

/** Read a regular file's text, or null (absent, not a regular file, unreadable). Never follows a link. */
function readRegular(path) {
  const s = lstatSafe(path);
  if (!s.ok || s.stat === null || !s.stat.isFile()) return null;
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

/** Does SPEC.md's `state` read Approved? The Step 6a rule keys on the state (frontmatter-core readField). */
export function specApproved(feature) {
  const text = readRegular(specPath(feature));
  if (text === null) return false;
  const m = stripBom(text).match(FM_RE);
  return m !== null && readField(m[1], "state") === "Approved";
}

// ── the staging list ─────────────────────────────────────────────────────────────────────────────────────────

/** Present and a regular file (lstat — L54). */
function isRegular(path) {
  const s = lstatSafe(path);
  return s.ok && s.stat !== null && s.stat.isFile();
}
/** Absent by lstat ENOENT — the only proof of absence (L54). */
function isAbsent(path) {
  const s = lstatSafe(path);
  return s.ok && s.stat === null;
}

/**
 * The close part's Step 6c builder, as a function. `code`: 0 built · 3 the scope file was not set from this plan ·
 * 4 the lock, or a test it pins, is not a regular non-ignored file · 1 the scope file or the lock is unreadable or
 * malformed (the inline builder's node crash). Every non-zero code is `stage failed`. Total over hostile JSON (L62):
 * a non-string path is refused by type, never stringified.
 *
 * THE PRE-RUN SUBTRACTION (7.3.0, loop-record-honesty — review finding "a user's pre-existing uncommitted edit to any
 * path the plan names is swept into the loop's commit"). With `base` given, `preRun({feature, base, inside})` — by
 * default pre-run-snapshot.mjs `preRunUnchanged`, the regress partition's own reader and digest rule, reused (L35):
 * an open run marker, the git-dir snapshot bound to it, the same base, and `pathDigest`'s lstat-first digest (L54) —
 * names which candidate paths still hold the bytes recorded when the run began. A path the plan's SCOPE names, that is
 * neither one of the feature's artifacts nor a test the lock pins, and that is in that set, is LEFT OUT of the list and
 * returned in `leftDirty: {status, paths}`: the run did not change it, so it is not the run's to commit. Artifacts and
 * pinned tests are always staged — the feature directory is the run's own (S2), and a lock committed without a test it
 * pins would break the branch. Every snapshot miss (`status` a PRE_RUN_STATUSES member other than `applied`: no open
 * marker — including one older than the marker's 24 h age ceiling —, no record, a malformed one, another run's, another
 * base) subtracts nothing, so the list is exactly the pre-7.3.0 one, and the status says which miss it was (GATE 1,
 * Q1: reported, never a refusal). Without `base` the subtraction is skipped and `leftDirty` is null. A reader that
 * THROWS is not caught here: closeLoop's top-level catch makes it a crash (exit 1) before the branch step, so nothing
 * is committed — staging the user's edit on a reader failure would be the fail-open direction.
 * BOUNDS (P0): a path the build changed AFTER a pre-run edit is staged whole, that edit included (git cannot split one
 * file's bytes by author); a build that writes a pre-run path back to its recorded bytes reads as unchanged; the record
 * is AGREEMENT, never provenance — a Bash writer can forge it (pre-run-snapshot-core.mjs header).
 */
export function buildStageList(feature, { git = gitRun, base, preRun = preRunUnchanged } = {}) {
  const ignored = (p) => git(["check-ignore", "-q", "--", p]).status === 0;
  const trackedAtHead = (p) => git(["cat-file", "-e", `HEAD:${p}`], { literal: true }).status === 0;
  let rec;
  try {
    rec = JSON.parse(readFileSync("pharn/.run/writes-scope.json", "utf8"));
  } catch {
    return { code: 1, paths: [], detail: "pharn/.run/writes-scope.json is unreadable or not JSON" };
  }
  if (rec === null || typeof rec !== "object" || Array.isArray(rec))
    return { code: 1, paths: [], detail: "the scope record is not an object" };
  if (rec.set_by !== `${featureDir(feature)}/PLAN.md`) return { code: 3, paths: [], detail: "the scope file was not set from this plan" };
  const scope = rec.scope;
  if (!Array.isArray(scope) || !scope.every((p) => typeof p === "string"))
    return { code: 1, paths: [], detail: "the scope is not a list of paths" };
  const artifacts = STAGE_ARTIFACTS.map((f) => `${featureDir(feature)}/${f}`);
  const lock = lockPath(feature);
  let pinned = [];
  if (!isAbsent(lock)) {
    if (!isRegular(lock) || ignored(lock)) return { code: 4, paths: [], detail: "the AC-TESTS lock is not a regular, non-ignored file" };
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(lock, "utf8"));
    } catch {
      return { code: 1, paths: [], detail: "the AC-TESTS lock is not JSON" };
    }
    const files = parsed !== null && typeof parsed === "object" ? parsed.files : undefined;
    if (!Array.isArray(files)) return { code: 1, paths: [], detail: "the AC-TESTS lock has no files list" };
    pinned = files.map((f) => (f !== null && typeof f === "object" ? f.path : undefined));
    for (const p of pinned) {
      if (typeof p !== "string" || !isRegular(p) || ignored(p))
        return { code: 4, paths: [], detail: "a test the lock pins is not a regular, non-ignored file" };
    }
  }
  const candidates = [];
  for (const p of scope.concat(artifacts, pinned)) {
    const regular = isRegular(p);
    const deleted = !regular && isAbsent(p) && trackedAtHead(p);
    if (!regular && !deleted) continue;
    if (ignored(p)) continue;
    if (!candidates.includes(p)) candidates.push(p);
  }
  if (base === undefined) return { code: 0, paths: candidates, detail: null, leftDirty: null };
  const always = new Set(artifacts.concat(pinned));
  const decision = preRun({ feature, base, inside: candidates.filter((p) => !always.has(p)) });
  const unchanged = new Set(decision.status === "applied" ? decision.unchanged : []);
  const keep = candidates.filter((p) => !unchanged.has(p));
  const left = candidates.filter((p) => unchanged.has(p));
  return { code: 0, paths: keep, detail: null, leftDirty: { status: decision.status, paths: left } };
}

/** Write the NUL-separated list after a containment walk. Returns null on success, else why. */
function writeStageList(feature, paths) {
  const rel = stageListPath(feature);
  const root = process.cwd();
  const walk = containmentWalk(root, join(root, rel));
  if (!walk.ok) return walk.reason;
  try {
    mkdirSync(join(root, "pharn", ".run", "pharn-loop", feature), { recursive: true });
    writeFileSync(rel, paths.map((p) => `${p}\0`).join(""));
    return null;
  } catch (e) {
    return e && typeof e.message === "string" ? e.message : "write failed";
  }
}

// ── the branch ───────────────────────────────────────────────────────────────────────────────────────────────

/** The first absent pharn-loop/<name>, pharn-loop/<name>-2, …, created with `git switch -c`. */
export function createBranch(feature, { git = gitRun } = {}) {
  let b = `pharn-loop/${feature}`;
  let n = 2;
  while (git(["show-ref", "--verify", "--quiet", `refs/heads/${b}`]).status === 0) {
    b = `pharn-loop/${feature}-${n}`;
    n++;
  }
  const r = git(["switch", "-c", b]);
  return { ok: r.status === 0, branch: b, result: r };
}

/** The undo after a failed add or commit: unstage the list, return to the previous checkout, delete the branch. */
export function undoBranch(feature, branch, { git = gitRun, log = () => {} } = {}) {
  const statuses = [];
  for (const u of undoArgs(stageListPath(feature), branch)) {
    const r = git(u.args, { literal: u.literal });
    echo(log, { id: `git ${u.args.slice(0, 2).join(" ")}` }, r);
    statuses.push(r.status);
  }
  return statuses;
}

/** Where the checkout is: the branch name, or `detached@<sha>`, or null. */
function checkoutNow(git) {
  const s = git(["symbolic-ref", "--short", "-q", "HEAD"]);
  if (s.status === 0 && s.stdout.trim() !== "") return s.stdout.trim();
  const h = git(["rev-parse", "HEAD"]);
  const sha = h.stdout.trim();
  return h.status === 0 && SHA_RE.test(sha) ? `detached@${sha}` : null;
}

// ── the close ────────────────────────────────────────────────────────────────────────────────────────────────

function emptyDoc(feature) {
  const doc = {};
  for (const k of DOC_KEYS) doc[k] = null;
  doc.schema = SCHEMA;
  doc.feature = feature;
  return doc;
}

/** The freshness ledger, as Step 7 printed it. */
function printFreshness(feature, log) {
  const p = freshnessPath(feature);
  const text = readRegular(p);
  if (text !== null) {
    log(`── ${p}\n${indent(text)}`);
  } else if (isAbsent(p)) {
    log(`── ${p}\n  no re-runs\n`);
  } else {
    log(`── ${p}\n  not a regular file — not read\n`);
  }
}

/**
 * The whole close. Returns the closing document (its `exit` is the process exit). `run`, `git` and `log` are
 * parameters so the tests can record every step; the CLI passes the real ones. `trace.phase` names the step reached,
 * for the crash message.
 */
export function closeLoop({ feature, base, afterRepair = false, run = runStep, git = gitRun, log = () => {}, trace = {} }) {
  const doc = emptyDoc(feature);
  const steps = loopSteps(feature, base);
  trace.phase = "preflight";
  const fd = lstatSafe(featureDir(feature));
  if (!fd.ok || fd.stat === null || !fd.stat.isDirectory()) {
    log(`── refused: ${featureDir(feature)}/ is not a directory under the invoking directory — run from the project root\n`);
    doc.exit = EXIT.UNUSABLE;
    doc.refusal = "no-feature-dir";
    return doc;
  }
  const current = git(["symbolic-ref", "--short", "-q", "HEAD"]);
  if (current.status === 0 && isLoopBranchOf(feature, current.stdout.trim())) {
    log("── refused: the checkout is already on this run's pharn-loop branch — the closeout ran before; never re-run it\n");
    doc.exit = EXIT.UNUSABLE;
    doc.refusal = "on-loop-branch";
    return doc;
  }

  trace.phase = "stale-document";
  removeStaleDoc(feature, log);

  trace.phase = "record-check";
  const rc = run(steps.recordCheck);
  echo(log, steps.recordCheck, rc);
  doc.record_check = rc.status === 0 ? "GREEN" : "RED";
  if (doc.record_check === "RED" && !afterRepair) {
    log("── stopped: the record is RED — repair it, then run this line again with --after-repair (nothing else ran)\n");
    doc.exit = EXIT.REPAIR;
    return doc;
  }

  trace.phase = "envelope";
  const facts = recordFacts(readRegular(recordPath(feature)));
  doc.decision = facts.decision;
  doc.mode = facts.mode;
  doc.blocked = facts.blocked;
  const blockedStop = facts.decision === "INCONCLUSIVE" && facts.hasBlocked;

  trace.phase = "decision-check";
  if (blockedStop) {
    doc.decision_check = "N/A";
    log("── check-loop-decision.mjs not run: a blocked stop never consulted check-loop.mjs\n");
  } else {
    const dc = run(steps.decisionCheck);
    echo(log, steps.decisionCheck, dc);
    doc.decision_check = dc.status === 0 ? "GREEN" : "RED";
  }
  doc.excluded_gates = excludedGates(feature, facts.mode);

  trace.phase = "fix-run";
  const fix = isFixRun(feature);

  trace.phase = "ledger";
  doc.run_stop = runStop({ steps, run, log });
  // 7.35.0 (CORE-655): a fix run is a quick run that still renders RUN-REPORT.md, the report that names the incident.
  Object.assign(doc, runLedgerTail({ steps, quick: facts.mode === "quick" && !fix, run, log }));
  doc.freshness = "not-run";

  let gitReached = false;
  const owed = (reason) => {
    doc.outcome = `not committed: ${reason}`;
    doc.exit = EXIT.OWED;
    return finish();
  };
  const finish = () => {
    trace.phase = "finish";
    if (gitReached) writePhase(feature, "finished", log);
    printFreshness(feature, log);
    doc.checkout = checkoutNow(git);
    if (doc.exit === EXIT.COMMITTED || doc.exit === EXIT.NOT_COMMITTED) {
      trace.phase = "release";
      const c1 = run(steps.clear);
      echo(log, steps.clear, c1);
      const c2 = run(steps.closeGuard);
      echo(log, steps.closeGuard, c2);
      doc.released = c1.status === 0 && c2.status === 0;
    }
    return doc;
  };

  trace.phase = "green-gate";
  if (facts.decision === null) return owed("decision unverifiable");
  const greenToken = facts.decision === GREEN_TOKENS.full || facts.decision === GREEN_TOKENS.quick;
  if (!greenToken || facts.hasBlocked) {
    doc.outcome = `not committed: ${facts.decision}`;
    if (specApproved(feature)) {
      log("── SPEC.md still reads Approved on a stop that is not green: Step 6a did not run — Step 6d's revert is owed\n");
      doc.exit = EXIT.OWED;
    } else {
      doc.exit = EXIT.NOT_COMMITTED;
    }
    return finish();
  }
  const agrees = facts.mode !== null && GREEN_TOKENS[facts.mode] === facts.decision;
  if (doc.decision_check !== "GREEN" || !agrees || facts.iterations === null) return owed("decision unverifiable");

  trace.phase = "known-risk";
  const kr = knownRisk(feature);
  if (!kr.ok) {
    log(`── KNOWN RISK not verifiable: ${kr.why} — nothing is committed\n`);
    return owed("decision unverifiable");
  }
  doc.known_risk = kr.ids;
  if (kr.ids !== null) log(`── known risk carried by the supervisor: ${kr.ids.join(", ")}\n`);

  trace.phase = "spec-amend";
  const sa = specAmend(feature);
  if (!sa.ok) {
    log(`── SPEC amend not verifiable: ${sa.why} — nothing is committed\n`);
    return owed("decision unverifiable");
  }
  if (sa.added !== null) log(`── SPEC amended once on the supervisor's decision: added ${sa.added.join(", ")}\n`);

  trace.phase = "fix-incident";
  const fi = fixIncident(feature, { decision: facts.decision, fix, run, steps, log });
  if (!fi.ok) {
    log(`── incident not verifiable: ${fi.why} — nothing is committed\n`);
    return owed("incident unverifiable");
  }
  doc.incident = fi.id;
  if (fi.id !== null) log(`── fix run: incident ${fi.id} checked against the witnessed task and the SPEC\n`);

  trace.phase = "commit-gate";
  const fr = run(steps.fresh);
  echo(log, steps.fresh, fr);
  doc.freshness = fr.status === 0 ? "FRESH" : "STALE";
  if (fr.status !== 0) return owed("evidence stale");

  trace.phase = "scope";
  const sc = run(steps.setScope);
  echo(log, steps.setScope, sc);
  if (sc.status !== 0) return owed("stage failed");
  const am = run(steps.amend);
  echo(log, steps.amend, am);

  trace.phase = "stage-list";
  const list = buildStageList(feature, { git, base });
  if (list.code !== 0) {
    log(`── staging list refused (builder code ${list.code}): ${list.detail}\n`);
    return owed("stage failed");
  }
  doc.left_dirty = list.leftDirty;
  if (list.leftDirty !== null) {
    const lines = list.leftDirty.paths.map((p) => `  ${JSON.stringify(p)}\n`).join("");
    log(
      `── left out of the commit (changed before the run, unchanged by it; pre-run snapshot ${list.leftDirty.status}): ` +
        `${list.leftDirty.paths.length} path(s)\n${lines}`
    );
  }
  if (list.paths.length === 0) {
    log("── staging list empty\n");
    return owed("nothing staged");
  }
  const wrote = writeStageList(feature, list.paths);
  if (wrote !== null) {
    log(`── staging list not written: ${wrote}\n`);
    return owed("stage failed");
  }
  log(`── staging list: ${list.paths.length} path(s) -> ${stageListPath(feature)}\n`);

  trace.phase = "branch";
  gitReached = true;
  writePhase(feature, "branch", log);
  const br = createBranch(feature, { git });
  echo(log, { id: "git switch -c" }, br.result);
  if (!br.ok) return owed("branch failed");
  doc.branch = br.branch;

  trace.phase = "add";
  writePhase(feature, "add", log);
  const add = git(addArgs(stageListPath(feature)), { literal: true });
  echo(log, { id: "git add" }, add);
  if (add.status !== 0) {
    writePhase(feature, "undo", log);
    undoBranch(feature, br.branch, { git, log });
    return owed("stage failed");
  }
  trace.phase = "commit";
  writePhase(feature, "commit", log);
  const cm = git(
    commitArgs(
      stageListPath(feature),
      feature,
      facts.decision,
      facts.iterations,
      doc.excluded_gates,
      isolationWitness(feature),
      kr.line,
      sa.line,
      fi.id
    ),
    { literal: true }
  );
  echo(log, { id: "git commit" }, cm);
  if (cm.status !== 0) {
    writePhase(feature, "undo", log);
    undoBranch(feature, br.branch, { git, log });
    return owed("commit failed");
  }
  trace.phase = "committed";
  writePhase(feature, "committed", log);
  const h = git(["rev-parse", "HEAD"]);
  const sha = h.stdout.trim();
  doc.commit = h.status === 0 && SHA_RE.test(sha) ? sha : null;
  doc.outcome = `committed ${br.branch}`;
  doc.exit = EXIT.COMMITTED;
  return finish();
}

// ── the kept document (7.28.0) ───────────────────────────────────────────────────────────────────────────────

/** Remove an earlier close's document, so a crash after the preflight leaves none. Only ENOENT is absence; any other
 *  unlink error propagates (a crash before anything is committed). A path that traverses a symlink is left in place and
 *  reported: loop-publish.mjs refuses such a document by its own containment walk. */
export function removeStaleDoc(feature, log = () => {}) {
  const root = process.cwd();
  const rel = closeoutDocPath(feature);
  const walk = containmentWalk(root, join(root, rel));
  if (!walk.ok) {
    log(`── closeout.json not removed: ${walk.reason}\n`);
    return false;
  }
  removeIfPresent(rel);
  return true;
}

/** Write `doc` to closeoutDocPath, byte-equal to its closing line: containment first, then a temporary sibling and a
 *  rename. true when written; a failure is logged and returns false — never thrown, never an exit change. */
export function recordDoc(feature, doc, log = () => {}) {
  const root = process.cwd();
  const rel = closeoutDocPath(feature);
  const walk = containmentWalk(root, join(root, rel));
  try {
    if (!walk.ok) throw new Error(walk.reason);
    atomicWrite(join("pharn", ".run", "pharn-loop", feature), rel, closingLine(doc));
    return true;
  } catch (e) {
    log(`── closeout.json not written: ${e && typeof e.message === "string" ? e.message : "write failed"}\n`);
    return false;
  }
}

/** The CLI's close: `closeLoop`, then `recordDoc` for every document returned past the preflight (no `refusal`). */
export function closeAndRecord(opts) {
  const doc = closeLoop(opts);
  if (doc.refusal === null) recordDoc(opts.feature, doc, opts.log);
  return doc;
}

// ── argv ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** `{ok: true, feature, base, afterRepair}` or `{ok: false, detail}`. */
export function parseArgs(argv) {
  const seen = new Set();
  const out = { feature: undefined, base: undefined, afterRepair: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (seen.has(a)) return { ok: false, detail: `${a} given twice` };
    if (a === "--feature" || a === "--base") {
      if (i + 1 >= argv.length) return { ok: false, detail: `${a} needs a value` };
      seen.add(a);
      out[a === "--feature" ? "feature" : "base"] = argv[++i];
    } else if (a === "--after-repair") {
      seen.add(a);
      out.afterRepair = true;
    } else {
      return { ok: false, detail: `unexpected argument ${JSON.stringify(a)}` };
    }
  }
  if (typeof out.feature !== "string" || !FEATURE_SLUG_RE.test(out.feature)) {
    return { ok: false, detail: `--feature must match ${FEATURE_SLUG_RE}` };
  }
  if (typeof out.base !== "string" || !SHA_RE.test(out.base)) return { ok: false, detail: `--base must match ${SHA_RE}` };
  return { ok: true, ...out };
}

function main(argv) {
  const log = (s) => process.stdout.write(s);
  const p = parseArgs(argv);
  if (!p.ok) {
    process.stderr.write(
      `loop-closeout: ${p.detail}\nusage: node pharn/floor/loop-closeout.mjs --feature <name> --base <40-hex> [--after-repair]\n`
    );
    const doc = emptyDoc(null);
    doc.exit = EXIT.UNUSABLE;
    doc.refusal = "usage";
    log(closingLine(doc));
    process.exitCode = EXIT.UNUSABLE;
    return;
  }
  const trace = { phase: "start" };
  try {
    const doc = closeAndRecord({ feature: p.feature, base: p.base, afterRepair: p.afterRepair, log, trace });
    log(closingLine(doc));
    process.exitCode = doc.exit;
  } catch (e) {
    process.stderr.write(
      `loop-closeout: crashed in phase ${trace.phase}: ${e && typeof e.message === "string" ? e.message : "unknown error"}\n`
    );
    process.exitCode = 1;
  }
}

if (import.meta.main) main(process.argv.slice(2));
