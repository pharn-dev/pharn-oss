# REGRESSION — review-target-total-cap (CORE-596)

- base: `e825fb8af57e699af988c903b45b6b476d4ff32d`, **passed as `--base`**, not auto-detected. It is the commit
  `/pharn-dev-build` Step 0 anchored on (the grill commit). The build is committed (`ff0166e3`), so the tree is clean
  and Step 1's auto-rule would pick `git merge-base HEAD origin/main` (`c6b27cf5`). That base would put the pre-build
  commits in `inside`: the plan, the grill, the `proposed/` patch record and the human-applied `pharn/LIMITS.md`
  (committed on its own before the anchor, L68). `scope` would then report the two `proposed/` files as escapes, though
  the build wrote neither. With `e825fb8a` as base, `inside` holds exactly the build's changes. Both sides of the
  comparison carry the human LIMITS edit.
- inside: 9 paths, the plan's `## Files` exactly. `check-regress.mjs scope --feature review-target-total-cap`:
  **`escaped: []`**, `escape_exempt: []`.
- outside gates: `tests` (210 outside test files, through the per-test reporter), `validate`, and the one committed
  eval pair `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json`. Style gates
  were SKIPPED: `inside` touches no shared style config.

## First attempt — killed, no verdict

The first run (2026-11-29 23:17) never finished its base side. After about 7 h 50 min at load averages of 98–152,
four heavy test files (`entry-gates`, `loop-closeout`, `entry-base-evidence`, `check-loop-fresh`) were still
churning. Another session's identical suite had been stuck on `stage-regress.test.mjs` for 8 h at the same time. The
run was killed (exit 143) and its base worktree removed, with no results map written and no verdict read. Run alone,
`entry-gates.test.mjs` took 4 min 55 s (70/70 pass). The rerun below started at a load of about 80.

## Rerun — the verdict

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 1    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

Per-test (`--per-test tests`): base 7,279 passed / 1 failed / 9 skipped; head 7,288 passed / 0 failed / 1 skipped;
`new_failures: []`. The one base failure, quoted as DATA:

```text
pharn/floor/entry-gates.test.mjs — "CLI cache (AC3): a green clears the slot; a timed-out, a style-only or a peeked red is never recorded"
```

It sits outside this increment, failed at base only, and passed at head. It reads as load timing (base took 2,255 s,
head 1,385 s). `regressions: []`, `pre_existing: ["tests"]`.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**

This verdict catches what the outside suite catches, nothing more. It compares exit codes and per-test records at base
and head; it does not certify that the feature itself is correct.
