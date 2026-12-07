# VERIFY — gemini-hook-probe

The gates ran through `pharn/floor/run-gates.mjs` (stage `verify`, one gate per background call), and
`check-verify.mjs --stamp` computed the verdict from the runner's stamp (`stamp_sha256` `4f806015…`, fingerprint
`worktree-fingerprint/3+sha256` `6155bae5…`).

| gate               | exit |
| ------------------ | ---- |
| test               | 0    |
| validate           | 0    |
| lint               | 0    |
| format:check       | 0    |
| lint:md            | 0    |
| instruction-growth | 0    |
| reconcile          | 0    |

**VERIFIED: floor gates PASS** (`failing_gates: []`).

- `test` took 837 s. `validate` reported `FLOOR: GREEN`.
- `reconcile`: `CLEAN`, 24 paths reconciled, 0 escapes, 0 merged; 2 exempted, this feature's `REGRESSION.md` and
  `regression-report.json` (written by `/pharn-dev-regress` after the build's anchor).
- Build completeness (`stamp.aux`): complete, no declared `## Files` path missing.

Verifiers: no verifiers registered — floor gates only (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`).

_verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance._ In particular, no gate reads the record's prose against the evidence or
re-runs the scrub check; those are advisory (`REVIEW.md`, `SHIP.md`).
