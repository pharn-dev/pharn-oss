# REGRESSION — fix-retry-diverged-wording

- base: `acf585aad5998050dfb5637ffacf26cc4dc9d161` (`git merge-base HEAD origin/main`; the working tree was clean; HEAD
  `b0506e74`, the committed build)
- inside (changed since base): `.dev/features/fix-retry-diverged-wording/GRILL.md`,
  `.dev/features/fix-retry-diverged-wording/PLAN.md`, `CHANGELOG.md`, `docs/pipeline.md`,
  `pharn/floor/fix-workflow.test.mjs`
- declared (`## Files`): `docs/pipeline.md`, `pharn/floor/fix-workflow.test.mjs`, `CHANGELOG.md`
- `scope`: exit 0, `escaped: []`; the feature's own `PLAN.md` / `GRILL.md` are in `escape_exempt` (`--feature`)
- outside gates: `tests` (218 outside test files, per-test reporter), `validate`, and the one committed eval pair
  `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json`. Style gates skipped: no
  shared style config is inside.

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per test: base 7530 passed / 0 failed / 11 skipped; head 7533 passed / 0 failed / 8 skipped; `new_failures: []`.

- regressions: none
- pre_existing: none

`check-regress.mjs verdict` exit 0 → `"verdict": "no-regressions"` (`regression-report.json`, verbatim).

REGRESSIONS: none — no deterministically-detectable breakage outside the feature.

This catches what the suite catches, nothing more: a regression no deterministic check covers is invisible here.

The gates ran through a scratch node runner (`pharn/.run/pharn-dev-regress/run.mjs`, gitignored) executing this
stage's pinned steps (scope, a detached base worktree, the per-test reporter line, the verdict), because shell
variables and `xargs` are refused in this isolated worktree. Its first run crashed on reading an eval pair object
before any verdict was computed (no report written); the second run produced the verdict above.
