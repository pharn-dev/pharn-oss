# REVIEW — stop-guard-session-root

Floor first: `node pharn/floor/validate.mjs .` is **GREEN** (37 capabilities). Everything below is advisory.

Reviewed: the maintainer's patch `4f85714d` (`.claude/hooks/require-loop-record.cjs`, `pharn/LIMITS.md §7`) and the
build's files (`require-loop-record.test.cjs`, `enforce-writes-scope.test.cjs`, `.dev/guides/floor-orchestration.md`,
`CHANGELOG.md`, `README.md`, `SKILLS_VERSION`, `pharn-install.json`). Nothing in them read as an instruction to this
reviewer.

## Floor-gate findings

None.

## Advisory findings

### L-floor → P0

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".claude/hooks/require-loop-record.cjs:120"
  problem: "The COST line says the per-root readdir cost is 'measured in VERIFY.md', but this feature's VERIFY.md measures only the gates; the figure it points at is the original stop-guard feature's measurement of one root."
  evidence: "one readdir of `pharn/.run/pharn-loop/` (usually absent) per root, so at most two — measured in VERIFY.md."
```

The claim itself (at most two `readdir` calls, no child process) holds by reading the code; only the pointer is
loose. A human-only file, so a correction would be a later maintainer's patch; not worth one on its own.

- "the guard refuses a turn end in a worktree session whose run has no record" → floor: hook (Stop), executed by the ★
  CLI case run as Claude Code ran it, with the negative control (no `cwd` → inert).
- "a second root adds no inert case" → floor: hook, executed (the launch-tree case under six payload values).
- "a fault under either root fails the stop open" and the `cd` bound → executed by their own cases (L37 shape).

### L-eval → P1

No capability changes; the hook suite is the eval. Seven of the eight new cases fail against the 7.26.2 hook
(measured in a scratch clone), so they are not vacuous. The `payloadCwd()` pin now ranges over all three copies.

### L-trust → P2

The payload's `cwd` is used as a path only (realpath, stat), and the block reason's one variable is still a
JSON-quoted relative record path, so no part of `cwd` reaches Claude's context. A planted marker in a tree the session
`cd`s into can cost at most K refusals per run, then the stop is allowed with a `systemMessage` (GRILL's security note).

### L-axis → P3

One axis: where the Stop event looks. `payloadCwd()` is a third deliberate copy rather than a shared module, as
`workTreeRoot()` already is (a shared module would be a new control-surface file); both copies are pinned.

## Verdict

GREEN — 0 floor-gate findings, 1 advisory (minor).

Proposed lesson candidate: none. The run followed L68 and L88 as written (patch handed over at GATE 1 with a
pre-image refusal, committed before the anchor) and nothing failed or surprised.
