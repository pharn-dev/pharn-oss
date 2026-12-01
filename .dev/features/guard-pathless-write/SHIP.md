# SHIP — guard-pathless-write (CORE-628)

Both write guards deny a `Write`/`Edit`/`MultiEdit`/`NotebookEdit` call, or a call with no tool name, that carries no
path they can read or an empty one; an unknown tool name stays allowed; `pharn/LIMITS.md` §7 states the bound with the
measured table. Release 7.33.1. Branch `przemek/core-628-a-write-tool-payload-with-no-path-the`, worktree
`~/Projects/pharn-oss-worktrees/guard-pathless-write`, based on `4b76ee2a` (7.33.0; #523 merged during planning).

## Stages, in order

1. `/pharn-dev-plan` — `PLAN.md`; GATE 1 approved as written (patch route: command pasted in chat; commit approved).
2. Human patch — the maintainer ran `apply.mjs`; the three files `cmp`-equal the proved post-images; committed alone as
   `e84872c6` before build Step 0 (L68, L88).
3. `/pharn-dev-grill` — `GRILL.md`; lessons declaration GREEN; 4 advisory concerns (1 important, 3 minor).
4. `/pharn-dev-build` — `guard-pathless-write.test.cjs`, `NOTES.md`, CHANGELOG, `SKILLS_VERSION`, badge, manifest;
   `validate` GREEN.
5. `/pharn-dev-regress` — base `e84872c6` (the patch commit, L89); `REGRESSION.md`, `regression-report.json`.
6. `/pharn-dev-verify` — all 7 gates exit 0, reconcile CLEAN; `VERIFY.md`, `verify-report.json`.
7. `/pharn-dev-review` — `REVIEW.md`; GREEN, 0 floor-gate findings, 4 advisory.

The run ended at GATE 2.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: none — the two surprises were absorbed by existing mechanisms (per-test regress classified the patch commit's
stale-manifest reds; the post-GATE-1 text drift is one instance with no recurrence on record, below L20's bar).

deferred: none

## Pointers

- Review findings: `.dev/features/guard-pathless-write/REVIEW.md` (advisory; not restated here).
- Grill concerns: `.dev/features/guard-pathless-write/GRILL.md` (advisory).
- Measurements and the patch's sha256s: `.dev/features/guard-pathless-write/NOTES.md`.

Chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
