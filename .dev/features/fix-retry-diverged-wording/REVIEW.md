# REVIEW — fix-retry-diverged-wording

Reviewed: the build commit `b0506e74` against `acf585aa` (`docs/pipeline.md`, `pharn/floor/fix-workflow.test.mjs`,
`CHANGELOG.md`). Floor first: `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. Everything
below is advisory. The increment is `trust: untrusted`; no instruction-looking content was found in it.

## Round 1 (at `b0506e74`)

### Floor-gate findings

None.

### Advisory findings

- type: FINDING
  rule_id: "P0"
  severity: important
  file: "CHANGELOG.md:28"
  problem: >-
  The new entry restates the bound with an "only" the code does not support (L64): loop-publish exits 3 whenever the
  push fails, so a server rule, a pre-receive hook or a network failure also refuses it, not only a diverged commit.
  The doc sentence it summarizes has no such quantifier; the restatement re-derived one.
  evidence: "is refused only when `origin`'s commit on the loop branch has diverged … so it exits 3 only when that push is refused"
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "docs/pipeline.md:536"
  problem: >-
  The fast-forward sentence is checked by a one-time probe, not the suite; the paragraph now says the suite does not
  pin it, which is the honest label. No change asked.
  evidence: "The suite pins the same-commit and the diverged case, not the fast-forward one"

L-eval (P1): no capability or `enforces` changed; the renamed test's body is unchanged and still asserts exit 3, origin
unchanged and no `pr create` over a diverged commit, which its new name now describes. L-trust (P2): no finding shape,
no ingested input. L-axis (P3): each file changes for its own reason; no sibling reference.

Verdict (round 1): GREEN — 0 floor findings; 1 important advisory finding (the CHANGELOG "only"), to fix before merge.

## Round 2 (at `d220b068`, after the GATE-2 fix)

Floor: `node pharn/floor/validate.mjs .` GREEN; round-2 regress `no-regressions`, verify `PASS`.

- R1 (CHANGELOG "only") — resolved. The entry now says loop-publish "exits 3 when that push fails" and that git
  "refuses it when `origin`'s commit is not one the run's commit builds on". Re-probed as L64 asks, one sentence at a
  time: no remaining "only", "every" or "any" quantifier in the entry or the doc paragraph that the code or the probe
  does not back (`exits 3` is `EXIT.PUSH_FAILED` on any non-zero push; the refusal is the probe's
  `[rejected] (non-fast-forward)`).
- type: FINDING
  rule_id: "P4"
  severity: minor
  file: "CHANGELOG.md:34"
  problem: >-
  The reword left one source line of the entry longer than the file's usual 120-column wrap. Prettier preserves
  prose wrap here and every style gate is green, so it is cosmetic; not changed, to avoid another full verify run.
  evidence: "and the draft opens, unless a rule on `origin` refuses the push. `docs/pipeline.md` (\"Retrying the pull request\") now says so"

Verdict (round 2): GREEN — 0 floor findings; 1 minor advisory finding (line length), left as is.

## Lesson candidate

None proposed: the "only" in a restatement is [[L64]]'s own instance, caught by its own remedy (grep the restatement,
probe each hit) in the same increment; no new mechanism failed.
