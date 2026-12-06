# SHIP — loop-fix-wiring (CORE-655)

`/pharn-loop --fix <task-file>` is wired:

- The new command part `pharn-loop-fix.md` runs `fix-task.mjs --intake` and `--witness` before any spec-stage step.
  It adds S19 (`blocked: fix-task-invalid`) and S20 (`blocked: no-red-reproduction`).
- The closeout re-checks the task, the witness and the SPEC's `incident:` line before a green commit. Any disagreement
  is `not committed: incident unverifiable`.
- A green fix commit ends with `Pharn-Incident: <id>` before the agent trailer.
- `RUN-REPORT.md` gains `## Incident`.
- Release 7.34.0. MIN_CLI is unchanged.

No live model run of `/pharn-loop --fix` happened (CORE-536 measures that). The CHANGELOG says so.

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md` (`a66c9a5e`), GATE 1. **GATE 1 was approved by the orchestrator: a model decision
   under the user's delegation, not a human approval.** It accepted all five recommendations:
   - S20 is decided by `check-red-run --verdict` exit 1;
   - a `--check-spec` failure after spec is S9;
   - a non-quick STOP_GREEN in a fix run is `incident unverifiable`;
   - `loop-publish.mjs` is unchanged;
   - the release is 7.34.0.

   It added one requirement: the model's only view of the task is the floor-rendered fenced block, and the fixture
   asserts the intake runs before any spec-stage step.

2. `/pharn-dev-grill` → `GRILL.md` (`a8cfb1d8`): 7 advisory concerns (2 important, 5 minor). The two important ones
   were acted on inside `## Files`: the "never Read" rule covers the witnessed copy and stays labelled advisory, and
   the fixture's reach is stated.
3. `/pharn-dev-build` → anchored at epoch 2026-12-06T10:01:39Z; the declared files were written; `validate` GREEN.
   One deviation is recorded in `BUILD.md`: fix-ness is decided by `isFixRun`, not by `--check-spec`'s exit code.
4. `/pharn-dev-regress` run 1 → two closure failures in `frontmatter-core.test.mjs`, caused by `render-run-report.mjs`
   importing `frontmatterEntries`.
5. `/pharn-dev-build` iteration 2 → `render-run-report.mjs` reads the mode through `loopModeOf` instead. The fix stays
   inside `## Files`.
6. `/pharn-dev-regress` run 2 → base `a8cfb1d8`; `no-regressions`.
7. `/pharn-dev-verify` run 1 → `test` red on a load flake outside the feature (`stage-direct.test.mjs` C4(a), 96/96
   when run alone).
8. `/pharn-dev-verify` run 2 → re-run from `init`; PASS on all 7 gates; reconcile CLEAN. These results were committed
   as `be5de838`.
9. Human patch: the maintainer ran `patch-CORE-655-1.py` after verify PASS (L68, L88). It changed:
   - `pharn/THREAT-MODEL.md`: §2 surface 12, a §3 row and §5 residual (7);
   - `pharn/LIMITS.md`: a §1d bullet and §12.

   Both sha256 values were re-checked against the script's expected after-hashes (`a09f806e…` and `390b4ab0…`).
   Committed alone as `173b594c`.

10. `npm run docs:generate` → `pharn-install.json` regenerated for the two docs' new bytes; committed as `725f94d8`.
11. `/pharn-dev-review` → `REVIEW.md`: `validate` GREEN, 0 floor-gate findings, 2 minor advisory findings (two stale
    comments in files outside `## Files`, deferred below).

12. GATE 2 (first, delegated) → PR #530 opened (`01c9ff0f`). Its first CI round:
    - the `check` job's `pharn-ci` diff coverage was 98.76% against 100%;
    - CodeRabbit left 7 findings.

    A local `npm run check` showed the expected reconcile RED on the two human-patched docs. The other gates were
    green.

13. `/pharn-dev-build` iteration 3 → re-anchored after `01c9ff0f` (epoch 2026-12-06T15:35:12Z), so the human-patched
    docs are in the baseline. It removed the unreachable `catch` and fixed the 7 CodeRabbit findings, all inside
    `## Files` (`BUILD.md`, iteration 3).
14. `/pharn-dev-regress` iteration 3, run 1 → base `01c9ff0f`; `regressions`: the two install-manifest tests, because
    the command edits left `pharn-install.json` stale. `npm run docs:generate` rewrote it (a declared path).
