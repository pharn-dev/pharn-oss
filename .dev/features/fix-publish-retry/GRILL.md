# GRILL — fix-publish-retry

Plan: `.dev/features/fix-publish-retry/PLAN.md` (commit `209cae03`, option A). Spec hash: `8566b443…` equals
`node .dev/floor/hash-doc.mjs pharn/ARCHITECTURE.md` (no drift). **Step 1b lessons declaration: GREEN** —
`check-plan-lessons.mjs` exit 0 (L33, L41, L60, L84, L85, L87, L88 resolve and are referenced in the body).

grillers: 13 registered, 13 printed (`pharn/floor/griller-extract.mjs`). Read in full: testability, documentation.
The other eleven (a11y, architecture, comprehension, coupling, error-handling, i18n, migrations, observability,
performance, privacy, security) were judged by axis against a plan that changes one test file, one YAML comment
paragraph and docs: no UI, no data, no schema, no new code path, no new input. None raised a finding; that judgment
is advisory and was made on the axis, not on a full read of each griller body.

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 26 (tracing), 67 (logging), 69 (logging), 113 (tracing). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

The observability mentions are the word "trace" (the code trace) and loop-publish's log; no observability surface is
added.

## Findings

```yaml
- type: FINDING
  rule_id: P0
  severity: important
  file: ".dev/features/fix-publish-retry/PLAN.md:73"
  problem: "The corrected header must name the GitHub control exactly: 'Re-run all jobs' also re-runs `fetch`, which then stops at `already-published` (the branch is on origin), so it opens no pull request; only 'Re-run failed jobs' (or re-running `publish`) retries."
  evidence: 're-run the failed `publish` job ("Re-run failed jobs")'
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/fix-publish-retry/PLAN.md:58"
  problem: "The ancestor case (origin holds an ancestor, the push fast-forwards) is stated but untested; the plan should either test it or keep it out of the shipped wording."
  evidence: "origin at an ancestor of the commit → fast-forwards to the green commit, then the draft"
- type: FINDING
  rule_id: P1
  severity: minor
  file: ".dev/features/fix-publish-retry/PLAN.md:68"
  problem: "The re-run case should assert the token-relevant facts that make it a retry and not a second run: attempt 2 makes no `--handoff` and runs no loop — in the test that is by construction, so the docs must carry the 'no model' claim as GitHub's (advisory), as the guarantee audit already does."
  evidence: "attempt 2 is a **fresh** clone running `--publish` with the **same** handoff directory"
```

## Summary

The plan is the smallest change the trace supports, and its one runtime claim (re-run semantics, artifacts across
attempts) is labelled advisory and unmeasured. The main gap is wording: the docs must name "Re-run failed jobs" and
say what "Re-run all jobs" does, or an operator may pick the wrong control and conclude the retry does not work. The
ancestor-push case belongs in the code trace, not in the shipped sentence, unless tested.

ADVISORY VERDICT: 3 concerns raised (0 blocking-severity, 1 important, 2 minor) — for the human to weigh before
/pharn-dev-build.
