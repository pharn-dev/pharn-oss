# GRILL — sandbox-regress-base (CORE-616)

Plan: `.dev/features/sandbox-regress-base/PLAN.md` (committed `2fc1b48b`). Spec hash: recomputed
`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167` == the plan's pin (no drift). Step 1b
(`check-plan-lessons.mjs`): **GREEN, exit 0** — applied_lessons L1, L41, L45, L60, L62, L67, L84, L85 resolve and are
referenced in the body. That verdict covers the declaration only, never that the lessons were applied.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep
omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is not
the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  observability griller's judgment.

## Findings (advisory — every one gates nothing)

### error-handling / architecture

```yaml
- type: FINDING
  rule_id: P6
  severity: important
  file: ".dev/features/sandbox-regress-base/PLAN.md:70"
  problem: >-
    The clone source is the invoking project's realpath, but `git clone <path>` does not walk up to an enclosing
    repository the way `git worktree add` (run with that cwd) does; a project whose root is not the repository's top
    level would see the fallback fail where the worktree succeeded.
  evidence: "`git clone --shared --no-checkout --quiet -- <projectReal> <dir>`"
```

Check at build which source the existing code really assumes. `worktree add` checks out the whole repository at the base
dir and base-init passes that dir as `--cwd`, so the stage already treats the project root as the repository's top level.
If that holds, state it in the helper's header; if not, clone from `git rev-parse --show-toplevel`. Either way, the
fallback must not be narrower than the path it replaces.

### security (Layer 2)

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/sandbox-regress-base/PLAN.md:169"
  problem: >-
    The hooks that run change with the method: `worktree add` runs the project's own post-checkout hook, while the
    clone's checkout runs whatever the user's `init.templateDir` puts into the new `.git/hooks`. Neither is new code
    from an untrusted party (both come from the user's own configuration), but the plan's bounds list does not name it.
  evidence: "Bounds of the clone — The project's repository-local configuration is not carried"
```

Name it as a bound. Disabling hooks in the clone would be a choice no observed failure asks for (P7).

### testability (Layer 2 — presence recognized)

```yaml
- type: FINDING
  rule_id: P1
  severity: minor
  file: ".dev/features/sandbox-regress-base/PLAN.md:140"
  problem: >-
    The e2e tests make `.git/worktrees` unwritable with chmod; the plan does not say they must restore the mode before
    cleanup, or that a run as root (where chmod refuses nothing) skips rather than passes vacuously.
  evidence: "skipped when running as root, where `chmod` does not refuse"
```

Restore `0o755` in a `finally` before `rmSync`, and use `t.skip` (not an early `return`) so a skipped case shows as
skipped. Also assert in each restricted case that the `add` really failed (the report key is the observable), so a
platform where the chmod does not bite cannot pass the test as a vacuous green (L60).

### honesty of the measured claim (P0)

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/sandbox-regress-base/PLAN.md:164"
  problem: >-
    That a clone into the sandbox's temp dir succeeds is inferred from H2 (a scratch repository created and worked on
    under the temp dir), not measured for `git clone --shared` itself; the plan labels the overall claim advisory but the
    CHANGELOG and contract wording must keep that label.
  evidence: "Not re-measured under the real sandbox in this increment"
```

### determinism (P5)

No finding. The one new branch is an exit-status test; the cleanup branch reads a validated enum member with an
absent-means-`worktree` default; an unknown member is `progress-malformed`.

## Griller notes (no finding)

- a11y, i18n, privacy, migrations: the change touches no UI, user text, personal data or schema.
- architecture / coupling: fit recognized. The "how the base is made" logic lands in the module that already owns its
  placement and clearing (`base-worktree.mjs`); no sibling import, no new shared state beyond one progress-record field
  the stage already owns. Its file name now under-describes it (a clone is not a worktree); renaming would touch every
  importer for no failure, so prose only.
- comprehension / documentation: rationale recognized — the method choice (clone over `git archive` and over a temp
  index) and the trigger (exit status, not parsed stderr) carry their WHY.
- error-handling: present — a failed clone stops `unusable git-failed` naming both failures; a kill mid-clone resumes
  at `worktree`, which clears and retries. The finding above is the one gap.
- observability: present — a stderr note on the fallback, the report key, the render line.
- performance: no scaling risk; the measurement (one failed `add` plus a clone of comparable cost) is in the plan.
- security: scanner clean. The clone's path is argv-only and redacted before any render; the one Layer-2 note is above.
- testability: presence recognized (unit + e2e + render tests, a red-verdict case and a resume case).

## Summary

The plan answers a measured failure with the smallest change on the one call site, keeps the successful path byte for
byte, and states its bounds. The main gap to settle at build is the clone source when the project root is not the
repository's top level (it may already be an existing assumption). The rest are bounds to name and test hygiene.

ADVISORY VERDICT: 4 concerns raised (0 blocking-severity, 1 important, 3 minor) — for the human to weigh before
/pharn-dev-build.
