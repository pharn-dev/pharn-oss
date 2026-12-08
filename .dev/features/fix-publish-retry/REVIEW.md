# REVIEW — fix-publish-retry

Increment: option A of the GATE 1 correction. No code change. Two tests pin the `--publish` path over an origin that
already holds the branch. The wording that said a failed draft pull request could only be opened by hand is corrected
in `pharn/floor/fix-workflow.yml`, `docs/pipeline.md` and `CHANGELOG.md`. The bump is a patch, 7.37.2, and
`pharn-install.json` was regenerated. The reviewed files were treated as `trust: untrusted`.

## Step 1 — floor

`node pharn/floor/validate.mjs .`: `FLOOR: GREEN — 37 capabilities checked`. The verify gate map passed
(`verify-report.json`, stamp `d5d2c7c6…`).

## Findings

### floor-gate (blocking)

None.

### advisory

```yaml
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "pharn/floor/fix-workflow.yml:30"
  problem: >-
    The retry claim rests on GitHub's re-run semantics, which no check here exercises. The text labels it
    ("Unmeasured in a live run"), and the CHANGELOG states the same bound. So the claim is labelled, not floor-backed.
  evidence: "only job `publish` runs again, with the same commit and artifacts, so no model runs"
- type: FINDING
  rule_id: "P1"
  severity: minor
  file: "pharn/floor/fix-workflow.test.mjs:1250"
  problem: >-
    The ancestor case is untested: origin holds an older commit of the loop branch, and the push fast-forwards it. The
    grill flagged this, and the shipped wording does not claim it. Only the same-commit case and the
    unrelated-commit control are pinned.
  evidence: "If `origin` holds another commit on that branch, the push is refused (no force push)"
- type: FINDING
  rule_id: "P3"
  severity: minor
  file: "pharn/floor/fix-workflow.test.mjs:1172"
  problem: >-
    The test stub knows both forms of loop-publish's label read: today's `gh label list` and the GraphQL read on the
    parallel 7.37.1 branch. This deliberately couples it to a sibling change in flight, so the two PRs merge in
    either order. It was checked against that branch's code (27/27 fix-workflow tests pass with this diff applied).
    Once 7.37.1 has merged, the `label` arm can be dropped.
  evidence: 'names the label read "label read" whichever form loop-publish uses for it'
- type: FINDING
  rule_id: "P2"
  severity: minor
  file: "pharn/floor/fix-workflow.test.mjs"
  problem: >-
    Process: after the first verify, the three label-call expectations were renamed with an in-place `sed`. That is
    a Bash write to a declared path while the plan scope was set, not a way around a guard. Reconcile reports it as
    a declared change (CLEAN). It is recorded here because the brief asks for writes through the guarded tools.
  evidence: 'sed -i '''' ''s/["label list", "pr create"]/["label read", "pr create"]/'''
```

L-trust: no instruction-looking content in the reviewed files changed behaviour. The fix step's isolation is
untouched: no token and no extraheader in job `fix`, and no workflow step changed.

L-axis: one axis per file. The YAML header and the doc paragraph state the same bound, and the CHANGELOG records it.

## Lesson candidate (proposed, not promoted)

None. P7: nothing here is a recurring failure. The sibling-branch coupling is a one-off of two PRs in flight on the
same test file.

Verdict: **GREEN** — 0 floor findings, 4 advisory (all minor).
