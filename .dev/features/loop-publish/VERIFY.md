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

## History — run 3 (FAIL on `reconcile`; after verify, recorded, not the report above)

After run 2's PASS, two things landed: the user-run trusted-doc patch (`pharn/LIMITS.md`, `pharn/THREAT-MODEL.md`,
committed), and a fix for CI's pharn-ci diff-coverage gate (97.02% < 100%): tests for the uncovered fault paths, and
`main` in `loop-publish.mjs` exported with an injectable `run` parameter so its crash path is testable. Run 3 re-ran
every gate on that tree: `test`, `validate`, `lint`, `format:check`, `lint:md` and `instruction-growth` exit 0;
`reconcile` exit 1, `ESCAPE` on exactly the two trusted docs (`denied_by: protect-trusted-paths.cjs`). That is L68 /
L88's known consequence of a human-only edit landing inside the build's anchor→verify window: reconcile has no
attribution. It was not re-anchored (forbidden). The clean route is revert-and-reapply (revert the two docs, verify
again, re-apply the same patch), left to the orchestrator. `verify-report.json` above is run 2's, unchanged.

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
