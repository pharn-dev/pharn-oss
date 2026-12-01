# REVIEW — guard-nul-parity

Reviewed: the increment from `f9431d27` to the working tree — the maintainer's patch `cd02db2a`
(`.claude/hooks/enforce-writes-scope.cjs`, `pharn/LIMITS.md`) and the build's six declared files. The increment is
`trust: untrusted`; no instruction-looking content was found in it.

**Floor first (P0):** `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`, exit 0 (and the
`validate` gate exit 0 at `/pharn-dev-verify`, PASS).

**Verdict (re-review after the GATE-2 fix): GREEN — 0 floor-gate findings; the 3 advisory findings below are fixed, 0
open.** The first review's verdict was GREEN with 3 advisory findings (1 important, 2 minor); see "Re-review" at the end.

## Floor-gate findings (blocking)

None. No capability, contract or `enforces` binding is touched. Every guarantee the increment states reduces to the hook
(checked by the ROWS + PARITY and FIXED TEXT tests in `npm test`) or is labeled advisory.

## Advisory findings

### L-floor → P0

```yaml
- type: FINDING
  rule_id: P0
  severity: important
  file: "pharn/LIMITS.md:581"
  problem: "The new clause lists 'a path holding a NUL byte' among input both guards deny, without the 'write call'
    qualifier its neighbour carries; a non-write tool carrying a NUL path is allowed by both (L37: an excluded member)."
  evidence: "'(since 7.33.1) a write call that carries no path they can read or an empty one (below, ...), and (since 7.33.2;
    `protect-trusted-paths.cjs` alone since 6.73.1) a path holding a NUL byte, which names no file'. Probe on the built
    guards (Node 24.13.1): `Read` and `Grep` with `file_path`/`path` `x\\u0000y.md` exit 0 / 0 in a dev and an
    installed project."
```

The next bullet ("every other tool name is allowed without a look") bounds it for a reader who reads on, so no reader is
misled about a write. But the sentence is false as written for non-write tools, and this run wrote it (the GATE-1 text).
Correct text: "a write call whose path holds a NUL byte". `pharn/LIMITS.md` is human-only, and a change now would land
inside the open reconcile window (L68, L88). The routes are in `SHIP.md` for GATE 2.

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".claude/hooks/enforce-writes-scope.cjs:1404"
  problem: "The new hook comment names one instance of the disagreement (the install posture's permissive default); GRILL G1
    measured a second (an in-scope NUL path in the dev posture, 2 / 0 before the patch)."
  evidence: "'the install posture's permissive default allowed `x\\u0000y.md` where protect denied it, so the two guards
    disagreed'"
```

True as written, just narrower than what was found. The CHANGELOG entry, the test comment and NOTES.md carry the wider
statement. A change to the comment needs a human patch, which isn't worth making for this alone; fold it into the LIMITS
correction if that route is taken.

### L-axis → P3

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: ".claude/hooks/guard-pathless-write.test.cjs:137"
  problem: "The comment above the NUL rows says enforce 'allowed every row below in the installed posture', but the rows below
    it also include the in-scope controls and the four-name bound rows, which every version allows."
  evidence: "'it allowed every row below in the installed posture (exit 0)'"
```

A wording nit in a test comment (never ships). It reads correctly as "every NUL row below". Otherwise each file changes
for one reason, and the increment adds no reference across module roots.

### L-eval → P1

No capability is added or changed, so no eval is owed; `validate` GREEN agrees. The hook test carries the behaviour: 7
tests, 0 failures on the built tree; against the `f9431d27` guards 3 fail (both ROWS + PARITY on the in-scope NUL row's
exit code, and the 7.33.2 FIXED TEXT on enforce's dev-posture echo). The NON-VACUOUS test now refuses any row key outside
`name`, `payload`, `code`, `reason`, `twin`, so a parity exemption cannot come back silently (L31, L34).

### L-trust → P2

The new deny passes only a literal to `denyMalformedHookInput`, and the FIXED TEXT test checks that neither guard echoes
a marker carried in a NUL-bearing path, in both postures. That moved one verdict: before the patch, enforce's dev-posture
scope deny printed the path. Nothing in the reviewed files tried to steer the review.

### Restatement check (L64)

Grepped the CHANGELOG entry, the hook comment, the test header and comments, and NOTES.md for "both", "every", "each"
and "only". "Both guards now exit 2 on every row the new table measures" is bound to the ROWS test. "With the fixed
message …, which echoes nothing from the path" is bound to the FIXED TEXT test (one marker, both postures). "Before, the
dev checkout's scope deny named the path" is the measured negative control. The one false sentence is the primary LIMITS
clause above. The CHANGELOG avoids it ("denies a write whose payload path holds a NUL byte").

## Proposed lesson candidate (not canon)

None proposed. The LIMITS defect is L37's shape (a universal claim, an unlisted excluded member). The PLAN cited L37 and
probed one excluded member (a NUL in the payload `cwd`) but not a non-write tool. L37's own remedy at review caught it
before merge. That is the existing lesson applied one stage late, not a new failure mechanism (L20's bar).

## Re-review after the GATE-2 fix

At GATE 2 the maintainer chose "Fix in this PR". The second human patch `0e4adda5` (applied with `apply2.mjs` after
verify run 1 PASS, L88) changes 2 files, 5 insertions and 4 deletions, and the build re-ran on top of it (re-anchored,
manifest regenerated, test and CHANGELOG updated); regress run 2 `no-regressions`, verify run 2 `PASS`, reconcile CLEAN.

- **L-floor important, `pharn/LIMITS.md:581` — fixed.** The clause now reads "a write call whose path holds a NUL
  byte". Re-probed on the built guards: `Read` and `Grep` with a NUL path still exit 0 / 0 in both postures, which the
  new wording no longer contradicts; the write rows exit 2 / 2 (the ROWS test). The test gained a bound row,
  `bound: Read, a path holding a NUL byte` (code 0 from both), so the excluded member is pinned, not only probed.
- **L-floor minor, the hook comment — fixed.** It now names both measured disagreements (`x\u0000y.md` under the install
  posture's permissive default, `.dev/features/x/PLAN\u0000.md` in a dev checkout).
- **L-axis minor, the test comment — fixed.** It now says "every NUL row below".
- The CHANGELOG entry now states the bound ("The deny covers write calls only: a read tool carrying a NUL path is still
  allowed unread by both") and the LIMITS wording; restatement re-checked against the test rows (L64).

No new finding. Floor: `validate` exit 0 at the re-run build and at verify run 2.
