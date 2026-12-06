# VERIFY — loop-fix-wiring

**VERIFIED: floor gates PASS** (`check-verify.mjs --stamp` exit 0; machine report: `verify-report.json`).

This is run 2. Run 1's `test` gate was red on one test outside the feature (below); the stage was re-run from `init`, so
run 2's stamp is the verdict.

## Gates (run 2)

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

- Stamp `pharn/.run/pharn-dev-verify/gates/stamp.json`, sha256 `0ca21e4e…3d3d`; the tree fingerprint did not move
  between gates (`2f574055…252f`).
- `reconcile`: `CLEAN` over the build's epoch (`2026-12-06T10:01:39Z`, anchored by `/pharn-dev-build`): 30 paths
  reconciled, `escapes: []`, `merged: []`; exempt: `BUILD.md`, `REGRESSION.md`, `regression-report.json`.
- Build completeness (`stamp.aux`): every concrete `## Files` path present.
- `test` took 849 s on a loaded host (run 2).

## Run 1 (superseded)

The first `run --next` for `test` was killed with exit 144 while four slow suites were mid-run (it left orphaned
processes from `entry-gates.test.mjs`, stopped by hand). The next `run --next` recovered the lock and ran `test` in
full: exit 1, 7385 of 7387 passed, one failure, quoted as DATA:

```text
pharn/floor/stage-direct.test.mjs › C4(a) — the runner's group killed BEFORE the first checkpoint: the waiting call defers (exit 5), the resume line takes over and RE-RUNS the fresh argv; C5: one marker pair
```

Its assertion read `refused (orphaned)` where the test expects a deferral: a process-group timing race on a host at load
~15–150. The file is outside the feature, passed at base and head in both regress runs, and passed alone right after
(96 of 96). Recorded as the FAIL it was; the environment settled and the stage was re-run, per Step 3.

## Verifiers

no verifiers registered — floor gates only.

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
