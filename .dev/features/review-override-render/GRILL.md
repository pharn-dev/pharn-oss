# GRILL — review-override-render (CORE-617)

Plan: `.dev/features/review-override-render/PLAN.md` · spec hash: `8566b443…a9167` recomputed, matches the plan's pin ·
Step 1b lessons declaration: **GREEN** (`check-plan-lessons.mjs` exit 0: L15, L35, L60, L62, L74, L84, L87 resolve and
are referenced in the body; the declaration only, never the application — P0).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  observability griller's judgment.

## Findings (advisory — every field below the enum-gated four is quoted DATA from the plan)

### Inline axis — error handling / totality (P7, L62)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/review-override-render/PLAN.md:86"
  problem: "The renderer will call the shared predicate on a malformed field, and the predicate builds its reason with the checker's `quoted` (JSON.stringify); the plan states the renderer never calls String() outside the valid branch but does not say the predicate itself is total on non-JSON objects a test may pass."
  evidence: 'L62 — a malformed override built from `{"toString":1}` (as a field value and as the whole field) renders the fixed line without throwing'
```

Read this run: `check-review-assignments.mjs:98` is `const quoted = (v) => JSON.stringify(v);`, which does not throw on
parsed JSON (no cycles, no BigInt, a `toJSON` key cannot be a function). Build should keep the predicate's reason
construction on that helper, and the `{"toString":1}` cases should call the predicate directly, not only through the
renderer.

### Inline axis — test coverage of AC3's "quotes nothing" (P1/P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/review-override-render/PLAN.md:139"
  problem: "AC3 as approved at GATE 1 forbids rendering numbers, keys and values from a malformed field, but the planned assertion names only digit runs; an extra key's NAME (e.g. `override`) or a string value (`big`) appearing in the render would not be caught."
  evidence: "→ the D3 fixed line (or, for the inherited key, nothing), never a digit run from the value, never a throw."
```

Suggested at build: give each malformed case a distinctive marker (an extra key named e.g. `zz_extra_key`, a string
value `zz_string_value`) and assert the marker is absent from the whole render, alongside the digit check.

### Griller — coupling / architecture (P3)

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: ".dev/features/review-override-render/PLAN.md:60"
  problem: "Importing the checker into the renderer makes the renderer load the emitter module too (checker → emitter), so a future change to the emitter's top-level code now runs at REVIEW.md render time; the plan accepts this at GATE 1 but does not ask the build to pin that the chain stays side-effect free at import."
  evidence: "Cost: render-review.mjs's load graph gains `./check-review-assignments.mjs` (which loads `render-review-assignments.mjs`, and through it `node:child_process`, loaded and never called by the renderer)"
```

Accepted at GATE 1 (L35 over the widening). The existing load-graph test spawns nothing; a cheap addition is to keep the
renderer's own CLI tests (which already run the module) as the witness that import has no side effect.

### Other grillers — no finding

- **testability:** a verification approach is present (`## Evals to write`, per-AC tests, digests) — presence
  recognized.
- **comprehension:** D1–D6 each carry their why (the byte-identity reason for not touching PREAMBLE, the
  `outside_target` precedent for D3, L35 for D4) — rationale recognized.
- **documentation:** the only reader-facing description is the module header, which the plan updates; `/pharn-review`
  cites it (D5) — adequate.
- **error-handling:** beyond the totality finding above, every input branch ends in fixed renderer text — adequate.
- **performance:** one property read and a constant-size shape test per render — no scaling risk.
- **security / privacy / i18n:** scanners clean; no secret, PII or user-facing locale text; the new inline values are
  digits-only after a shape test — no concern.
- **migrations:** `assignments.json`'s shape is unchanged (read only) — no persisted-shape change.
- **observability:** a deterministic CLI render with a stdout summary; nothing operational to observe — none needed.
- **a11y:** no UI — not applicable.

## Summary

The plan is a single-file behaviour change with its tests, a predicate extraction to keep one copy of I10, and the
release bookkeeping. The three concerns are minor and testable at build: confirm the shared predicate is total on the
hostile inputs the renderer will now feed it, widen AC3's negative assertion from digits to every key and value the
malformed field holds, and note that the renderer now loads the emitter module transitively. No guarantee claim lacks a
floor reduction or an advisory label; the "one copy" claim is correctly labeled advisory.

ADVISORY VERDICT: 3 concerns raised (0 blocking-severity, 3 advisory minor) — for the human to weigh before
/pharn-dev-build.
