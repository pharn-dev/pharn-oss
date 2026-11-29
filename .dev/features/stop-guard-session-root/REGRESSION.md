# REGRESSION — stop-guard-session-root

- Base: `4f85714d9107cb5ef3cb09ce75da7d3da8b4c385` (HEAD; the working tree held the build's uncommitted files, so
  base = HEAD by Step 1's rule). It already carries the maintainer's patch, so this compares the BUILD's files.
- Inside (the changed scope): `.claude/hooks/enforce-writes-scope.test.cjs`, `.claude/hooks/require-loop-record.test.cjs`, `.dev/guides/floor-orchestration.md`, `CHANGELOG.md`, `README.md`, `SKILLS_VERSION`, `pharn-install.json`, `.dev/features/stop-guard-session-root/GRILL.md`, `.dev/features/stop-guard-session-root/PLAN.md`.
- Scope check: no escape (`escaped: []`); this feature's `PLAN.md` and `GRILL.md` are exempt by `--feature`.
- Outside gates: 207 test files (per-test reporter), `validate`, and the trust-fence structural eval pair. Style gates
  skipped: no shared style config is inside.

| gate                                                                                     | base | head |
| ---------------------------------------------------------------------------------------- | ---- | ---- |
| tests                                                                                    | 1    | 0    |
| validate                                                                                 | 0    | 0    |
| structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json | 0    | 0    |

- `regressions`: none. `pre_existing`: `tests` — red at base only; per test, base 6,999 passed / 2 failed, head 7,009
  passed / 0 failed, `new_failures: []`.
- Why the base is red (investigated, not waved through): exactly two tests failed there, both manifest checks —

  ```text
  .dev/floor/check-install-manifest.test.mjs
  .dev/floor/install-manifest-core.test.mjs
  ```

  The base commit holds the patched hook and `LIMITS.md` but not yet the regenerated `pharn-install.json` (a build
  file); the build's regeneration turns both green at head, as in worktree-session-root's regress.

REGRESSIONS: none — no deterministically-detectable breakage outside the feature. This catches what the outside suite
catches, nothing more.
