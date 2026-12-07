# PLAN — spec-contract-writer (CORE-538: PHARN writes the spec contract pharn-ci reads, next to its lock)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L7, L8, L23, L29, L35, L36, L39, L43, L62, L65, L83, L86, L87]
- increment: a stdlib floor CLI `pharn/floor/spec-contract.mjs` (`--start` / `--complete` / `--check`) writes
  `pharn/features/<name>/spec-contract.json` in canonical bytes — the approved part when `/pharn-spec` pins the SPEC,
  the tests and pinned files read from the validated lock when `/pharn-test` has recorded its red run — against the
  first draft of the tool-neutral schema `pharn/floor/spec-contract.v1.schema.json` (D1), with its contract doc, the
  loop's staging list, the four pipeline-artifact lists, the mapping checker's build-scope exclusion (L65), and a
  dev-only test validating written contracts with a real JSON-Schema validator. Minor bump: **7.36.0**, PR against
  `main` (based on origin/main `555d4277`).
- layer(s): product surface — `pharn/floor/` (one new CLI + its test, one new schema file; `loop-closeout.mjs`,
  `check-regress.mjs`, `worktree-fingerprint.mjs`, `check-ac-tests.mjs`, `reconcile-ignore.json` edited),
  `pharn/pharn-contracts/` (one new contract), `.claude/commands/pharn-spec.md`, `pharn-test.md` and `pharn-loop.md`
  (frontmatter grants only). Apparatus: `.dev/floor/` (one new dev test; budget tables if a ceiling moves),
  `.dev/guides/floor-ac-tests.md`. Repo-meta: `CHANGELOG.md`, `SKILLS_VERSION`, README badge + generated region,
  `pharn-install.json`, `.prettierignore`, `package.json` + `package-lock.json` (one devDependency).
- constitution_refs: [P0, P1, P2, P3, P4, P5, P6, P7]

## Binding inputs

The orchestrator's decisions D1–D8 (common brief, 2026-12-07, delegated by the owner; cited as "D<n>, orchestrator
decision 2026-12-07, delegated"); Linear CORE-538 (scope + AC list), CORE-539 and CORE-540 for context. D1 resolves
CORE-472 (option 2: pharn-ci reads a small tool-neutral contract) and drafts CORE-473's schema here; D2 is CORE-540
option 2 (approval by review; `approval.by` ∈ {`model`, `unstated`}); D7: the lock does not change (`ac-tests-lock/7`).

## Discovery (read this run, worktree at origin/main `555d4277`, SKILLS_VERSION 7.35.0)

