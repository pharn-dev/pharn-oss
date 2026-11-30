# PLAN — review-target-total-cap (CORE-596)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L24, L29, L34, L41, L42, L60, L62, L68, L83, L87]
- increment: `render-review-assignments.mjs` refuses a resolved review target whose files total more than 1 MiB unless
  the run passes `--allow-large-target`, and the assignment record carries the override when it lets such a target
  through; a target at or under the cap yields today's record, byte for byte.
- layer(s): product floor (`pharn/floor/`), product command (`.claude/commands/pharn-review.md`), trusted doc
  `pharn/LIMITS.md §3a` (human-applied patch), repo-meta (version, CHANGELOG, badge, manifest)
- constitution_refs: [P0, P2, P5, P6, P7]
- skills_version: 7.29.0 → 7.31.0 (minor, assigned by the batch orchestrator: a newly shipped refusal and flag; 7.30.0
  is CORE-595, in flight)

## The failure this answers (P7)

`pharn/LIMITS.md §3a` (lines 144-147 on origin/main) and `/pharn-review` Step 1b both state it: the review set has no
bound as a whole. `render-review-assignments.mjs` skips a DISCOVERED file over 512 KiB (`MAX_TARGET_FILE_BYTES`,
`:118`), keeps a file named with `--target` as named and unfiltered (`:372`), and gives every scanner-less lens
(`hallucinated-api`, `input-validation`, `race-condition`, `trust-fence` — the four `null` rows of
`lens-scanner-map.json`) the whole resolved target as its slice (`:465`). So a large target enters each of those lens
contexts in full and nobody chose that. Raised by the 2026-11-03 audit (`.dev/features/review-quoting/PLAN.md` item 9,
LOW) and filed as CORE-596; the existing text names it as an open limit.

## Measured (L24 — the cap comes from a measurement, not an estimate carried in)

Over the last 300 first-parent commits of origin/main, the ACMR files each changed, each file ≤ 512 KiB (the
discovered-file rule; size from `git cat-file -s`), summed per commit — the approximation of the default diff target a
`/pharn-review` of that commit's change would resolve (script:
`/private/tmp/…/scratchpad/core596/measure.mjs`, run 2026-11-29):

| percentile | files | bytes     |
| ---------- | ----- | --------- |
| p50        | 13    | 598,732   |
| p75        | 27    | 997,258   |
| p90        | 27    | 1,347,591 |
| p95        | 43    | 1,649,274 |
| p99        | 108   | 2,422,274 |
| max        | 336   | 8,040,668 |

Over 512 KiB: 163 of 300 · over 1 MiB: 62 · over 2 MiB: 3 · over 4 MiB: 2 · over 8 MiB: 0. This repository is a heavy
case (single test files of 300+ KB); it runs `/pharn-dev-review` on itself, not `/pharn-review`.

## Decisions taken at the plan gate (the ticket's "decide at the plan gate" items)

- **D1 — over the cap: a REFUSAL that names an explicit override, not a recorded skip.** Without the override, a target
  over the cap exits 1 and writes nothing, like the emitter's two existing refusals. Reasons:
  1. A recorded skip is a partial review. The lenses and `REVIEW.md` would read as a review of "the target" while part
     of it was dropped; the only trace is a `skipped[]` entry few readers open. A refusal cannot be missed.
  2. A skip has to pick WHICH files to drop (sorted order, largest first, …). Every such rule decides what goes
     unreviewed by a criterion unrelated to the code, and the record would then present that choice as the target.
  3. It matches the emitter's model: "a record is a claim" (`:64-68`), and `/pharn-review` Step 1's third branch is
     ask the human. The command asks the human, who narrows the target or explicitly accepts the whole one.
- **D2 — the override is `--allow-large-target`, a boolean flag.** Not a number that raises the cap: the question the
  human answers is "review all of it?", and a raised cap would need its own bound. With the flag, a target over the cap
  is assigned as today, and the record gains `total_size_override: {"target_bytes": <n>, "cap_bytes": 1048576}`, and
  stderr gains one line naming the override. **"Recorded when used" means "when it let an over-cap target
  through"**: a flag passed for a target at or under the cap changes nothing, and that record is today's record. So
  the field's presence is exactly "this target was over the cap, and a person chose to review it whole".
- **D3 — the cap is 1 MiB (`MAX_TARGET_TOTAL_BYTES = 1024 * 1024`), "over" is strictly greater**, matching the
  per-file rule's `st.size > MAX_TARGET_FILE_BYTES`. Reason: at the ~4 characters per token `pharn/LIMITS.md §1c`
  uses as its estimate, 1 MiB is about 262k tokens, more than a 200k-token context window, so above it a scanner-less
  lens cannot hold the whole target in one context at all; it is also twice the per-file cap, so two files at that cap
  still pass. Cost, from the measurement: 62 of this repository's last 300 merges (21%) would need the override or a
  narrower target; 2 MiB would have needed it for 3 (1%). Recorded as a cost, not hidden. If GATE 1 prefers 2 MiB the
  change is the one constant, its test literal and the doc numbers.
