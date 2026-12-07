# SHIP — contract-scope-pin (CORE-539, 7.37.0)

`/pharn-dev-ship`, gated mode, run by a delegated agent for the orchestrator. Epic CORE-493. Branch
`przemek/core-539-contract-scope-pin`, stacked on CORE-538 (`worktree-agent-a929b14db0a908a75`, PR #537).

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md` (commit `b713ec96`), then a halt at GATE 1.
2. **GATE 1: approved by the orchestrator under the user's delegation, 2026-12-07. This was a model decision made
   under delegation, not a human approval.** D-539-1 to D-539-5 were accepted as written. D-539-3 stays strict, as the
   ticket asks: the `/pharn-plan` template sentence ships in the same change, and the refusal names the offending item
   so the plan agent can rewrite it. D-539-2: every test and command line that pinned the old bootstrap exit 3 is
   updated, and the CHANGELOG entry says the behavior changed. AC 5 (the SC03 fixture) is deferred to pharn-ci
   **CORE-476**.
3. `/pharn-dev-grill` → `GRILL.md` (commit `30411c99`): advisory only, 2 important and 3 minor.
4. `/pharn-dev-build` → commits `4d6cb4b0` (the floor) and `0c51b051` (commands, contracts, guide, version).
5. `/pharn-dev-regress` → `REGRESSION.md`, `regression-report.json` (commit `2f9a3eca`): `no-regressions`.
6. `/pharn-dev-verify`, pre-merge, over the build epoch: PASS, with `reconcile` CLEAN (not committed; see
   `VERIFY.md`).
7. **The merge of CORE-538's new head `b25b42b1`** (commit `be54306f`), at the orchestrator's request. It brings in
   origin/main #535 and 538's `specApproval` coverage fix. `pharn-install.json`, the one conflict, was regenerated
   (`npm run docs:generate`), and CHANGELOG `[7.37.0]` stays above `[7.36.0]`. Then build Step 0 ran again (setter,
   then `--anchor`), and `/pharn-dev-verify` ran again on the merged tree: PASS, 8 gates (`VERIFY.md`,
   `verify-report.json`).
8. `/pharn-dev-review` → `REVIEW.md`: GREEN, 0 floor-gate findings and 4 advisory.
9. **GATE 2: decided by the orchestrator model under the user's delegation. This was a model decision, not a human
   approval.** Verify is PASS and regress is clean, so the decision is to push, open the PR on
   `worktree-agent-a929b14db0a908a75` (538's PR #537 is open) and drive CI to green. The PR is **not merged** (D8).

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

Pointers: `REVIEW.md` (GREEN, 0 floor-gate findings, 4 advisory) and `GRILL.md` (advisory).

changelog-entry: exit 1

This exit is against `origin/main` (the pinned `npm run check:changelog-entry`). That RED is the stack itself. Relative
to main, 538's unmerged `[7.36.0]` is a version heading inserted below this PR's `[7.37.0]`, and #535's entries sit
under it. Against this PR's own base, the first parent CI compares
(`check-changelog-entry.mjs --merge-base origin/worktree-agent-a929b14db0a908a75 .`), the check is GREEN: 2 new
entries, `[7.37.0]` opened, no merged entry changed. Once #537 merges and this branch rebases onto main, the main
comparison reads like the 538 one.

lesson: none — no new recurring failure in this run (see `REVIEW.md`, "Lessons").

## Deferred

- **AC 5, "a clean loop run passes SC03 on a fixture"**, goes to pharn-ci **CORE-476**. The drift check of the glob
  rule against pharn-ci's `parseExcludePattern` goes there too.
- **The full contract `--check` is read by no PHARN gate** (`REVIEW.md` finding 1). The test-stage gate now stops
  `/pharn-build`, `/pharn-ship`, `/pharn-loop` (Step 4, S9) and `check-loop-fresh.mjs` (after every build, S13) on
  `contract-scope-changed` and `contract-unusable`. A contract RED outside the scope (SPEC pin, criteria, tests,
  pinned files) still stops nothing.
- **`contract-unusable` reads as S13, not S11, after a build** (`REVIEW.md` finding 2).

## Deviations

- **Build Step 2b.** The pinned `xargs`/`$VAR` format block was not run, because worktree isolation refuses that
  shell form. prettier, eslint and markdownlint ran on each scoped file by name instead, and the repo-wide
  `format:check`, `lint` and `lint:md` were clean, as verify gates both times.
- **Regress base `36402191`** (538's verified head, this branch's fork point), passed explicitly. A merge-base with
  origin/main would have put 538's files inside the comparison.
- **Regress test concurrency.** `--test-concurrency=4` was added to the pinned line on both sides, under a host load
  of about 118 from other projects. The base checkout symlinked this worktree's `node_modules`.
- **A second build anchor after the merge.** Before the merge, verify's `reconcile` over the build epoch was CLEAN.
  After it, a read-only preview listed five escapes, all bytes from 538's own commits on a sibling branch, which the
  `merged` rule (origin/main bytes) does not cover. Build Step 0 ran again so that the recorded verify judges the
  merged tree.
- Regress was not re-run after the merge. The merge changed `inside` paths only on this branch's side
  (`spec-contract.mjs`, its test and `pharn-install.json`, plus 538's and #535's own files), and the post-merge verify's
  whole-repo gates cover the rest.

## Decisions cited (orchestrator decisions 2026-12-07, delegated)

D-539-1 to D-539-5 as recorded in `PLAN.md`, the GATE-1 conditions above, and D8 (no merge).

---

The chain ran, and the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise:
that is the human's call at the post-review gate.
