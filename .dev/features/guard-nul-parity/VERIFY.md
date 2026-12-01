# VERIFY — guard-nul-parity

**VERIFIED: floor gates PASS.** (`check-verify.mjs --stamp … --feature guard-nul-parity` exit 0; machine report:
`verify-report.json`.)

This is run 2, after the GATE-2 fix (second human patch `0e4adda5`, then a re-anchored build). Run 1 (stamp
`78c777e6…`, epoch anchored after `cd02db2a`) was also PASS with reconcile CLEAN; its PASS is what `apply2.mjs` required
before it would write (L88).

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

- Gates run through `pharn/floor/run-gates.mjs` (`init`, then `run --next` per gate); stamp sha256
  `e47a1a6b1c4813723d2e546c66a5d4539d76a91a135546377000d1ecac869cac`. `npm test` took 630 s.
- **Reconcile:** `CLEAN`, `escapes: []`, `merged: []`, against the epoch the re-run build anchored after `0e4adda5`
  (L68): both maintainer patches sit below the anchor and are not in the window.
- **Build completeness:** `complete` — all six declared `## Files` paths present, none missing.
- **Verifiers:** no verifiers registered — floor gates only (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`).

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
