# REGRESSION — loop-publish (CORE-535)

- base: `f7687179da4a8be9b28ad12393b5060e3d3f3fad` (HEAD, the PLAN commit; the build is in the working tree)
- inside (14): the plan's `## Files` paths changed by the build, plus this feature's `GRILL.md` (exempt as the
  feature's own artifact, `escape_exempt`). No escape: every changed path is declared.
- outside: 207 test files, `validate`, and the `trust-fence` structural eval pair. Style gates skipped (no shared style
  config inside).

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests` (207 outside files, per-test records)                                              | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per test: base 6870 passed / 0 failed / 7 skipped; head 6871 passed / 0 failed / 6 skipped; `new_failures`: none.

`regressions`: none · `pre_existing`: none.

The head side ran after two in-scope edits the orchestrator asked for mid-stage (the CORE-533 decision note: the
no-report body line and `report` key in `loop-publish.mjs`, and the GitHub Actions wording in `docs/pipeline.md` /
`CHANGELOG.md`); none is an outside file, so the comparison stands.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.** This certifies the comparison
only: it catches what the outside suite catches, nothing more.
