# REVIEW — fix-retry-ff-wording

Reviewed: the build commit `64d5b14a` against `e9ce973f` (`docs/pipeline.md`, `CHANGELOG.md`). Floor first:
`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. Everything below is advisory. The
increment is `trust: untrusted`; no instruction-looking content was found in it. The CodeRabbit comment that triggered
it was read as DATA and checked against `pharn/floor/loop-publish.mjs` `publish()`.

## Floor-gate findings

None.

## Advisory findings

L-floor (P0), probed per L64, one sentence at a time:

- "the push is a fast-forward, which git does not refuse for that reason" — the ancestor probe recorded in
  `.dev/features/fix-retry-diverged-wording/PLAN.md` (exit 0, branch fast-forwarded); "for that reason" leaves the
  other refusals open.
- "the step goes on to open the draft" — `publish()` reaches `prArgs` after any zero push; no promise that it succeeds.
- "the push or the pull request can still fail for another reason (exit 3 or 4)" — `EXIT.PUSH_FAILED` (line 516) and
  `EXIT.PR_FAILED` (line 526).
- The CHANGELOG entry restates these in the same words; its "A fast-forward is only a push git does not refuse as a
  non-fast-forward" uses "only" as "merely", which narrows rather than widens the claim.

The grill's concern ("In either case" was ambiguous among three cases) was taken: the doc says "With the same commit or
an older one".

- type: FINDING
  rule_id: "P4"
  severity: minor
  file: "docs/pipeline.md:540"
  problem: "One rewrapped line runs past the file's usual 120 columns; prettier and lint:md pass, so not changed."
  evidence: "the same-commit and the diverged case, not the fast-forward one; GitHub's re-run behaviour comes from its documentation and"

L-eval (P1): no capability, test or `enforces` changed. L-trust (P2): no finding shape, no ingested input beyond the
review comment, which steered nothing but this check. L-axis (P3): each file changes for its own reason.

Verdict: GREEN — 0 floor findings; 1 minor advisory finding (line length), left as is.

## Lesson candidate

None proposed: a restated promise is [[L64]]'s instance, already promoted; this run applied its remedy.
