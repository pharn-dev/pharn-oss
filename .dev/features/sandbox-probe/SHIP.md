# SHIP — sandbox-probe (CORE-586)

Stages run, in order: `/pharn-dev-plan` → GATE 1 → `/pharn-dev-grill` → `/pharn-dev-build` (the measurements) →
`/pharn-dev-regress` → `/pharn-dev-verify` → `/pharn-dev-review` → GATE 2. The run ended at GATE 2.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: skipped

deferred: none

## The two gates (model decisions under the user's delegation, never a human approval)

- **GATE 1 (plan acceptance):** approved by the batch orchestrator, to which the user delegated the epic ("you make all
  decisions, do not ask me"). It made five amendments, recorded in `GRILL.md`: no `bypassPermissions`; dummy credential
  values only; the proposed-profile section to cover installs that write through Bash and native Windows; a RUNBOOK
  fallback; and scratch and background-process cleanup.
- **GATE 2 (merge / fix / abandon):** delegated to this agent by the orchestrator's brief, on the condition that the
  floor verdicts are green. They are, so the decision is to open the pull request (#519). Merging stays a person's:
  nothing here merges.
- **Lesson (Step 2b):** `REVIEW.md` proposes one candidate (pre-flight the gates a benchmark measurement depends on
  before spending a full run). Under the delegation this agent did not take it to `/pharn-dev-memory-promote`. It is a
  first occurrence with no recurrence yet (L20's bar), so the candidate stays in `REVIEW.md` for a later run to cite.

## Deviations from the plan's wording (advisory)

- `kit/probe.mjs` gained a `time` mode during the build, for the L1 timing control. The path was declared; the
  description in the plan was not updated.
- 35 probe sessions ran (3 of them void and kept as such), not the 12 the plan's table listed. The extra ones are controls and follow-ups the first
  results asked for: G/G2/G3 for git, D1b/D2b/D1c/D2c for the escape without `bypassPermissions`, K1–K3, N1–N6, P-test,
  T-sb2 and H3. All three loops allowed by the brief were used.
- `regression-report.json` was copied into place with `cp`, byte-identical to the helper's stdout (`REGRESSION.md`).
- Machine load was 30–210 throughout. `REGRESSION.md`, `VERIFY.md` and the record say so wherever a duration is cited.

Pointers: `REVIEW.md` (GREEN, 0 floor-gate findings, 5 advisory), `GRILL.md` (4 advisory concerns, each handled in
the build), the record `.dev/measurements/sandbox-probe-2026-11-29.md` (verdict: no-go, with the proposed settings
block and the prerequisites for a go).

Chain ran; the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
