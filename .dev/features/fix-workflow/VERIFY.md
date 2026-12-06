# VERIFY — fix-workflow (CORE-537)

Gate run: `pharn/floor/run-gates.mjs` (stamp sha256 `bdf84b37c414fe7f53ab4f4b6b65dafbae6e7302dabd5130be28a959a3d0bdf3`),
verdict by `pharn/floor/check-verify.mjs --stamp` (exit 0), over `de687817` (the build plus the fixes for CodeRabbit's
findings) plus this feature's stage records.

| Gate                 | Exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

**VERIFIED: floor gates PASS** (run 5).

## Earlier runs, recorded rather than dropped

- **Run 1: FAIL, `lint:md` exit 1.** The worktree had no `node_modules`, so `npx markdownlint-cli2` resolved the main
  checkout's stale 0.16.0 (the lockfile pins 0.24.2), which flags three old `.dev/features/template-mask-*/PLAN.md`
  code spans that 0.24.2 accepts. Environmental, not this increment: `npm ci` in the worktree, then a fresh run from
  `init`. Every other gate of run 1 was 0. Its log is kept at `pharn/.run/pharn-dev-verify/gates-run1/`.
- **Run 2: stopped during `test`, by me, before any verdict.** Review found a gap in the increment (`--handoff` and
  `--publish` did not tie the closeout's feature to the dispatched incident), so the run was stopped, its gate process
  group terminated, the code fixed under the plan's scope (regress iteration 3), and run 3 started from `init`.
- **Run 3: PASS** (stamp sha256 `824558698d81673de65d22b6b38a7195bdcf3b2bfba9a6ef9d8f3f382d7a04ba`). After the PR
  opened, CI showed two red checks that the local gates do not run:
  - `gitleaks` flagged the fake JWT in `fix-workflow.test.mjs` in the branch history.
  - pharn-ci's diff coverage was 98.7%, with 7 lines of `fix-workflow.mjs` uncovered.

  The test now joins the token at run time and has three cases for those lines. The branch was squashed from `e051f786`
  into one build commit (`7f8b71a8`), so no commit holds the literal. The build epoch was re-anchored there, regress
  iteration 4 ran in full, and run 4 started from `init`. Run 3's log is kept at `pharn/.run/pharn-dev-verify/gates-run3/`.

- **Run 4: PASS** (stamp sha256 `52c1ab7b8891a265bf9ab148bce4879748a9fa7252a9c90eb845b67b2ad7f4af`). CodeRabbit then
  raised three valid minor findings: the id-check wording, the pushed-but-no-PR recovery, and the YAML reader's
  dash-padding column. They were fixed in `de687817`, which also regenerated `pharn-install.json`. The epoch was
  re-anchored there, regress iterations 5 (one load-induced red at head, investigated) and 6 (clean) ran, and run 5
  started from `init`. Run 4's log is kept at `pharn/.run/pharn-dev-verify/gates-run4/`.

## Reconcile window

The build epoch was anchored four times:

- At build Step 0.
- After regress iteration 1, when the `--loop` fix widened the plan's `## Files` by `pharn/floor/stage-runtime.test.mjs`.
  The iteration-1 writes were committed first.
- At `7f8b71a8`, after the CI fix's squash.
- At `de687817`, after the review fixes.

Run 5's window therefore covers the stage records written since that commit. The build's own paths are all ones the
plan declared, and regress iteration 6's `scope` found no escape over the whole diff from `e051f786`. `reconcile` exit 0 means no escape was detected in that window, never
that none occurred (`pharn/pharn-contracts/reconciliation-record.md`).

## One-off probe (not a gate)

The test suite's strict YAML-subset reader and js-yaml produce the same document for `pharn/floor/fix-workflow.yml`:
`JSON.stringify` equal under js-yaml 4.1.0 (the main checkout's copy) and again under 5.5.0 (the worktree's locked copy,
after the iteration-3 template edit). The probe script lived in the session scratchpad; the suite carries no
dependency.

## Verifiers

No verifiers registered — floor gates only (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`).

Verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance. The live dispatch of the workflow is unmeasured (pharn-app CORE-508,
CORE-655, CORE-536).
