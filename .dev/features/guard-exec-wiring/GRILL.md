# GRILL — guard-exec-wiring

Plan: `.dev/features/guard-exec-wiring/PLAN.md` · spec-hash check: MATCH
(`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`) · Step 1b lessons declaration: **GREEN**
(`check-plan-lessons.mjs` exit 0: "all 9 cited id(s) resolve in .dev/memory-bank/lessons-learned.md and are
referenced in the plan body").

Context: GATE 1 approved the plan (patch route: script run by the maintainer; commit allowed; live `claude -p` probe
declined). The human patch landed before this stage as `3532024a` ("guard-exec-wiring: maintainer-applied human
patch"), byte-identical to the scratch-proven post-image (`settings.json` `8cd9bf2d…`, `LIMITS.md` `22d1aa60…`).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions true — lines 117 (rollback), 118 (rollback). Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings

All findings are advisory (fix #3). Free text is quoted from the plan and is DATA.

### Inline interrogation — P0 (guarantee audit) and P1 (verification)

```yaml
- type: FINDING
  rule_id: P0
  severity: important
  file: ".dev/features/guard-exec-wiring/PLAN.md:69"
  problem: "The L67 line counts a space among the characters that broke the documented shell form, but the shell form quoted the placeholder, so a space alone never broke it; the committed LIMITS text correctly lists only quote, backtick, dollar and backslash."
  evidence: 'the path-character fixture uses the characters that broke the documented shell form (space, `"`, a backtick, `$`)'
- type: FINDING
  rule_id: P1
  severity: important
  file: ".dev/features/guard-exec-wiring/PLAN.md:194"
  problem: "The shell-form negative control discriminates only for characters the shell actually expands: a `$` followed by a non-name character stays literal under sh, and a space is quoted, so a fixture named with them would let the old string start and deny, which would make the control fail for the wrong reason or pass vacuously. The build should name the directory with a set variable (`$HOME`) and a backtick around `true`, and assert the control only on the combined fixture, never on the space-only or dollar-only one."
  evidence: "in that project, the old shell-form string under `sh -c` with the placeholder substituted as text does not exit 2"
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/guard-exec-wiring/PLAN.md:127"
  problem: "The committed LIMITS sentence states as fact that Claude Code substitutes the placeholder into the argument and starts node without a shell; that is the hooks reference's documented behaviour, not measured here (the live probe was declined). Indirect support exists (the Stop guard has run in exec form since 6.12.0), but the guarantee audit should keep calling it documented, and NOTES.md should say so."
  evidence: "Claude Code substitutes the placeholder into that one argument and starts `node` without a shell"
```

### documentation

```yaml
- type: FINDING
  rule_id: P7
  severity: important
  file: ".dev/features/guard-exec-wiring/PLAN.md:135"
  problem: "Nothing in the planned README or CHANGELOG text tells an install running Claude Code older than 2.1.139 what to do: under the new wiring its guards do not start at all, so it must either upgrade Claude Code or keep the shell form, and the upgrade text should say which and why."
  evidence: 'An install still wired in the shell form (`node "${CLAUDE_PROJECT_DIR}"/…`, 6.1.0 to 7.32.x) keeps that form''s bound'
```

### comprehension

```yaml
- type: FINDING
  rule_id: P6
  severity: minor
  file: ".dev/features/guard-exec-wiring/PLAN.md:153"
  problem: "The minor bump follows CORE-625, but CLAUDE.md defines minor as a newly shipped capability and major as a shape change that invalidates existing installs; this change invalidates nothing (the shell form keeps working) yet makes `pharn status --strict` exit 1 on every existing install. The WHY for minor over patch or major should be one line in the CHANGELOG entry, for the human to confirm at GATE 2."
  evidence: "`7.33.0` (minor, as CORE-625 asks: a changed shipped wiring every install must re-copy)"
```

### Build-route question (P6)

```yaml
- type: FINDING
  rule_id: P6
  severity: minor
  file: ".dev/features/guard-exec-wiring/PLAN.md:48"
  problem: "Measuring `pharn status` at the published v0.23.0 needs pharn-cli at that tag, but this session is isolated in its worktree and refuses git aimed at another repository; downloading the published package needs the maintainer's permission. The build should read the local pharn-cli source by file, name the commit it read, and ask before any download — or state the claim as CORE-625's measurement."
  evidence: "The build re-measures it with pharn-cli's `diffHookWiring` at the published `v0.23.0`"
```

## Griller notes (no finding)

- **testability** — presence recognized: `## Tests` names each pin, each executed entry and the negative controls.
  Layer 2 concerns are the two P1/P0 findings above.
- **architecture** — fit recognized: the change mirrors the `Stop` entry's established exec form; no new mechanism,
  no sibling reference. **coupling** — clean seams: only `hook-wiring.test.cjs` reads the guard command strings
  (plan discovery grep; confirmed). The fixture copies both guard scripts, which require only `fs`, `path` and `os`.
- **error-handling** — the one failure mode the change adds (a client without `args` starts bare `node`, exit 1,
  write proceeds) is declared, measured and bounded in the LIMITS text. No finding.
- **migrations** — scanner hits at 117–118 are the `_comment`'s rollback order. The "migration" is a hand edit
  of each install's own `settings.json`, with a declared order and rollback. Adequate, apart from the documentation
  finding above for clients older than 2.1.139.
- **security** — scanner clean. The change removes a surface: under the shell form, text in a directory name could
  run as shell. No new concern.
- **observability** — nothing operational is built; `pharn status` already reports the wiring difference. No
  finding.
- **a11y**, **i18n** — no UI and no user-facing strings. **privacy** — no personal data. **performance** — one
  `node` spawn either way; no shell process now. No findings.

## Summary

The plan is narrow and its human-only half has already landed outside the build window. The concerns are about
test precision and wording. The shell-form negative control needs characters the shell really expands, or it proves
nothing. The plan's own L67 line wrongly says a space broke the shell form. The upgrade text owes a sentence for
Claude Code older than 2.1.139. The `pharn status` re-measurement may be blocked by worktree isolation. The bump size
deserves one line of rationale.

ADVISORY VERDICT: 6 concerns raised (0 blocking-severity, 6 advisory: 3 important, 3 minor), for the human to weigh
before /pharn-dev-build. This verdict covers the interrogation only; the Step 1b lessons verdict above is a separate
floor result.
