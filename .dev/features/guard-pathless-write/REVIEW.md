# REVIEW — guard-pathless-write

**Verdict: GREEN — 0 floor-gate findings; 4 advisory findings.** Floor first: `node pharn/floor/validate.mjs .` →
`FLOOR: GREEN — 37 capabilities checked`. Everything below the floor line is advisory, read at GATE 2 by the human; no
checker reads this file.

Reviewed: `git diff 4b76ee2a` over the product and repo-meta files (the two guards, `pharn/LIMITS.md`, `CHANGELOG.md`,
`README.md`, `SKILLS_VERSION`, `pharn-install.json`), the new `.claude/hooks/guard-pathless-write.test.cjs`, and the
feature's `PLAN.md`, `GRILL.md`, `NOTES.md`, `REGRESSION.md`, `VERIFY.md`. All of it is `trust: untrusted` here. No
instruction-looking content was found in it.

## Floor-gate findings

None.

## Advisory findings

### L-floor → P0

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/LIMITS.md:602"
  problem: >-
    "every other tool name is allowed without a look" holds for string names only; the guards' regex test coerces a
    non-string tool_name, so an array ["Write"] is judged as Write.
  evidence: >-
    Probed at grill (GRILL.md G2): {"tool_name":["Write"],"tool_input":{}} → protect exit 2; {"tool_name":{}} → exit 0.
    The divergence only ever adds a deny, and LIMITS.md is human-only, so a correction would be a later human edit.
```

```yaml
- type: FINDING
  rule_id: P0
  severity: important
  file: ".dev/features/guard-pathless-write/PLAN.md:138"
  problem: >-
    The maintainer approved one LIMITS/hook text at GATE 1 and ran a script carrying a slightly different text; the
    four differences are listed in GRILL.md G1 and NOTES.md, but nothing showed them to the maintainer before the
    script ran.
  evidence: >-
    Bullet position (after the cwd bullet, not after the first bullet, to keep that bullet's "(next bullet)"
    reference true), the back-reference wording, "Measured 2026-12-01" for "2026-11-30", and the hook comment's
    "decision below" for "loops below". PLAN.md:132 licensed only Prettier's wrapping. Every change keeps the doc
    accurate, and the bytes run were exactly the proved ones; the gap is consent to wording, which only GATE 2 can
    settle.
```

### L-eval → P1

No capability, eval or `enforces` entry changed; `validate` agrees. The behaviour is covered by hook tests:
`guard-pathless-write.test.cjs` holds one 20-row table run against both guards in a dev and an installed scratch
project, with attribution twins and a fixed-text check. Against the `4b76ee2a` guards its three deciding tests fail
(NOTES.md, "Negative control"), so the table is not vacuous.

```yaml
- type: FINDING
  rule_id: P1
  severity: minor
  file: ".claude/hooks/guard-pathless-write.test.cjs:1"
  problem: >-
    The test spawns copies of the guards in scratch projects, so it proves the scripts' decisions, not that the
    shipped settings.json starts them on these payloads.
  evidence: >-
    That wiring is hook-wiring.test.cjs's job (exec form, 7.33.0) and is unchanged; the named residual
    (`hook-wiring-check`, L45) still applies to whether a running Claude Code loads it.
```

### L-trust → P2

The new denies pass only string literals to `denyMalformedHookInput`; the FIXED TEXT test plants a marker under three
keys and finds it in neither guard's stdout or stderr. No decision reads a free-text field.

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".claude/hooks/guard-pathless-write.test.cjs:135"
  problem: >-
    Pre-existing, not introduced here: in an installed project with no scope and no run, enforce-writes-scope.cjs
    allows a NUL-bearing path that protect-trusted-paths.cjs denies, so the two guards still disagree on one row.
  evidence: >-
    Measured at build: Write "x\u0000y.md" → protect 2, enforce 0 (installed posture only). Audit SEC-11 added the NUL
    deny to protect alone. Node's fs refuses such a name, so no file is written; recorded as the table's one parity
    exception, and a candidate follow-up (mirror the NUL deny in enforce), which is again a human patch.
```

### L-axis → P3

The guards change at their existing decision sites, each for one reason; the rule is duplicated in the two scripts by
design (the copy-pair L31 names), and the PARITY test binds the copies. The new test file has one axis. No sibling
reference.

## Restatement probe (L64)

Each restatement in `CHANGELOG.md` and the two hook comments was checked against the test rows: "any letter case"
(row `write (lower case)`), "or that names no tool" (two rows), "a number", "a missing tool_input", "an empty path",
"echoes nothing from the payload" (FIXED TEXT), "20 payloads" (20 rows), "both postures", and "against the 7.33.0 guards
the table's deciding tests fail" (NOTES.md). All hold; the only quantifier that overreaches is the LIMITS one above.

## Proposed lesson

None. The two things that surprised this run were handled by existing mechanisms: the regress base (the patch commit)
was red on the two manifest tests because the patch changed manifest-tracked files, and per-test comparison classified
them correctly; the post-GATE-1 text drift is a single instance with no recurrence on record, so by L20's bar it is a
note for GATE 2, not canon.
