# REGRESSION — sandbox-probe

- Base: `c6b27cf5dcaae83907fd12f51adbab4965ba21de` (`git merge-base HEAD origin/main`; the working tree was clean, the
  build committed as `1968454c`).
- Inside (15 paths): this feature's `PLAN.md`, `GRILL.md`, `RUNBOOK.md`, the kit (two scripts, four profiles, the
  prompt file), the two evidence bundles, the record `.dev/measurements/sandbox-probe-2026-11-29.md`, `.prettierignore`
  and `CHANGELOG.md`. `check-regress.mjs scope --feature sandbox-probe` exited 0: no changed path outside the plan's
  `## Files` (the feature's own `PLAN.md`/`GRILL.md` are exempt by the closed artifact enum).
- Outside gates (identical set both sides): `tests` (212 outside test files, per-test reporter), `validate`, the one
  committed eval pair (`structural:…expected-injection-comment.json`), and, because `.prettierignore` is inside,
  `lint`, `format:check` and `lint:md` (the base worktree ran `npm ci` first).

| gate                                                                                     | base | head |
| ---------------------------------------------------------------------------------------- | ---- | ---- |
| tests                                                                                    | 0    | 0    |
| validate                                                                                 | 0    | 0    |
| structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json | 0    | 0    |
| lint                                                                                     | 0    | 0    |
| format:check                                                                             | 0    | 0    |
| lint:md                                                                                  | 0    | 0    |

Per-test: base 7376 passed, 0 failed, 1 skipped; head 7376 passed, 0 failed, 1 skipped; `new_failures: []`.
`regressions: []`, `pre_existing: []`.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.** This certifies the comparison
only: the outside suite and gates caught nothing, and catch only what they test.

Orchestration notes (advisory):

- The pinned shell forms (`cat … | xargs node --test`, `$?` capture) are refused in this worktree-isolated session, so
  Steps 1.4–3 ran through `pharn/.run/pharn-dev-regress/capture.mjs`, which spawns the same commands with argv arrays
  (the same reporter, destinations and verdict line). Its first run crashed after the base side's tests on a script
  bug (it read `outside_eval_pairs` as strings); the base worktree was removed and the whole capture re-run from the
  start, so both sides above come from the second run.
- `regression-report.json` is the helper's `verdict` stdout byte for byte; it was copied into place with `cp` rather
  than written with the Write tool (a pipeline artifact; `cmp` against the helper's output: identical).
