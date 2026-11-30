# REGRESSION — sandbox-regress-base (CORE-616)

base: `a5a1018193b2b2642989ac230459da46b39a1641` (the merge-base with `origin/main`; the build is committed, so the
working tree was clean). The regress run was orchestrated by a scratch node runner
(`pharn/.run/probe616/regress.mjs`, gitignored) that runs the command's own steps with argv arrays: the pinned
declared-paths parser, `check-regress.mjs scope --feature sandbox-regress-base`, the per-test reporter at an absolute
path on both sides, `validate`, `check-structural` over the one outside eval pair, and `check-regress.mjs verdict
--per-test tests`. The pinned `xargs` form is refused in this isolated worktree.

## Partition

- inside (15): the plan's 13 `## Files` paths plus this feature's `PLAN.md` and `GRILL.md` (exempt by `--feature`);
  `escaped`: none.
- outside tests: 209 files; outside eval pairs: 1; style gates skipped (no shared style config in `inside`).

## Gates (base → head exit codes)

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests` (209 outside files, per-test)                                                      | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per test: base 7,226 passed / 0 failed / 8 skipped; head 7,233 passed / 0 failed / 1 skipped; `new_failures`: none.
Base side 632 s, head side 596 s. (The base checkout has no `node_modules`, so tests that need devDependencies skip
there; they run at head.)

regressions: none · pre_existing: none

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature** (`check-regress.mjs verdict` exit
0, `regression-report.json` `.verdict` = `no-regressions`). This certifies the comparison only: the stage catches what
the suite catches, nothing more.
