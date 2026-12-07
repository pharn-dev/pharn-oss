# GRILL — copilot-hook-probe

Plan: `.dev/features/copilot-hook-probe/PLAN.md` · spec-hash: no drift (`hash-doc.mjs pharn/ARCHITECTURE.md` = `8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`, equal to the pin) · Step 1b lessons declaration: GREEN (`check-plan-lessons.mjs` exit 0; 7 cited ids resolve and are referenced in the plan body).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13), two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 27 (logging), 29 (logging), 30 (logging), 31 (logging), 32 (logging), 33 (logging), 34 (logging), 37 (logging), 82 (logging), 107 (logging), 108 (logging), 109 (logging), 110 (logging), 132 (logging), 155 (logging), 156 (logging), 180 (logging), 190 (logging), 195 (logging), 198 (logging), 216 (logging), 234 (logging). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings (advisory; free text is quoted DATA from an untrusted plan)

### Guarantee audit (P0)

```yaml
- type: FINDING
  rule_id: "P0"
  severity: important
  file: ".dev/features/copilot-hook-probe/PLAN.md:183"
  problem: "The scrub check is claimed as floor, but its machine patterns come from the machine the test runs on, so in CI it searches for the CI account's strings and not for the author's."
  evidence: "scrub → no file under the feature folder matches the scrub's pattern classes for this machine"
- type: FINDING
  rule_id: "P0"
  severity: important
  file: ".dev/features/copilot-hook-probe/PLAN.md:91"
  problem: "The refusal the L70 claim rests on does not say how 'inside a git repository' is decided; this checkout is a worktree whose `.git` is a file, and a check for a `.git` directory would accept a root inside it."
  evidence: "`runsRoot()` returns `PROBE_ROOT`, refuses when it is unset and refuses when it lies inside a git repository"
```

### Privacy (P2)

```yaml
- type: FINDING
  rule_id: "P2"
  severity: important
  file: ".dev/features/copilot-hook-probe/PLAN.md:118"
  problem: "The GitHub login and account id are not a pattern class of their own; the generators derive what to scrub from the operating system, which does not know them, and cited debug-log lines are committed as whole lines."
  evidence: "the scratch root (`<runs>`), the checkout path (`<pharn-src>`), the home directory (`<home>`), the user name (`<user>`), the host name (`<host>`), e-mail addresses (`<email>`), and in session-event lines the values of account fields"
- type: FINDING
  rule_id: "P2"
  severity: minor
  file: ".dev/features/copilot-hook-probe/PLAN.md:107"
  problem: "Hook-log entries are committed whole, including the names of every variable in the author's shell environment (52 distinct names in the raw logs) and the parent command line, without a statement that the record's citations need them."
  evidence: "every line of every hook log, one JSON object per line: `run`, `line` (1-based, as cited), `entry` (the logger's object, scrubbed)"
```

### Coupling (P3)

```yaml
- type: FINDING
  rule_id: "P3"
  severity: minor
  file: ".dev/features/copilot-hook-probe/PLAN.md:109"
  problem: "The two generators depend on each other in an order the plan does not state: the evidence is selected by the citations in RECORD.md, and RECORD.md is to carry 'line withheld' marks that only the evidence run can decide."
  evidence: "each debug-log line and session-event line a citation in `RECORD.md` names"
```

### Testability (P1)

```yaml
- type: FINDING
  rule_id: "P1"
  severity: minor
  file: ".dev/features/copilot-hook-probe/PLAN.md:102"
  problem: "The stub-`copilot` exercise of the changed runner is named in the kit section but is not among the evals, so it is unclear whether it is a committed test or a one-time manual run."
  evidence: "The path handling is exercised with a stub `copilot` on `PATH`."
```

### Error handling and comprehension (P7)

```yaml
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/copilot-hook-probe/PLAN.md:150"
  problem: "The evidence generator's failure behaviour is not declared: a cited line number past the end of a raw log, a hook-log line that is not JSON, or a condition-level triple with fewer than three trials could be skipped silently."
  evidence: "writes the four evidence files from the raw runs, scrubbing"
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/copilot-hook-probe/PLAN.md:181"
  problem: "The non-vacuity threshold of 60 has no derivation next to it; a maintainer cannot tell that it sits one under the 61 distinct per-run citations counted in Discovery, or when to change it."
  evidence: "the test fails if it finds fewer than 60 citations (non-vacuity)"
```

## Axes with no finding

- Architecture (P3): fit recognized. Apparatus under one feature folder, two repo-meta lines, no capability, no layer touched; `kit/paths.mjs` is a pair of pure functions shared inside the kit.
- Security (P2): scanner clean; no security concern warranted beyond the privacy findings. Read from the as-run kit: the runner drops every `COPILOT_*` variable and sets its own `COPILOT_HOME` per run, the logger records the values of eight named variables and only the names of the rest, and no kit file copies a credential store.
- Documentation (P7): declaration recognized (`kit/README.md` covers each file, the two environment variables, the differences from the as-run kit and how to run).
- Observability (P6): no finding. The 22 scanner mentions are the plan's subject matter (hook logs, debug logs), not observability of something this increment runs in production; it runs nothing in production.
- Performance (P7): no scaling risk recognized (one test reading about 300 KB plus a walk of one folder).
- Migrations, a11y, i18n: the change touches no persisted schema and no user interface.
- Trust propagation (P2): stated. Untrusted log text enters as JSON string values and fenced quotes; the test matches bytes.
- Determinism (P5): the one judgment (withhold a line) ends in a report to the human, not a guess.
- Honest scope (P7): each added file answers the issue's "commit a record" or a recorded lesson (L70 for `paths.mjs`; L49 and L75 for the test and the scrub report); nothing speculative found. The plan's own bound that the committed kit was not re-run is stated.

## Summary

Three concerns bear on what the build must get right. First, the scrub test as planned derives its patterns from the machine it runs on: on the author's machine it checks the right strings, in CI it checks the CI account's, and a short CI login that is an ordinary word could turn the test red for no leak. The floor claim at PLAN.md:199 is therefore narrower than written unless the test also carries machine-independent shapes (a home path of any user, a temp root) and limits the machine-derived part. Second, the GitHub login is not derivable from the operating system and is not a named pattern class, so a debug-log line that names it would pass the scrub. Third, the in-repository refusal has to treat a worktree's `.git` file as a repository, or the L70 hazard remains from this very checkout.

The remaining five are smaller: environment-variable names of the author's shell committed without need, an unstated order between the two generators, the stub exercise not listed as an eval, undeclared generator failure behaviour, and one threshold without its derivation. One reading note, not a finding: the raw hook logs hold 120 lines and the record states 108 logger starts, so the counts check must count starts by the logger's `kind`, not lines.

None of these is a question only the human can answer; each has a remedy inside the files the plan already names.

ADVISORY VERDICT: 8 concerns raised (0 blocking-severity, 3 important, 5 minor; all advisory) — for the human to weigh before /pharn-dev-build. The interrogation gates nothing; the Step 1b result above is a separate floor verdict.
