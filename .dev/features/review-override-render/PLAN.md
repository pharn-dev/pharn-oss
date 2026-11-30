# PLAN — review-override-render (CORE-617)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L15, L35, L60, L62, L74, L84, L87]
- increment: when `assignments.json` carries `total_size_override`, `render-review.mjs` adds one line to REVIEW.md's
  assignment summary naming the target's bytes, the cap and that `--allow-large-target` let it through; a record
  without the field renders byte for byte as today, and a malformed one renders a fixed line with none of its values.
- layer(s): product floor (`pharn/floor/`), repo-meta (version, CHANGELOG, badge, manifest)
- constitution_refs: [P0, P2, P4, P5, P6, P7]
- skills_version: 7.31.0 → 7.31.1 (patch: a correction to the review render that already shipped). The number is
  tentative: before the push, `git fetch` and take the next patch above origin/main's `SKILLS_VERSION` (peer branches
  CORE-615 and CORE-616 are in flight), renumbering the CHANGELOG section, the badge and the manifest by diff.

## The failure this answers (P7)

CORE-596 (7.31.0, #517) made `render-review-assignments.mjs` refuse a review target over 1 MiB unless the run passes
`--allow-large-target`; the record then carries `total_size_override: {target_bytes, cap_bytes}`
(`pharn/floor/render-review-assignments.mjs:599`) and stderr says so (`:649-653`). `render-review.mjs` renders
REVIEW.md from `assignments.json` and never reads the field (`assignmentBlocks`, `render-review.mjs:205-245`), so a
reader of REVIEW.md cannot tell the target was over the cap or by how much. CORE-596's own review raised it
(`.dev/features/review-target-total-cap/REVIEW.md`, the P2 minor finding at `render-review-assignments.mjs:599`) and its
plan deferred it by name (`.dev/features/review-target-total-cap/PLAN.md`, "Not in `## Files`, by design").

## Discovery (read this run)

- origin/main `a5a10181`, `SKILLS_VERSION` 7.31.0; branch `przemek/core-617-reviewmd-shows-when-a-review-target-went`
  cut from it.
- `pharn/ARCHITECTURE.md` sha256 `8566b443…a9167` (`.dev/floor/hash-doc.mjs`).
- Lessons index freshness gate: `check-lessons-index.mjs` exit 0 (GREEN); candidates selected from the index, full
  entries read from canon for L15, L35, L60, L62, L74, L84, L87.
- `check-review-assignments.mjs:405-428` holds I10 inline in `checkRecord` (no exported predicate). Its imports:
  `runtime-floor.mjs`, `node:fs`, `node:child_process`, `node:path`, `./render-review-assignments.mjs`; its CLI runs
  only under `import.meta.main` (`:485`), so importing it has no side effect beyond module load.
- `render-review.test.mjs:634-648` pins render-review.mjs's load graph to four non-builtin imports.
- `.claude/commands/pharn-review.md:314` summarizes the render ("the assignment summary worded as assigned", citing the
  module header, P4) and `:361` states the floor claim ("inline only renderer text, counts, …"). Neither enumerates the
  summary's lines, so neither goes stale; neither is edited (see D5).
- `PREAMBLE` is in every REVIEW.md; changing it would break AC2, so it is not touched.

## Decisions (for GATE 1)

- **D1 — the line, and where.** Directly after the `Target: N files resolved …` line of `## Assignment summary`, one
  line, renderer text plus the two integers:
  `Total size: the target is <target_bytes> bytes, over the <cap_bytes>-byte total cap; \`--allow-large-target\` let it through (the record's \`total_size_override\`).`
  Nothing else changes: not the verdict line, not the preamble, not any other section.
- **D2 — inline integers only after the I10 shape holds.** The two figures are shown inline only when the field is an
  own property (L15) and passes exactly I10's shape (an object with exactly `target_bytes` and `cap_bytes`, both
  positive safe integers, `target_bytes > cap_bytes`). A positive safe integer's `String()` is digits only, so it cannot
  carry a fence, a heading or a control character.
- **D3 — malformed: one fixed line, no values, no repair (AC3).** When the field is present and fails I10's shape, the
  line is: `Total size: the record's \`total_size_override\` is not in the shape the emitter writes, so nothing from it
  is rendered (\`check-review-assignments.mjs\` I10 refuses this record).`No figure, no fenced copy of the value, no