- **D4 — what counts.** The sum of `statSync(file).size` over the resolved `target[]` — the same `targetBytes()` that
  already sizes the scanner time limit (`:391`), so the cap and the timeout read one number. Named files count (they
  are in `target`); skipped paths do not (they are not). A file that cannot be stat'ed counts 0, as today. The
  merge-base-diff branch is capped the same way.
- **D5 — where.** In `renderAssignments`, after the empty-target refusal and before the scanner spawns, so a refused
  run spends no scanner time. `resolveTarget` is unchanged (its tests stay as they are).
- **D6 — the checker validates the new field's shape (I10), optional.** `check-review-assignments.mjs` gains I10: when
  `total_size_override` is present it is an object holding exactly `target_bytes` and `cap_bytes`, both safe positive
  integers, `target_bytes > cap_bytes`. Absent is valid (every under-cap record). It does not re-stat the files (L42),
  so it cannot tell a deleted field from an under-cap run.
- **D7 — the LIMITS.md §3a patch lands in THIS PR, before build Step 0 (L68).** `pharn/LIMITS.md` is human-only. The
  apply script refuses if `pharn/.run/reconcile/baseline.json` exists in this worktree (an anchored epoch would read
  the edit as an escape), checks the pre-image sha256 (`76951fe0…f28f0c`, origin/main), and is run by the user. The
  edit is committed on its own (with the `pharn-install.json` regeneration its new sha256 causes) BEFORE
  `/pharn-dev-build` Step 0 anchors.
- **Scope bound (stated, ticket constraint).** `/pharn-loop` does not run `/pharn-review`, so this changes standalone
  review only.

## Applied lessons

- L24 — the 1 MiB cap is derived from a measurement taken this run (the table above), never an inherited figure; the
  module comment cites the measurement and the LIMITS §1c token estimate it is converted with.
- L29 — the refusals are a set: the emitter's three (empty target, unmapped lens, over the cap) are enumerated in the
  module header, the command's refusal list, and a test per member — never only the new one.
- L34 — I10 is an optional-field check, so it is vacuous over every under-cap record; the test feeds it a record that
  carries the field (valid and each invalid shape), and the plan states it cannot detect a deleted field.
- L41 — the cap default is exercised through the no-option CLI path with real bytes (no test injects a smaller cap; the
  constant is not a parameter at all), and the flag's absence is the default path tested.
- L42 — the checker does not re-stat target files to recompute `target_bytes`; the value is captured at emission.
- L60 — each asserted property gets its negative control: the boundary pair (exactly at cap → record; one byte over →
  refusal) pins `>` against `>=`; a target over the cap with the flag pins that the flag is what lets it through; the
  byte-identity test compares a flagged and an unflagged under-cap run serialized, so a field leaking into an under-cap
  record turns it red.
- L62 — I10's refusal reasons quote record values through the checker's `quoted()` (JSON.stringify), never a
  template literal over a parsed value.
- L68 — the human-only LIMITS.md edit is sequenced BEFORE build Step 0, committed on its own; the script refuses once a
  baseline exists, and GATE 1 is told this ordering.
- L83 — the refusal is surfaced at the earliest point that pins the input: `/pharn-review` Step 1b, where the target is
  resolved and before the run marker opens and any reviewed code enters context; the command says what to ask.
- L87 — every command sentence this edit changes was matched in 40-character windows against all tracked `*.test.*`
  files (script `/private/tmp/…/scratchpad/core596/pins.mjs`): the pinned Step 1b line, "On the emitter's two
  refusals", the "There is no size bound" paragraph, the unmapped-lens bullet, the claims block's EMITTER'S OUTPUT
  bullet and the `target[]`/`skipped[]` sentence — no pin. The pinned line gains no `<placeholder>`, so
  `command-hygiene.test.mjs`'s `SHELL_VALUES` table is untouched. `pharn-review.md` is 30,893 bytes against a 34,304
  ceiling; the edit adds well under 1 KiB.

## Files

