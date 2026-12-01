# GRILL — guard-nul-parity

Plan: `.dev/features/guard-nul-parity/PLAN.md` · spec-hash: `8566b443…a9167` matches `pharn/ARCHITECTURE.md` (no drift)
· **Step 1b lessons-declaration verdict (FLOOR): GREEN** — `check-plan-lessons.mjs` exit 0, all 11 cited ids (L26, L29,
L31, L34, L37, L40, L50, L64, L68, L88, L89) resolve and are referenced in the plan body. The verdict covers the
declaration only, never that the lessons were applied.

Grilled after the human patch landed (`cd02db2a`), before build Step 0.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep
omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is not
the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  observability griller's judgment.

## Findings (advisory — none gates `/pharn-dev-build`)

### Testability / attribution (P1, L40)

```yaml
- type: FINDING
  rule_id: P1
  severity: important
  file: ".dev/features/guard-nul-parity/PLAN.md:171"
  problem: "Every NUL row uses a path outside the dev default-safe-set, so in the dev posture its exit code cannot show the
    change; only the reason string attributes the deny. A probe this run shows the disagreement was wider than the
    trigger says: before the patch enforce also allowed a NUL path inside its own scope in the DEV posture."
  evidence: "PLAN ## Tests: 'five NUL rows — Write file_path, Edit path, ... each code: 2'; all use `x\\u0000y.md`. Probe (Node
    24.13.1, protect / enforce): f9431d27 dev `.dev/features/x/PLAN\\u0000.md` 2 / 0, installed `src/x\\u0000.js` 2 / 0;
    patched 2 / 2 in both."
```

Recommended at build, inside `## Files`: add a row whose path is the posture's in-scope path with a NUL byte added (a
`payload(inScope)` row, `reason: NUL`), so the exit code alone moves 0 → 2 in both postures; record the probe in
`NOTES.md`; and word the CHANGELOG entry from it: enforce allowed a NUL-bearing path its scope allowed, in every posture
(dev and unsignalled under the default-safe-set or a set scope, installed under the permissive default), not only in the
installed posture.

### Trigger accuracy (P6)

```yaml
- type: FINDING
  rule_id: P6
  severity: minor
  file: ".dev/features/guard-nul-parity/PLAN.md:15"
  problem: "The Trigger section limits the disagreement to the installed posture and says the dev posture already gave 2/2;
    that holds only for a path outside the dev default-safe-set (finding above)."
  evidence: "'in an installed project with no scope and no open run, ... exits 2 from protect and 0 from enforce' and the
    Discovery line 'In the dev posture enforce already exits 2 on the NUL row, but through the scope decision'."
```

The human patch is unaffected: the measured patched cells are 2 / 2 in every case probed. The LIMITS clause ("since
7.33.2; `protect-trusted-paths.cjs` alone since 6.73.1") stays accurate. `NOTES.md` and the CHANGELOG carry the wider
statement; the PLAN text is not rewritten after approval.

### Guarantee audit (P0)

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/guard-nul-parity/PLAN.md:186"
  problem: "'The deny echoes nothing from the payload' is labeled advisory for enforce although the existing FIXED TEXT test
    could check it for a NUL payload at no cost."
  evidence: "'the deny passes only a literal to denyMalformedHookInput; readable in the source, and protect's SEC-11 test pins
    the same for protect. Not separately tested for enforce: advisory.'"
```

Recommended at build: extend FIXED TEXT (or a sibling test) with a NUL-bearing path that carries a marker, asserting
that neither guard echoes it. That turns the claim from advisory into checked.

### Plan bookkeeping (P6)

```yaml
- type: FINDING
  rule_id: P6
  severity: minor
  file: ".dev/features/guard-nul-parity/PLAN.md:55"
  problem: "The plan says the full hook suites and the guard-spawning floor suites run on the patched tree 'before GATE 1
    closes'. GATE 1 closed with the hook suites done (714/714) and the floor suites still running."
  evidence: "'The full hook suites and the floor suites that spawn a guard are re-run on the patched tree before GATE 1
    closes (results recorded in NOTES.md) and again at verify.'"
```

Record both results in `NOTES.md` at build. `/pharn-dev-verify` runs `npm test` over the real tree either way.

## Griller axes with no finding (reason noted)

- **architecture / coupling (P3):** one line added inside an existing guard, beside the same check in its copy-pair
  twin; no new module, no new reference, no shared state. Fit recognized.
- **comprehension / documentation (P7):** the hook comment says why (SEC-11 parity, no file has such a name), and the
  LIMITS clause and CHANGELOG entry document the behaviour change. No public surface is added.
- **error-handling (P7):** the new check runs outside the decision's `try`, like the two checks beside it.
  `extractPaths` returns strings only, so `p.includes("\0")` cannot throw. The deny is the error path.
- **security (P2):** scanner clean. The change moves one verdict toward deny and echoes nothing.
- **testability (P1):** a verification approach is present (ROWS + PARITY, ATTRIBUTION, NON-VACUOUS, and a measured
  negative control). Layer 2's concern is the attribution finding above.
- **performance:** one substring test per payload path. No scaling risk.
- **a11y, i18n, migrations, observability, privacy:** no UI, no user-facing text, no persisted schema, no operational
  service and no personal data. Not applicable.

## Summary

The plan is small and the human patch is proved and landed. The one substantive point is the attribution gap: the
disagreement covered every posture where enforce's scope allows the path, not only the installed posture. The patch
already fixes that, so the build should test it by exit code and say it in the CHANGELOG. The other three points are
bookkeeping.

ADVISORY VERDICT: 4 concerns raised (0 blocking-severity, 1 important, 3 minor) — for the human to weigh before
`/pharn-dev-build`. The Step 1b floor verdict (GREEN) is reported in the header and is not counted here.
