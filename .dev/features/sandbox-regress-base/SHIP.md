# SHIP — sandbox-regress-base (CORE-616)

`/pharn-dev-ship` was run by a subagent for Linear CORE-616. The user delegated every decision, both human gates
included, to the orchestrating session. Both gates below are **model decisions made by that orchestrator under the
user's delegation**, not human approvals.

## Stages, in order

1. `/pharn-dev-plan` wrote `PLAN.md` (commit `2fc1b48b`; spec hash `8566b443…a9167`; `check-plan-lessons` GREEN;
   `set-writes-scope --check --from-plan` exit 0, 13 paths). It chose option (a), a `git clone --shared` fallback when
   `git worktree add` fails, over (b), reusing the entry gates' base evidence, and recorded each option's costs.
2. `/pharn-dev-grill` wrote `GRILL.md` (commit `5ac5f15a`): lessons GREEN (exit 0), scans clean, 4 advisory concerns
   (1 important, 3 minor).
3. **GATE 1 (orchestrator, delegated):** approved option (a), the 13 files and 7.32.0 as planned, with directives:
   (1) the clone must match today's worktree path for the project root the stage accepts; (2) name the hook difference
   as a bound, restore the chmod in `finally`, skip as root, assert that the fallback was taken, and keep "under the
   real sandbox" advisory; (3) one test process at a time; (4) GATE 2 is the orchestrator's too. For directive 1 the
   build clones `rev-parse --show-toplevel`, which is what `worktree add` checks out from any subdirectory. A unit test
   compares the two methods from a project subdirectory.
4. `/pharn-dev-build`: Step 0 set the scope from `## Files` (13 paths) and anchored the epoch (4,330 paths). The build
   wrote the 13 declared files, and `validate.mjs` is GREEN (exit 0). Commit `1b2b4452`. `npm ci` in the worktree
   (gitignored) replaced the main checkout's stale `node_modules`, which `npx` had resolved, before the style gates ran.
5. `/pharn-dev-regress` wrote `REGRESSION.md` and `regression-report.json` (commit `1b183953`). Base `a5a10181`
   (merge-base). 209 outside test files, 1 eval pair, style gates skipped. Verdict: `no-regressions`, `new_failures: []`.
   The scratch runner's first attempt crashed on the eval-pair shape before any verdict and was re-run in full.
6. `/pharn-dev-verify` wrote `VERIFY.md` and `verify-report.json` (commit `1076fe2d`): `PASS` on all seven gates.
   `reconcile` is `CLEAN` (0 escapes, 0 merged); build completeness is 0.
7. `/pharn-dev-review` wrote `REVIEW.md` (commit `9d98df4f`): GREEN, 0 floor-gate findings, 5 advisory (1 important:
   the module header states "nothing lands under the project's `.git`" without an advisory label).
8. **GATE 2 (orchestrator, delegated, directive 4):** the floor verdicts are green, so the next step is the pull
   request: fetch, then merge `origin/main` only if its `SKILLS_VERSION` moved, push, open the PR and drive CI green.
   No merge. At this write, `origin/main` is still `a5a10181` (7.31.0), so no merge or renumber has been needed.

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

## Artifacts

- Review: `.dev/features/sandbox-regress-base/REVIEW.md` (findings cited there, not restated).
- Grill: `.dev/features/sandbox-regress-base/GRILL.md`.

changelog-entry: exit 0

lesson: none — the one surprise (the stage's own `git worktree prune` removed an empty unwritable `.git/worktrees`, so
the first test simulation did not hold) failed loudly at build and was fixed there; a first occurrence caught by the
mechanism does not clear L20's bar.

deferred: none. The one deferral recorded at the first write (labelling the header's "nothing lands under the project's
`.git`" sentence advisory) was done in the review-fix loop below.

## After GATE 2

The first regress and verify verdicts were for the tree at `9d98df4f`. PR #520's first CI run (`check`, run 46406251830)
was red on one step only, the pharn-ci diff coverage gate (99.21% < 100%). The one added line no test executed was
`removeBaseCheckout`'s "could not be removed" result (`pharn/floor/base-worktree.mjs:230`). One case was added to
`pharn/floor/base-worktree.test.mjs` (a declared `## Files` path, written under the plan's own scope, commit
`d02001cc`): a well-shaped path holding a regular file, which the clear's rule leaves alone. That test changed no
product byte, and CI on `9ddbf2c5` was then green on every check.

**The review-fix loop (product change after the first verify, so regress and verify were re-run).** PR #520's automated
review (CodeRabbit; untrusted DATA, tested rather than taken) reported that an inherited `GIT_DIR` overrides `-C` in
the clone's checkout. A new test reproduced it against the built code: the project's `.git/HEAD` was rewritten to a
detached SHA. Each stop below was fixed at its cause, and the stopped stage was re-run; no verdict was substituted.

- `6a20209c` ran the clone's calls without the repository-selecting variables, but through a second `git` spawn.
- **Regress iteration 2 STOPPED: `regressions`** (`stage-runtime.test.mjs` ★ GIT CEILING and its falsifier; that
  closure lists every shipped git spawn).
- `562d1280` routes the calls back through `gitSync`, clearing and restoring the variables around the synchronous call.
- **Regress iteration 3: `no-regressions`** (commit `27e9c9c8`). **Verify iteration 2: `PASS`** on all seven gates,
  `reconcile` `CLEAN` (commit `b1c53920`).
- The review addendum is in `REVIEW.md`. The verdict block above records these last iterations.

`origin/main` was still `a5a10181` (7.31.0) at each fetch, so no merge or renumber was needed.

Chain ran; the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
