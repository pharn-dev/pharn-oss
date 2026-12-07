# REGRESSION — spec-contract-writer (CORE-538, 7.36.0)

- **Base:** `555d42773b014e54b22719d51ed47d099bdcc48a` (`git merge-base HEAD origin/main`, clean tree)
- **Head:** `ce4886c3` (the committed build)
- **Machine report:** `regression-report.json` (the `check-regress.mjs verdict` JSON, verbatim)

## Partition

`check-regress.mjs scope --feature spec-contract-writer`: 30 paths inside, 0 escaped, 210 outside test files and
one outside eval pair (trust-fence). `escape_exempt` names this feature's `PLAN.md` and `GRILL.md`, which their own
stages wrote.

The style gates ran on both sides because `.prettierignore` is inside. The base checkout ran `npm ci` first.

## Gates (exit codes)

| gate                                  | base | head |
| ------------------------------------- | ---- | ---- |
| `tests` (210 outside files, per-test) | 0    | 0    |
| `validate`                            | 0    | 0    |
| `structural:` trust-fence eval pair   | 0    | 0    |
| `lint`                                | 0    | 0    |
| `format:check`                        | 0    | 0    |
| `lint:md`                             | 0    | 0    |

Per-test: base 7,100 passed, 0 failed, 1 skipped. Head 7,100 passed, 0 failed, 1 skipped. Both skips are the same
test, the old-Node entry-point probe, which needs `PHARN_OLD_NODE`. `new_failures`: none. `regressions[]` and
`pre_existing[]` are empty.

**Run note.** The first head run skipped 7 more tests, all style probes that skip themselves when the checkout has no
`node_modules`. This worktree had none, and its devDeps resolved from the main checkout. After `npm ci` in the worktree,
head was re-run and those 7 probes passed. The record above is from that second run. The first run's verdict was also
`no-regressions`.

## Verdict

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**

This verdict covers only the base-to-head comparison. It catches what the suite catches and nothing more. It does not
certify the feature itself (P0).
