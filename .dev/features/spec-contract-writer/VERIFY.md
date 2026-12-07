# VERIFY — spec-contract-writer (CORE-538, 7.36.0)

This is the second verify run. It was made after the GATE-2 in-PR fix (see "Runs").

- **Tree:** `5fc33d8b` (the merge of `origin/main` 31dd30c1, plus the coverage fix), clean, `node_modules` from `npm ci`
- **Gate runner:** `run-gates.mjs` (`--stage verify`), one gate per background call, `--timeout-ms 3600000`
- **Machine report:** `verify-report.json`, which is `check-verify.mjs --stamp` stdout verbatim plus the `verifiers` block
- **Stamp:** `stamp_sha256` `aaa7df58f0b40d339bb9bc1642907ad99e0fcd5cbb26ea60eeeedb63b464937a`, fingerprint
  `worktree-fingerprint/3+sha256` `7a015fce625a152e0010b64243e85676fabcb1039b6f5f0b093d3848294652fb`

## Gates

| gate                 | exit | note                                                                |
| -------------------- | ---- | ------------------------------------------------------------------- |
| `test`               | 0    | 7,474 tests: 7,473 pass, 0 fail, 1 skip (the old-Node probe); 623 s |
| `validate`           | 0    | `FLOOR: GREEN`                                                      |
| `lint`               | 0    |                                                                     |
| `format:check`       | 0    |                                                                     |
| `lint:md`            | 0    |                                                                     |
| `instruction-growth` | 0    |                                                                     |
| `reconcile`          | 0    | `CLEAN`: 0 escapes, 0 merged, against the build's third anchor      |

Build completeness (`stamp.aux`): every concrete `## Files` path is present.

The ajv schema suite `.dev/floor/spec-contract-schema.test.mjs` ran inside `test`, not skipped. It also ran in the PR's
`ci.yml` `check` job, after `npm ci`: both ajv tests are `✔` in run 47783043149.

## Runs

1. **First verify, on `f1d96d95`: PASS** (stamp `66b82ca2…`). Before it, the build anchored twice. The first full
   `npm test` REDed on the 6.65.2 closure in `pharn/floor/frontmatter-core.test.mjs`, which requires
   `spec-contract.mjs` in `CONSUMERS`. Before the plan was widened, the first epoch was reconciled (`CLEAN`, 0
   escapes). The plan then gained that one path, build Step 0 was re-run, and the file was edited through the guarded
   Write surface.
2. **GATE-2 in-PR fix.** On PR #537, pharn-ci's diff coverage read 99.78% against 100: line 191 of `spec-contract.mjs`,
   the crash branch of the real `specApproval` spawn, was reached only through the injected `approve`. Build Step 0 was
   re-run (the plan's scope, then a third `--anchor`). `specApproval` is now exported with an optional `script`
   argument, a test drives it with a script that exits 2, and `pharn-install.json` was regenerated. All three paths
   are in `## Files`. Commit `5fc33d8b`.
3. **This run, on `5fc33d8b`: PASS.**

## Verdict

**VERIFIED: floor gates PASS.**

## Verifiers

No verifiers registered, so this verdict comes from the floor gates only.

---

Verified means the named gates passed. It is NOT a guarantee of correctness beyond what those gates check. Verifier
concerns are advisory help, not assurance.