- `pharn/floor/render-review-assignments.mjs` — `MAX_TARGET_TOTAL_BYTES`, the over-cap refusal in `renderAssignments`,
  `--allow-large-target`, the `total_size_override` field and its stderr line, the usage line, the header (three
  refusals, the cap's bound) — layer product floor
- `pharn/floor/render-review-assignments.test.mjs` — boundary pair, refusal text, override record, byte-identity under
  the cap, CLI default path, the defined-once literal — layer build apparatus (test)
- `pharn/floor/check-review-assignments.mjs` — I10 (optional `total_size_override` shape) and its header line — layer
  product floor
- `pharn/floor/check-review-assignments.test.mjs` — I10 cases: absent, valid, each invalid shape — layer build
  apparatus (test)
- `.claude/commands/pharn-review.md` — Step 1b: the pinned line gains `[--allow-large-target]`, the third refusal and
  what to ask, the cap replacing "There is no size bound"; the claims block's emitter bullet names the cap — layer
  product command
- `CHANGELOG.md` — a new `## [7.31.0]` section (moving any `[Unreleased]` entries into it) — layer repo-meta
- `SKILLS_VERSION` — 7.29.0 → 7.31.0 — layer repo-meta
- `README.md` — the version badge only — layer repo-meta
- `pharn-install.json` — regenerated by `npm run docs:generate` (skillsVersion and the changed files' sha256) — layer
  repo-meta (generated)

### Not in `## Files`, by design

- `pharn/LIMITS.md` — the human patch route (D7). The setter refuses a trusted doc in `## Files`. Proposed patch and
  APPLY.md under `.dev/features/review-target-total-cap/proposed/` (committed with this plan), applied by the user's
  script before build Step 0 and committed on its own, together with the `pharn-install.json` regeneration its new
  sha256 causes; build regenerates the manifest again for the product files above.
- `pharn/floor/render-review.mjs` — `REVIEW.md` does not render `total_size_override`. The record carries it, which is
  what the ticket asks; rendering it is a follow-up (`review-override-render`) if a reader misses it (P7).
- Generated regions (`docs/capabilities/**`, README `CURRENT-STATE`, `docs/lessons-index.md`): the catalog reads
  capability frontmatter and command `description:` lines, and none changes. `docs:check` is re-run at build.

## Contracts satisfied

- No `pharn/pharn-contracts/` contract owns the assignment record: `check-review-assignments.mjs`'s header records "THE
  DEFERRED CONTRACT" (the shape lives in the emitter's and checker's headers). The new field is documented there, in
  both headers, and nowhere else (P4). Schema id stays `review-assignments/v1`: the field is optional and additive, a
  record without it validates as before, and no consumer (`merge-findings.mjs`, `lens-groups.mjs`, `render-review.mjs`)
  rejects unknown keys (read this run). Not a breaking shape change, so the minor bump stands and `MIN_CLI` does not
  move (`.dev/guides/versioning.md`: no installed path moves, no existing install breaks).
- `pharn/pharn-contracts/finding-shape.md` — untouched; the record is not a finding.

## Evals to write (P1)

No capability (no `role:` file) is added or changed, so no eval fixture is owed. Tests:

- `render-review-assignments.test.mjs` → named files totalling exactly `MAX_TARGET_TOTAL_BYTES` → record written, no
  `total_size_override`; one byte more → `ok:false`, reason names the byte total, the cap, `--allow-large-target`, "not
  a judgment", ASK THE HUMAN, and nothing is written (CLI exit 1, no `assignments.json`).
- → the same over-cap target with `allowLargeTarget` (and via the CLI flag) → record written with
  `total_size_override: {target_bytes, cap_bytes}`, `checkRecord` GREEN, one stderr line naming the override.
- → an under-cap target with and without the flag → the two serialized records are byte-identical, and the record's
  key list equals today's ten keys exactly (closure, not presence).
- → the merge-base-diff branch (no `--target`) over the cap → the same refusal.
- → the defined-once test: `1024 * 1024` appears once in code; `MAX_TARGET_TOTAL_BYTES === 1048576`.
- `check-review-assignments.test.mjs` → I10: absent → GREEN; valid → GREEN; not an object / array / missing key / extra
  key / non-integer / zero / negative / `target_bytes <= cap_bytes` → RED naming I10.

## Guarantee audit (P0)

- "a target over 1 MiB is refused unless `--allow-large-target` is passed" → **floor: enum-regex class** (a
  deterministic integer comparison in a floor CLI, the `check-ship.mjs` `iter ≥ cap` kind), tested.
- "the record carries the override when it let an over-cap target through" → **floor** at emission (the emitter writes
  the field from the same comparison); I10 checks its shape — **floor: enum-regex** — never that it came from the
  emitter (no binding of record to producer, as for every other field).
- "a target at or under the cap gives today's record" → **floor**, tested byte for byte.
- "the override is passed only on a person's explicit answer" → **advisory** (the model's compliance with Step 1b; the
  flag cannot tell who chose it).
- "the lens reads at most 1 MiB" → **NOT claimed.** The cap bounds what is assigned, never what a lens reads; a
  scanner-less lens group still gets the whole target, and with the override, any size.
- "the cap judges what is worth reviewing" → **struck.** It is a size rule; a file beyond it may hold the most
  important change. Said in the refusal text, the module header, the command and LIMITS §3a.
- Bounds: the size is read at emission (a file may grow afterwards); the sum counts a symlink named as a file at its
  target's size (`statSync`) and a file that cannot be stat'ed as 0.

## Trust audit (P2)

The reviewed target is untrusted, but the cap reads only file sizes (integers from `statSync`), never content, and
the refusal quotes two integers and fixed text. No free-text from the target reaches the decision or the message.

## Open questions (HALT)

None blocking. For GATE 1 to confirm or change: D1 (refusal), D3 (1 MiB rather than 2 MiB), and the D7 ordering — the
user runs the LIMITS patch script before build.