- **Nothing writes a contract today.** `/pharn-spec` `writes: ["pharn/features/<name>/SPEC.md"]`; its Step 5 pins with
  `check-spec.mjs --hash`, edits the frontmatter (`state: Approved`, `spec_content_hash`, `approved_by: model` under
  `--model-approve`) and re-validates. `/pharn-test` `writes:` = the mapped test files + the lock; Step 4 writes the lock
  (`--target …/AC-TESTS.lock.json`), Step 6 records the red run and checks `--check <name> --require-red-run`; Step B
  writes a bootstrap lock (no tests, no red run). `find pharn -name '*schema*.json'` returns nothing; the only JSON
  schema in the tree is `pharn/pharn-contracts/fix-task.v1.json` (draft 2020-12, interpreted by a keyword subset in
  `fix-task-core.mjs` that requires every property — so it cannot carry this contract's optional parts).
- **Quick mode, found live.** A `spec_kind: quick` SPEC is TEMPLATED and in `TEST_FIRST_KINDS`
  (`spec-template-core.mjs`), and `pharn-ship-quick.md` says `/pharn-test` and `/pharn-build` "need no delta at all —
  the same mapping check, red run, …". `/pharn-loop --quick` runs `/pharn-spec --model-approve --quick` and
  `/pharn-test --unattended` with their Step-4 lines (`pharn-loop-quick.md`). So the quick spine uses `/pharn-test`
  itself and pins through the same `/pharn-spec` Step 5: **the contract is written by the same two steps in a quick
  run, with no quick-part change.** A fix run (`--fix`) is a quick run, so the same holds.
- **The lock carries everything the completed part needs** (`ac-tests.md` "The lock"): `spec {spec_id,
spec_content_hash}`, `files [{path, sha256}]` sorted by path, and `red_run.acs [{id, tests: ["<path>::<name>"]}]`
  sorted by AC number. `ac-tests-lock.mjs` exports `checkLock`, `lockShapeError`, `modeOf`, `readSpecFacts`; the SPEC's
  AC ids come from `spec-template-core.mjs` `specAcceptanceCriteria`; frontmatter fields from `frontmatter-core.mjs`
  `readField` (last-wins, the reading every checker uses); the approval verdict is `check-spec-approved.mjs`, shelled
  and read through `shelled-verdict-core.mjs` exactly as `ac-tests-lock.mjs` `specApproval` does.
- **Four stores list each pipeline artifact**, bound by parity tests: `check-regress.mjs` `PIPELINE_ARTIFACTS`
  (`check-regress.test.mjs` derives the expected set from every `features/<name>/<file>` the commands mention, so the
  new path FAILS that test until listed), `reconcile-ignore.json` (`pipeline_artifacts` ∪ `pre_anchor_artifacts` =
  `PIPELINE_ARTIFACTS`, disjoint; `check-bash-reconcile.test.mjs:853` pins `pre_anchor_artifacts.names` to
  `["AC-TESTS.lock.json"]`), `worktree-fingerprint.mjs` `INCLUDED_ARTIFACTS`/`EXCLUDED_ARTIFACTS` (partition test), and
  `loop-closeout.mjs` `STAGE_ARTIFACTS` (`loop-closeout.test.mjs` pins the list verbatim). The `.prettierignore` ★
  enumeration in `check-regress.test.mjs` requires every machine-written `.json` member to be classified and ignored.
- **Command tests that the new lines meet** (L87): `command-hygiene.test.mjs` RULE B — a command declaring ≥2
  scopeable placeholder `writes:` paths must name EACH as a `--target` (so both commands get a setter line targeting the
  contract); the loop grants test — every fenced line of `pharn-spec.md` and `pharn-test.md` (they are
  `LOOP_INLINE_STAGE_FILES`) must match exactly one derived `Bash(...)` grant in `pharn-loop.md`'s `allowed-tools`, and
  every grant must be used; `COMMAND_BYTE_CEILINGS` (pharn-spec 33,859 / 37,376; pharn-test 26,024 / 28,160);
  `stage-load-budget.test.mjs`. No sentence of either command is reworded: the plan only ADDS lines and items, and
  extends two `writes:` / `reads:` arrays. The two `writes:` lines are pinned by no test except RULE B and the `.a1`
  test (`command-hygiene.test.mjs:7090`, which mutates pharn-spec's real line and still holds).
- **Floor-wide invariants a new module meets:** the entry-point guard (`import "./runtime-floor.mjs";` first), the git
  ceiling test in `stage-runtime.test.mjs` (no git spawn — the module spawns only `check-spec-approved.mjs`), and
  `frontmatter-core.test.mjs`'s no-private-parser sweep (frontmatter read only through `frontmatter-core.mjs`).
- **The stdlib-only `floor` CI workflow** (`.github/workflows/floor.yml`) runs `npm test` with no `npm ci`, so a test
  importing a devDependency must SKIP when it is absent (the markdownlint premise test's precedent). `ajv` 6.15.0 is in
  `package-lock.json` already (eslint's), so declaring `"ajv": "^6.15.0"` adds no package to the tree.
- **Human-only files: none needed.** LIMITS §9's bound is repeated in the new contract doc, beside the writer, as the
  ticket asks; `pharn/LIMITS.md` and `pharn/ARCHITECTURE.md` stay untouched (an optional §6 table mention is a
  follow-up, not part of this plan).

## Applied lessons

- L7 — each command's `writes:` gains exactly the one path its own step now writes (`spec-contract.json`), and nothing a
  later stage writes; `/pharn-spec` never declares the lock, `/pharn-test` never declares the SPEC.
- L8 — the contract is a second artifact of each command, so each re-scopes with one setter call
  `--target pharn/features/<name>/spec-contract.json` immediately before the script runs (RULE B holds it); in
  `/pharn-spec` that is the step's last item, after every SPEC.md edit (amend mode: after `spec-amend.mjs check`).
- L23 — the contract is one floor module's `JSON.stringify(…, null, 2)` output, which prettier rewraps on a short
  array; `.prettierignore` gains `pharn/features/*/spec-contract.json` and the ★ enumeration classifies it
  MACHINE_WRITTEN, before any run's verify can red on it.
- L29 — the new artifact is added to the ENUMERATIONS the rules iterate (the four lists + the prettier enumeration), so
  every existing rule covers it; no new per-member assertion is invented for it.
- L35 — the contract restates facts the lock and SPEC already hold, deliberately (D1: pharn-ci reads a tool-neutral
  file, not our lock). So it is never a second authority: PHARN's stages keep reading the lock (D7), the contract is
  DERIVED by the floor from the SPEC pin and the lock, and its doc says so; no PHARN gate reads it in 7.36.0.
- L36 — the floor validator's key sets are CLOSED at every level (exact-keys, not presence), and the dev test binds
  each schema object's `properties`/`required` sets, enums and patterns to the floor constants both ways.
- L39 — the contract answers two questions differently, like the lock: regress exempts it (it changed since base by
  design) while reconcile does NOT (`pre_anchor_artifacts`: a build-window change stays visible), and the fingerprint
  INCLUDES it.
- L43 — `--check` binds the contract to its referents (the SPEC pin recomputed through `check-spec-approved.mjs`, the
  lock re-checked by `checkLock`), never only to itself; the contract doc states the agreement-not-provenance bound.
- L62 — every value quoted into a refusal from parsed JSON goes through a total `shown()` (catch →
  `Object.prototype.toString.call`), with a `{"toString":1}` test and its control.
- L65 — a new record a later gate (pharn-ci) compares the tree against must sit outside the judged stage's scope:
  `check-ac-tests.mjs` `ownArtifacts` gains `spec-contract.json`, so a PLAN naming THIS feature's contract REDs
  `ac-artifact-in-plan`, proved through the real setter and guard by extending the ★ HOOK measured table.
- L83 — `--start` refuses a SPEC whose `spec_id` is not `<name>` or whose criteria cannot be read, at `/pharn-spec`
  (the earliest stage that pins the input), not at `/pharn-test`.
- L86 — the new files are regular files (no link), added to the archive the installer unpacks; `check:archive` runs in
  `npm run check`.
- L87 — the sentences this plan changes were matched against the tests (above): only additions, two frontmatter arrays,
  and the loop's grant list; every test that holds one of them is in `## Files`.

## Design

### The file (D3, D4)

`pharn/features/<name>/spec-contract.json`, canonical bytes: keys sorted at every level, `JSON.stringify(v, null, 2)`,
one trailing LF; arrays in a fixed writer order (criteria by AC number; tests by AC number, then the lock's order;
pinned by path, as the lock's `files`). Approved part (written by `--start`):

```json
{
  "approval": { "by": "model" },
  "criteria": [{ "id": "AC-1" }],
  "schema": "spec-contract/1",
  "spec": { "content_hash": "<64 hex, = the SPEC pin>", "id": "<name>", "path": "pharn/features/<name>/SPEC.md" }
}
```

Completed part (added by `--complete`, read from the lock): `tests [{criterion, test}]` (the lock's `"<path>::<name>"`
ids, D4) and `pinned [{path, sha256}]` (= lock `files`). Both present or both absent. The schema also defines an
OPTIONAL `scope {allowed: [glob], forbidden: [glob]}` (D4, for CORE-539); nothing writes it in 7.36.0, the validator
admits its shape, and `--complete` (which regenerates the file from its sources) does not carry one.
`approval.by` is `model` when the SPEC's frontmatter `approved_by` reads `model`, else `unstated` (D2; `check-spec.mjs`
REDs any other value, so an Approved SPEC has no third).

### `pharn/floor/spec-contract.mjs` — CLI, exit codes, in-process exports

- `--start <name>` — the SPEC must be Approved and un-drifted (`check-spec-approved.mjs`, shelled), templated with one
  usable `## Acceptance Criteria` section (`specAcceptanceCriteria`), `spec_id` = `<name>`. Writes the approved part,
  atomically (tmp + rename), replacing any earlier contract (a re-approval or an amend re-pins). Exit 0 WROTE · 1 RED
  (`spec-not-approved`, `spec-id-mismatch`, `criteria-unusable`) · 2 UNUSABLE (usage, slug, unreadable SPEC, approval
  check crashed) · 3 NOT-APPLICABLE (a legacy SPEC, no `spec_template`: no AC ids, nothing written).
- `--complete <name>` — recomputes the approved part as `--start` would; if a contract exists, its approved part must
  be byte-equal (canonical) to that, else RED `approved-part-changed` and nothing is written (D4 refusal; ticket AC 3).
  No contract on disk (a SPEC pinned before 7.36.0) → the approved part is written too, with a `NOTE —` line. Reads the
  lock: `lockShapeError` + `checkLock(…, {requireRedRun: true})` must be clean (`lock-red`); a bootstrap lock → exit 3
  (the contract keeps its approved part only — no test was pinned); the lock's `spec` must equal the SPEC pin
  (`lock-spec-mismatch`) and its `red_run.acs` ids the SPEC's criteria ids (`criteria-mismatch`). Then writes approved
  part + `tests` + `pinned`. Exit 0 / 1 / 2 (no lock, unreadable or malformed contract, approval crash) / 3.
- `--check <name>` — no contract → exit 3 `no-contract` (a feature from before 7.36.0 keeps working; no PHARN gate
  requires the file). Otherwise: the bytes must be canonical (`not-canonical`) and the shape closed (`contract-malformed`,
  exit 2); the approved part must equal the SPEC's (`spec-id-mismatch`, `hash-mismatch`, `criteria-mismatch`,
  `approval-mismatch`, `spec-not-approved`); a completed contract's `tests` / `pinned` must equal the lock's
  (`tests-mismatch`, `pinned-mismatch`, `lock-spec-mismatch`, `lock-red`). Exit 0 GREEN · 1 RED · 2 · 3.
- Exports for in-process tests (coverage): `SCHEMA`, `CONTRACT_NAME`, the key sets, `APPROVAL_BY`, `canonicalBytes`,
  `shapeError`, `approvedPart`, `completeContract`, `checkContract`, `shown`, `main`. `if (import.meta.main)
process.exit(main(process.argv))`. Stdlib only; no git spawn; no network.

### Commands

- `/pharn-spec`: `writes:` + `"pharn/features/<name>/spec-contract.json"`; `reads:` + `pharn/floor/spec-contract.mjs`;
  Step 5 gains item 4 (last, after every SPEC.md edit; in amend mode after `spec-amend.mjs check` exits 0): the setter
  line `--target pharn/features/<name>/spec-contract.json`, then `node pharn/floor/spec-contract.mjs --start <name>`;
  `0` → done, `3` → legacy SPEC, nothing written, fine; any other → report its lines (under `--model-approve` report
  back blocked; the SPEC stays pinned). One Floor bullet in the claims block. `--quick` needs no delta.
- `/pharn-test`: `writes:` + the contract; `reads:` + the module; new **Step 6b** after Step 6's GREEN: the setter line
  `--target pharn/features/<name>/spec-contract.json`, `node pharn/floor/spec-contract.mjs --complete <name>`, then
  `node pharn/floor/spec-contract.mjs --check <name>` (must print GREEN); refusals `contract-red` (exit 1, quote the
  `RED —` lines) and `contract-unusable` (2) stop the stage. Step B (bootstrap): one sentence — no contract step; the
  contract keeps its approved part. One Floor bullet. Contract doc cited, never with a read verb (stage-load budget).
- `/pharn-loop`: five new `allowed-tools` grants, derived exactly from the new pinned lines (two setter lines, three
  `spec-contract.mjs` lines).

### Bounds the contract doc states (P0, LIMITS §9 repeated beside the writer)

The contract is agreement between files the run can write, never provenance: the SPEC, the lock and the contract are
all in the writable tree, so a self-consistent rewrite of all three passes `--check` and pharn-ci alike. `approval.by`
never says a person approved (D2): `unstated` means the file does not say. The contract does not change the lock and
no PHARN gate reads it in 7.36.0; a Bash write to it is outside the hooks (LIMITS §6) and only reconcile sees a
build-window change. On a non-green loop stop the SPEC is reverted to Draft and the uncommitted contract on disk
goes stale (`--check` REDs `spec-not-approved`); the next approval re-runs `--start`. The pharn-ci drift check and
"pharn-ci's reader accepts a fixture" are DEFERRED to CORE-473 (D1): no reader exists yet.

## Files

- `pharn/floor/spec-contract.mjs` — the writer/checker CLI (start / complete / check) — layer floor
- `pharn/floor/spec-contract.test.mjs` — its suite: real worlds (shipped template, `check-spec --hash`, `--write`
  lock + recorded red run), every RED kind, byte identity, approved-part refusal, pre-7.36.0 feature, `{"toString":1}`,
  and the two commands' wiring lines — layer floor (test, ships nothing)
- `pharn/floor/spec-contract.v1.schema.json` — the first draft of pharn-ci's schema (draft-07), D1 — layer floor
- `pharn/pharn-contracts/spec-contract.md` — the contract: shape, writers, exit codes, bounds — layer pharn-contracts
- `.claude/commands/pharn-spec.md` — writes/reads, Step 5 item 4, one claims bullet — product command
- `.claude/commands/pharn-test.md` — writes/reads, Step 6b, Step B sentence, one claims bullet — product command
- `.claude/commands/pharn-loop.md` — five `allowed-tools` grants — product command
- `.claude/commands/pharn-plan.md` — the "Never name this feature's …" item names the contract too (GRILL F1) —
  product command
- `pharn/pharn-contracts/ac-tests.md` — the `ac-artifact-in-plan` paragraph names the contract too (GRILL F1) — layer
  pharn-contracts
- `pharn/floor/loop-closeout.mjs` — `STAGE_ARTIFACTS` gains `spec-contract.json` after the lock — layer floor
- `pharn/floor/loop-closeout.test.mjs` — the verbatim list + a staging test — layer floor (test)
- `pharn/floor/check-regress.mjs` — `PIPELINE_ARTIFACTS` gains it — layer floor
- `pharn/floor/check-regress.test.mjs` — MACHINE_WRITTEN classification — layer floor (test)
- `pharn/floor/reconcile-ignore.json` — `pre_anchor_artifacts.names` gains it (+ its `why`) — layer floor data
- `pharn/floor/check-bash-reconcile.test.mjs` — the pinned `pre_anchor_artifacts` list — layer floor (test)
- `pharn/floor/worktree-fingerprint.mjs` — `INCLUDED_ARTIFACTS` gains it — layer floor
- `pharn/floor/check-ac-tests.mjs` — `ownArtifacts` names the contract (L65) — layer floor
- `pharn/floor/check-ac-tests.test.mjs` — the contract's `ac-artifact-in-plan` + ★ HOOK row — layer floor (test)
- `pharn/floor/frontmatter-core.test.mjs` — `CONSUMERS` lists `spec-contract.mjs` (its 6.65.2 closure REDs a module
  that tests the fence unlisted). Added at build, after the first full `npm test`, as a build re-entry: a new anchor
  follows, and the first epoch's reconcile (CLEAN, 0 escapes) is recorded in SHIP.md — layer floor (test)
- `.dev/floor/spec-contract-schema.test.mjs` — ajv validation of full + quick contracts, mutants agree, schema ↔ floor
  key-set binding, install-manifest listing; skips without the dev toolchain — apparatus
- `.dev/floor/command-hygiene.test.mjs` — a `COMMAND_BYTE_CEILINGS` row only if a command crosses its ceiling —
  apparatus
- `.dev/floor/stage-load-budget.test.mjs` — a `STAGE_LOAD_CEILINGS` row only if a stage crosses its ceiling — apparatus
- `.dev/guides/floor-ac-tests.md` — a `## spec-contract.mjs` section — apparatus
- `.prettierignore` — `pharn/features/*/spec-contract.json` — repo-meta
- `package.json` — devDependency `"ajv": "^6.15.0"` — repo-meta
- `package-lock.json` — the root package's devDependencies (no tree change) — repo-meta
- `pharn-install.json` — regenerated (`npm run docs:generate`) — generated
- `README.md` — the version badge and the regenerated `## Current state` (contracts 19, floor checkers 172) — repo-meta
- `CHANGELOG.md` — `## [7.36.0]`, moving the two `[Unreleased]` entries into it — repo-meta
- `SKILLS_VERSION` — 7.36.0 — repo-meta

### Explicitly not touched

- `pharn/LIMITS.md`, `pharn/ARCHITECTURE.md`, `pharn/THREAT-MODEL.md`, `pharn/CONSTITUTION.md`, `pharn/spec-template.md`,
  `.claude/settings.json`, the hooks — human-only; none is needed.
- `pharn/floor/ac-tests-lock.mjs` and the lock schema (D7); `ac-tests.md` beyond the one RED paragraph; the quick and fix parts
  (`pharn-ship-quick.md`, `pharn-loop-quick.md`, `pharn-loop-fix.md`) — no delta needed (Discovery).
- pharn-ci (CORE-473 adopts the schema and adds the reader + fixture, D1).

## Contracts satisfied

- `spec-contract` (new) — the shape D3/D4 fix, written and checked by the one module; the schema file is its
  tool-neutral half.
- `ac-tests` — read only: the lock's `spec`, `files`, `red_run.acs`, checked through its own exported `checkLock`.
- `spec-template` — read only: criteria ids through `specAcceptanceCriteria`, approval through `check-spec-approved`.
- `reconciliation-record` — the contract classified as a pre-anchor artifact like the lock (cite, not restate).

## Acceptance criteria → tests (P1)

| ticket AC                                                     | test                                                                                                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. full + quick run each write a contract valid vs the schema | `.dev/floor/spec-contract-schema.test.mjs` (a feature world and a `spec_kind: quick` world: `--start` → lock `--write` + red run → `--complete`; ajv accepts both) + floor `--check` GREEN        |
| 2. RED when spec id / hash / criteria / test files ≠ lock's   | `spec-contract.test.mjs`: one mutation each of `spec.id`, `spec.content_hash`, `criteria`, `pinned`, `tests` → `--check` RED by kind; lock ≠ SPEC → `--complete` RED                              |
| 3. RED when `/pharn-test` changes `/pharn-spec`'s part        | `spec-contract.test.mjs`: an edited approved part → `--complete` RED `approved-part-changed`, bytes untouched; complete's approved subset byte-equals start's; pharn-test.md never runs `--start` |
| 4. twice on unchanged inputs → byte-identical                 | `spec-contract.test.mjs`: `--start` ×2 and `--complete` ×2 byte-equal; canonical bytes independent of input key order                                                                             |
| 5. a `/pharn-loop` commit contains the contract               | `loop-closeout.test.mjs`: `STAGE_ARTIFACTS` verbatim list; `buildStageList` stages `pharn/features/demo/spec-contract.json`                                                                       |
| 6. pharn-ci fixture accepted by its reader                    | **DEFERRED to CORE-473** (D1): no reader exists; the PR and SHIP.md say so                                                                                                                        |
| 7. `pharn-install.json` lists the floor file + schema; docs   | `.dev/floor/spec-contract-schema.test.mjs` asserts both paths in `pharn-install.json`; `docs:check` in verify                                                                                     |
| 8. SKILLS_VERSION bump + CHANGELOG                            | `check:changelog`, `check:badge`, `check:surface-bump`, `check:changelog-entry`                                                                                                                   |
| scope: a pre-7.36.0 feature keeps working                     | `spec-contract.test.mjs`: lock + no contract → `--check` exit 3, `--complete` writes a full contract; existing `check-test-stage` / closeout suites unchanged and green                           |
| L65: the build is never scoped to the contract                | `check-ac-tests.test.mjs`: PLAN naming the contract → `ac-artifact-in-plan`; ★ HOOK measured row                                                                                                  |

## Guarantee audit (P0)

- "two runs on the same inputs give the same bytes" → floor: the writer is deterministic code over file bytes
  (canonical serialisation); tested. Not a hash primitive — a property of the floor module, tested both ways.
- "the contract's approved part equals what the SPEC pin yields" → floor: content-hash (`check-spec-approved.mjs`'s pin
  re-verification) + equality of the derived part (enum/regex over ids).
- "`/pharn-test` never changes the approved part" → floor at the module: `--complete` refuses on any difference
  (byte equality of canonical bytes). That `/pharn-test` runs `--complete` and not `--start` is command prose
  (advisory), pinned for presence by a test.
- "the completed part equals the lock" → floor: enum/regex + the lock's own content-hash check (`checkLock`).
- "the contract validates against the schema" → floor in PHARN by stdlib closed-shape code; the ajv run is a dev test
  (not a runtime guarantee); the schema ↔ code binding is a test (agreement between two stores, L43 — never that either
  is right).
- "the contract proves who approved / that the tests ran" → **struck**: agreement, not provenance (LIMITS §9);
  `approval.by` never names a person (D2, LIMITS §1d).
- "the build cannot rewrite the contract" → floor: hook, for the Write-tool surface only, via the `ac-artifact-in-plan`
  RED at plan time + the writes-scope guard; Bash reaches it (LIMITS §6), reconcile detects a build-window change.

## Trust audit (P2)

- The SPEC body and the lock's test ids are untrusted DATA. The module reads from the SPEC only frontmatter scalars and
  AC ids (regex `^AC-[1-9][0-9]*$`); test ids are copied verbatim as data (bounded ≤ 4096 by the lock's own shape
  check) and never printed into a verdict line; refusals name kinds, ids and paths through a total `shown()`.
- pharn-ci reads `tests[].test` as data to match against results; the contract doc says it is untrusted text.

## Determinism audit (P5)

- Every branch is a membership/equality test (exit codes of the shelled approval check, `modeOf(lock)`, key-set
  equality, byte equality). No model judgment; the commands branch on exit codes only. Unknown/unusable → exit 2, and
  the commands stop and report — no guess.

## Deviations from D1–D8

None. Clarifications recorded as decisions inside D4's frame: (a) a bootstrap lock pins no test, so its contract keeps
the approved part only (`--complete` exit 3); (b) `--complete` with no contract on disk writes the approved part too (a
SPEC pinned before 7.36.0); (c) the schema is draft-07 so `ajv` 6.15.0 — already in the lockfile — validates it with no
new package (fix-task.v1.json uses 2020-12, which ajv 6 cannot read).

## Open questions (HALT)

- none — GATE 1 is the orchestrator's (delegated).
