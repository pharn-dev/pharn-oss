# GRILL — loop-publish-followups

Plan: `.dev/features/loop-publish-followups/PLAN.md` · spec hash: matches the pin
(`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`) · Step 1b lessons declaration
(`check-plan-lessons.mjs`, FLOOR): **GREEN**, exit 0 — L1, L15, L35, L41, L60, L67, L77, L81 resolve and are referenced
in the body.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is
not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 62 (logging). Not a finding: whether the plan needs or adequately
  declares this is the observability griller's judgment.

## Findings

### security (P2)

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/loop-publish-followups/PLAN.md:45"
  problem: "The planned argv passes the host as a separate token after --hostname; HOST_RE admits a leading '-', so a host such as '-x' would sit where an option can be parsed. Pass it as one token, --hostname=<host>, so the value can never be read as a flag."
  evidence: "gh api graphql --hostname <host>"
```

### error-handling (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/loop-publish-followups/PLAN.md:58"
  problem: "GraphQL can answer HTTP 200 with both `data` and `errors` (a partial result); the plan reads any `errors` key as gh-failed. That is the safe direction (refuse, nothing pushed), but the test table should include the partial-result shape explicitly so the choice is pinned, not incidental."
  evidence: "not JSON, not a plain object, an `errors` key"
```

### testability (P1)

Presence recognized: a new suite for the core, the moved assertions, the label table, and the stub-binary runs. Layer
2 note (no finding): the one-owner scan should also cover a re-export (`export { isLoopBranchOf } from`), not only a
definition, or a later re-export from `loop-closeout.mjs` would pass it.

### architecture / coupling (P3)

Fit recognized: the new core sits in `pharn/floor/` beside its three consumers, imports nothing, and removes an import
of a module with a large load graph from two of them. No sibling-root reference. Clean seams recognized.

### observability (P6)

The change needs no new observability: the publish step's log keeps one `── <step> (exit N)` header per network call;
the header text changes from `gh label list` to `gh label lookup`. Presence recognized; no finding.

### Other grillers

a11y, i18n, privacy, migrations, performance, comprehension, documentation: nothing in scope — no UI, no user text, no
personal data, no schema, one request instead of a paged list. The documentation axis is met by the planned
`docs/pipeline.md` and floor-guide edits (L1).

## Summary

Two minor concerns, both small changes to how the 3a argv and its tests are written: pass the host as one
`--hostname=<host>` token, and pin the partial-result GraphQL shape (`data` plus `errors`) as a `gh-failed` fixture.
One test note: make the one-owner scan see re-exports too.

ADVISORY VERDICT: 2 concerns raised (0 blocking-severity, 2 advisory minor) — for the human to weigh before
/pharn-dev-build. The Step 1b floor verdict above is reported separately and is not part of this count.
