# REGRESSION — review-override-render (CORE-617)

- base: `9467c985e24b447a2d2069b6745364bc6d53d236`, **passed as `--base`**, not auto-detected. It is the commit
  `/pharn-dev-build` Step 0 anchored on (the grill commit). The build is committed (`25f07cd3`), so the tree is clean
  and Step 1's auto-rule would pick `git merge-base HEAD origin/main` (`a5a10181`), which puts the plan and grill
  commits in `inside` too (both exempt under `--feature`). With `9467c985` as base, `inside` holds exactly the build's
  changes — the CORE-596 precedent (`.dev/features/review-target-total-cap/REGRESSION.md`).
- inside: 9 paths, the plan's `## Files` exactly. `check-regress.mjs scope --feature review-override-render`:
  **`escaped: []`**, `escape_exempt: []`.
- outside gates: `tests` (209 outside test files, through the per-test reporter), `validate`, and the one committed
  eval pair `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json`. Style gates
  were SKIPPED: `inside` touches no shared style config.
- Orchestration deviation (ADVISORY): this worktree-isolated session refuses the pinned shell forms (`$VAR` capture,
  `xargs`, heredocs), so a node runner in the session scratchpad ran the same steps with `spawnSync` argv arrays: the
  pinned `declared` line verbatim, `scope`, a detached base worktree, the per-test reporter by absolute path with
  `--test-reporter-destination`, and the pinned `verdict` call with `--per-test tests`. It added
  `--test-concurrency=3` to `node --test` on both sides (load average ~60–70 on 8 cores; the orchestrator asked for
  no parallel test runs). A first launch was stopped before any gate finished (a runner bug reading the eval pair);
  its base worktree was removed and no result from it was used.

## The verdict

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per-test (`--per-test tests`): base 7,265 passed / 0 failed / 6 skipped; head 7,265 passed / 0 failed / 6 skipped;
`new_failures: []`. Base took 2,138 s, head 2,174 s. `regressions: []`, `pre_existing: []`. `check-regress.mjs
verdict` exit 0.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**

This verdict catches what the outside suite catches, nothing more. It compares exit codes and per-test records at base
and head; it does not certify that the feature itself is correct.
