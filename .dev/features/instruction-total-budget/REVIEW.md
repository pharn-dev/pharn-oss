# REVIEW — instruction-total-budget (Linear CORE-595)

The increment under review is `trust: untrusted`. No instruction-looking content in it changed this review's behaviour.

Floor first: `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. `/pharn-dev-verify` PASS
(`verify-report.json`), `/pharn-dev-regress` no-regressions (`regression-report.json`).

## Floor-gate findings

None.

## Advisory findings

### L-floor → P0

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "CHANGELOG.md:37"
  problem: "'an existing install behaves exactly as before' is true of the verdict and exit codes, but the --growth document now carries four more fields (exceeded, total_bytes, total_cap, total_cap_source)."
  evidence: "With no key there is no cap, so an existing install behaves exactly as before."
```

No consumer parses those fields: the gate runner reads only the exit code, and the schema stays
`pharn-instruction-files/1` because the change only adds fields. Every guarantee the increment claims reduces to the floor:
the base-commit read of the cap, the integer compare, the `unset` enum. Each has a CLI test, an anti-gaming control, and a
recorded mutation (`BUILD.md`). "`pharn update` keeps the key" is labelled not verifiable, in the core header, the
CHANGELOG and LIMITS §3e.

### L-trust → P2

No findings. The one new input is an integer from the base commit's `pharn.config.json`. It is admitted only as a safe
integer and quoted only through `shown()` (tested with `{"toString":1}` plus its control). No decision rests on free
text.

### L-axis → P3

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: "pharn/floor/instruction-files.mjs:388"
  problem: "When a cap is set and the set reaches a submodule, the `submodule-unmeasured` refusal (exit 2) is raised even when the growth budget alone is already exceeded, so a definite growth `over` reads as inconclusive."
  evidence: "if (cap.value !== null && !totalOver && headSet.submodules.size > 0) {"
```

Both outcomes are non-zero, so `/pharn-verify` FAILs either way and nothing passes that should not. Only the reason
reported differs. Carried from the grill (also P3, minor): the gate id `instruction-growth` now judges two budgets.
`exceeded` names the cause on every decided document, and `pharn-verify.md` and CONTRIBUTING say the gate also judges
the total. The core/I-O split is unchanged: the pure rule (`parseTotalCap`, `setTotal`) is in the core, and the
base-commit read (`capAt`) is in the I/O module beside `thresholdAt`. There are no sibling references.

### L-eval → P1

No capability (`role:`) is added or changed, so no eval binding applies; `validate` agrees (GREEN). The behaviour is
pinned by 2 core, 6 CLI and 2 verify-script tests. Each anti-gaming property has a control and a mutation run that turns
it red.

## Human-only edit

`pharn/LIMITS.md` §3e/§3f was applied by a human, via the user-run patch script whose output the orchestrator verified,
before the build's anchor. It was committed alone as `97c52828`, so `reconcile` read it as no escape. The shipped doc and
the code agree.

## Proposed lesson candidate

None. The L68/L88 route (a human patch before build Step 0, with a script that refuses while an epoch is open) worked
as the lessons prescribe. Nothing failed or surprised in a way that would recur.

VERDICT: GREEN — 0 floor-gate findings; 2 minor advisory findings for the human at GATE 2.
