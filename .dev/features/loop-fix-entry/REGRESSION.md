# REGRESSION — loop-fix-entry (CORE-534a)

- Base: `455f9d9b480bdbfdafc347bf7c19aaed7c65f372` (`git merge-base HEAD origin/main`; the working tree was clean, the
  build committed as `cc08eb51`).
- Inside: 34 changed or untracked paths (`regression-report.json` `.inside`), all inside the plan's declared `## Files`
  or this feature's own artifacts. `check-regress.mjs scope` exit 0, `escaped: []`.
- Outside gates: 203 outside test files, `validate`, and the one committed eval pair
  (`structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json`). No style gate ran: the
  inside set touches no shared style config (`eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`,
  `.markdownlint-cli2.jsonc`).

| gate                                                                                       | base → head |
| ------------------------------------------------------------------------------------------ | ----------- |
| `tests` (per-test: base 6538 passed / 0 failed / 7 skipped; head 6544 / 0 / 1)             | 0 → 0       |
| `validate`                                                                                 | 0 → 0       |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0 → 0       |

- `regressions`: none. `pre_existing`: none. `per_test.new_failures`: none.
- Environment note: the base checkout (a detached worktree under the session scratchpad) has no `node_modules`, so
  tests that need the devDependencies self-skip there (7 skipped); the working tree ran `npm ci` (lockfile versions)
  after the main checkout's stale `markdownlint-cli2` 0.16.0 was found resolving through the parent directory (1
  skipped). No test failed on either side.

**REGRESSIONS: none — no deterministically-detectable regression outside the feature** (`check-regress.mjs verdict`
exit 0, `verdict: no-regressions`). That is the floor verdict over the gates above; it is not a judgment that the
increment is correct.
