# SHIP — copilot-hook-probe

The record of the spike CORE-630 (what PHARN's two write guards do under GitHub Copilot CLI 1.0.121), the kit that made
the runs and a scrubbed copy of the evidence, under `.dev/features/copilot-hook-probe/`. Build apparatus only:
nothing under the product surface changed and `SKILLS_VERSION` stays 7.35.0. It is "To deliver 3 of 9"
(`copilot-probe-record`) from the comments on CORE-630.

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md` (29 `## Files` paths). GATE 1: the maintainer answered "Approve as written".
2. `/pharn-dev-grill` → `GRILL.md`: `check-plan-lessons` exit 0; 8 advisory concerns (3 important, 5 minor). Six were
   acted on inside `## Files` during the build; the two about the stub check and the kept environment names are
   answered in `kit/README.md`.
3. `/pharn-dev-build` → anchored after the setter; 29 declared paths written; `validate` GREEN (exit 0).
4. `/pharn-dev-regress` → base `51e7efe2` (`HEAD`, a working-tree build); six outside gates 0 → 0;
   `no-regressions`. The base side ran twice: the first run, under a machine load of 40 to 60, had one red timing
   test; the second was green. Both are in `REGRESSION.md`, and the verdict is the same over either.
5. `/pharn-dev-verify` → one run through `run-gates.mjs`; seven gates exit 0; reconcile `CLEAN`; `PASS`.
6. `/pharn-dev-review` → `REVIEW.md`: 0 floor-gate findings, 9 advisory, all minor.

Run ended at GATE 2.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: none — no finding of this run names a failed mechanism that an existing lesson does not already cover: the
load-red baseline is what the per-test comparison and the "investigate a red baseline" instruction exist for, and the
grill's findings were plan defects caught at the grill, where they are meant to be caught.

deferred: two observations, neither promotable from this run because it holds no truthful source finding for them.

- `/pharn-dev-regress`'s pinned `xargs` line was replaced by an inline Node runner without being tried, on the
  strength of two other refusals in this isolated-worktree session. `.dev/features/orchestrator-context/REGRESSION.md`
  records the same replacement. To carry it, first measure whether the pinned line is refused in such a session; if
  it is, the remedy is a tested capture script, not a note.
- `pharn/floor/stage-direct.test.mjs` C4(a) failed once at the unchanged base under a load average near 57 and passed
  alone at a load near 11. One observation; no second one yet.

## For the GATE 2 decision

- Findings: `REVIEW.md` (advisory; nothing there gates). The first one, the CHANGELOG entry's "the scripts as run",
  is worth correcting before a merge, because a merged entry is frozen. Grill concerns: `GRILL.md`.
- What the gates do not hold is listed in `VERIFY.md` and in `kit/README.md` ("The test and its bounds"): the raw
  logs and the comment listing are outside the repository, and the committed kit was not run against Copilot CLI.
- `check:changelog-entry` is GREEN against the merge-base `51e7efe2`. `origin/main` moved during the run, to
  `2bff6c47` (one commit, #532, which adds an `[Unreleased]` CHANGELOG entry and touches no other file of this
  increment). The branch has to merge it before a pull request is mergeable; the verdicts above are over the tree
  before that merge.
- When this file was written nothing was committed or pushed and no pull request existed. The maintainer had already
  answered "Yes, commit it" to committing the record through this chain; merging is not covered by that answer.

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is the
human's call at the post-review gate.
