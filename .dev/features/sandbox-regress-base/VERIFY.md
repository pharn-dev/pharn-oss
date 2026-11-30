# VERIFY — sandbox-regress-base (CORE-616)

This render is for the LAST verify iteration: 2, over `27e9c9c8`, which holds the PR #520 review fix `562d1280`. The
gates ran through `pharn/floor/run-gates.mjs` with one `run --next` per gate. The stamp is
`pharn/.run/pharn-dev-verify/gates/stamp.json`, sha256 `e8bcc7622f3d70d406288f094ee4b6a3b127ddbb3a46444ae537307ff90013e0`.
The verdict comes from `check-verify.mjs --stamp`.

| gate                 | exit | duration |
| -------------------- | ---- | -------- |
| `test`               | 0    | 1,950 s  |
| `validate`           | 0    | 1 s      |
| `lint`               | 0    | 79 s     |
| `format:check`       | 0    | 579 s    |
| `lint:md`            | 0    | 171 s    |
| `instruction-growth` | 0    | 1 s      |
| `reconcile`          | 0    | 2 s      |

Build completeness: every concrete `## Files` path is present (`stamp.aux.completeness`). `reconcile`: `CLEAN`, 0
escapes, against the epoch `/pharn-dev-build` anchored before any write. The review fix wrote only declared paths, under
the plan's own scope.

**VERIFIED: floor gates PASS** (`check-verify.mjs` exit 0, `verify-report.json` `.verdict` = `PASS`).

Verifiers: none registered, so this is a floor-gates-only verdict (`count-verifiers.mjs`: `{"registered":0}`).

## Iterations

- **Iteration 1** (over `9d98df4f`): `PASS` on all seven gates, stamp `fd3f8f6d…88ab73`, reconcile `CLEAN`.
  `format:check` outran the Bash tool's 180 s foreground window and moved to the background. While it ran, three
  `run --next` calls exited 2 (the runner's lock was held) and ran no gate.
- **Iteration 2** (this file): re-run in full after the PR #520 review fix to `pharn/floor/base-worktree.mjs` (the
  clone's git calls now run without inherited `GIT_DIR` and the other repository-selecting variables). The fix changed
  a product file after iteration 1, so iteration 1 no longer covered the tree.

## Orchestration notes

- The host was loaded, which is why `test` and `format:check` ran long.
- The worktree had no `node_modules` of its own, so `npx` resolved the main checkout's stale copy (markdownlint-cli2
  0.16.0, while the pin is `^0.24.2`). Before verify, `npm ci` in the worktree (gitignored) installed the pinned
  versions, and every style gate above ran on them.

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
