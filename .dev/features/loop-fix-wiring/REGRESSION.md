# REGRESSION — loop-fix-wiring

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**
(`check-regress.mjs verdict` exit 0, `"verdict": "no-regressions"`; machine report: `regression-report.json`.)

This is run 2. Run 1 over the same base found two new failures and FAILED the stage; build iteration 2 fixed them inside
`## Files` (below, and `BUILD.md`).

## Base

`a8cfb1d8e04aa6dc87170f39363b094622389ab4`, the GRILL commit. The working tree was dirty, so the command's default
base is `HEAD`. Checked out detached with `git worktree add` in the system temp directory and removed after each run.

## Partition

- **Inside (31):** all 30 declared `## Files` paths, plus `.dev/features/loop-fix-wiring/BUILD.md`. The trusted-doc
  patch has not been applied, so `pharn/THREAT-MODEL.md` and `pharn/LIMITS.md` are not inside.
- **`check-regress.mjs scope`:** exit 0, `escaped: []`; `escape_exempt`: `.dev/features/loop-fix-wiring/BUILD.md`.
- **Outside gates:** `tests` (208 outside test files, per-test reporter), `validate`, and the one committed eval pair
  `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` ↔
  `.dev/features/trust-fence/findings.json`. No shared style config is inside, so the style gates are skipped on both
  sides.

## Gates (run 2)

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

- `regressions`: none. `pre_existing`: none.
- Per test: base 6876 passed, 0 failed, 7 skipped; head 6882 passed, 0 failed, 1 skipped; `new_failures: []`.

## Run 1 (superseded)

`tests` 0 → 1, `verdict: regressions`. The two new failures, quoted as DATA:

```text
pharn/floor/frontmatter-core.test.mjs::✧ CLOSURE (6.65.2): every non-test floor module that tests the frontmatter fence is a listed consumer
pharn/floor/frontmatter-core.test.mjs::✧ CLOSURE (6.71.3): the frontmatterEntries callers ARE the envelope readers; every fieldEntries caller is classified
```

Cause: `render-run-report.mjs` read LOOP.md's `mode:` through `frontmatterEntries`, a reader those closures enumerate.
Fix: the report asks `loop-mode-core.mjs` `loopModeOf`, the one loop-mode reading, so no new frontmatter reader exists.

## How the gates ran (advisory orchestration)

The worktree-isolated session refuses the command's pinned `xargs` / `$VAR` forms, so Steps 1–3 ran from one runner,
`pharn/.run/pharn-dev-regress/capture.mjs`, which calls each pinned command as an argv array (`spawnSync`): the same
`plan-files-core.mjs` declared-list line, `check-regress.mjs scope`, `node --test` with the absolute per-test reporter
and destination on each side, `validate.mjs`, `check-structural.mjs`, and `check-regress.mjs verdict --per-test`. The
gate set was identical at base and head.

Catches what the suite catches, nothing more: a regression that no test, rule, eval or lint covers is invisible to this
comparison.