15. `/pharn-dev-regress` iteration 3, run 2 → `no-regressions` (head: 7451 passed, 0 failed).
16. `/pharn-dev-verify` iteration 3, run 1 → PASS; reconcile CLEAN.
17. Re-review found one wrong sentence in the fix (`pharn-test.md`, "names neither"). It was corrected inside
    `## Files` and the manifest regenerated.
18. `/pharn-dev-verify` iteration 3, run 2 → PASS on all 7 gates; reconcile CLEAN (8 reconciled, `escapes: []`).
    Regress was not re-run after the one-sentence correction. This run's `test` gate covers every outside test at
    the final tree.
19. `/pharn-dev-review` re-review → 0 floor-gate findings, no new advisory finding.

The verdict lines below are iteration 3's: regress run 2 and verify run 2, the runs the committed reports hold.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: none. Three things happened here:

- regress run 1's closure slip was fixed inside the increment;
- verify run 1's failure is a known load flake;
- iteration 3's stale manifest was caught by the existing install-manifest tests, as designed.

None is a new recurring failure mechanism (P7).

deferred:

- `pharn/floor/check-loop-record.mjs:36` still says "S1–S18".
- `pharn/floor/loop-mode-core.mjs:29` says `loopModeOf` has "two readers"; it now has three.
- No live model run of `/pharn-loop --fix` happened; CORE-536 measures that.

## For the GATE 2 decision

**GATE 2 was delegated to the delivery agent and decided as a model decision under that delegation, not a human
approval.** The rule was: verify PASS plus regress `no-regressions` means proceed to the PR. Both held, so the
decision was to open the PR, unmerged. After the in-PR fix round (steps 12–19) both hold again, so the decision is to
push the fix to the same PR, unmerged. A person decides the merge.

- Findings: `REVIEW.md` (advisory only; nothing there gates). Grill concerns: `GRILL.md`. Build decisions and
  follow-ups: `BUILD.md`.
- Per-PR gates are run against `origin/main` before each push (the PR's commit history records them).
- **Renumbered to 7.35.0.** CORE-537 (#529) merged first as 7.34.0 (`de4d365d`). This branch merged `origin/main`
  (no rebase, no force push). The CHANGELOG conflict was resolved by keeping #529's `[7.34.0]` section and putting
  this PR's entry above it as `[7.35.0]`. The changes:
  - `SKILLS_VERSION` and the README badge;
  - 52 of this PR's own `7.34.0` mentions, in command, floor, contract and guide headers and in test strings (a line
    was renumbered only when `origin/main` had no identical line, so #529's `7.34.0` mentions stay);
  - `npm run docs:generate` regenerated the manifest.

  Earlier records in this directory (PLAN, BUILD, REGRESSION, VERIFY, REVIEW) still say 7.34.0. They are history and
  are left as written.

  After the merge, `npm run check` failed one #529 test: `fix-workflow.test.mjs`'s green closeout fixture is pinned to
  `DOC_KEYS`, which this PR extended with `incident`.
  - The file was declared in PLAN.md's `## Files` and the build re-anchored.
  - The fixture gained `incident: ID`.
  - `checkDoc` needed no change (`BUILD.md`, iteration 4).
  - Verify was not re-run as a stage. The full `npm run check` over the merged tree is the evidence.

  Two CodeRabbit findings from the first review that iteration 3 had missed were also handled in iteration 4:
  - the fixture's order assertion now requires both steps to be present;
  - the fix part's item 6 now states the `incident unverifiable` rule as GATE 1 decided it. The closeout code was
    already right.

- **Iteration 5 (CodeRabbit's second review).** `fix-task.test.mjs` was declared in `## Files` and the build
  re-anchored first. Three findings, all valid (`BUILD.md`, iteration 5):
  - a fix run that stopped before its SPEC was permanently refused `witness-exists` on retry. `--witness` now binds
    the same task again (matching sha256, no feature directory), and another task is still refused;
  - a quick SPEC with no ledger no longer shows an older `regression-report.json` as the run's regress verdict;
  - the close part's green-fix-run claim names the class-and-file match.

  Evidence is the full `npm run check` over the final tree, plus the per-PR gates. Verify and regress were not
  re-run as stages for iterations 4–5.

- **Four version strings in the trusted docs still say 7.34.0 and need a human patch** to 7.35.0. All four came in
  with this PR's patch `173b594c`; main's copies hold no `7.34.0`:
  - `pharn/LIMITS.md:101`;
  - `pharn/LIMITS.md:966`;
  - `pharn/THREAT-MODEL.md:114`;
  - `pharn/THREAT-MODEL.md:253`.

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is the
human's call at the post-review gate.
