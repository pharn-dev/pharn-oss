# PLAN — contract-scope-pin (CORE-539: the contract lists the paths the plan allowed; a later plan change stops the build)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L18, L29, L35, L36, L39, L43, L54, L62, L67, L69, L72, L83, L84, L87]
- increment: the spec contract gains its optional `scope {allowed, forbidden}` (D4), derived by
  `pharn/floor/spec-contract.mjs` from the PLAN's `## Files`, the AC-TESTS.md `## Files` and the feature directory
  (allowed) and the PLAN's `### Explicitly not touched` list (forbidden), in pharn-ci's glob subset; `--complete` writes
  it (test-first and bootstrap), `--check` re-derives it, a new `--scope` lets `/pharn-plan` see a refusal at plan time,
  and a new `--check-scope` is shelled by `check-test-stage.mjs`, so `/pharn-build` (and `/pharn-ship`, `/pharn-loop`,
  `check-loop-fresh.mjs`) refuse when the plan's lists differ from the contract's, naming the difference. Minor bump
  **7.37.0**, stacked on CORE-538's branch (7.36.0, not on `main` yet, D6).
- layer(s): product surface — `pharn/floor/` (`spec-contract.mjs`, `check-test-stage.mjs`, `ac-tests-lock.mjs` one
  export, the schema file), `pharn/pharn-contracts/` (`spec-contract.md`, `ac-tests.md`), `.claude/commands/`
  (`pharn-plan.md`, `pharn-test.md`, `pharn-build.md`, `pharn-loop.md` one grant). Apparatus: `.dev/floor/` (schema
  test, budget tables if a ceiling moves), `.dev/guides/floor-ac-tests.md`. Repo-meta: `CHANGELOG.md`,
  `SKILLS_VERSION`, README badge, `pharn-install.json`.
- constitution_refs: [P0, P1, P2, P3, P4, P5, P6, P7]

## Binding inputs

The orchestrator's decisions D1–D8 (common brief, 2026-12-07, delegated by the owner; cited as "D<n>, orchestrator
decision 2026-12-07, delegated"). D4 reserved the optional `scope {allowed: [glob], forbidden: [glob]}` for this
ticket; D6 fixes 7.37.0 and the stacking on CORE-538's verified head `36402191`; D7: the lock does not change
(`ac-tests-lock/7`; the ticket's "/6" is stale). Linear CORE-539 (read this run; no comments) is the AC list.

## Discovery (read this run, branch `przemek/core-539-contract-scope-pin` at `36402191`, SKILLS_VERSION 7.36.0)

- **The contract today (CORE-538).** `spec-contract.mjs` writes the approved part at `/pharn-spec` (`--start`), adds
  `tests`/`pinned` from the validated lock at `/pharn-test` Step 6b (`--complete`, which refuses a changed approved
  part), and `--check` re-derives both. `shapeError` already admits an optional `scope` of exactly `{allowed,
forbidden}`, each an array of unique clean strings; the schema's `scope` items are `$ref clean`; nothing writes it.
  `--complete` on a bootstrap lock exits 3 and writes nothing, and `/pharn-test` Step B says "No contract step".
- **The scope a build may write** is PLAN.md's `## Files`, read by `set-writes-scope.cjs --from-plan` (the canonical
  parser, protected) and by its parity-tested twin `pharn/floor/plan-files-core.mjs` `pathsFromPlanFiles` (+ `clean`,
  `isConcrete`, and `ac-tests-core.mjs` `scopedPath`). The setter's `--check` runs every parse and refusal and writes
  nothing (absolute, `..`-escaping, quote/back-tick/backslash/control characters, leading `-`, placeholders and globs
  since 7.22.0, canon, CI/exec config, guards, and — installed or with a product run open — PHARN's own surface and
  instruction files). Neither reader refuses a symlink component; the setter's header says entries are never
  realpath-resolved and leaves that to the write guard.
- **The AC test files** are AC-TESTS.md's `## Files`, read by `ac-tests-lock.mjs` `scopedFilesOf` (not exported) =
  the lock's `files[].path`. A bootstrap SPEC has no AC-TESTS.md.
