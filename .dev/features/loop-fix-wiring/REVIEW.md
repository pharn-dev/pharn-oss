# REVIEW — loop-fix-wiring (CORE-655)

- feature: loop-fix-wiring
- reviewed: `a8cfb1d8..725f94d8` (BUILD + REGRESS + VERIFY `be5de838`, the human trusted-doc patch `173b594c`, the
  manifest regeneration `725f94d8`)
- reviewer: `/pharn-dev-review`, run by the delivery agent. The increment was read as `trust: untrusted`.

## Step 1 — floor first (P0)

`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked in "."`. This is the only guaranteed part
of the review. Everything below is ADVISORY.

## Lenses

### L-floor (P0)

Each guarantee the increment claims reduces to a floor primitive or is labelled advisory:

- **The task is checked before any model sees it.** This is an enum/regex check: `fix-task.mjs --intake` checks the
  task against the closed schema, and the S19 row is decided by that exit code.
- **The red reproduction.** `check-red-run.mjs --verdict` decides the reproduction (exit code), and S20 is decided by
  that exit, never by the model.
- **The incident trailer.** `incidentTrailers` emits `Pharn-Incident:` only for an id inside `INCIDENT_ID_RE`.
  `fixIncident` re-runs `--check-spec`, re-reads the witness and compares ids. Tests pin all of it:
  `loop-closeout.test.mjs` and `fix-run-fixture.test.mjs` (a tampered copy, an SPEC naming another id, and a stubbed
  green `--check-spec` all give `incident unverifiable`).
- **"Never Read the task file" is labelled ADVISORY** in `pharn-loop-fix.md`, which also says the Read tool reaches all
  three copies. Correct.
- **The trusted-doc additions** (THREAT-MODEL surface 12 and residual 7; LIMITS §1d and §12) state the bound: the run
  proves a red reproduction, not a fix. The CHANGELOG says no live model run happened (CORE-536 measures that).

No unlabelled guarantee found.

### L-eval (P1)

No new capability (`role:`) is introduced. `pharn-loop-fix.md` is a command part, not a capability. `validate` is
GREEN at 37 capabilities, which agrees with the lens. Each new stop and outcome has a test:

- S19 and S20 rows: `command-hygiene.test.mjs` and `fix-run-fixture.test.mjs`;
- `BLOCKED_IDS` gains `fix-task-invalid` and `no-red-reproduction`;
- `incident unverifiable`: `loop-closeout.test.mjs`;
- `## Incident`: `render-run-report.test.mjs` and `fix-run-fixture.test.mjs`.

### L-trust (P2)

- Task values reach the model only through the floor-rendered fenced block. The command part forbids Reading the
  three copies and typing task values into a shell line (ADVISORY, stated as such).
- REFUSED lines name a code and a JSON pointer, never a task value. The part quotes them as DATA.
- The only task value rendered inline (in `## Incident` and the commit trailer) is the incident id, after it passes
  `INCIDENT_ID_RE`.
- No guaranteed decision rests on a free-text field:
  - S19 and S20 rest on exit codes;
  - the trailer rests on a regex-checked id compared across the witness and the SPEC.
- No instruction-looking content in the reviewed files changed this review's behavior.

### L-axis (P3)

- `render-run-report.mjs` and `loop-closeout.mjs` gain imports of `fix-task-core.mjs`, `spec-template-core.mjs` and
  `loop-mode-core.mjs`. All of these sit in the same product floor (`pharn/floor/`), so no module root is crossed.
- No `reads:` path crosses sibling module roots.
- The new command part changes on one axis: the fix-run deltas.

## Findings

### floor-gate (blocking)

None.

### advisory-gate (warn)

```yaml
- type: FINDING
  rule_id: "P4"
  severity: minor
  file: "pharn/floor/check-loop-record.mjs:36"
  problem: "A header comment still describes BLOCKED_IDS as the stuck-point ids S1–S18; this increment added S19 and S20."
  evidence: "loop-record-core.mjs's frozen BLOCKED_IDS (the stuck-point ids S1–S18)"
- type: FINDING
  rule_id: "P4"
  severity: minor
  file: "pharn/floor/loop-mode-core.mjs:29"
  problem: "The header says loopModeOf has two readers; render-run-report.mjs is now a third (with loop-fresh-core.mjs and check-loop.mjs)."
  evidence: "`loopModeOf` has two readers: check-loop.mjs, which picks its decision table from it"
```

Neither file is in the plan's `## Files`, so both are follow-ups, not in-PR fixes (writes outside the declared scope
would be reconcile escapes).

## Proposed lesson

None. This run met two failures, both fixed or re-run inside it and recorded in REGRESSION.md and VERIFY.md:

- regress run 1's closure failure (`render-run-report.mjs` reaching `frontmatterEntries`, fixed by reusing
  `loopModeOf`);
- verify run 1's load flake in `stage-direct.test.mjs` C4(a).

One is a single-increment slip; the other is a known load flake. Neither is shown to recur here (P7).

## Re-review — iteration 3 (after PR #530's first CI round)

Reviewed the working-tree diff against `01c9ff0f`. `validate` is GREEN at 37 capabilities.

- **L-floor (P0).** The fixes make the claims narrower, never wider:
  - The honest line claims a red reproduction only after Step 4 passed, and names the class-and-file match.
  - `/pharn-test` states the match's bound: a different error of the same class with a frame in the same file passes
    it too.
  - The S20 row says "the red run failed" instead of attributing every exit 1 to AC-1.
- **L-trust (P2).** `UNUSABLE` lines are quoted as DATA. Their text is a fixed reason plus the operator-supplied path,
  never a task value (`fix-task.mjs` `Unusable` messages). The thin-intent change keeps the never-Read rule: the
  spec stage judges the rendered fragments, which are the floor's output.
- **L-eval (P1).** `render-run-report.mjs` loses an unreachable `catch` (diff coverage). `readWitnessed` returns states
  and lets only an I/O error propagate, and the closeout's `fixIncident` already calls it unwrapped. No behaviour a
  test pins changed. The six affected test files pass (569 tests), and verify's full `test` gate passed.
- **L-axis (P3).** No new imports and no module roots crossed.
- **One finding in the fix itself, fixed before this verdict.** The first wording in `pharn-test.md` said "a failure
  whose message names neither stops the run". The red run needs both the class and the file, so that sentence
  under-described the stop. It now reads "does not name both", and verify was re-run from `init` after the
  correction (`VERIFY.md`, iteration 3 run 2).

No new floor-gate or advisory finding. The two earlier minor findings stay deferred (outside `## Files`).

## Verdict

GREEN (0 floor findings, 2 minor advisory findings, both deferred).
