# SHIP — spec-contract-writer (CORE-538, 7.36.0)

`/pharn-dev-ship`, gated mode, run by a delegated agent for the orchestrator. Epic CORE-493. Branch
`worktree-agent-a929b14db0a908a75`.

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md` (commit `b61a1c74`), then a halt at GATE 1.
2. **GATE 1: approved by the orchestrator under the owner's delegation, 2026-12-07. This was a model decision made
   under delegation, not a human approval.** It accepted the three D4 clarifications: a bootstrap lock keeps the
   approved part only, `--complete` writes the approved part when none exists, and the schema is draft-07 for ajv 6. It
   added two requirements: the ajv test may skip only when ajv cannot be resolved, and it must RUN in the main CI job
   (a skip there is a RED for this PR); and GATE 2 is delegated to this agent.
3. `/pharn-dev-grill` → `GRILL.md` (commit `eed6dea6`): 5 advisory concerns, 0 blocking. F1 was adopted into
   `## Files` (`pharn-plan.md`, `ac-tests.md`).
4. `/pharn-dev-build` → commit `ce4886c3`. The build anchored twice: see "Deviations".
5. `/pharn-dev-regress` → `REGRESSION.md`, `regression-report.json` (commit `f1d96d95`).
6. `/pharn-dev-verify` → `VERIFY.md`, `verify-report.json` (commit `36402191`).
7. `/pharn-dev-review` → `REVIEW.md` (commit `8b4a7c6c`).
8. `origin/main` moved during the run (`31dd30c1`, #535, dev-only, no bump), so it was merged in (`febbca23`). Its
   `[Unreleased]` CHANGELOG entry moved into `[7.36.0]`, as a bumping PR does. Nothing was renumbered: main is still
   7.35.0.
9. **GATE 2: delegated to this agent by the orchestrator. This is a model decision made under delegation, not a human
   approval.** The review has no blocking finding, so the decision is to push, open the PR to `main` and drive CI to
   green. The PR is **not merged** (D8).
10. **GATE-2 in-PR fix.** On PR #537, pharn-ci's diff coverage read 99.78% against 100 (line 191 of
    `spec-contract.mjs`). Build Step 0 was re-run (a third anchor), the line was covered (commit `5fc33d8b`), and
    `/pharn-dev-verify` was re-run on that tree: PASS (`VERIFY.md`, "Runs"). Regress was not re-run. The fix touches
    only `inside` paths (`spec-contract.mjs`, its test, `pharn-install.json`), so no outside gate can flip, and
    verify's whole-repo gates cover the rest.

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

Pointers: `REVIEW.md` (GREEN, 0 floor-gate findings, 4 advisory) and `GRILL.md` (advisory).

changelog-entry: exit 0

lesson: none — the one candidate (in `REVIEW.md`) is a first occurrence, below L20's bar, and in this delegated run
there is no human to answer the 2b.3 question.

deferred: the `frontmatter-core.test.mjs` `CONSUMERS` candidate in `REVIEW.md`, for a human to take to
`/pharn-dev-memory-promote` if it recurs

## Decisions cited (orchestrator decisions 2026-12-07, delegated)

D1: the tool-neutral schema draft, with the reader, fixture and drift check deferred to **CORE-473**. D2:
`approval.by` ∈ {model, unstated}. D3: the file and its canonical bytes. D4: the approved part, the completed part, the
optional scope, and the refusal. D5: stdlib floor validation plus the dev ajv and binding test. D6: 7.36.0, with
CORE-539 stacking on this branch. D7: the lock does not change. D8: no merge.

## Deviations

- **A second build anchor.** The first full `npm test` REDed on the 6.65.2 closure in
  `pharn/floor/frontmatter-core.test.mjs`, which requires `spec-contract.mjs` in `CONSUMERS`. That file was not in
  `## Files`. Before widening, the first epoch was reconciled (`CLEAN`, 0 escapes). The plan gained the one path,
  build Step 0 was re-run (setter, then `--anchor`), and the file was edited through the guarded Write surface.
  The first verify's `reconcile` judged the second epoch. The coverage fix (stage 10) opened a third, which the second
  verify's `reconcile` judged (`VERIFY.md`, "Runs").
- **`node_modules` installed in the worktree** (`npm ci`) between the two head runs of regress, because the style
  probes skip themselves without it (`REGRESSION.md`, "Run note").
- The ajv-in-CI check (GATE 1 requirement 1) is read from the PR's `ci.yml` log after push, and reported with the PR.

---

The chain ran, and the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise:
that is the human's call at the post-review gate.
