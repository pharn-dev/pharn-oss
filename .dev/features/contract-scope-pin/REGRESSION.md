# REGRESSION — contract-scope-pin (CORE-539, 7.37.0)

- **Base:** `36402191` (CORE-538's verified head, the commit this branch was cut from). Not
  `git merge-base HEAD origin/main`: that base would put CORE-538's own files inside this comparison. Passed as an
  explicit `--base`.
- **Head:** `0c51b051` (the committed build)
- **Machine report:** `regression-report.json` (the `check-regress.mjs verdict` JSON, verbatim)

## Partition

`check-regress.mjs scope --feature contract-scope-pin` found 21 paths inside, 0 escaped, 213 outside test files and
one outside eval pair (trust-fence). `escape_exempt` lists this feature's `PLAN.md` and `GRILL.md`, which their own
stages wrote.

The style gates were skipped on both sides because no shared style config is inside.

## Gates (exit codes)

| gate                                  | base | head |
| ------------------------------------- | ---- | ---- |
| `tests` (213 outside files, per-test) | 0    | 0    |
| `validate`                            | 0    | 0    |
| `structural:` trust-fence eval pair   | 0    | 0    |

Per-test results: base had 7,433 passed, 0 failed and 1 skipped. Head had 7,433 passed, 0 failed and 1 skipped. The
skip is the same test on both sides. `new_failures` is empty, and so are `regressions[]` and `pre_existing[]`.

**Run notes (deviations, stated):**

- Both sides ran the pinned `cat outside-tests.txt | xargs node --test …` line with one flag added:
  `--test-concurrency=4`. It keeps the load down, since the host was also running other projects' vitest suites (load
  average around 118). The flag was the same on both sides.
- The base checkout (a detached worktree outside the repo) symlinked this worktree's `node_modules`. That lets the
  style probes that need devDeps run on both sides rather than skip on one.

## Verdict

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**

This verdict covers only the base-to-head comparison. It catches what the suite catches and nothing more, and it does
not certify the feature itself (P0).
