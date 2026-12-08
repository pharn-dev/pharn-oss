# GRILL — fix-retry-ff-wording

Plan: `.dev/features/fix-retry-ff-wording/PLAN.md` · spec-hash: recomputed
`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`, equal to the plan's pin · Step 1b lessons
declaration (`check-plan-lessons.mjs`, FLOOR): **GREEN**, exit 0.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13), two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 15 (tracing). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings (advisory — none gates `/pharn-dev-build`)

### comprehension griller (P7)

- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/fix-retry-ff-wording/PLAN.md:28"
  problem: >-
  "In either case" follows a paragraph that now names three cases (same commit, diverged, older commit), and the
  sentence just before it is the diverged one, which already opens no pull request; a reader can take "either" to
  mean diverged and fast-forward. Name the two cases it covers.
  evidence: "In either case the push or the pull request can still fail for another reason (exit 3 or 4)."

### testability griller (P1)

Presence recognized: the guarantee audit ties each clause to a test (diverged control, the exit-4 attempt) or to the
recorded probe. No finding.

### Other grillers

a11y, architecture, coupling, documentation, error-handling, i18n, migrations, observability, performance, privacy,
security: no finding. One doc sentence and one CHANGELOG entry change; no public surface, data, input or runtime path.
The observability scan hit is the word "trace".

## Summary

The plan corrects a real over-promise against the code's exit classes and keeps the product surface untouched. One
minor wording concern: say which two cases the failure caveat covers.

ADVISORY VERDICT: 1 concern raised (0 blocking-severity, 1 advisory) — for the human to weigh before /pharn-dev-build
