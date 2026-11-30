# VERIFY — instruction-total-budget (Linear CORE-595)

Gates run through `pharn/floor/run-gates.mjs` (stamp `pharn/.run/pharn-dev-verify/gates/stamp.json`, sha256
`e4ac6a62fc8f1fb60c25480f31645e31bd08b8875a949e23bceaadbec7407371`), verdict by `pharn/floor/check-verify.mjs --stamp`.

| gate                 | exit | duration |
| -------------------- | ---- | -------- |
| `test`               | 0    | 1,869 s  |
| `validate`           | 0    | 0.5 s    |
| `lint`               | 0    | 44 s     |
| `format:check`       | 0    | 159 s    |
| `lint:md`            | 0    | 23 s     |
| `instruction-growth` | 0    | 0.4 s    |
| `reconcile`          | 0    | 1 s      |

VERIFIED: floor gates PASS.

- `reconcile` is CLEAN. The human-applied `pharn/LIMITS.md` §3e/§3f edit was committed (`97c52828`) before
  `/pharn-dev-build` Step 0 anchored the epoch, so it is outside the anchor→verify window and reads as no escape (L68,
  L88). The apply script refused while an epoch was open; it was run before the anchor.
- `instruction-growth` ran over this repository with `--base-rule` (dirty tree → base HEAD, whose `pharn.config.json`
  has no `budget.instructionTotalBytes`), so the cap this change adds does not judge this change: it is read at the base.

Verifiers: no verifiers registered — floor gates only.

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
