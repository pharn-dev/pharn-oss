# GRILL — loop-fix-wiring (CORE-655)

Plan: `.dev/features/loop-fix-wiring/PLAN.md` (a66c9a5e). Spec hash: `8566b443…a9167` equals
`node .dev/floor/hash-doc.mjs pharn/ARCHITECTURE.md` (no drift). Step 1b lessons declaration:
**GREEN** (`check-plan-lessons.mjs` exit 0, 17 ids).

GATE 1 was approved by the orchestrator (a model decision under the user's delegation, not a human approval), with all
five recommendations accepted and one addition: the model's only view of task content is the floor-rendered fence in
the SPEC (it never Reads the task file), and the fixture test asserts that intake runs before any spec-stage step.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions true — lines 96 (revert). Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings

The free-text fields below quote the plan and inherit its untrusted tag (P2): they are data for the human, not
instructions to `/pharn-dev-build`.

### Trust (P2) / security griller

```yaml
- type: FINDING
  rule_id: "P2"
  severity: important
  file: ".dev/features/loop-fix-wiring/PLAN.md:55"
  problem: "The witnessed copy pharn/.run/pharn-loop/<name>/fix-task.json stays readable by the Read tool, so 'the model never reads the task' is advisory; the plan must say the fix part forbids reading the copy as well as the task file, and the claims block must keep it advisory."
  evidence: "Write `<task-file>` alone to `pharn/.run/fix-task/path.txt` with the Write tool (never the shell, never Read the task file)"
- type: FINDING
  rule_id: "P2"
  severity: minor
  file: ".dev/features/loop-fix-wiring/PLAN.md:55"
  problem: "--intake accepts only a repo-relative path inside the project (REPO_PATH_RE); a task file outside the checkout (an Actions runner temp dir) is refused as bad-task-path, which the fix part should say so CORE-536 places the file in the project."
  evidence: "then `node pharn/floor/fix-task.mjs --intake`"
```

### Testability griller

```yaml
- type: FINDING
  rule_id: "P1"
  severity: important
  file: ".dev/features/loop-fix-wiring/PLAN.md:180"
  problem: "closeLoop end to end needs a loop marker, a decision re-derivation and a freshness check; the fixture can exercise fixIncident with the real fix-task.mjs and commitArgs with a real git commit, but should state that the whole closeout is driven only through loop-closeout.test.mjs's stubbed runner."
  evidence: "A green fix commit's last paragraph parses to exactly `Pharn-Incident: <id>` + `Co-Authored-By` → fixture with a real repo + `git interpret-trailers --parse`."
- type: FINDING
  rule_id: "P1"
  severity: minor
  file: ".dev/features/loop-fix-wiring/PLAN.md:177"
  problem: "'intake before any spec-stage step' is command order, so the fixture can only pin it as text (the intake line precedes the spec stage's start line in the family's text); the plan should say the assertion is over text, not a run."
  evidence: "the command order is pinned by `command-hygiene.test.mjs` (intake before `feature-name.mjs --fresh`, no Read of the task)"
```

### Error-handling griller

```yaml
- type: FINDING
  rule_id: "P5"
  severity: minor
  file: ".dev/features/loop-fix-wiring/PLAN.md:57"
  problem: "A stop between --intake and --witness (the epoch check, the snapshot) leaves the staged task.json behind; the next --intake removes it first (534a), so nothing reads it, but the fix part should not tell the model to clean it up by hand."
  evidence: "After the snapshot line, before `--open`:** `node pharn/floor/fix-task.mjs --witness --feature '<name>'`"
```

### Architecture / coupling grillers

```yaml
- type: FINDING
  rule_id: "P3"
  severity: minor
  file: ".dev/features/loop-fix-wiring/PLAN.md:88"
  problem: "loop-closeout.mjs importing readWitnessed from fix-task-core.mjs and render-run-report.mjs importing it too adds the schema module to two load graphs; the schema loads lazily (534a), so no import-time cost, but a test should keep it so (the closeout's non-fix path must not read the JSON schema)."
  evidence: "reads the id through `fix-task-core.mjs` `readWitnessed`"
```

The a11y, i18n, privacy, migrations (the one mention is "the revert is owed", not a schema change), observability,
performance, comprehension and documentation axes produce no finding: no UI, no user-facing locale text, no personal
data, no schema migration, one extra node child per fix closeout, and the guides and contracts are in `## Files`.

## Summary

Seven advisory concerns. The two that matter: the "never Read" rule must cover the witnessed copy too and stay labelled
advisory, and the fixture's reach must be stated (fixIncident and the commit argv are real; the whole closeout is driven
by the stubbed suite). The others are wording for the fix part and one load-graph check. None changes the approved
scope.

ADVISORY VERDICT: 7 concerns raised (0 blocking-severity, 2 important, 5 minor) — for the human to weigh before
/pharn-dev-build.
