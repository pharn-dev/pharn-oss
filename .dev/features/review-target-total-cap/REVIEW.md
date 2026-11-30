# REVIEW — review-target-total-cap (CORE-596)

The floor came first: `node pharn/floor/validate.mjs .` reports `FLOOR: GREEN — 37 capabilities checked`. What
follows is advisory. The increment under review is `trust: untrusted`, and nothing in it read as an instruction to
the reviewer.

Reviewed: `pharn/floor/render-review-assignments.mjs`, `pharn/floor/check-review-assignments.mjs`, their tests,
`.claude/commands/pharn-review.md` Step 1b and its claims bullet, the CHANGELOG `[7.31.0]` entry, and the
human-applied `pharn/LIMITS.md §3a` text (commit `abfed615`).

## Floor-gate findings

None.

## Advisory findings

```yaml
- type: FINDING
  rule_id: P4
  severity: minor
  file: ".claude/commands/pharn-review.md:99"
  problem: "The cap's value (1 MiB) is restated outside its owner, in the command (twice), LIMITS §3a and the CHANGELOG; if MAX_TARGET_TOTAL_BYTES changes, those sentences go stale with no check binding them to the constant."
  evidence: "A target over the total size cap** (its files total more than 1 MiB, named files included)"
```

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/render-review-assignments.mjs:417"
  problem: "The size sum follows a symlink named as a file (statSync) and counts an unstat-able file or a FIFO as 0 bytes; PLAN.md states these bounds, but the module header and the command do not, so a reader of the code alone may take the sum as the bytes a lens will read."
  evidence: "The sum of the target files' sizes in bytes (a file that cannot be stat'ed counts 0)."
```

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: "pharn/floor/render-review-assignments.mjs:599"
  problem: "The override is recorded in assignments.json and on stderr, but REVIEW.md (render-review.mjs) does not show it, so a person who reads only the rendered review cannot tell the target was over the cap; this is the deferred follow-up review-override-render, not a defect of this change."
  evidence: "if (overCap) record.total_size_override = { target_bytes: bytes, cap_bytes: MAX_TARGET_TOTAL_BYTES };"
```

## The lenses

- **L-floor (P0).** The claims match their reductions:
  - The refusal is a deterministic integer comparison in a floor CLI, pinned by a boundary pair (exactly at the cap,
    then one byte over).
  - The field is written from that same comparison and pinned by the byte-identity test.
  - I10 is a shape check that is stated not to bind a record to its producer.
  - "Passed only on the human's answer" carries the ADVISORY label in the command.
  - The struck claims ("a lens reads at most 1 MiB", "the cap judges value") appear nowhere as claims.
  - Negative controls were run at build. Each of these mutants turned its test red: `>` changed to `>=`, the field
    always written, the value-flag skip removed, and the override check disabled.
- **L-eval (P1).** No capability (`role:` file) changed, so no eval binding is owed. The new behaviour has its tests:
  five ★ CAP tests in the emitter suite and three I10 tests in the checker suite.
- **L-trust (P2).** The decision reads only `statSync` integers. The refusal and the stderr line print two integers
  and fixed text, and no reviewed-file content reaches either. The reviewed code cannot set the flag. I10 quotes
  record values through `JSON.stringify` (an `{"toString":1}` case is tested, L62).
- **L-axis (P3).** The cap sits in the emitter, which already sized the target for the scanner time limit, and that
  number is reused. The checker keeps its one existing import from the emitter and gains no new one. No sibling
  module is reached.

## Grill concerns, as built

- Comprehension (important): the constant's comment gives the token estimate it rests on, the context-window
  dependence and the re-derive condition.
- Flag parsing (minor): `hasFlag` never reads a token in a value position as a flag. A CLI test pins
  `--target --allow-large-target` as a path, not an override.
- Override-test timing (minor): the padding is short lines, and the over-cap scanner run finished well inside its
  default limit (`scanner_failures: []` is asserted).

## Proposed lesson candidate

None. The one surprise in this run was regress's first attempt stalling for about 8 h on a host at load 98–152. That
is an environmental cost already recorded in this repository's working notes. It is not a mechanism failure whose
remedy would reduce to "remember next time" (L20's bar).

**Verdict: GREEN — 0 floor-gate findings, 3 advisory (minor).**
