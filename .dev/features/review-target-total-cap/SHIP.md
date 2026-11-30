# SHIP — review-target-total-cap (CORE-596)

`/pharn-dev-ship` run by a batch subagent (epic CORE-584). The user delegated both human gates to the batch
orchestrator ("you make all decisions, do not ask me"). Both gates below are **model decisions made under that
delegation**, not human approvals.

## Stages, in order

1. `/pharn-dev-plan` wrote `PLAN.md` (spec hash `8566b443…a9167`; `check-plan-lessons` GREEN; `set-writes-scope --check
--from-plan` exit 0).
2. **GATE 1:** the orchestrator approved D1 (refuse over the cap; `--allow-large-target`; record `total_size_override`
   only when it let an over-cap target through), D3 (1 MiB, strictly greater), D2, D4–D6, and the deferred
   `review-override-render` follow-up. The orchestrator then removed the version number from the LIMITS patch text
   ("rule (7.31.0):" became "rule:"). The user ran the patch script before build Step 0. The applied
   `pharn/LIMITS.md` sha256 `70a66596…860182` was checked and committed on its own with the regenerated
   `pharn-install.json` (`abfed615`), as L68 sets out.
3. `/pharn-dev-grill` wrote `GRILL.md`: lessons GREEN, 3 advisory concerns (1 important, 2 minor). All three were
   addressed in the build.
4. `/pharn-dev-build`: Step 0 set the scope from `## Files` (9 paths) and anchored the epoch. The build wrote the 9
   declared files, and `validate.mjs` is GREEN. Commit `ff0166e3`.
5. `/pharn-dev-regress` wrote `REGRESSION.md` and `regression-report.json`:
   - It ran with `--base e825fb8a`, the commit the build anchored on.
   - A first attempt stalled about 8 h at load 98–152; it was killed with no verdict and re-run.
   - Verdict: `no-regressions`. One load-timing failure in base only (`entry-gates.test.mjs`) passed at head;
     `new_failures: []`.
6. `/pharn-dev-verify` wrote `VERIFY.md` and `verify-report.json`: `PASS` on all seven gates. `reconcile` is `CLEAN`
   with `escapes: []`; the human LIMITS edit was committed before the anchor.
7. `/pharn-dev-review` wrote `REVIEW.md`: GREEN, 0 floor-gate findings, 3 advisory (minor).
8. **GATE 2 (delegated):** the floor verdicts are green, so the decision is to proceed to the pull request. Before
   pushing, `origin/main` is merged (it moved to 7.29.1 with #514; 7.31.0 is not taken, so it stays). The merge is
   recorded below.

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

## Artifacts

- Review: `.dev/features/review-target-total-cap/REVIEW.md` (findings are cited there, not restated).
- Grill: `.dev/features/review-target-total-cap/GRILL.md`.
- The LIMITS patch record: `.dev/features/review-target-total-cap/proposed/`.

changelog-entry: exit 0

lesson: none — the only surprise, regress stalling under host load, is environmental and already in the repository's
working notes; it is not a mechanism failure that clears L20's bar.

deferred: `review-override-render` — `REVIEW.md` does not show `total_size_override` (REVIEW.md, third advisory
finding).

## After GATE 2

The regress and verify verdicts above are for the tree at `521d1585`, before `origin/main` was merged. The merge
brings in other pull requests' files, and CI runs every gate on the merged tree.

- **Two merges of `origin/main`.** The first brought in 7.29.1 (#514), #513 and #515. The second brought in 7.30.0
  (#516, CORE-595). In each, `CHANGELOG.md` keeps main's sections byte for byte with `[7.31.0]` placed above them.
  - The first merge moved #515's `[Unreleased]` entry into `[7.31.0]`.
  - The second took it back out: main's 7.30.0 already carries that entry.
- **The merged `pharn/LIMITS.md`.** It holds main's §3e/§3f/§3g edits plus this PR's §3a hunk, unchanged; the diff
  against main is that hunk alone. `pharn-install.json` was regenerated after each merge.
- **One post-gate test.** The PR's first CI run read pharn-ci diff coverage at 98.29%: the CLI usage line
  (`render-review-assignments.mjs` lines 632–633) was never executed. One test was added to
  `pharn/floor/render-review-assignments.test.mjs`, a declared `## Files` path, written under the plan's own scope.
  It covers no-`<name>` and a flag in the `<name>` position. No product byte changed after verify.

Chain ran; the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
