# REGRESSION — guard-pathless-write

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.** Verdict `no-regressions`
(`check-regress.mjs verdict` exit 0), copied verbatim into `regression-report.json`.

## Base

`e84872c6248b0f576d6d280f1bdb66a99cf82521`, the maintainer-applied human patch, chosen by the command's own rule: the
working tree was dirty (the build's uncommitted output), so `base = HEAD`. That is the patch commit, as the plan's L89
line requires: never a base below the human patch, whose `.claude/hooks/*` and `pharn/LIMITS.md` would otherwise read
as the build escaping its scope.

## Partition

- **Inside (8):** `CHANGELOG.md`, `README.md`, `SKILLS_VERSION`, `pharn-install.json`,
  `.claude/hooks/guard-pathless-write.test.cjs`, and the feature's `GRILL.md`, `NOTES.md`, `PLAN.md`.
- **Declared (6):** the plan's `## Files`, read with `plan-files-core.mjs`.
- **Scope check:** `check-regress.mjs scope` exit 0, `escaped: []`; `escape_exempt` lists the feature's `GRILL.md` and
  `PLAN.md`.
- **Outside gates:** `tests` over all 212 tracked test files (the new test is untracked, so inside), `validate`, and
  the one committed eval pair. The style gates are skipped: no shared style config is inside.

## Gates (exit codes)

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 1    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per test (`pharn-test-results/1` on both sides): base 7417 passed, 2 failed, 9 skipped; head 7427 passed, 0 failed, 1
skipped. `new_failures`: none. `still_failing`: 0.

`regressions`: none. `pre_existing`: `tests`.

## Why the base was red (investigated, not recorded blind)

The two base failures, from the base record:

```text
.dev/floor/check-install-manifest.test.mjs  ✧ the real tree is GREEN, through the CLI as CI runs it
.dev/floor/install-manifest-core.test.mjs   ✧ the work tree's pharn-install.json is the real tree's manifest (the docs:check verdict, inside npm test too)
```

The patch commit changed the two guards and `pharn/LIMITS.md` without regenerating `pharn-install.json`, which records
their sha256; the build regenerated it (a declared path). So both tests are red at base and green at head: a fix inside
the feature, not a harness fault. The base checkout had no `node_modules`, which accounts for its 8 extra skips.

## Residual (P0)

This catches exactly what the suite catches outside the feature, nothing more. A broken behaviour no deterministic check
covers stays invisible here. The comparison is the guarantee; choosing the base, partitioning and running the suites
was orchestration.