coercion (`"1048577"`is not read as a number). Alternative considered: render nothing at all for a malformed field
(byte-identical to absent). Rejected because it hides that the record says something the renderer will not show;
the existing renderer already answers a malformed`outside_target` with a fixed line ("Not available: … is
  malformed"), so this matches it. **Resolved at GATE 1** (question 1: the fixed line).
- **D4 — one copy of the shape (L35).** I10's test moves out of `checkRecord` into an exported pure function in
  `check-review-assignments.mjs`, `totalSizeOverrideProblem(o)` → `null` when the shape holds, else the exact I10
  reason string `checkRecord` returns today. `checkRecord` calls it, so its reasons stay byte-identical (the existing
  `i10_shape` cases pin them). `render-review.mjs` imports it and branches on `=== null`. Cost: render-review.mjs's load
  graph gains `./check-review-assignments.mjs` (which loads `render-review-assignments.mjs`, and through it
  `node:child_process`, loaded and never called by the renderer); the load-graph test is updated to name it. The
  alternative, a second copy of the predicate in the renderer with a test that the two agree, is the sync-check L35
  rejects. **Resolved at GATE 1** (question 2: export and import).
- **D5 — no command or contract edit.** `/pharn-review` Step 6 cites the module header for what the render shows (P4)
  and its floor claim's "counts" covers a byte total shown after an integer check. The module header's INLINE list
  gains the override's two integers by name. No contract owns the assignment record (CORE-596's plan, "Contracts
  satisfied").
- **D6 — byte identity is pinned against the unmodified renderer.** Build writes the byte-identity test first and runs
  it against the renderer as it is on origin/main, recording the SHA-256 of two renders (the suite's default
  `render()` input and its `hostileRender()` — every section, ten payloads); the test pins both digests as literals.
  Only then is `render-review.mjs` edited, and the test must still pass.

## Applied lessons

- L15 — the renderer reads the field with the file's existing own-property helper (`own(a, "total_size_override")`),
  so an inherited `total_size_override` on a prototype is "absent", never rendered; the test includes a record whose
  prototype (not the record) carries a well-formed `total_size_override`, built with `Object.create` in the test, and
  asserts no line.
- L35 — the I10 shape lives once, in `check-review-assignments.mjs`, exported and imported by the renderer (D4); no
  second predicate and no agreement check.
- L60 — each asserted property has its own red: AC1's line (drop the new push → red), AC2's byte identity (any change
  to an override-free render → digest red, shown by running the pinned test once against a renderer that emits the
  line unconditionally), AC3's "no value rendered" (a mutant that skips the shape check renders `1048577` from a
  malformed record → red, because the test asserts each malformed case's distinctive digits never appear).
- L62 — a malformed override built from `{"toString":1}` (as a field value and as the whole field) renders the fixed
  line without throwing; the renderer never calls `String()` on the field outside the I10-passed branch.
- L74 — the renderer test's expected outputs are hand-written literals (the full AC1 line with its digits; the fixed
  AC3 line), never computed by calling `totalSizeOverrideProblem`, so an error in the shared predicate is not hidden by
  the probe borrowing it. The malformed set is the checker's own `i10_shape` list plus three near-misses
  (`target_bytes` equal to cap+0, a numeric string, an extra key).
- L84 — the end-to-end test takes the branch on realistic input: the emitter's own record for an over-cap target with
  `allowLargeTarget: true` (the existing CAP override fixture in `render-review-assignments.test.mjs`) is rendered, and
  the line must carry `1048577` and `1048576`. This also binds the key the emitter writes to the key the renderer
  reads — a typo in either leaves both unit suites green.
- L87 — no command file is edited (D5); the header comment edited in `render-review.mjs` was searched against the
  tracked `*.test.*` files: no test pins its text (render-review.test.mjs reads the module only for its import lines).

## Files

- `pharn/floor/render-review.mjs` — the total-size line in `assignmentBlocks` (D1–D3), the import of
  `totalSizeOverrideProblem`, the header's INLINE list and LOAD GRAPH paragraph — layer product floor
- `pharn/floor/render-review.test.mjs` — AC1 line, AC2 byte-identity digests (D6), AC3 malformed set incl.
  `{"toString":1}` and an inherited key, the updated load-graph pin — layer build apparatus (test)
- `pharn/floor/check-review-assignments.mjs` — I10 extracted into exported `totalSizeOverrideProblem(o)`, `checkRecord`
  calling it, reasons unchanged; header line — layer product floor
- `pharn/floor/check-review-assignments.test.mjs` — the `i10_shape` cases also run through `totalSizeOverrideProblem`
  directly (null for the valid case, the same reason for each malformed one) — layer build apparatus (test)
