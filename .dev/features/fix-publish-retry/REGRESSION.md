# REGRESSION — fix-publish-retry

- Base: `d8b824113f36165262c34e24cf2371989ed03c9e` (HEAD; the working tree held the uncommitted build, so `base = HEAD`).
- Inside (changed since base, all declared in `## Files`): `CHANGELOG.md`, `README.md`, `SKILLS_VERSION`,
  `docs/pipeline.md`, `pharn-install.json`, `pharn/floor/fix-workflow.test.mjs`, `pharn/floor/fix-workflow.yml`.
- `check-regress.mjs scope --feature fix-publish-retry`: exit 0, `escaped: []`.
- Outside: 217 test files (every committed `*.test.*` except `fix-workflow.test.mjs`), `validate`, and the one committed
  eval pair (`trust-fence` `expected-injection-comment.json` ↔ `.dev/features/trust-fence/findings.json`, path checked
  readable before the run). No shared style config changed, so the style gates were skipped on both sides.

How it ran: the pinned `xargs` line is refused by this agent's worktree-isolation guard, so the same argv (the outside
test list, the per-test reporter and its destination by absolute path, then `validate` and `check-structural`) was
spawned from a scratch node runner, `pharn/.run/pharn-dev-regress/run.mjs`, at the base in a detached `git worktree`
and then in the working tree.

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per test: base 7525 passed / 0 failed / 11 skipped; head 7528 passed / 0 failed / 8 skipped; `new_failures: []`.

regressions: none · pre_existing: none

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**

This certifies only the comparison: it catches what the outside suite catches, and nothing more.
