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

## GATE 2 and the fix iteration (2026-12-07)

The pull request was opened as pharn-dev/pharn-oss#535 after `main` (`2bff6c47`) was merged into the branch. At
GATE 2 the maintainer was told that CI's `check` job was red and was asked to choose between two ways of fixing it
and abandoning. The maintainer answered "merge it".

That answer could not be carried out on the tree as it stood, for two reasons the maintainer had not both seen:

- `main` had moved again (`555d4277`, #534), so the pull request conflicted and could not merge. This was found
  after the answer.
- `check` was red on the pharn-ci diff coverage gate: 35.09% against a threshold of 100%. The increment's test
  imports `kit/collect-evidence.mjs` and `kit/paths.mjs`, so the gate counted them: 102 of 376 and 51 of 60 lines
  covered.

**A model decision, not a human one:** the maintainer chose no fix route. The session chose to merge `main`, to
cover the uncounted lines with tests, and to merge the pull request only once CI is green. It did not merge over
the red check with the owner's bypass.

What the fix changed, all inside the plan's `## Files`:

- `kit/evidence.test.mjs`: 15 more tests (22 in all). They run the collector on a small runs folder built in a
  temp directory: the four files it writes, the same bytes on a second run, a withheld line, and each refusal its
  header names. Locally the two kit files read 376 of 376 and 60 of 60 lines covered.
- `kit/README.md`: what check 2 looks for, shape by shape, and the new check 6.
- `CHANGELOG.md`: this increment's own unmerged entry. "The scripts as run" became the real figures (seven
  changed, nine formatted only, one byte-identical), and the sweep sentence now names the four shapes and two
  things it does not look for. The second point answers the one review comment on the pull request (CodeRabbit).
  That closes finding 1 of `REVIEW.md`.

Stages of the fix iteration:

1. Merge of `main` at `555d4277` (commit `625a2cd4`); one conflict, in `CHANGELOG.md`, both sides kept.
2. Build Step 0 again after that commit (setter, then a new anchor), the three edits, `validate` GREEN.
3. `/pharn-dev-verify`, first run: `FAIL` on `test`. The increment's sweep caught a temp-root path the fix had
   written into `kit/README.md`. Reworded; second run from `init`: `PASS`, reconcile `CLEAN` (`VERIFY.md`).
4. `/pharn-dev-regress` and `/pharn-dev-review` were not run again. The regress verdict above is over the first
   build; the review's other eight findings stand as written.

The verdict block above still reads true: `verify-report.json` now holds the fix iteration's `PASS`.

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is the
human's call at the post-review gate.
