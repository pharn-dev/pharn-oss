# GRILL — contract-scope-pin (CORE-539)

Plan: `.dev/features/contract-scope-pin/PLAN.md` (commit `b713ec96`). Spec-hash check: `pharn/ARCHITECTURE.md` hashes
to `8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`, equal to the plan's pin. Step 1b lessons
declaration: **GREEN** (`check-plan-lessons.mjs` exit 0, 14 cited ids resolve and are referenced in the body).

GATE 1 was decided by the orchestrator model under the user's delegation (2026-12-07): D-539-1..5 accepted as
written, D-539-3 kept strict with two conditions — the `/pharn-plan` template sentence lands in this change, and the
refusal names the offending item; D-539-2 must update every test and command line that pinned the old bootstrap exit 3
and the CHANGELOG must say the behavior changed.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is
not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions true — lines 154 (revert). Not a finding: whether the plan needs or adequately
  declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  observability griller's judgment.

## Findings

### Inline — trust / determinism

```yaml
- type: FINDING
  rule_id: P5
  severity: important
  file: ".dev/features/contract-scope-pin/PLAN.md:119"
  problem: "The forbidden list is read by pathsFromPlanFiles under a synthetic `## Files` heading, whose refusals name line numbers only; under a synthetic heading those numbers are offset from the PLAN's, and the orchestrator's GATE-1 condition is that the refusal names the offending item."
  evidence: "read by `pathsFromPlanFiles` over that section's lines under a synthetic `## Files` heading"
```

Remedy adopted for the build: the synthetic document keeps the PLAN's line array, with every line outside the
subsection blanked and the subsection's heading line replaced by `## Files`, so the reader's line numbers ARE the PLAN's
line numbers; the refusal then quotes each line it names through `shown()` (a placeholder or unexpressible entry is
quoted the same way).

```yaml
- type: FINDING
  rule_id: P5
  severity: minor
  file: ".dev/features/contract-scope-pin/PLAN.md:129"
  problem: "The setter's refusal and a setter crash both exit 1, so a crash reads as plan-scope-refused; fail-closed (the build's own setter would stop too), but the bound should be stated in the module header."
  evidence: "`plan-scope-refused` (the setter's `--check` exits non-zero on PLAN.md or AC-TESTS.md)"
```

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/contract-scope-pin/PLAN.md:153"
  problem: "The gate reason `contract-scope-changed` also covers a derivation RED (the PLAN no longer derives a scope at all), so its detail line must say 'differs from, or no longer derives' rather than only 'changed'."
  evidence: "1 with a `RED — ` line → `RED contract-scope-changed`"
```

### testability (P1)

Presence recognized: the AC → test table maps each ticket AC to a named suite, and the refusal kinds each get a
mutation. One gap:

```yaml
- type: FINDING
  rule_id: P1
  severity: important
  file: ".dev/features/contract-scope-pin/PLAN.md:183"
  problem: "CI's pharn-ci diff-coverage gate counts in-process coverage only; spec-contract.mjs's new derivation and mode functions must be exercised in-process (exported), not only through the spawned CLI that check-test-stage shells."
  evidence: "`pharn/floor/spec-contract.test.mjs` — every scope RED kind, the glob production list, byte identity, bootstrap, quick, legacy, `--check-scope` both ways"
```

### performance (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/contract-scope-pin/PLAN.md:151"
  problem: "check-test-stage now spawns spec-contract.mjs, which spawns the setter once or twice, after every loop build (check-loop-fresh check I); a few hundred milliseconds per iteration — acceptable, worth a line in the guide."
  evidence: "After a `READY test-first` or `READY bootstrap` reading (never on legacy), shell `spec-contract.mjs --check-scope`"
```

### architecture / coupling (P3)

No finding: `check-test-stage.mjs` keeps shelling children and owning only the branch; the scope derivation lives once
in `spec-contract.mjs`, which imports only floor cores already in its graph (`plan-files-core`, `ac-tests-core`,
`ac-tests-lock`). The contract check sits in the test-stage gate because the contract's scope is written by
`/pharn-test`; that is one reason to change ("the test stage's evidence still holds").

### error-handling, security, privacy, observability, migrations, a11y, i18n, documentation, comprehension

Error handling is declared (closed RED/UNUSABLE/NOT-APPLICABLE kinds per mode). Security: the PLAN's paths stay data
(fixed setter argv, lstat only, `shown()` quoting) — no concern. Privacy, observability, migrations (the scanner's
"revert" hit is the remedy text "revert the PLAN edit", not a schema change), a11y and i18n do not apply to a floor
CLI. Documentation/comprehension: the contract doc, the guide and the CHANGELOG are in `## Files` — no finding.

## Summary

The plan is coherent; the one important trust/determinism gap (the refusal must name the offending item with the
PLAN's own line numbers) has a mechanical remedy adopted above, and the coverage note shapes the test file. The minor
items are wording and stated bounds.

ADVISORY VERDICT: 5 concerns raised (2 important-severity, 0 blocking, 3 minor) — for the human to weigh before
/pharn-dev-build.
