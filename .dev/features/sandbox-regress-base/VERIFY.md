# VERIFY — sandbox-regress-base (CORE-616)

The gates ran through `pharn/floor/run-gates.mjs` (stamp `pharn/.run/pharn-dev-verify/gates/stamp.json`, sha256
`fd3f8f6d137b817fbaa6538728032223074707a20bb2078ac26cadf71288ab73`), one `run --next` per gate. The verdict is
`check-verify.mjs --stamp`'s.

| gate                 | exit | duration |
| -------------------- | ---- | -------- |
| `test`               | 0    | 1,388 s  |
| `validate`           | 0    | 0.4 s    |
| `lint`               | 0    | 48 s     |
| `format:check`       | 0    | 501 s    |
| `lint:md`            | 0    | 177 s    |
| `instruction-growth` | 0    | 1 s      |
| `reconcile`          | 0    | 2.5 s    |

Build completeness: every concrete `## Files` path present (`stamp.aux.completeness`). `reconcile`: `CLEAN` — 0
escapes, 0 merged, against the epoch `/pharn-dev-build` anchored before any write (scope: the plan's 13 paths).

**VERIFIED: floor gates PASS** (`check-verify.mjs` exit 0, `verify-report.json` `.verdict` = `PASS`).

Verifiers: no verifiers registered — floor gates only (`count-verifiers.mjs`: `{"registered":0}`).

## Orchestration notes

- The host was loaded (load average 20–35), which is why `test` and `format:check` ran long.
- `format:check` outran the Bash tool's 180 s foreground window and was moved to the background. Three `run --next`
  calls issued while it still ran each exited 2 (the runner's lock was held) and ran no gate. The next call after it
  finished ran `lint:md`, and the stamp lists every declared gate exactly once.
- The worktree had no `node_modules` of its own, so `npx` resolved the main checkout's stale copy (markdownlint-cli2
  0.16.0 against a pinned `^0.24.2`), which reported three MD038 findings in old, untouched plans. `npm ci` in the
  worktree (gitignored) installed the pinned versions before verify, and every style gate above ran on them.

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
