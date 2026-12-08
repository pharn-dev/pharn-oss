# REGRESSION — loop-publish-followups (#533, 7.37.1)

- **Base:** `cfa61ab1ee55503da23b500806854c98eb2cdb0c` (`git merge-base HEAD origin/main`; the working tree was clean
  after the build commit `62024fde`, so the base is the branch's fork point, never HEAD).
- **Head:** `62024fde` (the build commit).
- **Partition:** `check-regress.mjs scope --feature loop-publish-followups` exit 0. `escaped: []`.
  `escape_exempt`: this feature's own `PLAN.md` and `GRILL.md` (written by their own stages).
- **Inside (19 paths):** the plan's 17 `## Files` paths plus `PLAN.md` and `GRILL.md`.
- **Outside gates:** 215 outside test files, `validate`, and one structural eval pair
  (`pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` ↔
  `.dev/features/trust-fence/findings.json`, confirmed readable before running). The style gates were skipped because
  no shared style config is inside.

## Gate table (exit codes)

| Gate                                                                                       | Base | Head |
| ------------------------------------------------------------------------------------------ | ---: | ---: |
| `tests` (215 outside files, per-test reporter)                                             |    0 |    0 |
| `validate`                                                                                 |    0 |    0 |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` |    0 |    0 |

Per-test comparison:

- Base: 7427 passed, 0 failed, 11 skipped, 0 suite errors.
- Head: 7430 passed, 0 failed, 8 skipped, 0 suite errors.
- `new_failures`: none.
- `still_failing`: 0.

The skip-count difference does not come from this change. The skipped tests are style and `ajv` probes that skip
when devDependencies are absent. The baseline worktree under the scratchpad had no `node_modules`; the working tree
has them.

- `regressions[]`: none.
- `pre_existing[]`: none.

## Deterministic verdict

`check-regress.mjs verdict` exit 0, verdict `no-regressions`.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**

This check catches only what the outside suite, `validate` and the structural eval catch, and nothing more. It
certifies the base-to-head comparison only, never that the feature is correct as a whole.
