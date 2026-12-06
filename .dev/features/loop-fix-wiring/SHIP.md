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

Verify was not re-run after steps 9–10. Those commits changed only the two human-patched trusted docs and the
generated manifest. A re-run would show a reconcile RED limited to those two docs, which L68/L88 expect. CI runs
`npm run check` over the final tree.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: none. Regress run 1's closure slip was fixed inside the increment, and verify run 1's failure is a known load
flake. Neither is a new recurring failure mechanism (P7).

deferred:

- `pharn/floor/check-loop-record.mjs:36` still says "S1–S18".
- `pharn/floor/loop-mode-core.mjs:29` says `loopModeOf` has "two readers"; it now has three.
- No live model run of `/pharn-loop --fix` happened; CORE-536 measures that.

## For the GATE 2 decision

**GATE 2 was delegated to the delivery agent and decided as a model decision under that delegation, not a human
approval.** The rule was: verify PASS plus regress `no-regressions` means proceed to the PR. Both held, so the
decision is to open the PR, unmerged. A person decides the merge.

- Findings: `REVIEW.md` (advisory only; nothing there gates). Grill concerns: `GRILL.md`. Build decisions and
  follow-ups: `BUILD.md`.
- Per-PR gates against `origin/main` `d360d887` (unmoved during the run): `check:changelog-entry`,
  `check:surface-bump` and `check:instruction-growth` are GREEN. `check:ship-record` is RED until this file is
  committed, as expected.

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is the
human's call at the post-review gate.
