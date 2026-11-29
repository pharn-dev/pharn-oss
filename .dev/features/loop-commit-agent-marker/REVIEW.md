# REVIEW — loop-commit-agent-marker (CORE-531)

Reviewed: `git diff 97c967d7..HEAD` restricted to this increment's `## Files`: `pharn/floor/loop-closeout.mjs`,
`pharn/floor/loop-closeout.test.mjs`, `README.md`, `CHANGELOG.md`, `SKILLS_VERSION`, `pharn-install.json`,
`.dev/guides/floor-orchestration.md`, and the evidence script and `EVIDENCE.md`. The merged #506 bytes are main's
reviewed bytes and were not reviewed here. The increment is treated as `trust: untrusted`. No instruction-looking
content was found in it, and none changed this review's behaviour.

## Step 1 — floor

`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. `/pharn-dev-verify` PASS (all seven gates
exit 0, `reconcile` CLEAN). `/pharn-dev-regress` `no-regressions` (run 2; run 1's load-timing red is recorded in
`REGRESSION.md`).

## Floor-gate findings (blocking)

None.

## Advisory findings

### L-floor → P0

```yaml
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "README.md:187"
  problem: "The README states pharn-ci's behaviour in the unqualified present tense; it was measured once, against pharn-ci 0.12.0's core, and a later pharn-ci can change its known-agent list."
  evidence: "counts as an agent's for a tool that reads that trailer: pharn-ci sets `meta.isAgentPr`"
```

Disposition: acceptable as written. The sentence describes what pharn-ci does today, `EVIDENCE.md` holds the version
and the bound, and the CHANGELOG says the Action itself was not run. A follow-up could add "(0.12.0)" if pharn-ci's
detection changes. Not fixed here.

```yaml
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "pharn/floor/loop-closeout.mjs:208"
  problem: "'the form Claude Code writes' rests on Claude Code's documented default, not on a commit measured in this run; this repo's own recent commits carry the model-named form."
  evidence: "It is the form Claude Code writes, the one harness /pharn-loop runs under, without a model name"
```

Disposition: the qualifier "without a model name" is in the same sentence, and the claim that matters (pharn-ci matches
the e-mail) was measured (`EVIDENCE.md`). Left as is.

Every other claim checked against its reduction:

- "last paragraph" and "git reads it as a trailer" are tested against real commits and against
  `git interpret-trailers --parse`, with global and system config off.
- "no value from the environment, the session or a file" is tested: the argv's last element is the literal for
  hostile inputs, with `GIT_AUTHOR_EMAIL` set.
- "pharn-ci judges it an agent's" is labeled a one-time measurement.
- "proof of who wrote the code" is struck in the README, the constant's header and the CHANGELOG.

### L-eval → P1

No capability or `rule_id` added; no eval pair owed. The floor change ships with four new tests and five updated pins
(`loop-closeout.test.mjs`, 66/66 green; whole suite green in verify).

```yaml
- type: FINDING
  rule_id: "P1"
  severity: minor
  file: ".dev/features/loop-commit-agent-marker/PLAN.md:40"
  problem: "The plan's enumeration of message pins under-counted GREEN_BODY's uses (it named two byte-equality uses; there were five, two of them concatenations in the 7.9.0 and 7.10.0 known-risk/amend tests), so the first test run failed two tests the plan had not listed."
  evidence: "`GREEN_BODY` (`:66`, two byte-equality uses)"
```

Disposition: caught by the build's own test run before regress, fixed inside `## Files` (a `GREEN_HEAD` constant for
the body without the trailer). This is a recurrence of the shape L33 already names ("treat every prior enumeration —
your own first grep — as a lower bound"). The file was the right one, and only the count inside it was wrong. No new
lesson.

### L-trust → P2

No new input is read, and no finding with free text is emitted. The trailer is a literal. The paragraphs before it keep
their existing P2 builders. The evidence script reads pharn-ci's built core by import. Its output is apparatus data
and gates nothing.

### L-axis → P3

`loop-closeout.mjs` gains one constant and one argv element on its existing axis: what the green commit's message
says. There is no sibling reference, and nothing is added to `reads:`. The guide note is a pointer to the constant's
header, not a restatement (P4).

## Also checked (no finding)

- A `commit-msg` hook that rejects the message ends as the existing `not committed: commit failed` (no new branch).
  A hook that appends its own trailer (Gerrit's `Change-Id`, `Signed-off-by`) joins the same last paragraph, and
  git still reads both.
- `.claude/commands/pharn-loop-close.md` Step 6c item 4 is unchanged on purpose (PLAN Decision 7).
- No trusted-doc sentence is owed: no trusted doc makes an authorship claim this change contradicts. No patch script
  was prepared (L88 not triggered).

## Verdict

GREEN: 0 floor-gate findings, 3 advisory (all minor). The increment matches its plan. GATE 2 is the orchestrator's
(pre-approved under delegation when verify PASS, regress clean and no blocking finding).

## Lesson candidate

None proposed. The one process miss (the GREEN_BODY count) is an instance of L33's own remedy, and it was caught by
the build's test run, not by a later stage.
