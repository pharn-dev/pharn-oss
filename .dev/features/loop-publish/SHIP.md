# SHIP — loop-publish (CORE-535)

Linear CORE-535 (epic CORE-492). Branch `przemek/core-535-a-separate-step-with-no-model-pushes-the`. SKILLS_VERSION
7.27.1 → 7.28.0.

## Stages run, in order

1. `/pharn-dev-plan` → `PLAN.md` (commit `f7687179`), `check-plan-lessons` exit 0.
2. **GATE 1** — plan acceptance: **approved by the orchestrator, a model decision under the user's delegation** ("you
   make all decisions"), not a human approval. Its answers, folded into the build:
   - the read-only label lookup before the push is accepted, as a deliberate deviation from the issue's "only the push
     and the PR creation" (it runs before anything is pushed and doubles as the gh check); the stub test proves the
     three calls and their order;
   - the `CLAUDECODE` refusal stays, with no override flag, documented as accidental-only;
   - the trusted-doc patch script is handed over only after verify PASS and refuses unless `verify-report.json` reads
     PASS (L88).
3. `/pharn-dev-grill` → `GRILL.md`: 3 advisory concerns (1 important: gh's base repository could differ from the push
   remote — fixed in the build by pinning `--repo` to origin's host/owner/repo).
4. `/pharn-dev-build` → `validate.mjs` GREEN.
5. `/pharn-dev-regress` → `regression-report.json`, `REGRESSION.md`.
6. `/pharn-dev-verify` → `verify-report.json`, `VERIFY.md`. Run 1 was not finalized: `lint:md` read red because the
   worktree had no `node_modules` and `npx` resolved the main checkout's stale markdownlint-cli2; fixed with
   `npm ci --ignore-scripts`, and the stage re-ran from `init`. The verdict below is run 2's.
7. `/pharn-dev-review` → `REVIEW.md`: GREEN, 0 floor-gate findings, 2 minor advisory (follow-ups below).
8. **GATE 2** — pre-approved by the orchestrator under the user's delegation (verify PASS, regress clean, no blocking
   review finding): open the PR, do not merge. A model decision, not a human approval.

### Orchestrator deltas during the build (CORE-533 decision note, PR #510) — model decisions under delegation

- A missing `RUN-REPORT.md` (a quick run) is not a refusal: the body is the fixed header plus "No RUN-REPORT.md: a quick
  run renders none.", and the publish summary carries `report: absent` (else `committed`). Stub test added.
- The title stays `pharn-loop: <slug>` from the grammar-checked slug only; a stub test shows a bad slug is refused
  before any git or gh call.
- Docs and the trusted-doc text no longer say the isolation check refuses `GITHUB_TOKEN` inside GitHub Actions: the
  publish step's own credentials push, and keeping the model's job free of a push token is the workflow's property
  (`permissions:`, `persist-credentials: false`), not the floor's. The patch started from CORE-533's blocks T7–T8,
  re-checked against this build.

These landed after the regress base side ran and before its head side; all are inside the plan's `## Files`.

### After verify (outside the anchor→verify window, L68/L88)

- The user ran `patch-CORE-535-1.py`; the orchestrator checked both post-images (`pharn/LIMITS.md` `1b1db3ee…092d0`,
  `pharn/THREAT-MODEL.md` `1e3eaad0…552b`). Committed, then `npm run docs:generate` rewrote `pharn-install.json`
  (committed); `npm run docs:check` exit 0.
- PR #511's first CI run failed the pharn-ci diff-coverage gate (97.02% < 100%). Fix, inside `## Files`: tests for the
  uncovered fault paths (an unreadable state directory, an unopenable/unreadable closeout document, a spawn that
  cannot start, the CLI's crash path, the stale-document removal refusing a symlink) and `main` exported with an
  injectable `run` parameter; `pharn-install.json` regenerated. Locally, every added line of the two changed modules is
  covered.
- Verify run 3 on that tree: every gate exit 0 except `reconcile`, which reads `ESCAPE` on the two trusted docs only —
  the human patch inside the anchor→verify window (L68/L88; reconcile has no attribution). Not re-anchored. The verdict
  block below stays run 2's (`verify-report.json` unchanged); revert-and-reapply for a run-3 PASS is the orchestrator's
  call (`VERIFY.md`, history).

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: none — the one surprise (a worktree without `node_modules` resolving the main checkout's stale devDependencies)
is a session-environment issue, not a failure of a PHARN mechanism.

deferred: none

Follow-ups (from `REVIEW.md`, not filed here): `publish-label-paging`, `closeout-names-core`.

Review: `.dev/features/loop-publish/REVIEW.md`; grill: `.dev/features/loop-publish/GRILL.md` (advisory).

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
