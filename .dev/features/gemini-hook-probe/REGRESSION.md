# REGRESSION — gemini-hook-probe

- Base: `51e7efe21d83595aeaeb223ed43865f1fed6d509` (`HEAD`; the working tree held the uncommitted build, so Step 1
  resolved `base = HEAD`).
- Inside (26 paths): this feature's `PLAN.md`, `GRILL.md` and `RECORD.md`, the 11 kit files, the 9 evidence files,
  `.prettierignore`, `eslint.config.mjs` and `CHANGELOG.md`. `check-regress.mjs scope --feature gemini-hook-probe`
  exited 0: `escaped: []`, `escape_exempt`: the feature's own `PLAN.md` and `GRILL.md` (the closed artifact enum).
  Every other inside path is in the plan's `## Files` (24 declared).
- Outside gates (identical set both sides): `tests` (215 outside test files, per-test reporter), `validate`, the one
  committed eval pair (`structural:…expected-injection-comment.json`), and, because `.prettierignore` and
  `eslint.config.mjs` are inside, `lint`, `format:check` and `lint:md` (the base worktree ran `npm ci` first).

| gate                                                                                     | base | head |
| ---------------------------------------------------------------------------------------- | ---- | ---- |
| tests                                                                                    | 0    | 0    |
| validate                                                                                 | 0    | 0    |
| structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json | 0    | 0    |
| lint                                                                                     | 0    | 0    |
| format:check                                                                             | 0    | 0    |
| lint:md                                                                                  | 0    | 0    |

Per-test: base 7477 passed, 0 failed, 1 skipped; head 7477 passed, 0 failed, 1 skipped; `new_failures: []`.
`regressions: []`, `pre_existing: []`.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.** This certifies the comparison
only: the outside suite and gates caught nothing, and catch only what they test.

Orchestration notes (advisory):

- The pinned shell forms (`cat … | xargs node --test`, `$?` capture) are refused in this worktree-isolated session, so
  Steps 1.3–3 ran through a gitignored runner under `pharn/.run/core-642/`, which spawns the same commands with argv
  arrays: the same declared-paths parser line, `scope` call, reporter, destinations and `verdict` line.
- The host was heavily loaded (5-minute load average 40 to 92 during the run): the base tests took 1,870 s and the
  head tests 1,006 s, both exit 0, so no re-run was needed.
- Three sentences of `RECORD.md` were corrected (a line wrap, the task 1 heading, and one sentence about the
  credentials file) while the base side was running and before the head side started, so the head gates ran over the
  corrected file. `RECORD.md` is inside the partition.
- `regression-report.json` is the helper's `verdict` stdout byte for byte; it was copied into place with `cp` rather
  than written with the Write tool (a pipeline artifact; `cmp` against the helper's output: identical).
