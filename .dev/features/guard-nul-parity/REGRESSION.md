# REGRESSION — guard-nul-parity

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**
(`check-regress.mjs verdict` exit 0, `"verdict": "no-regressions"`; machine report: `regression-report.json`.)

This is run 2, after the GATE-2 fix. Run 1 (base `cd02db2a`, the first human patch) gave the same verdict and the same
counts; it is superseded because the second human patch `0e4adda5` moved the base.

## Base

`0e4adda5a820b4eebf2acd0ee6cd7b94f3e368bb`, the second human-patch commit. The working tree was dirty, so the command's
default base is `HEAD`, which is that commit (L89: the base is at the latest patch commit, never below it). Checked out
detached with `git worktree add` in the session scratchpad and removed after the run.

## Partition

- **Inside (14):** `.claude/hooks/guard-pathless-write.test.cjs`, `CHANGELOG.md`, `README.md`, `SKILLS_VERSION`,
  `pharn-install.json`, and this feature's nine artifacts under `.dev/features/guard-nul-parity/`.
- **`check-regress.mjs scope`:** exit 0, `escaped: []`; 8 feature artifacts in `escape_exempt` (`NOTES.md` is declared).
- **Outside gates:** `tests` (212 outside test files, per-test reporter), `validate`, and the one committed eval pair
  `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` ↔
  `.dev/features/trust-fence/findings.json`. No shared style config is inside, so the style gates are skipped on both
  sides.

## Gates

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 1    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

- `regressions`: none.
- `pre_existing`: `tests` (red at base, green at head).
- Per test: base 7417 passed, 2 failed, 9 skipped; head 7427 passed, 0 failed, 1 skipped; `new_failures: []`.

The two base failures, quoted as DATA:

```text
.dev/floor/check-install-manifest.test.mjs  › "✧ the real tree is GREEN, through the CLI as CI runs it"
.dev/floor/install-manifest-core.test.mjs   › "✧ the work tree's pharn-install.json is the real tree's manifest (the docs:check verdict, inside npm test too)"
```

Both are expected at this base: the patch commits changed the bytes of `enforce-writes-scope.cjs` and `pharn/LIMITS.md`
and left `pharn-install.json` for the build to regenerate (it is in the plan's `## Files`). At head the manifest is
regenerated and both pass.

Catches what the suite catches, nothing more: a regression that no test, rule, eval or lint covers is invisible to this
comparison.
