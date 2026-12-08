# REGRESSION — fix-retry-diverged-wording

## Round 2 (after the GATE-2 fix, HEAD `d220b068`) — the standing verdict

- base: `acf585aad5998050dfb5637ffacf26cc4dc9d161` (`git merge-base HEAD origin/main`; the working tree was clean)
- inside (changed since base): this feature's `GRILL.md`, `PLAN.md`, `REGRESSION.md`, `REVIEW.md`, `VERIFY.md`,
  `regression-report.json`, `verify-report.json`, plus `CHANGELOG.md`, `docs/pipeline.md`,
  `pharn/floor/fix-workflow.test.mjs`
- declared (`## Files`): `docs/pipeline.md`, `pharn/floor/fix-workflow.test.mjs`, `CHANGELOG.md`
- `scope`: exit 0, `escaped: []`; the feature's own stage artifacts are in `escape_exempt` (`--feature`)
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

## Round 1 (HEAD `b0506e74`, the committed build)

Same base and gate set; inside was `GRILL.md`, `PLAN.md` and the three declared files. All three gates 0 → 0, the same
per-test counts, `"verdict": "no-regressions"` (committed at `d220b068`).

## How the gates ran

Through a scratch node runner (`pharn/.run/pharn-dev-regress/run.mjs`, gitignored) executing this stage's pinned steps
(scope, a detached base worktree, the per-test reporter line, the verdict), because shell variables and `xargs` are
refused in this isolated worktree. Its first round-1 run crashed on reading an eval-pair object before any verdict was
computed (no report written); the second produced round 1's verdict.
