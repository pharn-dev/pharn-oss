# SHIP — loop-fix-entry (CORE-534a, 7.29.0)

`/pharn-dev-ship` roll-up for the floor layer of `/pharn-loop --fix` (Linear CORE-534, split at GATE 1 into 534a and
534b). Run by a subagent of the CORE-492 batch orchestrator; the user delegated every owner decision to the
orchestrator.

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md` (first draft `71253ab6`, a full-scope plan with a split proposal).
2. **GATE 1 — a model decision by the orchestrator under the user's delegation, not a human approval:** split approved;
   534a = this floor layer at 7.29.0 against `main`; the instruction-like case is a floor test fixture; the task path
   goes through `pharn/.run/fix-task/path.txt`; names `fix-task-unavailable` and `incident unverifiable`; trusted-doc
   blocks split by what each describes. Plan trimmed to 534a (`add5c5d8`).
3. `/pharn-dev-grill` → `GRILL.md` (20 advisory concerns, 0 blocking-severity); the plan was revised within GATE 1's
   scope before build (`addd3917`, "Revision after grill").
4. `/pharn-dev-build` → `cc08eb51`; floor GREEN.
5. `/pharn-dev-regress` run 1 → `no-regressions`.
6. `/pharn-dev-review` (delegated read-only reviewer over the build) → 0 floor-gate, 6 advisory findings; 5 fixed in
   `06ec37f7`, 1 deferred (`REVIEW.md`, "Dispositions").
7. `/pharn-dev-regress` run 2 (after the fixes) → `no-regressions` (`regression-report.json`).
8. `/pharn-dev-verify` → `PASS` (`verify-report.json`; run 1 was abandoned after its `test` gate when the fixes changed
   the tree, `VERIFY.md` "History").
9. **GATE 2 — pre-approved by the orchestrator under the user's delegation (verify PASS, regress clean, no blocking
   review finding), a model decision, not a human approval.**

## Verdicts

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

Review: `.dev/features/loop-fix-entry/REVIEW.md` (advisory). Grill log: `.dev/features/loop-fix-entry/GRILL.md`
(advisory).

changelog-entry: exit 0

lesson: none — no candidate cleared L20's bar: the two P0 overclaims review caught are instances of L33 and L37, which
canon already names; nobody was available to ask at 2b.3 (the run is delegated), and no candidate was carried.

deferred: none

## Trusted docs

Block T5 (`pharn/LIMITS.md` §9, reworded to what 534a ships) goes to the orchestrator as the user-run
`patch-CORE-534-1.py`, handed over only after this verify PASS (L88). It refuses unless `verify-report.json` reads
`PASS`. T1–T4 and T6 describe the fix run and wait for 534b.

_chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate._
