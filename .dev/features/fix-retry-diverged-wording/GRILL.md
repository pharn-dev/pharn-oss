# GRILL — fix-retry-diverged-wording

Plan: `.dev/features/fix-retry-diverged-wording/PLAN.md` · spec-hash: recomputed
`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`, equal to the plan's pin · Step 1b lessons
declaration (`check-plan-lessons.mjs`, FLOOR): **GREEN**, exit 0 — "all 5 cited id(s) resolve … and are referenced in
the plan body".

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13), two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 17 (tracing), 56 (tracing), 77 (tracing). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings (advisory — none gates `/pharn-dev-build`)

### Inline axis — guarantee audit (P0)

- type: FINDING
  rule_id: "P0"
  severity: minor
  file: ".dev/features/fix-retry-diverged-wording/PLAN.md:38"
  problem: >-
  The new sentence "An older commit that the run's commit builds on is fast-forwarded, and the draft opens" holds
  only when the server accepts a fast-forward; a branch rule or pre-receive hook on `pharn-loop/*` could still
  refuse it, which loop-publish also reports as exit 3. The probe ran against a bare remote with no such rule.
  evidence: "An older commit that the run's commit builds on is fast-forwarded, and the draft opens."

### testability griller (P1)

Presence recognized: the plan's trace, probe and guarantee audit name how each claim is checked (the existing control
test for the diverged case; a recorded probe for the fast-forward case).

- type: FINDING
  rule_id: "P1"
  severity: minor
  file: ".dev/features/fix-retry-diverged-wording/PLAN.md:104"
  problem: >-
  The fast-forward claim the doc gains rests on one scratch probe that is not committed, so nothing re-checks it;
  the plan says so and keeps it advisory, and the brief limits new tests, so this is a stated gap, not a hidden one.
  evidence: "probed once this run against loop-publish's own argv, not pinned by the suite"

### Other grillers

a11y, architecture, comprehension, coupling, documentation, error-handling, i18n, migrations, observability,
performance, privacy, security: no finding. The plan changes one doc paragraph, one test name, one test comment and adds
one CHANGELOG entry; it adds no public surface, data, dependency, schema, runtime path or input. The observability scan
hits are the word "trace" (a code reading), not tracing.

## Summary

The plan narrows an overclaim to what the code and a probe show, sweeps the claim class with a hit list (L75), and
keeps the product surface untouched, so no bump. The two concerns are both minor: the fast-forward half of the new
sentence is git's default that a server rule can override, and it is not test-pinned. Either can be handled in the
build's wording ("as a plain push is") without widening scope.

ADVISORY VERDICT: 2 concerns raised (0 blocking-severity, 2 advisory) — for the human to weigh before /pharn-dev-build
