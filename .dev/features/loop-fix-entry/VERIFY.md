# VERIFY — loop-fix-entry (CORE-534a)

Run over HEAD `9f134a9f` (the build, the GATE-2 review fixes and regress run 2), through `run-gates.mjs --stage verify`
and `check-verify.mjs --stamp` (stamp sha256 `8befd1a8…f9ad36d`, fingerprint `acd3ea2d…0847e9b1`). Build completeness
(`stamp.aux.completeness`): 0 — every concrete `## Files` path is present.

| gate                 | exit |
| -------------------- | ---- |
| `test` (`npm test`)  | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

**VERIFIED: floor gates PASS** (`check-verify.mjs` exit 0, `verdict: PASS`, `failing_gates: []`).

Verifiers: no verifiers registered — floor gates only (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`).

## History

- After this PASS, the user applied the human-only `patch-CORE-534-1.py` to `pharn/LIMITS.md` (block T5; post-image
  sha256 `b97933ff…05cd`, checked by the orchestrator). A local `npm run check:reconcile` re-run then reads `ESCAPE` on
  `pharn/LIMITS.md` (`denied_by: protect-trusted-paths.cjs`): the human patch inside the build's open window (L68,
  L88). Expected and accepted by the orchestrator under the user's delegation; not reverted and re-applied. The verdict
  above is over the tree before the patch.
- After this PASS, PR #512's `check` job failed pharn-ci's diff-coverage gate (97.93% against a 100% threshold): 21
  added lines no test reached. The follow-up commit adds tests inside the plan's files and makes two small changes in
  the code. `readRegular` (`fix-task-core.mjs`) reads through `fstat` + `readFileSync`, so an I/O error while reading an
  open file now propagates as a crash instead of reading `unsafe`. `fix-task.mjs`'s top-level catch was flattened. A
  targeted coverage run over the seven touched suites reports 0 uncovered added lines (1009 instrumented). This stage
  was not re-run: the accepted `LIMITS.md` escape above would read reconcile red. CI's full `check` job is the gate over
  that commit. A second follow-up answered two CodeQL `js/insecure-temporary-file` alerts, raised because a test passed a
  temp-dir root into an `openSync`. `readRegular` now classifies the leaf with `lstat` and reads it with an `O_NOFOLLOW`
  `readFileSync`, so a link swapped in afterwards fails with ELOOP and is never followed. The in-process `main` test now
  uses a relative root.

- Run 1 (stamp over the build commit `cc08eb51`) was abandoned after its `test` gate: the GATE-2 review findings were
  fixed before the remaining gates ran, which changed the tree, so that stamp was never finalized or read. This run
  re-initialized the stage from `init` over the fixed tree.
- Environment note: this worktree had no `node_modules` of its own and resolved the main checkout's stale
  `markdownlint-cli2` 0.16.0, which reported two unrelated `.dev/features/template-mask-suppression*/PLAN.md` lines.
  `npm ci` (lockfile, `markdownlint-cli2` 0.24.2) fixed it before regress and both verify runs; `lint:md` is green over
  the repo here.

_verified = the named gates passed; this is NOT a guarantee of correctness beyond what those deterministic gates check —
the stamp certifies internal consistency, never provenance._