- **`### Explicitly not touched`** is a `/pharn-plan` template subsection; no floor code reads its items (the `## Files`
  readers stop at it, Boundary 1). Sampled live in the measured project (`pharn-app`, 30+ plans): model-written lists
  hold prose bullets between path items, wrapped bullets, `path:91` suffixes, `[slug]` segments and globs such as
  `pharn/features/**` — so a strict read (the `## Files` grammar, as the ticket asks) refuses many of them.
- **pharn-ci's glob subset** (read at pharn-ci `e1c0cf4d`, `docs/config.md` "Excluding files",
  `packages/core/src/config.ts` `parseExcludePattern`, `glob.ts`): `*` within a segment, `**` as a whole segment, `?`
  one code point, everything else literal; anchored, whole-path, case-sensitive. Rejected: empty, a leading `/` or
  `!`, a trailing `/`, `//`, a `..` segment, a backslash, `{ } [ ]`, more than 1,024 characters; a leading `./` is
  stripped. There is no escape syntax, so a literal `app/[slug]/page.tsx` cannot be written as itself.
- **`check-test-stage.mjs`** is the one test-stage verdict read by `/pharn-build` Step 0 (before scope and anchor),
  `/pharn-ship` (after `/pharn-test`), `/pharn-loop` Step 4 (`--require-test-first`) and `check-loop-fresh.mjs` check I
  (after every build, at the commit gate). It shells its children and owns only the branch; `TEST_STAGE_REASONS` is
  closed both ways by its test (L36). Every consumer handles a non-zero exit generically (loop: S9/S13; loop-fresh:
  `ac-evidence-invalid` on a RED, `front-stage-red` on exit 2), so a new reason needs no consumer change; the
  enumerations that name the members are `pharn-build.md` Step 0, `ac-tests.md` "The test-stage gate" and
  `.dev/guides/floor-ac-tests.md` (L72 grep: no other hit).
- **Where the plan changes.** Loop re-plan rounds (`grill-round.mjs`) happen before `/pharn-test`; a later re-plan is
  a person's act followed by `/pharn-test`. A quick run uses the same `/pharn-plan` and `/pharn-test` (no quick delta,
  `pharn-ship-quick.md` item 5), so it carries the lists the same way. `/pharn-spec --start` replaces the contract
  (no scope) on every re-pin; the lock's own spec pin then refuses a build until `/pharn-test` re-runs.
- **Command tests the new lines meet** (L87): `command-hygiene.test.mjs` — every fenced line of `pharn-plan.md` /
  `pharn-test.md` / `pharn-build.md` (`LOOP_INLINE_STAGE_FILES`) must match exactly one `pharn-loop.md` grant and every
  grant must be used, so `--scope` needs one grant (the Step B lines repeat Step 6b's text and match the existing
  grants); `COMMAND_BYTE_CEILINGS` (pharn-plan 26,922 / 29,696; pharn-test 27,418 / 28,160; pharn-build 24,805 /
  27,136; pharn-loop 91,756 / 100,352); `stage-load-budget.test.mjs`. No sentence pinned verbatim by a test is
  reworded: the pharn-test Step B sentence "No contract step…" is pinned by no test (grep), and is replaced.
- **Human-only files: none needed.** No trusted doc, hook, settings file or the SPEC template changes.

## Applied lessons

- L18 — the forbidden list is read only under its own `### Explicitly not touched` HEADING (structural), never from a
  prose cue, and the `/pharn-plan` rule says so.
