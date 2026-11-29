# GRILL — review-target-total-cap (CORE-596)

Plan: `.dev/features/review-target-total-cap/PLAN.md` · spec-hash: `8566b443…a9167` recomputed, matches the pin ·
**Step 1b lessons declaration: GREEN** (`check-plan-lessons.mjs` exit 0 — L24, L29, L34, L41, L42, L60, L62, L68, L83,
L87 resolve and are referenced in the body; the declaration, never the application).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is
not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 48 (tracing). Not a finding: whether the plan needs or adequately
  declares this is the observability griller's judgment.

## Findings (advisory — each gates nothing)

### comprehension

```yaml
- type: FINDING
  rule_id: P7
  severity: important
  file: ".dev/features/review-target-total-cap/PLAN.md:59"
  problem: "The 1 MiB cap's rationale rests on a context-window size and a characters-per-token estimate, but the plan does not say the code comment must carry that dependence and what would make the cap change."
  evidence: "at the ~4 characters per token `pharn/LIMITS.md §1c` uses as its estimate, 1 MiB is about 262k tokens, more than a 200k-token context window"
```

### error-handling

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/review-target-total-cap/PLAN.md:53"
  problem: "The flag is boolean while `--target` takes the next token as its value, so `--target --allow-large-target` would read the flag as a target path; the plan names no parsing rule for that case."
  evidence: "the override is `--allow-large-target`, a boolean flag"
```

### testability

```yaml
- type: FINDING
  rule_id: P1
  severity: minor
  file: ".dev/features/review-target-total-cap/PLAN.md:1"
  problem: "The override-path test runs real scanners over more than 1 MiB on a loaded machine; the plan does not say how it keeps that test from timing out into a scanner failure that would change the record under test."
  evidence: "the same over-cap target with `allowLargeTarget` (and via the CLI flag) → record written with `total_size_override`"
```

## Axes with no finding

- **a11y, i18n, migrations, privacy:** the change touches no UI, no user-facing strings, no stored schema and no
  personal data; nothing to declare.
- **architecture / coupling (P3):** the cap sits in the emitter that already resolves the target and sizes the scanner
  timeout from the same `targetBytes()`; the checker keeps its existing import from the emitter; no sibling module is
  reached. Fit recognized.
- **documentation:** the new flag and field are documented in both module headers, the `/pharn-review` Step 1b text,
  LIMITS §3a and the CHANGELOG entry. Present.
- **observability:** a refusal on stderr with the numbers, and one stderr line plus a record field when the override
  is used. Adequate for a CLI.
- **performance:** the size sum is the stat pass the timeout already made, moved earlier and reused; a refused run
  spends no scanner time. No scaling risk.
- **security (P2):** the decision reads integers only; the reviewed code cannot set the flag. That only a person's
  answer passes the flag is advisory, and the plan labels it so.
- **Guarantee audit (P0):** every claim is labeled; "a lens reads at most 1 MiB" and "the cap judges value" are struck.

## Summary

The plan is small and its decisions are recorded with reasons. The one important concern is comprehension: the cap's
number is only as durable as its rationale, which depends on a context-window size that varies by model, so the
constant's comment should say so and name the re-derive condition (and that LIMITS §1c's ratio is an estimate). The two
minor ones are a flag-parsing edge and keeping the override test away from the scanner time limit (for example, a
target of many short lines, which the scanners process quickly).

ADVISORY VERDICT: 3 concerns raised (0 blocking-severity, 1 important, 2 minor) — for the human to weigh before
/pharn-dev-build.
