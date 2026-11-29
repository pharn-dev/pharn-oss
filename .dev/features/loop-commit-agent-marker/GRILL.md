# GRILL — loop-commit-agent-marker (CORE-531)

Plan: `.dev/features/loop-commit-agent-marker/PLAN.md`. Spec-hash check: `node .dev/floor/hash-doc.mjs pharn/ARCHITECTURE.md`
→ `8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`, equal to the plan's `spec_content_hash` (no
drift). Step 1b lessons-declaration verdict (FLOOR, `check-plan-lessons.mjs`, exit 0): GREEN — applied_lessons: L29,
L33, L52, L55, L67, L87, L88; all 7 cited id(s) resolve in `.dev/memory-bank/lessons-learned.md` and are referenced in
the plan body.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

```yaml
- type: FINDING
  rule_id: "P2"
  severity: important
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:5"
  problem: "a PII-shaped pattern appears in the plan (scan-plan-pii, privacy griller's deterministic half)"
  evidence: "scan-plan-pii matched kind email-literal on line 5"
- type: FINDING
  rule_id: "P2"
  severity: important
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:13"
  problem: "a PII-shaped pattern appears in the plan (scan-plan-pii, privacy griller's deterministic half)"
  evidence: "scan-plan-pii matched kind email-literal on line 13"
- type: FINDING
  rule_id: "P2"
  severity: important
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:29"
  problem: "a PII-shaped pattern appears in the plan (scan-plan-pii, privacy griller's deterministic half)"
  evidence: "scan-plan-pii matched kind email-literal on line 29"
- type: FINDING
  rule_id: "P2"
  severity: important
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:55"
  problem: "a PII-shaped pattern appears in the plan (scan-plan-pii, privacy griller's deterministic half)"
  evidence: "scan-plan-pii matched kind email-literal on line 55"
```

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 99 (logging). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings (interrogation and grillers — advisory)

### Privacy (griller 11) — on the four scanner hits

All four hits are the one address `noreply@anthropic.com`: a vendor's published no-reply address that Claude Code
writes into commits and that pharn-ci lists in `KNOWN_AGENTS`. It names no person and is the whole point of the
increment, so no Layer-2 privacy concern is raised beyond the scanner's own findings above. The plan sends nothing
anywhere; the trailer is a literal in a local commit.

### Spec fidelity (inline P6 axis)

```yaml
- type: FINDING
  rule_id: "P6"
  severity: important
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:29"
  problem: "The ticket asks for 'the trailer Claude Code itself writes'; the plan picks the name-less form, which is not byte-identical to what current Claude Code versions write (they put the model's name in the name part). The orchestrator should confirm the deviation at GATE 1."
  evidence: "Claude Code writes `Co-Authored-By: Claude <noreply@anthropic.com>` by default; recent versions put the model's name in the name part (this repo's own commits read `Claude Opus 5.5`). A model name is a value from the session, which the ticket forbids (P2)"
```

Assessment: the reasoning holds. The ticket also says no value from the environment or the session may reach the
message, and pharn-ci ignores the name part (`agents.ts` `trailerOnLine` keeps only the e-mail for the lookup), so the
name-less form satisfies both constraints. Raised so the choice is decided, not inherited.

### Error handling (griller 6)

```yaml
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:122"
  problem: "The plan names a commit-msg hook that REWRITES the message but not one that REJECTS it (e.g. a commitlint rule against unknown trailers); it should say that case maps onto the existing `not committed: commit failed` outcome, exit 4, with no new branch."
  evidence: "Bounded: a project's `commit-msg` hook can rewrite the message, and the closeout does not re-read it"
```

### Testability (griller 13) — presence recognized; Layer 2

Presence recognized (`## Files` names the CORE-531 tests, `## Evals to write` explains why no eval pair).

```yaml
- type: FINDING
  rule_id: "P1"
  severity: minor
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:124"
  problem: "`git interpret-trailers` reads the `trailer.*` keys of the user's and system git config, so the pinned test's result can depend on the machine running it; the test should run git with the global and system config switched off so it measures git's default rule."
  evidence: '"git reads it as a trailer" → **floor: tested** against `git interpret-trailers --parse` on the CI''s git.'
```

### Documentation (griller 5) — presence recognized; Layer 2

```yaml
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:60"
  problem: "`.claude/commands/pharn-loop-close.md` Step 6c item 4 describes what the commit message says and will not mention the trailer; the plan leaves the close part unchanged without saying why."
  evidence: "README: one paragraph after the `/pharn-ship` intro saying the loop's commit carries the trailer"
```

Assessment: leaving the close part alone is defensible. That item already omits the isolation, known-risk and amend
paragraphs, because the closeout's code owns the message (P4) and a product-command edit would add a byte-budget and
L87 pin surface for no run-time instruction. Recommend the build keep it unchanged and the plan say so in one line.

### Comprehension (griller 3)

No finding. The constant's header is planned to carry the why (what reads it, why the name-less form, claim not
proof, the two follow-ups), and the `floor-orchestration.md` note points a later reader at it.

### Not applicable — no finding (stated, not skipped)

- a11y (1), i18n (7): no UI and no user-facing strings beyond a commit-message literal, which is a protocol token, not
  prose to translate.
- architecture (2), coupling (4): one constant and one argv element in the module that already builds the message; no
  new module, no sibling import, one axis of change (the commit message's content).
- migrations (8): no schema (scanner: mentions false).
- observability (9): the scanner's line-99 "logging" hit is the L52 line's `git log -1 --format=%B` (reading the
  commit back), not a logging decision; the closeout's log and closing document are unchanged, and the commit itself
  is the observable output. No concern.
- performance (10): one more `-m` argument per green commit.
- security (12): scanner clean; the trailer is a fixed literal, so no input reaches it. The claim-not-proof bound is
  in the plan's guarantee audit ("struck").

## Summary

The plan is small and well bounded: one literal appended last, its tests read the real commit back and probe git and
pharn-ci themselves (L55). The one decision worth an explicit GATE-1 yes is the trailer's name part (name-less, not
the model-named form current Claude Code writes). Three minor items: say that a rejecting `commit-msg` hook is the
existing `commit failed` outcome; run the interpret-trailers test with global/system git config off; say in one line
why the close part's message description is left unchanged.

ADVISORY VERDICT: 4 concerns raised by the interrogation (0 blocking-severity, 1 important, 3 minor), plus the 4
deterministic PII-scan findings (all the vendor no-reply address) — for the human to weigh before /pharn-dev-build.
