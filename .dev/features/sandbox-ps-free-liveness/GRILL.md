# GRILL — sandbox-ps-free-liveness (Linear CORE-615)

Plan: `.dev/features/sandbox-ps-free-liveness/PLAN.md` (as committed at `a0145c2c`). Spec-hash check: the recomputed
`pharn/ARCHITECTURE.md` hash `8566b443…a9167` equals the plan's `spec_content_hash` — no drift. Step 1b
lessons-declaration verdict (FLOOR, `check-plan-lessons.mjs`): **GREEN**, exit 0 — L31, L35, L37, L54, L58, L60, L62,
L64, L66, L81, L84 resolve and are referenced in the body (the declaration only, never the application).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 86 (instrumentation). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings

### error-handling (griller) / P5

```yaml
- type: FINDING
  rule_id: P7
  severity: important
  file: ".dev/features/sandbox-ps-free-liveness/PLAN.md:60"
  problem: "The plan says a worker that cannot start or write leaves no beat, but not what happens to the RUNNER when the Worker emits 'error' or exits: an 'error' event with no listener is thrown in the runner's main thread, crashing a runner that would otherwise have finished its gates."
  evidence: "A worker that cannot start or write leaves no beat: the pid stays unverifiable, today's behavior."
```

```yaml
- type: FINDING
  rule_id: P7
  severity: important
  file: ".dev/features/sandbox-ps-free-liveness/PLAN.md:63"
  problem: "The identity check reads the beat once, then polls for an advance; a beat that does not exist YET (an --abort right after --start, while the runner's node is still booting under load — the loop's pre-spec stop does exactly this) reads unverifiable at once and orphans the runner. And a 5 s window is tight at load 100+, while a longer one costs nothing on the success path (it returns at the first advance)."
  evidence: "read the beat, then poll it (50 ms) for up to 5 s: verified only when a later read is bound to the runner record"
```

### testability (griller) / P1

```yaml
- type: FINDING
  rule_id: P1
  severity: important
  file: ".dev/features/sandbox-ps-free-liveness/PLAN.md:188"
  problem: "Every planned CLI fixture ignores pharn/.run/ (the sandbox helper writes that .gitignore), so nothing tests that a beat rewritten DURING a gate is not recorded as that gate's change in an installed project that never ignored the state root (L80's posture)."
  evidence: "★ AC1, per no-`ps` PATH kind (none on PATH; a non-executable `ps` on PATH, refused at exec): `--start` a real runner"
```

### inline — guarantee audit / P0

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/sandbox-ps-free-liveness/PLAN.md:202"
  problem: "Calling the signal decision 'FLOOR-class primitive #3' reads stronger than it is: it is a tested deterministic rule whose inputs are unauthenticated records; the header and CHANGELOG should say that, not 'floor'."
  evidence: "`lock.child`: integer shape), tested (FLOOR-class primitive #3 over the records); that the records tell the truth is"
```

## Axes with no finding (checked, not assumed)

- **security (P2):** scanner clean. The worker code is a constant string with data passed only through `workerData`;
  no record value reaches a shell, an eval or a message. A forged beat is named as a bound (agreement, not provenance).
- **performance:** one small rename every 250 ms while the runner lives; the abort-side poll reads a file every
  50 ms for at most the window. No finding.
- **observability:** the abort's printed text will name the route (ps or beat) and the group count; the `abort`
  observation keeps its fields. No finding.
- **architecture / coupling (P3):** pure rules go to `entry-gates-core.mjs`, I/O and processes stay in
  `entry-gates.mjs`, no new module (L81). No finding.
- **The state root in the gate-change listing:** checked live — `scope-inputs.mjs:82` `changedPaths` filters the
  state root ("the state root is never an escape"), and `worktree-fingerprint.mjs:217` excludes it, so the beat cannot
  mark a gate `mutated` or appear in `gate_changes`; the testability finding above asks for the test that pins it.
- **comprehension / documentation:** the header changes are in `## Files`; why a worker (the runner's main thread is
  blocked in `spawnSync`) is stated in the plan's discovery. No finding.
- **a11y, i18n, privacy, migrations:** not applicable — a floor CLI's process handling, no UI, text locale, personal
  data or schema migration.
- **P7:** triggered by the measured L3 stop; the two degraded CLIs are kept out with reasons and named follow-ups.

## Summary

The design holds up: `ps` stays first, the beat only upgrades "unverifiable" to "verified", and the gate-group SIGKILL
rests on a measured zombie-reservation fact. Three gaps to close in the build: (1) the worker's `error`/`exit` must be
handled so a failing beat can never crash the runner; (2) the check must poll for the FIRST bound beat as well as
for its advance, within a window long enough for a loaded machine (the success path returns at the first advance,
so the window costs only the unverifiable case); (3) one fixture must leave `pharn/.run/` visible to git and assert no
beat path reaches `gate_changes`. Plus a wording fix in the guarantee audit.

ADVISORY VERDICT: 4 concerns raised (0 blocking-severity, 4 advisory: 3 important, 1 minor) — for the human to weigh
before /pharn-dev-build. The Step 1b floor verdict (GREEN) is reported above and is not part of this count.
