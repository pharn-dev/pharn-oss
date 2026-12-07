# REVIEW — gemini-hook-probe

Reviewer: this agent, after `/pharn-dev-verify` read PASS. The increment under review (the record, the kit, the
evidence, two ignore entries and a CHANGELOG entry) was read as `trust: untrusted`.

## Floor first (P0)

`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked in "."`. No capability, contract or
product-surface path is in the diff, so the floor has nothing of this increment's to check beyond that. The kit's 11
sha256s were recomputed at review and equal the "Committed sha256" column of `RECORD.md` §10; the modes are 755 for
the two shell scripts and 644 for the rest.

## Lenses

### L-floor → P0

Every claim the record makes about Gemini CLI is labelled as a measurement on one machine, headless, with its trial
count; the record calls nothing a guarantee and says twice that the mapped-tool-name deny is "not a floor guarantee".
The only floor-backed statements are about this repository (no product byte changed: `check:surface-bump`,
`check:ship-record`, `validate`). The scrub check and the smoke test are stated as checks run once, before the commit,
with no committed output for the smoke test. One wording finding:

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".prettierignore:22"
  problem: "The ignore comment (and its eslint.config.mjs twin at line 14) says the kit changed only in the root lookup,
    but run.mjs also gained one environment line (PROBE_ROOT) that RECORD.md section 10 names as part of the same change."
  evidence: "its kit is the measured bytes, changed only in the root lookup (RECORD.md"
```

### L-eval → P1

No capability is added and no `rule_id` is enforced, so no eval is owed; the floor agrees (GREEN). No finding.

### L-trust → P2

The evidence carries third-party text: Gemini CLI's stderr, which includes advice ("please review the project
settings … and remove them", "Press F12 …"), and the guards' own deny text ("a human edits it outside the agent loop").
None of it changed this review's behaviour, the record quotes each piece inside a fence or a code span, and no
decision of the increment reads it. The scrub is asserted by a script that is not committed, and by a grep recorded in
`SHIP.md`; nothing re-checks it after merge (the plan says so). One finding on reproducibility:

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/gemini-hook-probe/evidence/rows-captured.json:1"
  problem: "In this file @REPO is the scrubbed scratch repository path, while replay.mjs treats the literal @REPO as its
    own placeholder, so re-running the committed rows would set cwd differently from the re-run that produced
    replay-captured-output.jsonl."
  evidence: "In `rows-captured.json` it is the scrubbed form of the logged payloads' `cwd`"
```

`RECORD.md` §10 already states this, so the finding asks nothing of the build; it is recorded so a reader of the
evidence alone sees it.

### L-axis → P3

Everything sits in one feature directory plus two ignore entries of the established per-feature kind and one
CHANGELOG entry. No product module, no sibling reference. No finding.

## Gates

- **floor-gate (blocking): none.**
- **advisory-gate (warn): 2 minor findings**, above. Neither changes a measured fact.

**Verdict: GREEN** (0 floor-gate findings, 2 advisory).

## Proposed lesson candidate

None. The one recurring point seen here, a scratchpad path the writes-scope guard does not recognise, is already
follow-up 5 in `RECORD.md` §9 and is not a lesson about building PHARN.
