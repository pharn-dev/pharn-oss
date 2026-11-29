# PLAN — fix-entry-decision (Linear CORE-533, epic CORE-492)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L2, L37, L64, L68, L88]
- increment: Write the owner decision on how a structured fix task enters `/pharn-loop` (CORE-533) as an ADR-style
  note with live code grounding, prepare the `pharn/THREAT-MODEL.md` and `pharn/LIMITS.md` text a human applies later,
  and say how CORE-534 to CORE-537 change to match. Nothing is built.
- layer(s): build apparatus (`.dev/features/fix-entry-decision/`); root repo-meta (`CHANGELOG.md`). No product surface,
  so no `SKILLS_VERSION` bump (`CLAUDE.md`, "SKILLS_VERSION discipline": `.dev/**` and `CHANGELOG.md` do not bump).
- constitution_refs: [P0, P2, P5, P6, P7]
- mode: a small direct change, not a `/pharn-dev-ship` run (the orchestrator's classification). This file exists to
  declare the writes-scope (`set-writes-scope.cjs --from-plan`); there is no grill, build, regress or verify record.

## Trigger (P7)

CORE-533 is an owner-decision task of epic CORE-492. The decisions were made by the orchestrator under the user's
delegation; this increment writes them up and grounds each in the code at `origin/main` `455f9d9b` (7.27.1).

## Files

- `.dev/features/fix-entry-decision/PLAN.md` — this file.
- `.dev/features/fix-entry-decision/DECISION.md` — the ADR: decisions, grounding, residuals, follow-ups.
- `.dev/features/fix-entry-decision/PROTECTED-FOLLOWUPS.md` — the prepared trusted-doc text, by section and by PR.
- `CHANGELOG.md` — one `[Unreleased]` entry.

## Lessons applied

- L2: every check the decision introduces is written as planned work for CORE-534 or CORE-535, never as a live floor
  op; the note cites only checkers that exist at `455f9d9b`, by file and line.
- L37: each bound the prepared text states was checked against the code that decides it (the isolation probe's
  `GITHUB_TOKEN` exemption, the per-test `messages` that `pharn-json` lacks), not read off a summary.
- L64: the CHANGELOG entry restates no bound; it points at the note.
- L68: the prepared trusted-doc text names when it may be applied: outside a build's anchor-to-verify window.
- L88: no patch script is handed over here; the follow-up PRs that apply the text write theirs after their verify.
