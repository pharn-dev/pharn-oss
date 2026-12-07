# PLAN — spec-approval-decision (Linear CORE-540, epic CORE-493)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L2, L33, L37, L64, L68, L88]
- increment: Write the owner decision on what an outside checker may read as "this SPEC was approved" (CORE-540,
  paired with pharn-ci CORE-472 decision 2) as an ADR-style note grounded in the code at `origin/main`, settle the
  ticket's three open points, and prepare the `pharn/LIMITS.md` §1d text a human applies later. Nothing is built.
- layer(s): build apparatus (`.dev/features/spec-approval-decision/`); root repo-meta (`CHANGELOG.md`). No product
  surface, so no `SKILLS_VERSION` bump (`CLAUDE.md`, "SKILLS_VERSION discipline": `.dev/**` and `CHANGELOG.md` do not
  bump).
- constitution_refs: [P0, P2, P5, P6, P7]
- mode: a small direct change, not a `/pharn-dev-ship` run (the orchestrator's classification). This file exists to
  declare the writes-scope (`set-writes-scope.cjs --from-plan`); there is no grill, build, regress or verify record.

## Trigger (P7)

CORE-540 is an owner-decision task of epic CORE-493, and CORE-538 (spec-contract-writer) and CORE-539
(contract-scope-pin) are written for its answer. The decision was made by the orchestrator under the user's delegation
(its D2, 2026-12-07); this increment writes it up and grounds each claim in the code at `origin/main` `555d4277`
(7.35.0).

## Files

- `.dev/features/spec-approval-decision/PLAN.md` — this file.
- `.dev/features/spec-approval-decision/DECISION.md` — the ADR: decision, grounding, the three open points, residuals,
  what pharn-ci must do.
- `.dev/features/spec-approval-decision/PROTECTED-FOLLOWUPS.md` — the prepared `pharn/LIMITS.md` §1d text.
- `CHANGELOG.md` — one `[Unreleased]` entry.

## Lessons applied

- L2: every check the decision introduces is written as planned work (CORE-538, CORE-539, pharn-ci CORE-473/477),
  never as a live floor op; the note cites only checkers that exist at `555d4277`, by file and line.
- L33: the prepared §1d text describes the contract `spec-contract.json`, which CORE-538 builds; the follow-ups file
  says it is applied with or after that build, never before, so it is not a false present-tense claim.
- L37: each claim about a guard or checker (the `approved_by` enum, the Draft revert, the stages that re-check the
  pin) was read in the code that decides it at `555d4277`, not off the ticket's line numbers of `072f34ce`.
- L64: the CHANGELOG entry restates no bound; it points at the note.
- L68: the prepared trusted-doc text names when it may be applied: outside a build's anchor-to-verify window.
- L88: no patch script is handed over here; the PR that applies the §1d text writes its own, after its verify.
