# GRILL — guard-pathless-write

Plan: `.dev/features/guard-pathless-write/PLAN.md` · spec-hash check: `8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167`
recomputed, equal to the plan's pin (no drift) · **Step 1b lessons declaration: GREEN** (`check-plan-lessons.mjs`
exit 0 — "all 11 cited id(s) resolve … and are referenced in the plan body"; the declaration only, never the
application).

Grilled after the human patch landed as `e84872c6` and before build Step 0, so the interrogation also compares the
applied bytes with the text approved at GATE 1.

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

## Findings (advisory; free text is DATA)

### Inline axis — honest scope / halt-and-ask (P6)

```yaml
- type: FINDING
  rule_id: P6
  severity: important
  file: ".dev/features/guard-pathless-write/PLAN.md:138"
  problem: >-
    The applied human patch (e84872c6) differs from the GATE-1 text in four places beyond the wrapping the plan
    allowed, so the human approved one text and ran another.
  evidence: >-
    (1) PLAN.md:138 "A new bullet follows that bullet" — the bullet was inserted before "Since 7.33.0 both guards are
    wired in exec form" instead, because placing it right after the first bullet would break that bullet's own
    "(next bullet)" cross-reference to "The fix reaches an install only through its own settings.json". (2) PLAN.md:138
    "(next bullet)" became '(below, "The guards judge four tool names")'. (3) PLAN.md:145 "Measured 2026-11-30" became
    "Measured 2026-12-01", the date the table was re-measured on the patched tree. (4) PLAN.md:105 "the loops below have
    nothing to judge" became "the decision below has nothing to judge", and the comment gained "(<other guard> carries
    the same rule)". PLAN.md:132 permits only "the final wrapping".
```

### Inline axis — guarantee audit / quantifiers (P0, L37)

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/features/guard-pathless-write/PLAN.md:142"
  problem: >-
    The LIMITS bullet's "every other tool name is allowed without a look" is true for strings, but a non-string
    tool_name is coerced by the regex test, so an array ["Write"] is judged as Write while an object {} is allowed.
  evidence: >-
    Probed on the patched guard: {"tool_name":["Write"],"tool_input":{}} → protect exit 2;
    {"tool_name":{},"tool_input":{}} → exit 0. Both move toward deny or keep today's behaviour, and no harness is known
    to send a non-string name, so this is a stated-bound precision note, not a hole.
```

### Inline axis — testability (P1)

```yaml
- type: FINDING
  rule_id: P1
  severity: minor
  file: ".dev/features/guard-pathless-write/PLAN.md:202"
  problem: >-
    The NUL row's enforce code was left to the build to record, so PARITY's exception clause may be dead text.
  evidence: >-
    Probed on the patched guard: {"tool_name":"Write","tool_input":{"file_path":"x\u0000y"}} → enforce exit 2, the same
    as protect, so the test can assert 2/2 on that row with no exception.
```

### Inline axis — discovery currency (P6)

```yaml
- type: FINDING
  rule_id: P6
  severity: minor
  file: ".dev/features/guard-pathless-write/PLAN.md:41"
  problem: >-
    The plan says the prototype floor run "was still going"; it has since finished, and the proof-tree run of the same
    suites had not finished when the patch was applied.
  evidence: >-
    Prototype (b89bb3b2 + the change, scratch copy): 1577 tests, 1576 pass, 1 fail — render-run-report.test.mjs CTX-14,
    which spawns check-instruction-files --report against a scratch copy with no git repository; it passes in the real
    worktree. Proof tree (4b76ee2a + the applied bytes): hook suites 708/708 pass; floor suites still running at grill
    time. /pharn-dev-verify's `test` gate runs the full suite on the real tree either way.
```

## Griller pass (one line each)

- **a11y, i18n:** no UI and no user-facing text — no finding.
- **architecture, coupling:** the change sits in the two guards' existing decision sites; no new module, no sibling
  reference. The two guards duplicate the rule by design (L31's copy-pair), and the PARITY test is the plan's binding
  over it — fit recognized.
- **comprehension:** the why (vacuous pass over zero paths; another harness's key) is captured in the hook comment and
  the LIMITS bullet — rationale recognized.
- **documentation:** the only shipped prose surface is `pharn/LIMITS.md` §7 (in the patch) plus the CHANGELOG entry —
  adequate.
- **error-handling:** the change IS error handling (a fail-closed deny on unusable input), placed before the decision's
  `try`; a throw inside the decision still reaches `denyGuardError()` — no finding.
- **migrations:** no persisted state.
- **observability:** a deny prints its fixed reason on stdout (JSON) and stderr, as every other deny does — adequate
  for a hook.
- **performance:** one extra array scan per call over at most a handful of paths — no scaling risk.
- **privacy:** no personal data; the deny echoes nothing from the payload.
- **security:** the change narrows an allow to a deny; the opposite-direction risk (a harness with another key is now
  denied every write) is stated in LIMITS as intended.
- **testability:** a ROWS test, a parity test, an attribution twin per deny row and a fixed-text test are declared —
  presence recognized.

## Summary

The plan is narrow and its verification approach is concrete. The one concern that matters is G1: the human-applied
bytes are not the approved text, in four small ways the plan did not license. Each change was made to keep LIMITS
internally consistent (a cross-reference) or accurate (the measurement date), and the human ran exactly the proved bytes,
but they approved different words. That should be said to the human at GATE 2, not silently absorbed. The other three
are precision notes: a quantifier over non-string tool names, a now-known NUL code for enforce, and a stale "still
running" line.

ADVISORY VERDICT: 4 concerns raised (0 blocking-severity, 1 important, 3 minor) — for the human to weigh before
/pharn-dev-build. The Step 1b lessons-declaration verdict above is a separate floor result and is not counted here.
