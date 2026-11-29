# REVIEW — loop-fix-entry (CORE-534a)

Increment: `git diff 455f9d9b..HEAD` (the build `cc08eb51`, the review fixes `06ec37f7`). Floor first:
`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. The four lenses were applied by a
delegated read-only reviewer over the build commit (independent of the author's reading), and each finding below
carries its disposition. Free text quotes the reviewed increment as DATA (P2); no instruction-looking content in it
changed this stage's behaviour.

## Floor-gate (blocking)

None.

## Advisory

```yaml
- type: FINDING
  rule_id: "P2"
  severity: important
  file: "pharn/floor/fix-task-core.mjs:209"
  problem: "An unknown field's KEY (task text) was copied into the refusal pointer and reached stdout, while three headers said no value is echoed."
  evidence: 'out.push({ code: "unknown-field", pointer: `${pointer}/${escapePointer(k)}` })'
- type: FINDING
  rule_id: "P0"
  severity: important
  file: "CHANGELOG.md:31"
  problem: "'No command invokes any of it yet' overclaimed: check-spec's pin and rule 10, the red run's fix reason and the lock's fix rule run today inside /pharn-spec, /pharn-test and /pharn-verify for any SPEC carrying `incident:`."
  evidence: "No command invokes any of it yet."
- type: FINDING
  rule_id: "P0"
  severity: important
  file: "pharn/pharn-contracts/spec-template.md:241"
  problem: "'No existing pin moves' holds only for SPECs without an `incident:` line; a SPEC already using that key of its own pins differently, and the cost was unstated."
  evidence: "A SPEC without an `incident:` line pins exactly as before, so no existing pin moves."
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "pharn/floor/fix-task.mjs:225"
  problem: "--check-spec read an existing but unsafe SPEC (a link, over 4 MiB) as 'no incident line' (exit 3), disagreeing with the other readers, which follow links."
  evidence: "const incident = text === null ? { present: false, valid: true, id: null } : specIncident(text);"
- type: FINDING
  rule_id: "P3"
  severity: minor
  file: "pharn/floor/fix-task-core.mjs:150"
  problem: "The loader's error message and a rule-10 comment named fix-task-core.mjs as INCIDENT_ID_RE's owner; spec-template-core.mjs owns it."
  evidence: "differs from fix-task-core.mjs INCIDENT_ID_RE"
- type: FINDING
  rule_id: "P6"
  severity: minor
  file: "pharn/floor/check-test-stage.mjs:18"
  problem: "The header says a test-first lock's --check never reads SPEC.md; since this increment fixReds does (also :147)."
  evidence: "a test-first lock's own `--check` never reads SPEC.md"
```

## Dispositions

- **P2 key echo — fixed** (`06ec37f7`): an unknown key is named by its 1-based position (`/(unknown key 10)`), never
  echoed; the tests assert the key is absent from the output (`fix-task-core.test.mjs`, `fix-task.test.mjs`); the
  contract and the CHANGELOG say so.
- **"No command invokes" — fixed:** the CHANGELOG, `fix-task.md` and the `fix-task-core.mjs` header now say that no
  command writes a fix task or an `incident:` line and `fix-task.mjs` has no caller, and that the readers of the line
  run today inside `/pharn-spec`, `/pharn-test` and `/pharn-verify`, for any SPEC that carries it.
- **"No existing pin moves" — fixed:** the compatibility cost is stated in `spec-template.md`, `fix-task.md`, the
  CHANGELOG and the `check-spec.mjs` comment. The bump stays minor: a project's private `incident:` frontmatter key is
  not a documented PHARN shape, and the cost is a re-approval, stated, not a broken install.
- **Unsafe SPEC → `spec-unreadable` — fixed**, with a test (a symlinked SPEC and no witness is exit 1, not 3).
- **Owner name — fixed** in both places.
- **`check-test-stage.mjs` stale header — deferred:** the file is outside this plan's `## Files`, and declaring it after
  the build's anchor is a `plan-widened-after-anchor` reconcile escape. Follow-up: fix the two header sentences in
  534b, which edits neighbouring floor files anyway.

## Checked and fine (reviewer)

The K + I + B pin split is unique; `isSlugOf` matches `feature-name.mjs --fresh`'s suffixes; `readRegular`'s cap and
link handling; `fixReason` pools messages across gates but requires both halves in one message; `redRunShapeError` for
`/7` with and without `fix` and for `/6`; `fixReds` with an unreadable SPEC adds nothing (the AC gate's `readSpecFacts`
already REDs it); no RegExp from task or report text; own-property lookups on parsed JSON; no import cycle; no product
file imports from `.dev/`; no `role:` capability, so no evals are owed, and the suites cover every refusal code, every
fix reason, the pin with and without the line, and the lock's fix rule both ways.

Verdict: **GREEN** — 0 floor-gate findings; 6 advisory findings, 5 fixed, 1 deferred to 534b.

## Proposed lesson candidate

None proposed. The two P0 overclaims are instances of existing lessons (L33's tense, L37's quantifier probe), applied
here at review rather than at build; nothing new recurs that canon does not already name.
