# SHIP — guard-exec-wiring (CORE-625)

Gated `/pharn-dev-ship` run, ended at GATE 2. Branch `przemek/core-625-guard-exec-wiring`, worktree
`~/Projects/pharn-oss-worktrees/guard-exec-wiring`, base `origin/main` `b89bb3b2` (7.32.2). It releases as 7.33.0.

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md`. GATE 1 approved as written: the patch script run by the maintainer, its commit
   allowed, the live `claude -p` probe declined.
2. The human-only patch (`.claude/settings.json`, `pharn/LIMITS.md` §7), proven on a scratch copy, run by the
   maintainer, `cmp`-identical to the proven post-images, committed alone as `3532024a` before build Step 0 (L68,
   L88).
3. `/pharn-dev-grill` → `GRILL.md`: lessons declaration GREEN, 6 advisory concerns (3 important, 3 minor).
4. `/pharn-dev-build`: scope set from the plan (7 paths), epoch anchored after `3532024a`, floor GREEN. One fix was
   folded in before verify with the maintainer's approval mid-run: the wiring tests now require each guard's deny
   message, not just exit 2. The floor was re-run, still GREEN.
5. `/pharn-dev-regress` → `REGRESSION.md`, `regression-report.json`. Base `3532024a` (the command's default), not
   the plan's `b89bb3b2`; the reason is in `REGRESSION.md`.
6. `/pharn-dev-verify` → `VERIFY.md`, `verify-report.json`: 7/7 gates exit 0, reconcile CLEAN.
7. `/pharn-dev-review` → `REVIEW.md`: GREEN, 0 floor-gate findings, 4 advisory (1 fixed before verify, 3 minor
   open).
8. Step 2b → `/pharn-dev-memory-promote`: L89 accepted and written, the lessons index regenerated. Step 2c: the
   CHANGELOG entry check.

## Verdicts

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: promoted L89

deferred: none

## Pointers

- Review findings: `.dev/features/guard-exec-wiring/REVIEW.md` (advisory). Grill log:
  `.dev/features/guard-exec-wiring/GRILL.md` (advisory).
- Measurements (Claude Code versions, bare `node`, `pharn status` at pharn-cli 0.23.0, the special-path probe):
  `.dev/features/guard-exec-wiring/NOTES.md`.

## Ordering note

L89 and `docs/lessons-index.md` were written after verify's stamp, under the promote scope, which was amended onto
the open epoch. The verify verdict above covers the tree before that promotion. The canon edit was not re-verified
by this run.

Chain ran; the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
