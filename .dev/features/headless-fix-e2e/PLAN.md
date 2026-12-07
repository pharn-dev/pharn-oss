# PLAN — headless-fix-e2e (Linear CORE-536, epic CORE-492)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L2, L37, L57, L64]
- increment: Record what a no-model preflight of the fix workflow measured in a GitHub Actions job (PHARN 7.35.0,
  Claude Code 2.1.333) in a fixture repository, say why the paid fix run was not dispatched (follow-up #531), and
  reword the README and `docs/pipeline.md` sentences that call headless unmeasured so they state what is now measured
  and what is not.
- layer(s): build apparatus (`.dev/features/headless-fix-e2e/`); root repo-meta (`README.md` outside the generated
  markers, `docs/pipeline.md`, `CHANGELOG.md`). No product surface, so no `SKILLS_VERSION` bump (`CLAUDE.md`,
  "SKILLS_VERSION discipline").
- constitution_refs: [P0, P6, P7]
- mode: a small direct change, not a `/pharn-dev-ship` run (the orchestrator's classification). This file exists to
  declare the writes-scope (`set-writes-scope.cjs --from-plan`); there is no grill, build, regress or verify record.

## Trigger (P7)

CORE-536: "the loop can fix by itself" is a claim until a headless run in CI is measured. This increment records the
part that was measured and names the part that was not.

## Files

- `.dev/features/headless-fix-e2e/PLAN.md` — this file.
- `.dev/features/headless-fix-e2e/RECORD.md` — the record: fixture, versions, the preflight's checks, why the run was
  not dispatched, bounds.
- `README.md` — the headless sentence in the `/pharn-loop` section (outside the CURRENT-STATE markers).
- `docs/pipeline.md` — the headless sentence in the container section and the "Running a fix from CI" status paragraph.
- `CHANGELOG.md` — one `[Unreleased]` entry.

## Lessons applied

- L2: the reworded docs cite only what ran (the preflight's printed lines and PHARN's isolation CLI); nothing is said
  to be checked by a step that did not run.
- L37: each measured statement is the output of the live run 47707971844, read from its log, not inferred from the
  workflow file.
- L57: the fixture clone was nested under `pharn/.run/` and markdownlint's glob descended into it, so it was moved out
  of the checkout before the whole-repo gates ran.
- L64: the CHANGELOG entry restates no bound; it says what was measured, on which versions, and points at the record.
