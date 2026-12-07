# VERIFY — contract-scope-pin (CORE-539, 7.37.0)

- **Tree:** `be54306f`. This is the build, plus the regress artifacts, plus the merge of CORE-538's head `b25b42b1`.
  That merge brings in origin/main #535 and 538's `specApproval` coverage fix.
- **Machine report:** `verify-report.json` (the `check-verify.mjs --stamp` verdict verbatim, plus the `verifiers` block)

## Gates (exit codes, from the runner's stamp)

| gate                 | exit |
| -------------------- | ---- |
| `test` (`npm test`)  | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `eval:trust-fence`   | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

**VERIFIED: floor gates PASS.**

## Two runs, and the re-anchor between them

1. **Pre-merge run** over the build epoch (tree `2f9a3eca`, the build plus regress): every gate exited 0, `reconcile`
   included (stamp `bd04514e…`). That `reconcile` is the one that covers the build's own writes since its anchor, and it
   was CLEAN.
2. **The merge.** The orchestrator asked for 538's new head to be merged before the PR. A read-only `reconcile`
   preview after the merge listed five escapes, all bytes from 538's own commits: its `REVIEW.md`, `SHIP.md`,
   `VERIFY.md`, `verify-report.json` and a `.prettierignore` line. They came from a sibling branch rather than
   origin/main, so the `merged` rule does not cover them, and this build never wrote them. `pharn-install.json`, the one
   conflict, was regenerated with `npm run docs:generate` (a declared path).
3. **Re-anchor, then the run above.** The build's Step 0 pair ran again after the merge, so the epoch starts at the
   merged tree: `set-writes-scope.cjs --from-plan` and then `reconcile-baseline.mjs --anchor --by pharn-dev-build`. The
   recorded verdict is the second, post-merge run (stamp `77ccfae1…`). Because of the re-anchor, its `reconcile` covers
   only anchor to verify. The build window is covered by run 1.

## Verifiers

No verifiers are registered, so only the floor gates ran (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`).

## Residual

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance. The stamp certifies internal consistency, never provenance (P0, L43).
