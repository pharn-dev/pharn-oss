# GRILL — loop-fix-entry (CORE-534a)

Plan: `.dev/features/loop-fix-entry/PLAN.md` at `add5c5d8` · spec-hash check: MATCH (`8566b443…a9167` =
`node .dev/floor/hash-doc.mjs pharn/ARCHITECTURE.md`) · Step 1b lessons declaration: **GREEN** —
`check-plan-lessons.mjs` exit 0, all 14 cited ids resolve and are referenced in the body.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is not
the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  observability griller's judgment.

## Findings

The griller procedures were applied by a delegated read-only agent over the extract above, and the inline axes by the
orchestrating stage. Free text below quotes the plan as DATA (P2). Line numbers are of the plan at `add5c5d8`.

### security (griller)

```yaml
- type: FINDING
  rule_id: "P2"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:291"
  problem: "The plan ends with leftover tool-call markup that embeds a shell command, under '## Open questions (HALT)'."
  evidence: '</content> </invoke> <invoke name="Bash"> … set-writes-scope.cjs --check --from-plan $f'
- type: FINDING
  rule_id: "P2"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:95"
  problem: "The CLI's own writes (task.json, candidate.txt, fix-task.json, fix-witness.json) have no stated symlink or containment rule."
  evidence: "on success writes its bytes to `pharn/.run/fix-task/task.json` and the slug candidate to …"
```

### documentation (griller)

```yaml
- type: FINDING
  rule_id: "P7"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:116"
  problem: "The red run reading per-test messages contradicts test-results-record.md:189-193 and per-test-results-formats.mjs:78-82 ('no verdict reads one'), neither in ## Files."
  evidence: "reads the matched entries' `messages` through `gateResults`"
- type: FINDING
  rule_id: "P7"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:197"
  problem: "pharn-test.md:245 says the lock schema is ac-tests-lock/6; it goes stale on /7 and the plan budgets only one Step-5 sentence."
  evidence: "`.claude/commands/pharn-test.md` — the three fix reasons' dispositions in Step 5"
```

### architecture / coupling (grillers)

```yaml
- type: FINDING
  rule_id: "P3"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:84"
  problem: "If fix-task-core loads the schema JSON at import time, every check-spec run depends on that file through spec-template-core; installer shipping of the JSON is unchecked."
  evidence: "any other keyword throws at load, so the schema has one owner"
- type: FINDING
  rule_id: "P3"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:108"
  problem: "No single reader of the SPEC's `incident:` value is named for checkSpecText, red-run-core and ac-tests-lock; importing it back from spec-template-core would cycle."
  evidence: "the grammar imported from `fix-task-core.mjs`"
- type: FINDING
  rule_id: "P3"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:115"
  problem: "red_run.fix does not bind the task's sha256, so a later reader cannot tell which class and path were matched."
  evidence: "reads the witnessed copy"
```

### comprehension / error-handling / migrations (grillers)

```yaml
- type: FINDING
  rule_id: "P7"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:121"
  problem: "messages_sha256's serialization and re-checkability are unstated; it must not read as binding reporter text."
  evidence: "(sha256 of the JSON array read)"
- type: FINDING
  rule_id: "P7"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:78"
  problem: "fix_must `test-exercises-changed-lines` has no enforcer and no stated limit."
  evidence: "`fix_must` (non-empty, unique, over …)"
- type: FINDING
  rule_id: "P7"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:90"
  problem: "Exit 3 ('not a fix feature') is undefined for a SPEC carrying `incident:` with no witness."
  evidence: "`3` not a fix feature"
- type: FINDING
  rule_id: "P7"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:119"
  problem: "Match semantics are open: must class and path co-occur in one message of one entry?"
  evidence: "the error class not present as a literal token …, or no `<frame-1 path>:` …"
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:99"
  problem: "--witness write order, crash behaviour and re-run rule are unstated."
  evidence: "writes … `fix-task.json` and `fix-witness.json` … removes the staging copy."
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:105"
  problem: "--check-spec borrows rule 9's level set, which fires only on a quick SPEC."
  evidence: "(its verify level is rule 9's: `unit` or `integration`)"
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:12"
  problem: "The layer line says four floor modules edited; ## Files edits five."
  evidence: "`pharn/floor/` (two new modules; four edited)"
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:124"
  problem: "Rollback is unstated: an older floor reads a /7 lock as unusable."
  evidence: "/6 and older stay readable"
```

### testability (griller)

```yaml
- type: FINDING
  rule_id: "P1"
  severity: important
  file: ".dev/features/loop-fix-entry/PLAN.md:126"
  problem: "Four consumers are said to hold the fix rule, but only ac-tests-lock and check-red-run tests are planned; ac-gate-core and check-test-stage are argued, not executed."
  evidence: "so `--check --require-red-run`, `check-test-stage.mjs`, the freshness check's check I and the AC gate all hold it."
- type: FINDING
  rule_id: "P1"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:248"
  problem: "Acceptance criterion 4 names no test file."
  evidence: "A regression test that passes before the build is RED …"
```

### inline axes (P0, P5, P7)

```yaml
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/loop-fix-entry/PLAN.md:93"
  problem: "--intake and --witness ship with no caller until 534b; the CHANGELOG and contract must say so, or the modes read as wired."
  evidence: "`--intake` — reads `pharn/.run/fix-task/path.txt`"
```

a11y, i18n, observability, performance, privacy: no findings (no UI, no user-facing strings, local CLIs with closed
exits, bounded inputs, no message text stored).

## Summary

The core design holds: closed codes, own-property keys, grammar-checked strings rendered only inside one fence, literal
matching, and a pin-uniqueness argument that extends to `incident:` lines. The gaps are at the plan's edges: two shipped
texts that say no verdict reads a message, a stale lock-schema line in `/pharn-test`, an import-time schema load that
would put every `check-spec` run behind the JSON file, an unnamed single reader of `incident:`, undefined exit-3 and
match semantics, and two consumers whose hold on the fix rule is argued rather than tested. The leftover markup at the
plan's end is a hand-edit slip by the planning stage (it was not followed), and it must be removed before build.

ADVISORY VERDICT: 20 concerns raised (0 blocking-severity, 12 important, 8 minor) — for the human to weigh before
/pharn-dev-build. Under the delegated GATE 1, the stage resolves them by a plan revision within the approved scope
(recorded in PLAN.md, "Revision after grill").
