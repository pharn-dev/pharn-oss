# SHIP — review-override-render (CORE-617)

`/pharn-dev-ship` was run by a subagent for the CORE-617 orchestrator. The user delegated both human gates to the
orchestrator, so both gates below are **model decisions made under that delegation**, not human approvals.

## Stages, in order

1. `/pharn-dev-plan` wrote `PLAN.md` (spec hash `8566b443…a9167`; lessons index GREEN; `check-plan-lessons` GREEN;
   `set-writes-scope --check --from-plan` exit 0) and committed it (`9509eb4c`).
2. **GATE 1 (delegated):** the orchestrator approved the plan with three answers.
   - D3: the malformed field gets the fixed line, which quotes nothing from it.
   - D4: export `totalSizeOverrideProblem()` from the checker, update the import-pin test, and state the transitive
     `node:child_process` load in the renderer header.
   - The bump is a patch.
     The answers were recorded in `PLAN.md` (`## GATE 1 resolutions`) before grill.
3. `/pharn-dev-grill` wrote `GRILL.md`: lessons GREEN (exit 0), 13 grillers, scans clean, 3 advisory minor concerns.
   All three were addressed in the build: the predicate's totality test, AC3's marker check over every key and value,
   and the load-graph pin.
4. `/pharn-dev-build`: Step 0 set the scope from `## Files` (9 paths) and anchored the epoch.
   - The byte-identity test was written first and run against the unmodified renderer. Both SHA-256 digests were
     pinned there, and only then was `render-review.mjs` edited.
   - `validate.mjs` GREEN. Four L60 mutants each turned their test red.
   - Commit `25f07cd3`.
5. `/pharn-dev-regress` wrote `REGRESSION.md` and `regression-report.json`.
   - It ran with `--base 9467c985`, the anchor commit.
   - A node runner stood in for the refused shell forms, with `--test-concurrency=3` (both advisory).
   - Verdict: `no-regressions`, 7,265 tests passed at base and at head.
6. `/pharn-dev-verify` wrote `VERIFY.md` and `verify-report.json`. Three runs, each from `init`:
   - Run 1: FAIL on `test` and `lint:md`. `lint:md` failed because a stale ancestor `node_modules` was used; fixed
     with `npm ci` in this worktree.
   - Run 2: FAIL on `test` alone. The failing test is `entry-gates.test.mjs` "CLI cache (AC3)", which uses a 1 s gate
     timeout and fails under a load average of 60–230.
   - Run 3: PASS on all seven gates, started once the load fell to about 5.
   - Every run is recorded verbatim in `VERIFY.md`.
7. `/pharn-dev-review` wrote `REVIEW.md`: GREEN, 0 floor-gate findings, 3 advisory minor findings.
8. **GATE 2 (delegated):** the floor verdicts are green, so the decision is to open the PR and drive CI green, without
   merging. Before pushing, `origin/main` was fetched. It had moved to 7.32.0 (#520, CORE-616), so it was merged and
   this PR was renumbered (below).

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

## Artifacts

- Review: `.dev/features/review-override-render/REVIEW.md` (findings are cited there, not restated).
- Grill: `.dev/features/review-override-render/GRILL.md`.

changelog-entry: exit 0

lesson: none — Step 2b's form cannot be asked from this delegated subagent run, so no candidate goes to promotion. The
one candidate is listed below for the human.

deferred: a worktree with no `node_modules` resolves the nearest ancestor's install for `npm run` style gates, which
gave a false `lint:md` RED (stale `markdownlint-cli2` 0.16.0 against the lockfile's 0.24.2). REVIEW.md, "Proposed
lesson candidate".

## After GATE 2

The regress and verify verdicts above are for the tree at `30fd6d65`, before `origin/main` was merged. CI runs every
gate on the merged tree.

- **The merge of `origin/main` (`ab8ea786`)** brought in 7.32.0 (#520, CORE-616). It touches none of this PR's
  product files. `CHANGELOG.md` keeps main's sections byte for byte: against origin/main the diff adds lines only, and
  this PR's entry sits in a new `## [7.32.1]` section above `[7.32.0]`.
- **Renumbered** 7.31.1 → 7.32.1: `SKILLS_VERSION`, the README badge and `pharn-install.json`, regenerated with
  `docs:generate`. `docs:check`, `check:changelog`, `check:badge` and `check:changelog-entry` are GREEN, and
  `validate.mjs` is GREEN on the merged tree.
- **One post-gate test edit.** The PR's first CI run (#522, `check`) failed pharn-ci's test-integrity block. Renaming
  the load-graph test (its title gained "check-review-assignments") read as a removed test with no replacement. The
  original title is restored, and the test body keeps the new import pin and the no-spawn assertion. The edit is in
  `pharn/floor/render-review.test.mjs`, a declared `## Files` path, made under the plan's own scope: 33/33 pass,
  prettier and eslint clean. No product byte changed after verify.

Chain ran; the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
