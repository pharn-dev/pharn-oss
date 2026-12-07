# REGRESSION — copilot-hook-probe

- **Base:** `51e7efe21d83595aeaeb223ed43865f1fed6d509` — `HEAD`. `git status --porcelain` was not empty (a working-tree
  build: nothing of the increment is committed yet), so the base is `HEAD`, which is `origin/main` as fetched when the
  branch was cut.
- **Inside** (`git diff --name-only <base>` plus the untracked files): 31 paths. They are the 29 `## Files` paths and
  this feature's own `PLAN.md` and `GRILL.md`. `check-regress.mjs scope --feature copilot-hook-probe` exited 0 with
  `escaped: []` and `escape_exempt: [GRILL.md, PLAN.md]`.
- **Outside gates:**
  - 215 test files (every tracked `*.test.mjs` / `*.test.cjs`), run through
    `.dev/floor/node-test-results-reporter.mjs` on each side;
  - `validate`;
  - the one committed eval pair (`structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json`
    ↔ `.dev/features/trust-fence/findings.json`), both files confirmed readable before the run;
  - `lint`, `format:check` and `lint:md`, because the increment changes a shared style config (`.prettierignore`). The
    base checkout got its dev dependencies from `npm ci` first.

  The base side ran in a detached worktree at the base, in a temporary folder outside the repository. The head side ran
  in this worktree.

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---: | ---: |
| `tests`                                                                                    |    0 |    0 |
| `validate`                                                                                 |    0 |    0 |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` |    0 |    0 |
| `lint`                                                                                     |    0 |    0 |
| `format:check`                                                                             |    0 |    0 |
| `lint:md`                                                                                  |    0 |    0 |

- **Per-test results:**
  - base: 7,477 passed, 0 failed, 1 skipped;
  - head: 7,477 passed, 0 failed, 1 skipped;
  - `new_failures: []`.
- **Regressions:** none. **Pre-existing:** none.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.** That is
`check-regress.mjs verdict`, exit 0, `"verdict": "no-regressions"` (`regression-report.json`, the helper's output byte
for byte, compared with `cmp`). It catches what this suite catches and nothing more. The increment's own test
(`kit/evidence.test.mjs`) is untracked and inside the feature, so this stage does not run it; `/pharn-dev-verify`'s
`npm test` does.

## The base side was run twice, and both results are recorded

The first base run happened while other sessions on this machine held the load average between 40 and 60. Its `tests`
gate took 1,761 s and exited 1: 7,476 passed, 1 failed, 1 skipped. The one failure:

```text
pharn/floor/stage-direct.test.mjs
C4(a) — the runner's group killed BEFORE the first checkpoint: the waiting call defers (exit 5), the resume line takes over and RE-RUNS the fresh argv; C5: one marker pair
```

The other five base gates exited 0 in that run. The base is `main` as merged, so a red there was a signal to look at
the harness before recording a number. That test, run alone at the same base checkout once the load had fallen to
about 11, passed. The whole base side was then run again at a load of about 7: `tests` exit 0 in 765 s, the map above.
The head side ran once, after it, at a load of about 3: `tests` exit 0 in 665 s.

The verdict above compares the second base run with the head run. The same helper over the first base record and the
head run was also computed, to stdout only: `no-regressions`, exit 0, `tests` 1 → 0 listed under `pre_existing`,
`new_failures: []`. So the choice of base run does not change the verdict. The first
run's record is kept in `pharn/.run/pharn-dev-regress/` (`base-tests.run1.json`, `base-results.run1.json`), which is
scratch state and is not committed.

## Orchestration notes (advisory)

- **A deviation from the command's pinned line.** The two gate maps were written by one small Node runner passed
  inline to `node -e`, and the pinned `cat … | xargs node --test …` line was not tried. The reason: this session is
  isolated in its worktree and had refused two compound shell forms earlier in the run (a heredoc, and a compound
  command naming git), and the base side has to run in another folder. The runner starts each gate with an argv array
  (`node --test --test-reporter=<absolute reporter path> --test-reporter-destination=<side>-tests.json <the 215
files>`, then the other five gates), removes the side's per-test record first, and writes the `{gate: exit}` map
  from the statuses the processes returned. It ends without writing a map when a gate's process returns no status.
  No exit code was typed by hand. The runner is not a tested script; that it is equivalent to the pinned line is this
  note's claim.
- `regression-report.json` holds no free text from the increment. This file gates nothing.
