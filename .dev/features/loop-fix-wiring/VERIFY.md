# VERIFY — loop-fix-wiring

**VERIFIED: floor gates PASS** (`check-verify.mjs --stamp` exit 0; machine report: `verify-report.json`).

This is iteration 3, run 2. It ran over the tree after build iteration 3, which fixed the CodeRabbit findings and the
diff-coverage gap from PR #530's first CI round.

Iteration 3's run 1 also passed (stamp `106ed3eb…864f`). After it, review found that one of the fixed sentences in
`pharn-test.md` was wrong ("names neither" where the match needs both). It was corrected inside `## Files`, the
manifest was regenerated, and verify ran again from `init`. The earlier verify runs, over the pre-PR tree, are
summarized below.

## Gates (iteration 3, run 2)

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

- Stamp: `pharn/.run/pharn-dev-verify/gates/stamp.json`, sha256 `564f9cc7…8a46`. The tree fingerprint did not move
  between gates (`6184abdd…5ad0`).
- `reconcile`: `CLEAN` over the build's re-anchored epoch (`2026-12-06T15:35:12Z`, anchored by `/pharn-dev-build`
  after the trusted-doc commit `173b594c`, so those human-patched docs are in the baseline).
  - 8 paths reconciled; `escapes: []`; `merged: []`.
  - Exempt: `BUILD.md`, `REGRESSION.md`, `regression-report.json`, plus run 1's `VERIFY.md` and
    `verify-report.json`.
  - `pharn-install.json`, regenerated through Bash by `npm run docs:generate`, is a declared `## Files` path.
- Build completeness (`stamp.aux`): every concrete `## Files` path is present.
- `test` took 586 s (854 s in run 1).
- Regress was not re-run after the one-sentence correction. Its iteration-3 run 2 compared the same outside tests
  before the change, and this run's `test` gate covers every outside test at the final tree.

## Earlier runs (pre-PR tree, epoch `2026-12-06T10:01:39Z`)

- **Run 1: FAIL.** `test` exited 1 on a load flake outside the feature: `pharn/floor/stage-direct.test.mjs` C4(a), a
  process-group timing race at load ~15–150. The same file passed alone (96 of 96).
- **Run 2: PASS** on all 7 gates. Stamp `0ca21e4e…3d3d`; reconcile `CLEAN` over 30 paths.

The trusted-doc patch landed after run 2. A run over the old epoch would show a reconcile RED limited to
`pharn/THREAT-MODEL.md` and `pharn/LIMITS.md`, which L68/L88 expect. A local `npm run check` before the re-anchor showed
exactly that. Re-anchoring after the patch commit is why iteration 3's reconcile is `CLEAN`.

## Verifiers

no verifiers registered — floor gates only.

verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
