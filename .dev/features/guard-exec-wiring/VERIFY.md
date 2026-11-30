# VERIFY — guard-exec-wiring

**VERIFIED: floor gates PASS.** `check-verify.mjs --stamp` exit 0, `"verdict": "PASS"`, `failing_gates: []`
(machine report: `verify-report.json`, the helper's JSON verbatim plus the advisory `verifiers` block).

## Gates (exit codes, from the gate runner's stamp)

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

- Stamp: `pharn/.run/pharn-dev-verify/gates/stamp.json`, sha256
  `a9f2c3374e90c21e5454532c9e53b26276207f3bf3ba9d6a7e6aee1c8ed7ac07`, fingerprint `worktree-fingerprint/3+sha256`
  `e3b83063cfa448cb3f9e81637032dbf4ffa1a71682057e779222f1292b595c8c`. `check-verify.mjs` prints that a stamp
  certifies internal consistency, never provenance.
- `test` took 793 s, one `run --next` per gate, each in the background. No gate timed out.
- **`reconcile`: CLEAN.** The epoch was anchored by `pharn-dev-build` at 2026-11-30T19:46:52Z, after the human-patch
  commit `3532024a` (L68, L88). 7 paths reconciled, `escapes: []`, `merged: []`, `warnings: []`. Exempted as pipeline
  artifacts: this feature's `REGRESSION.md` and `regression-report.json`. The build's late edit to
  `.claude/hooks/hook-wiring.test.cjs` (the review's attribution finding, folded in before verify with the
  maintainer's approval) is inside the anchored scope, so it reconciles.
- Build completeness (`stamp.aux`): every concrete `## Files` path present (no INCOMPLETE).

## Verifiers

No verifiers registered — floor gates only (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`).

Verified means the named gates passed. It is NOT a guarantee of correctness beyond what those gates check; verifier
concerns are advisory help, not assurance.
