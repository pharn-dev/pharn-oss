# GRILL — fix-workflow (CORE-537)

Plan: `.dev/features/fix-workflow/PLAN.md` (commit after the GATE 1 amendment). Spec hash: recomputed
`8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`, equal to the plan's `spec_content_hash` (no drift).
Step 1b lessons declaration: **GREEN** — `check-plan-lessons.mjs` exit 0, all 13 cited ids (L29, L33, L34, L35, L37, L43,
L55, L56, L62, L67, L68, L86, L88) resolve and are referenced in the plan body.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep
omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is not
the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 83 (logging), 232 (logging), 268 (logging). Not a finding: whether
  the plan needs or adequately declares this is the observability griller's judgment.

## Findings (advisory — each gates nothing)

### Security (P2)

```yaml
- type: FINDING
  rule_id: P2
  severity: important
  file: ".dev/features/fix-workflow/PLAN.md:113"
  problem: "Job publish holds a write token and checks out model-chosen content with `git worktree add`; the plan names hooks as the only code git could run, but a checkout can also run a configured filter driver (git-lfs smudge is installed on GitHub-hosted runners) selected by a model-written .gitattributes."
  evidence: "`git worktree add <worktree> <b>` ... The model's code is checked out but never run ... a fresh clone has no git hooks."
```

Recommendation: run the publish job's git calls with `GIT_LFS_SKIP_SMUDGE=1` and `-c core.hooksPath=<an empty dir>`,
or state the filter-driver bound beside the hooks bound. A filter needs config the bundle cannot carry, so only a
filter the runner configures globally applies.

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/fix-workflow/PLAN.md:56"
  problem: "Job fetch now persists a contents-read token in .git/config for ls-remote; the plan should say that this job runs only the default branch's own floor code, so the token is reachable only by trusted code."
  evidence: "checkout at `${{ github.sha }}` with the default `persist-credentials` (a contents-read token ... this job runs no model)"
```

### Error handling (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/fix-workflow/PLAN.md:87"
  problem: "The HTTP requests carry a timeout, but the git spawns (ls-remote, bundle, fetch, worktree add) name none; a hung remote would hold the job until timeout-minutes."
  evidence: "`git ls-remote --heads origin` (argv array, through an injectable `git` runner)"
```

### Coupling / one axis (P3)

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: ".dev/features/fix-workflow/PLAN.md:85"
  problem: "One CLI file holds three modes (fetch, handoff, publish), each tied to a different job; the plan should state why that is one axis of change (the template's job contract) rather than three."
  evidence: "### 2. The CLI — `pharn/floor/fix-workflow.mjs` (three modes; Node stdlib + floor modules)"
```

### Testability (P1)

```yaml
- type: FINDING
  rule_id: P1
  severity: minor
  file: ".dev/features/fix-workflow/PLAN.md:162"
  problem: "The handoff/publish test injects a stub in place of loop-publish, so nothing exercises the real loop-publish against the worktree layout publish builds (closeout placement, LOOP.md equality); one end-to-end case with the real loop-publish and a stub gh would cover the seam."
  evidence: "asserted through a stub `loop-publish` path injected by the exported function"
```

### Observability

The plan logs only checked values (id, ref, SHAs, refusal codes) and the closing exit; that is the declared
observability for a CI step whose log is the record. No finding.

### Not applicable (each griller's membership test reads no trigger)

a11y, i18n (no UI or user-facing strings), migrations (no schema), privacy (no personal data: the task holds no message
or user input by its schema), performance (one small file per run), comprehension and documentation (the plan names
the template header, a docs subsection and a guide section; no finding), architecture (fits the existing floor CLI +
test pattern).

## Summary

The plan's guarantee audit labels the runtime properties (concurrency, runner behaviour, GitHub's PR rules) advisory
and keeps floor claims to tested code and the template's text. The main concern is the publish job's trust boundary:
the plan argues "no model code runs" from hooks alone, and a checkout has one more route (a globally configured filter
driver). The rest are small: timeouts on git spawns, a one-axis justification for the three-mode CLI, a persisted
token in the fetch job worth one sentence, and one end-to-end case through the real loop-publish.

ADVISORY VERDICT: 5 concerns raised (0 blocking-severity, 5 advisory: 1 important, 4 minor) — for the human to weigh
before /pharn-dev-build.