- L29 — the scope groups and the new RED kinds are added to the enumerations the existing rules iterate
  (`TEST_STAGE_REASONS` and its two closure tests; `shapeError`'s closed shape; the schema binding test).
- L35 — the scope restates facts the PLAN and AC-TESTS.md hold, deliberately (pharn-ci reads one file); it is DERIVED by
  the one module from those files, and the build compares the PLAN against it rather than keeping a second record.
- L36 — `scope` stays a closed `{allowed, forbidden}`; each entry must pass the glob rule, unique and sorted; the schema's
  new `glob` definition is bound to the floor constant by the dev test.
- L39 — the forbidden list is a second consumer of the PLAN asking a different question than the writes-scope setter
  (what the plan excluded, not what the hook allows), so it gets its own section reading and never widens the setter's.
- L43 — `--check-scope` binds the contract to its referents (the live PLAN and AC-TESTS.md, re-derived), and the
  contract doc keeps the agreement-not-provenance bound.
- L54 — the symlink-component test is an `lstat` walk where ENOENT means absent; a dangling link is a link, refused.
- L62 — every parsed value quoted into a refusal (a path, a glob) goes through the existing total `shown()`.
- L67 — the glob rule models pharn-ci's documented subset; its production list (each rejection) is a fixture list the
  suite iterates, and the bound is labelled known-so-far (pharn-ci `e1c0cf4d`; the drift check is CORE-473/476's).
- L69 — the PLAN's `## Files` is read by the canonical `pathsFromPlanFiles` behind the setter's own `--check` (shelled,
  never copied), and the forbidden subsection is read by `pathsFromPlanFiles` too, never by a hand split.
- L72 — the two new `TEST_STAGE_REASONS` members were grepped across floor, commands, contracts and guides; every hit
  is in `## Files`.
- L83 — the new refusals (a forbidden list the grammar refuses, a path pharn-ci cannot express, a symlink component)
  would first fire at `/pharn-test` Step 6b, after the red run; `/pharn-plan` Step 4b runs `--scope`, which asks the
  same derivation, at the stage that pins the lists.
- L84 — the build check falls back to READY on no contract / no scope; one test builds a real contract with scope,
  edits the PLAN's `## Files`, and asserts the RED through the gate (and a legacy world asserts the fallback).
- L87 — the command sentences this plan changes were matched against the tests (Discovery); every test that holds one
  of them is in `## Files`.

## Design

### Where the scope is written, and why (`--complete`, at `/pharn-test` Step 6b)

`--complete` already regenerates the whole contract from its sources and runs after the plan is final (loop re-plan
rounds precede `/pharn-test`). Writing the scope there keeps ONE writer, needs no new pinned write line, and gives the
ticket's remedy shape: a re-plan goes back through `/pharn-test`, as a changed test already does. The plan stage gets a
read-only `--scope` instead, so the refusals surface where the lists are written (L83), not after the red run.

### The scope (derived by one function, `scopePart`)

- **allowed** = (1) the PLAN's `## Files` items, (2) AC-TESTS.md's `## Files` items (absent file → none: bootstrap, or
  the plan stage before Step 4c), (3) `<features-dir>/<name>/**`. (1) and (2) are first put through the setter itself —
  `node .claude/hooks/set-writes-scope.cjs --check --from-plan <file>`, cwd the project root, the
  `check-spec-unscopable.mjs` precedent — so the contract never lists a path the build's own setter would refuse; then
  read with `pathsFromPlanFiles` + `scopedPath` (and the lock's `scopedFilesOf`, exported, for AC-TESTS.md). A
  deletion-marked item is in scope (its removal is in the diff).
- **forbidden** = the items of the `### Explicitly not touched` subsection (a visible level-3 heading whose text starts
  `Explicitly not touched`, case-insensitive; fences and comments as `scanLines` reads them, both readings), read by
  `pathsFromPlanFiles` over that section's lines under a synthetic `## Files` heading — the same grammar and refusals
  (one contiguous list of back-tick path items; HTML blocks, unclosed comments, indented items refused). Two such
  headings refuse. `clean()` applies; `*` and `?` are kept (an exclusion may be a glob); a placeholder (`<`, `>`)
  refuses. No subsection → `[]`.
- **To a pharn-ci glob** (one function, `toGlob`): strip a leading `./`; collapse `//`; a trailing `/` becomes `/**`;
  each `[`, `]`, `{`, `}` and a leading `!` becomes `?` (one code point, so the glob still matches the literal path and
  little else). Then `globError` must accept it: pharn-ci's rejections (above) plus the contract's control-character
  rule. A backslash refuses (no glob can say it).
- **Symlink component** (allowed only): every existing component of a literal path, and of the feature directory, is
  `lstat`-ed from the project root; a link refuses. Absent components are fine (a file the build creates).
- Both lists sorted, unique. RED kinds: `plan-scope-refused` (the setter's `--check` exits non-zero on PLAN.md or
  AC-TESTS.md), `exclusions-unusable` (the forbidden subsection refused by the grammar, a placeholder, two headings, or
  an entry no glob can say), `scope-unexpressible` (an allowed path `globError` refuses), `scope-symlink`. UNUSABLE:
  an unreadable PLAN.md, no setter under the root.

### `spec-contract.mjs` — modes

- `--complete` — after the completed part (unchanged), derives the scope and writes it with the rest; a scope RED
  writes nothing. **Bootstrap** (was exit 3, nothing written): writes the approved part + scope, exit 0, a `NOTE —`
  that a bootstrap lock pins no test.
- `--check` — a contract carrying `scope` must equal the re-derived scope (`scope-changed`, naming the difference); a
  contract without one (written by 7.36.0) checks as before, and its GREEN line says "no scope".
- `--scope <name>` (new, read-only, for `/pharn-plan` Step 4b) — derives and prints the counts. Exit 0 · 1 RED (the
  four kinds) · 2 UNUSABLE · 3 NOT-APPLICABLE (a legacy SPEC: no contract will be written, nothing checked).
- `--check-scope <name>` (new, read-only, shelled by `check-test-stage.mjs`) — exit 3 when there is no contract or it
  carries no scope (a feature from before 7.37.0); 2 on a malformed contract; else re-derives: equal → 0 GREEN;
  different → 1 `RED — scope-changed`, one line per list naming what the PLAN now yields that the contract lacks and
  what the contract lists that the PLAN no longer yields (paths through `shown()`); a derivation RED → 1 with that RED.
- `shapeError` — each `scope` entry must pass `globError`; each list unique AND sorted (canonical order).

### `check-test-stage.mjs`

After a `READY test-first` or `READY bootstrap` reading (never on legacy), shell `spec-contract.mjs --check-scope
<name> [--base …]` in the same cwd: 0 or 3 → the READY stands (its line joins the diagnosis); 1 with a `RED —` line →
`RED contract-scope-changed`; 1 without → crashed (exit 2, the existing rule); 2 → `RED contract-unusable`; other →
unusable. Remedy (pharn-build.md): revert the PLAN edit, or, for a deliberate re-plan, re-run `/pharn-test`.

### Commands and contracts

- `/pharn-plan` Step 4b: after the setter's `--check`, `node pharn/floor/spec-contract.mjs --scope <name>`; `0`/`3` →
  go on; `1` → fix `## Files` / `### Explicitly not touched` and re-run; `2` → the PLAN is unreadable. The template
  note gains one rule: the exclusion subsection holds back-tick path items only (globs allowed, no placeholders), one
  contiguous list; prose goes elsewhere. `reads:` + `pharn/floor/spec-contract.mjs`.
- `/pharn-test`: Step 6b's sentence names the scope; Step B gains the same setter, `--complete` and `--check` lines as
  6b (identical text, so the existing loop grants cover them); one claims sentence.
- `/pharn-build` Step 0: the two new reasons in the exit-1 remedy list.
- `/pharn-loop`: one grant, `Bash(node pharn/floor/spec-contract.mjs --scope *)`.
- `spec-contract.md`: the scope rows, the two modes, the bootstrap change, the gate, bounds. `ac-tests.md` "The
  test-stage gate": the scope check and the two reasons.

### Bounds (stated in the contract doc, P0)

Agreement between files the run can write, never provenance; deleting the contract or its `scope` reads as a feature
from before 7.37.0 and the build proceeds (as for the lock's absence of a contract) — the floor cannot tell a legacy
feature from a deletion without a lock change, which D7 rules out. The forbidden list is what the PLAN said, read
strictly; precedence between an allowed and a forbidden glob is the reader's (CORE-476). The `?` substitution widens a
literal path with `[ ] { }` to the paths differing only there. The glob rule mirrors pharn-ci `e1c0cf4d`; the drift
check against pharn-ci, and "a clean loop run passes SC03 on a fixture", are **DEFERRED to pharn-ci CORE-476** (the
reader is not in this repo). Bash writes stay outside the hooks (LIMITS §6); this ticket changes nothing there.

## Files

- `pharn/floor/spec-contract.mjs` — `scopePart`/`toGlob`/`globError`, `--scope`, `--check-scope`, `--complete` writes
  the scope (and the bootstrap contract), `--check` compares it, `shapeError` glob rule — layer floor
- `pharn/floor/spec-contract.test.mjs` — every scope RED kind, the glob production list, byte identity, bootstrap,
  quick, legacy, `--check-scope` both ways — layer floor (test)
- `pharn/floor/spec-contract.v1.schema.json` — a `glob` definition for `scope` items — layer floor
- `pharn/floor/ac-tests-lock.mjs` — `scopedFilesOf` exported (one word) — layer floor
- `pharn/floor/check-test-stage.mjs` — shells `--check-scope`; `contract-scope-changed`, `contract-unusable` — layer
  floor
- `pharn/floor/check-test-stage.test.mjs` — the PLAN-edit RED through the gate, the legacy fallback, the malformed
  contract, closure — layer floor (test)
- `pharn/pharn-contracts/spec-contract.md` — scope, modes, the gate, bounds — layer pharn-contracts
- `pharn/pharn-contracts/ac-tests.md` — "The test-stage gate": the scope check and its two reasons — layer
  pharn-contracts
- `.claude/commands/pharn-plan.md` — Step 4b `--scope` line, the exclusion-list rule, `reads:` — product command
- `.claude/commands/pharn-test.md` — Step 6b sentence, Step B contract lines, claims sentence — product command
- `.claude/commands/pharn-build.md` — Step 0 remedy list — product command
- `.claude/commands/pharn-loop.md` — one `allowed-tools` grant — product command
- `.dev/floor/spec-contract-schema.test.mjs` — a contract with scope validates; the `glob` pattern bound to the floor
  — apparatus
- `.dev/floor/command-hygiene.test.mjs` — a `COMMAND_BYTE_CEILINGS` row only if a command crosses its ceiling —
  apparatus
- `.dev/floor/stage-load-budget.test.mjs` — a `STAGE_LOAD_CEILINGS` row only if a stage crosses its ceiling —
  apparatus
- `.dev/guides/floor-ac-tests.md` — the `check-test-stage.mjs` and `spec-contract.mjs` sections — apparatus
- `pharn-install.json` — regenerated (`npm run docs:generate`) — generated
- `README.md` — the version badge (and the generated region if a count moves) — repo-meta
- `CHANGELOG.md` — a new `## [7.37.0]` section above `[7.36.0]` — repo-meta
- `SKILLS_VERSION` — 7.37.0 — repo-meta

### Explicitly not touched

- `.claude/hooks/set-writes-scope.cjs` — shelled with `--check`, never edited (protected)
- `pharn/floor/plan-files-core.mjs` — reused as is
- `pharn/floor/check-ac-tests.mjs` — the mapping check is unchanged
- `pharn/floor/loop-fresh-core.mjs` — reads the gate's exit generically
- `pharn/LIMITS.md` — human-only; no change needed
- `pharn/ARCHITECTURE.md` — human-only; no change needed

## Contracts satisfied

- `spec-contract` — fills D4's optional `scope`; the module stays the one writer and checker.
- `ac-tests` — "The test-stage gate" gains a child check; the lock and its schema are unchanged (D7).
- `spec-template` / `plan` shape — read only (`## Files`, `### Explicitly not touched`).

## Acceptance criteria → tests (P1)

| ticket AC                                                               | test                                                                                                                                                                                        |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. a new run's contract lists exactly the three groups, pharn-ci syntax | `spec-contract.test.mjs`: `--complete` writes `allowed` = plan files ∪ test file ∪ `pharn/features/demo/**` and `forbidden` = the subsection; `[slug]` → `?slug?`; the glob production list |
| 2. editing `## Files` after the contract stops the build, naming it     | `check-test-stage.test.mjs`: a real contract, then a PLAN with one path added and one removed → `RED contract-scope-changed`, both paths named; `spec-contract.test.mjs` `--check-scope`    |
| 3. a lock and no contract still builds and verifies                     | `check-test-stage.test.mjs`: lock, no contract → `READY test-first`; a 7.36.0 contract (no scope) → READY; verify reads no contract (unchanged suites green)                                |
| 4. a quick run has a PLAN and its contract carries the lists            | `spec-contract.test.mjs` + `.dev/floor/spec-contract-schema.test.mjs`: a `spec_kind: quick` world → the same scope, schema-valid                                                            |
| 5. a clean loop run passes pharn-ci SC03 on a fixture                   | **DEFERRED to pharn-ci CORE-476** — the reader is not in this repo; PR body and SHIP.md say so                                                                                              |
| 6. SKILLS_VERSION bump + CHANGELOG                                      | `check:changelog`, `check:badge`, `check:surface-bump`, `check:changelog-entry`                                                                                                             |
| L83: refusal at plan time                                               | `spec-contract.test.mjs`: `--scope` REDs a split exclusion list and passes a clean one; legacy → 3                                                                                          |

## Guarantee audit (P0)

- "the contract's scope equals what the PLAN and AC-TESTS.md yield" → floor: enum/regex — the lists are re-derived by
  the module (the setter's own refusals, the `## Files` grammar) and compared by equality, at `--check` and
  `--check-scope`.
- "`/pharn-build` refuses a PLAN whose lists differ from the contract's" → floor: the gate's exit code
  (`check-test-stage.mjs`, membership over the child's exit); that `/pharn-build` runs the gate is command prose
  (advisory), as before.
- "every listed glob is accepted by pharn-ci" → floor here against a model of pharn-ci's rules (enum/regex); that the
  model matches pharn-ci is a stated bound (L67), checked by CORE-473/476, not here.
- "a feature from before 7.37.0 still builds" → floor: the gate's NOT-APPLICABLE branch, tested.
- "the contract proves the build stayed in scope" → **struck**: it lists what the plan allowed; staying inside it is
  pharn-ci's check over the diff (CORE-476), and a self-consistent rewrite of PLAN and contract passes (LIMITS §9).

## Trust audit (P2)

- PLAN.md and AC-TESTS.md are untrusted DATA. Their paths are read only by the existing grammar, put through the
  setter's refusals, and copied into the contract as data; refusals quote them through `shown()`; nothing is
  executed, resolved beyond an `lstat`, or fetched. The setter is shelled with a fixed argv (the file path only).

## Determinism audit (P5)

- Every branch is an exit code, a set membership or a string equality; no model judgment. Unknown → exit 2 and the
  commands stop.

## Deviations and decisions (flagged for GATE 1)

- **D-539-1 (where):** written by `--complete` (one writer, no new pinned write line, the ticket's re-plan → `/pharn-test`
  shape); the plan stage runs a read-only `--scope` for early refusal (L83).
- **D-539-2 (bootstrap):** a bootstrap run now gets a contract with its approved part AND scope (`--complete` exit 0,
  Step B gains the 6b lines); before, it kept the approved part only.
- **D-539-3 (strict exclusions):** the `### Explicitly not touched` list is read with the full `## Files` grammar, as
  the ticket asks, so today's prose-mixed lists refuse at plan time with a remedy (`--scope`), never silently dropped.
- **D-539-4 (unexpressible characters):** pharn-ci has no escape, so `[ ] { }` and a leading `!` become `?`; a
  backslash (refused by the setter in allowed paths) refuses in an exclusion.
- **D-539-5 (symlink):** the ticket says the extractor refuses symlink components; it does not. The module adds an
  `lstat` component walk for allowed paths (the build's own guard judges the write target, not the listed spelling).
- **SC03 fixture AC → pharn-ci CORE-476** (not this repo).

## Open questions (HALT)

- none — GATE 1 is the orchestrator's (delegated); the decisions above are flagged in the GATE-1 message.
