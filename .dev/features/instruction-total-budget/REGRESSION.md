# REGRESSION — instruction-total-budget (Linear CORE-595)

- Base: `adac716d3a33853583f724c533c1a1d1f2cecd4c` (the working tree was dirty → `base = HEAD`; HEAD holds the plan, the
  grill and the human-applied `pharn/LIMITS.md` commit `97c52828`). The base side ran in a detached `git worktree` under
  the session scratchpad, removed afterwards.
- Inside (15 paths): the plan's `## Files` that changed, all declared; `scope` reported no escape and no exemption.
- Outside: 209 test files, `validate`, and the one committed eval pair (trust-fence). Style gates skipped: no shared
  style config is inside.

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests` (209 outside files, per-test records)                                              | 1    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

- `regressions`: none. `pre_existing`: `tests`.
- Per test: base 7261 passed / 2 failed / 9 skipped; head 7271 passed / 0 failed / 1 skipped; `new_failures`: none.
- Why the base was red: the two base failures are the install-manifest equality tests
  (`.dev/floor/check-install-manifest.test.mjs`, "the real tree is GREEN, through the CLI as CI runs it";
  `.dev/floor/install-manifest-core.test.mjs`, "the work tree's pharn-install.json is the real tree's manifest"). The base
  commit carries the human-applied `pharn/LIMITS.md` without a regenerated `pharn-install.json` (the build regenerates
  it), so its manifest hash for that doc was stale. Both pass at head.

REGRESSIONS: none — no deterministically-detectable breakage outside the feature.

This catches exactly what the deterministic suite catches, nothing more; a broken behaviour no test, rule or eval covers
is invisible to it.