- `pharn/floor/render-review-assignments.test.mjs` — the CAP override test renders the emitter's record and asserts the
  line (L84) — layer build apparatus (test)
- `CHANGELOG.md` — a new `## [7.31.1]` section, moving the `[Unreleased]` entry into it — layer repo-meta
- `SKILLS_VERSION` — 7.31.0 → 7.31.1 — layer repo-meta
- `README.md` — the version badge only — layer repo-meta
- `pharn-install.json` — regenerated by `npm run docs:generate` (skillsVersion and the two changed product files'
  sha256) — layer repo-meta (generated)

### Not in `## Files`, by design

- `.claude/commands/pharn-review.md` — D5: it cites the header for the render's contents.
- `pharn/floor/render-review-assignments.mjs` — the emitter is unchanged; it already writes the field.
- Trusted docs — none needed; no protected or human-only path is touched.
- Generated regions (`docs/capabilities/**`, README `CURRENT-STATE`, `docs/lessons-index.md`): no capability
  frontmatter, command `description:` or canon changes; `docs:check` is re-run at build.

## Contracts satisfied

- No `pharn/pharn-contracts/` contract owns the assignment record or REVIEW.md's layout (CORE-596's plan, "Contracts
  satisfied"); `finding-shape.md` names `render-review.mjs` as the review's one content reader and is unchanged.

## Evals to write (P1)

- No capability changes, so no eval. Tests (in `render-review.test.mjs` unless named):
  - AC1 → a record with `{target_bytes: 1048577, cap_bytes: 1048576}` → the exact D1 line, once, after the `Target:`
    line, outside any fence.
  - AC2 → the default and hostile inputs → the two digests pinned from the unmodified renderer (D6); and a record with
    the override renders exactly the no-override text plus one line (diff by line removal).
  - AC3 → each malformed value (null, array, string, missing key, extra key, numeric string, non-integer, 0, negative,
    equal to cap, under cap, unsafe integer, `{"toString":1}` as a value and as the field, an inherited key) → the D3
    fixed line (or, for the inherited key, nothing), never a digit run from the value, never a throw.
  - D4 → `totalSizeOverrideProblem` returns null for the valid shape and `checkRecord`'s exact I10 reason for each
    malformed case (`check-review-assignments.test.mjs`).
  - L84 → emitter record end-to-end (`render-review-assignments.test.mjs`).

## Guarantee audit (P0)

- "REVIEW.md names the target bytes, the cap and the flag when the record carries a well-formed override" → floor:
  enum-regex (an integer/shape test in a floor CLI, pinned by the AC1 test). Bound: it shows what the record says; it
  does not re-measure the target (L42 bound inherited from CORE-596) and cannot tell who passed the flag (the command's
  existing ADVISORY line).
- "An override-free record renders byte-identical to before" → floor: content-hash (two SHA-256 digests taken from the
  unmodified renderer, pinned in the test). Bound: byte identity is proven for the pinned inputs, not every input; the
  code path for an absent field adds no output by construction, which the digests sample.
- "A malformed override renders none of its values" → floor: enum-regex (the I10 shape test gates the only branch that
  prints them), pinned per malformed case. Bound: inert-text bound of the renderer as a whole is unchanged
  (quote-core.mjs's own bound, cited by the header).
- "One copy of the I10 shape" → advisory (a code-structure fact; the load-graph test pins the import, not that no
  second copy is written later).

## Trust audit (P2)

- `assignments.json` is a record the emitter writes but anything can edit (CORE-596: nothing binds a record to its
  producer). The new branch puts record values inline only as positive safe integers after the I10 shape test; every
  other form of the field produces fixed renderer text. No free text from the field is rendered, fenced or not.

## Determinism audit (P5)

- Three branches, each a membership/shape test: field not own → no line; own and `totalSizeOverrideProblem(o) ===
null` → D1 line; own and non-null → D3 line. No classification, no fallback guess.

## GATE 1 resolutions

GATE 1 was decided by the orchestrator under the user's delegation (a model decision, not a human approval):

1. D3 — the fixed line, as proposed. It quotes nothing from the field: no numbers, no keys, no values.
2. D4 — export `totalSizeOverrideProblem(o)` from `check-review-assignments.mjs`, as proposed. The renderer's
   import-pin test is updated, and the renderer header states that `node:child_process` is loaded transitively and
   never called.
3. Patch bump confirmed.
