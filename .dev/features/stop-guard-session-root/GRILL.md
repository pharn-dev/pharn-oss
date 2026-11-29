# GRILL — stop-guard-session-root

Plan: `.dev/features/stop-guard-session-root/PLAN.md`. Spec hash: `pharn/ARCHITECTURE.md` hashes to
`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`, equal to the plan's pin. Step 1b lessons
declaration: **GREEN** (`check-plan-lessons.mjs` exit 0 — L26, L31, L45, L68, L87, L88 resolve and are referenced).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13), two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings

### error-handling (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/stop-guard-session-root/PLAN.md:53"
  problem: "A throw under the session's tree (an unreadable state directory there) ends the stop open before the launch tree is looked under, so a fault in one tree can switch off the guard for a run open in the other."
  evidence: "A throw under either root fails the whole stop open (the guard's existing catch)."
```

Weighed: per-root error handling would keep the launch tree's verdict, but the only actor who can plant such a fault
is one with `Bash`, who can already `--close` the marker or delete it (the stated `pharn/LIMITS.md §6` residual). The
plan keeps the guard's single catch and executes the case (the fault test). Advisory; no change asked.

### documentation (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/stop-guard-session-root/PLAN.md:52"
  problem: "The plan does not say that the block counter (stop-blocks.json) is now written under whichever root the owing run was found in, so the guard can write under the session's tree, not only under the tree it starts in."
  evidence: "`owingRun()`, the counter, the messages and every bound are unchanged and hold per root."
```

The write lands in `pharn/.run/pharn-loop/<name>/` of the tree that holds the marker, beside the marker itself, and
`pharn/.run/` is gitignored, so it is outside the reconciled set. Build: say so in the CHANGELOG entry.

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/stop-guard-session-root/PLAN.md:66"
  problem: "The test file's header and CLI section comment say the CLI is spawned with cwd = Claude's directory, the belief the measured session disproved; the new cases spawn it from the main checkout, so the old comment would mislead."
  evidence: "`.claude/hooks/require-loop-record.test.cjs` — eight new cases"
```

Build: correct the two comments in the test file (it is in `## Files`).

### security (P2)

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/stop-guard-session-root/PLAN.md:55"
  problem: "After a Bash cd into a tree someone else controls, a marker planted there with this session's id makes the guard refuse the turn end, up to K times per run."
  evidence: "a second root can only ADD a block, and only for a marker carrying this session's id"
```

Bounded by the K-per-run budget (default 3, at most 7), after which the stop is allowed with a `systemMessage`, and
the person can interrupt. The block reason quotes only a relative record path, never the tree. Advisory; no change.

### Axes with no finding

- testability (P1): presence recognized — eight cases, a negative control, seven fail against the 7.26.2 hook.
- architecture / coupling (P3): fit recognized — a third pinned copy of `payloadCwd()` follows the `workTreeRoot()`
  precedent (a shared module would be a new control-surface file); no new shared state between modules.
- comprehension (P7): rationale recognized — the plan says why the union of two roots needs no `sessionRoot()`
  exceptions.
- performance (P7): no scaling risk — at most two `readdir` calls per Stop event.
- observability (P6): the guard's output channel is unchanged; no new operational surface.
- a11y, i18n, privacy, migrations: the change touches no UI, user-facing text, personal data or persisted schema.

## Summary

The plan is a narrow root-selection change with its bound stated. The four concerns are minor: one fail-open choice
under faults (weighed, kept), two documentation gaps the build can close inside `## Files` (the counter location in
the CHANGELOG, two stale test-file comments), and one bounded nuisance-block route after a `cd`.

ADVISORY VERDICT: 4 concerns raised (0 blocking-severity, 4 advisory) — for the human to weigh before
/pharn-dev-build.
