# VERIFY — copilot-hook-probe

The gates ran through `pharn/floor/run-gates.mjs` (`init`, then one `run --next` call per gate, each in the
background, with `--timeout-ms 3600000`), and the verdict is `check-verify.mjs --stamp`, exit 0. One run; no gate was
re-run and no value came from anywhere but the runner's stamp.

| gate                 | exit | wall    |
| -------------------- | ---: | ------- |
| `test` (`npm test`)  |    0 | 879.1 s |
| `validate`           |    0 | 0.1 s   |
| `lint`               |    0 | 5.3 s   |
| `format:check`       |    0 | 34.1 s  |
| `lint:md`            |    0 | 12.1 s  |
| `instruction-growth` |    0 | 0.3 s   |
| `reconcile`          |    0 | 0.9 s   |

- **Completeness** (`stamp.aux.completeness`): exit 0, every concrete `## Files` path present (29).
- **Stamp:** `stamp_sha256` `bccd76a0…`. Fingerprint `worktree-fingerprint/3+sha256` `a4cf48d6…`.
- **Reconcile:** `CLEAN`, epoch anchored by `pharn-dev-build`, 29 paths reconciled, `escapes: []`. Exempted as
  pipeline artifacts: `REGRESSION.md` and `regression-report.json`. `CLEAN` means no escape was detected, never that
  none occurred.
- **The increment's own test** (`.dev/features/copilot-hook-probe/kit/evidence.test.mjs`, 7 tests) is inside
  `npm test` through its `.dev/**/*.test.mjs` glob. No eval pair ships with this increment, so there is no `eval:*`
  gate.

**VERIFIED: floor gates PASS.**

No verifiers are registered (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`), so this verdict comes from the
floor gates only.

_verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance._ In particular:

- Nothing here re-runs a measurement against Copilot CLI. The record's figures rest on the 80 invocations of
  2026-12-06, not on these gates.
- The gates hold that every citation in `RECORD.md` has a row in `evidence/`. They do not hold that a committed row is
  the line Copilot wrote, nor that `RECORD.md` equals the comments on CORE-630: the raw logs and the comment listing
  are outside the repository.
- The committed kit was not run against Copilot CLI. Its one-time check with a stub named `copilot` is described in
  `kit/README.md` and is not a gate.
