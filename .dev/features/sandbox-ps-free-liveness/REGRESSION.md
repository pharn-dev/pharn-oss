# REGRESSION — sandbox-ps-free-liveness (Linear CORE-615)

This is the fix round's run (round 2, after the GATE 2 fix round). Round 1 is under "History".

- base: `66c487cfa8a0ed0906afbc758c9036749aea2201` (working-tree build, so base = HEAD: the plan + grill commit)
- inside (11): the plan's eight `## Files` paths plus this feature's own `REGRESSION.md`, `REVIEW.md` and
  `regression-report.json` (`escape_exempt`); `escaped: []` (`check-regress.mjs scope` exit 0)
- outside: the 211 other tracked test files, `validate`, one structural eval pair (trust-fence); no style gate (no
  shared style config touched)

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests` (211 outside files, per-test reporter)                                             | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per test: base 7,325 passed, 0 failed, 1 skipped; head 7,325 passed, 0 failed, 1 skipped; `new_failures: []`,
`still_failing: 0`. `regressions: []`, `pre_existing: []`.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.** This certifies the base/head
comparison of the outside gates only: it catches what those gates catch, nothing more.

## How it ran

The pinned `xargs` / `$TMP` lines are refused by this isolated worktree's shell, so Steps 1.4 and 2 ran as two node
runners under `pharn/.run/pharn-dev-regress/` (`scope.mjs`, `capture.mjs`) that perform the same calls: the
`check-regress.mjs scope` line with the same inputs, a `git worktree add --detach` of the base outside this checkout
(its `node_modules` linked from this tree), `node --test` over the outside list through the per-test reporter by
absolute path with the destination in this tree, `validate.mjs .` and `check-structural.mjs` over the one eval pair
(both paths checked readable first), then the same at HEAD. Base took 1,302 s and head 1,643 s at load 100–245.

## History

- Round 1 (the build, before the fix round): the same gate set, base and head all exit 0; per test base 7,317
  passed / 0 failed / 9 skipped, head 7,318 / 0 / 8; `no-regressions`. Its records are kept under
  `pharn/.run/pharn-dev-regress/round1/`. In round 1 this worktree had no `node_modules` of its own, so the base
  checkout's link dangled and both sides resolved packages from the main checkout; round 2 ran after `npm ci` here.
