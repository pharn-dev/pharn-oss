# VERIFY — spec-contract-writer (CORE-538, 7.36.0)

- **Tree:** `f1d96d95` (build `ce4886c3` plus the regress artifacts), clean, `node_modules` installed with `npm ci`
- **Gate runner:** `run-gates.mjs` (`--stage verify`), one gate per background call, `--timeout-ms 3600000`
- **Machine report:** `verify-report.json`, which is `check-verify.mjs --stamp` stdout verbatim plus the `verifiers` block
- **Stamp:** `stamp_sha256` `66b82ca2a7d4c0671ec0bf046a913588421213d657ff53203a2f5f9aa25d4811`, fingerprint
  `worktree-fingerprint/3+sha256` `82dceaf04b1f65c3ef83dc3f0beaec52756c5f3c312c6180058ccd416e01a090`

## Gates

| gate                 | exit | note                                                                        |
| -------------------- | ---- | --------------------------------------------------------------------------- |
| `test`               | 0    | 7,451 tests: 7,450 pass, 0 fail, 1 skip (the old-Node probe); 930 s         |
| `validate`           | 0    | `FLOOR: GREEN`                                                              |
| `lint`               | 0    |                                                                             |
| `format:check`       | 0    |                                                                             |
| `lint:md`            | 0    |                                                                             |
| `instruction-growth` | 0    |                                                                             |
| `reconcile`          | 0    | `CLEAN`: 0 escapes, 0 merged, against the build's second anchor (see below) |

Build completeness (`stamp.aux`): every concrete `## Files` path is present.

The ajv schema suite `.dev/floor/spec-contract-schema.test.mjs` ran inside `test`. Its tests were not skipped: the one
skip in the run is the old-Node probe.

**The reconcile epoch.** The build anchored twice. The first full `npm test` found one RED: the 6.65.2 closure in
`pharn/floor/frontmatter-core.test.mjs` requires `spec-contract.mjs` in its `CONSUMERS` list, and that file was not
in the plan's `## Files`. Before widening the plan, the first epoch was reconciled and came back `CLEAN`, 0 escapes. The
plan then gained the one path, build Step 0 was re-run (setter, then `--anchor`), and the test file was edited
through the guarded Write surface. The `reconcile` gate above judges the second epoch. A Bash write made in the
first epoch would have shown in that first reconcile, which found none.

## Verdict

**VERIFIED: floor gates PASS.**

## Verifiers

No verifiers registered, so this verdict comes from the floor gates only.

---

Verified means the named gates passed. It is NOT a guarantee of correctness beyond what those gates check. Verifier
concerns are advisory help, not assurance.
