# REGRESSION — fix-retry-ff-wording

- base: `e9ce973fd0bf3cdff4ecdd6483773c8392c4ee42` (`git merge-base HEAD origin/main`; the working tree was clean; HEAD
  `64d5b14a`, the committed build)
- inside (changed since base): `.dev/features/fix-retry-ff-wording/GRILL.md`, `.dev/features/fix-retry-ff-wording/PLAN.md`,
  `CHANGELOG.md`, `docs/pipeline.md`
- declared (`## Files`): `docs/pipeline.md`, `CHANGELOG.md`
- `scope`: exit 0, `escaped: []`; the feature's own `PLAN.md` / `GRILL.md` are in `escape_exempt` (`--feature`)
- outside gates: `tests` (every tracked test file, per-test reporter — no test is inside), `validate`, and the one
  committed eval pair `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json`. Style
  gates skipped: no shared style config is inside.

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per test: base 7557 passed / 0 failed / 11 skipped; head 7560 passed / 0 failed / 8 skipped; `new_failures: []`.

- regressions: none
- pre_existing: none

`check-regress.mjs verdict` exit 0 → `"verdict": "no-regressions"` (`regression-report.json`, verbatim).

REGRESSIONS: none — no deterministically-detectable breakage outside the feature.

This catches what the suite catches, nothing more: a regression no deterministic check covers is invisible here.

The gates ran through a scratch node runner (`pharn/.run/pharn-dev-regress/run.mjs`, gitignored) that executes this
stage's pinned steps (scope, a detached base worktree, the per-test reporter line, the verdict), because shell variables
and `xargs` are refused in this isolated worktree.
