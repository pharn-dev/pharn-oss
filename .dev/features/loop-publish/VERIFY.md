# VERIFY — loop-publish (CORE-535)

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

`reconcile`: `CLEAN`, no escapes, nothing merged. Build completeness: every concrete `## Files` path is present.
Stamp `53de27dc…f821`, fingerprint `worktree-fingerprint/3+sha256` `00f62000…0868`.

**VERIFIED: floor gates PASS.**

No verifiers registered — floor gates only.

## History — run 1 (FAIL, environmental; not a verdict)

The first gate run (not finalized) read `lint:md` exit 1: three MD038 hits in
`.dev/features/template-mask-suppression{,-2}/PLAN.md`, files this increment did not touch. The cause was the
environment: the worktree had no `node_modules`, so `npx` resolved the main checkout's stale devDependencies
(markdownlint-cli2 0.16.0) instead of the lockfile's 0.24.2. Fixed by `npm ci --ignore-scripts` in the worktree; the
stage was re-run from `init`, and every gate above is from that second, finalized run. No gate value was carried over
or measured elsewhere.

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
