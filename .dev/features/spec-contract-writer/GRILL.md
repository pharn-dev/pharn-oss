# GRILL — spec-contract-writer

Plan: `.dev/features/spec-contract-writer/PLAN.md` · spec-hash: GREEN (recomputed
`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167` equals the pin) · Step 1b lessons declaration:
GREEN (`check-plan-lessons.mjs` exit 0 — applied_lessons L7, L8, L23, L29, L35, L36, L39, L43, L62, L65, L83, L86,
L87; the declaration, never the application).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13), two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions true — lines 175 (revert). Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

Migrations griller: line 175 is the loop's Draft revert of the SPEC, not a data migration; the contract is a new
file with no prior format to migrate (a feature from before 7.36.0 has none, and `--complete` writes it whole).

## Findings

### documentation / single source (P4, P6)

```yaml
- type: FINDING
  rule_id: P4
  severity: important
  file: ".dev/features/spec-contract-writer/PLAN.md:197"
  problem: "Extending ownArtifacts widens the documented meaning of the ac-artifact-in-plan RED, but the two places that define it for a reader (ac-tests.md's 'And one more, since 6.31.0' paragraph and pharn-plan.md's 'Never name this feature's AC-TESTS.md or AC-TESTS.lock.json' item) are not in ## Files, and the RED's message says the AC gate judges the build against the named file, which is false for the contract."
  evidence: "`pharn/floor/check-ac-tests.mjs` — `ownArtifacts` names the contract (L65) — layer floor"
```

Checked live: `pharn/pharn-contracts/ac-tests.md:121-122` and `.claude/commands/pharn-plan.md:345-346` name only the
mapping and the lock; `check-ac-tests.mjs:289-291` words the message for the lock. No test pins either sentence
(grep over `*.test.*`). Resolution adopted before build: add both files to `## Files` with a one-clause extension
each, and word the RED message so it names the contract's own reason (pharn-ci compares against it) rather than the
AC gate.

### testability (P1)

```yaml
- type: FINDING
  rule_id: P1
  severity: important
  file: ".dev/features/spec-contract-writer/PLAN.md:199"
  problem: "The ajv test skips when ajv cannot be resolved, which is right for the stdlib-only floor workflow, but nothing in the tree fails if the npm-ci CI job also skips it, so the schema could go unvalidated on every run and stay green."
  evidence: "ajv validation of full + quick contracts, mutants agree, schema ↔ floor key-set binding, install-manifest listing; skips without the dev toolchain"
```

Resolution: the skip condition is exactly "`ajv` does not resolve", printed with the reason; after push, the `ci.yml`
job log (it runs `npm ci` first) is read for the test's pass lines, and a skip there is a RED for the PR (the
orchestrator's GATE 1 requirement 1). The stdlib-only binding half (schema key sets ↔ floor constants) needs no ajv
and runs everywhere.

### guarantee audit (P0)

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/spec-contract-writer/PLAN.md:138"
  problem: "When an amend re-pins the SPEC but --start then fails, the earlier contract stays on disk with the old pin, and /pharn-test's --complete reports approved-part-changed, a kind that reads as tampering when the cause is a skipped --start."
  evidence: "if a contract exists, its approved part must be byte-equal (canonical) to that, else RED `approved-part-changed`"
```

Resolution: the `approved-part-changed` line names both readings and the remedy (re-run `/pharn-spec` Step 5's
`--start`, which regenerates the approved part from the pinned SPEC). No behaviour change.

### honest scope (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/spec-contract-writer/PLAN.md:125"
  problem: "The schema and validator define an optional scope part that no writer produces in this increment."
  evidence: "The schema also defines an OPTIONAL `scope {allowed: [glob], forbidden: [glob]}` (D4, for CORE-539); nothing writes it in 7.36.0"
```

Accepted as scoped: D4 fixes the shape and CORE-539 (7.37.0) is stacked on this branch to write it; defining it in
the first schema draft avoids a schema revision one release later.

### determinism / reconcile (P5, L39)

```yaml
- type: FINDING
  rule_id: P5
  severity: minor
  file: ".dev/features/spec-contract-writer/PLAN.md:90"
  problem: "A run that re-runs /pharn-spec or /pharn-test inside the build window (an amend) now rewrites two pre-anchor artifacts instead of one; the plan relies on the contract inheriting the lock's classification rather than stating what reconcile reports then."
  evidence: "reconcile does NOT (`pre_anchor_artifacts`: a build-window change stays visible), and the fingerprint INCLUDES it"
```

Accepted: the contract is written by the same two stages, at the same points, as the lock, so it is visible in
exactly the windows the lock is and adds no new reconcile outcome.

### trust (P2) and coupling (P3)

No findings. The SPEC body and lock test ids are read as data (AC-id regex, frontmatter scalars, verbatim copy of
already shape-checked test ids); refusals print through a total `shown()`. The new module imports floor siblings
(`ac-tests-lock.mjs`, `spec-template-core.mjs`, `frontmatter-core.mjs`, `shelled-verdict-core.mjs`) as every floor
checker does; the contract doc sits in `pharn-contracts` and imports nothing.

## Summary

The design is sound and matches D1–D8. The one gap worth fixing before build is documentary: the L65 extension
changes what `ac-artifact-in-plan` means, so the contract and the plan command that define that RED must say so,
and its message must give the contract's real reason. The ajv skip needs a CI-log check after push. The remaining
three are wording or accepted scope.

ADVISORY VERDICT: 5 concerns raised (0 blocking-severity, 2 important, 3 minor) — for the orchestrator (delegated)
to weigh before /pharn-dev-build. The Step 1b floor verdict above is separate and GREEN.
