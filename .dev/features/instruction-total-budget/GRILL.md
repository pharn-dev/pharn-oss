# GRILL — instruction-total-budget (Linear CORE-595)

Plan: `.dev/features/instruction-total-budget/PLAN.md` · spec-hash: MATCH
(`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`) · Step 1b lessons declaration: GREEN
(`check-plan-lessons.mjs` exit 0; L15, L29, L35, L41, L62, L65, L67, L68, L80, L88 resolve and are referenced in the
body).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is
not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  observability griller's judgment.

## Findings

### architecture / comprehension (P3)

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: ".dev/features/instruction-total-budget/PLAN.md:65"
  problem: "One gate id, `instruction-growth`, now carries two budgets, so a failing_gates entry no longer names its cause; a reader must open the gate's output to see `exceeded`."
  evidence: "the cost: the gate keeps the name `instruction-growth` while also judging the total."
```

The plan accepts this at GATE 1 for zero wiring churn (no new reserved id, no `ci.yml` edit). The build should make
the cause findable without the JSON: the `pharn-verify.md` bullet and the CONTRIBUTING section must say the gate also
fails on the total, and `exceeded` must be present on every decided document (`[]` when within), never only on `over`.

### error-handling (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: important
  file: ".dev/features/instruction-total-budget/PLAN.md:77"
  problem: "In a project whose always-loaded rules live in a submodule, setting a cap below the readable bytes' excess makes the gate exit 2 on every verify, and /pharn-verify reads any non-zero gate exit as FAIL, so the cap is unusable there."
  evidence: "otherwise → exit 2 with a new reason code `submodule-unmeasured` (never `within` over an unread part)"
```

Fail-closed is the right direction (P0), but the plan should say in the shipped prose (core header, LIMITS already
says it) that the remedy is to remove the key, since no cap value can make such a set measurable. Not a blocker.

### performance / cost (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: important
  file: ".dev/features/instruction-total-budget/PLAN.md:60"
  problem: "A /pharn-loop whose base set is already over its cap fails verify on every iteration and runs to its iteration cap, paying a full regress+verify per iteration for a failure no iteration can fix."
  evidence: "A loop whose base set is over the cap will FAIL verify every iteration — stated as a bound"
```

The plan states the bound and defers an entry stop under P7 with a reopen condition. Recorded so the reopen trigger is
traceable: the first observed run that burns iterations on `exceeded: ["total"]` is the trigger.

### testability (P1)

Presence recognized: `## Evals to write (P1)` names CLI, verify-script and core tests, each property with a control.
One gap to cover at build, no finding: the acceptance criterion "the document carries the total and the cap" should be
asserted on BOTH an `over` and a `within` document (the plan names it on `over` only), and the `exceeded` order must be
asserted as `EXCEEDED` order when both fail.

### security (P2), coupling (P3), documentation, observability, privacy, i18n, a11y, migrations, comprehension

No findings. The only new untrusted input is one integer from the base commit's `pharn.config.json`, admitted by a
safe-integer test and quoted through `shown()` (trust audit present). No new module edge: the cap lives in the two files
that already own the threshold. a11y / i18n / migrations do not apply (no UI, no strings, no schema). Documentation
targets are named in `## Files` (pharn-verify.md, floor-gates.md, CONTRIBUTING.md, CHANGELOG, LIMITS via the
human-applied patch, committed as 97c52828 before the build).

## Summary

The plan is a small, additive extension of one shipped checker: one optional key, read at the base commit like the
growth threshold, decided in the same verdict. The concerns are about legibility (one gate name, two causes) and two
stated bounds that can each make the gate permanently red for a project that sets a cap it cannot meet (an over-cap
base, an unread submodule). Both are fail-closed and stated; neither has a recorded failure yet.

ADVISORY VERDICT: 3 concerns raised (0 blocking-severity, 3 advisory: 2 important, 1 minor) — for the human to weigh
before /pharn-dev-build. GATE 1 was already decided by the orchestrator under the user's delegation.
