# PLAN — loop-fix-entry (CORE-534)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L6, L15, L29, L33, L35, L36, L37, L43, L62, L72, L83, L84, L87, L88]
- increment: `/pharn-loop --fix <task-file>` — a `--quick` loop whose SPEC is generated from a structured fix task
  checked by the floor before any model reads it; criterion 1 and one fenced task block are rendered by the floor; the
  regression test (AC-1) must fail before the build naming the reported error class and file (a literal match over its
  per-test failure messages, pinned in `ac-tests-lock/7`); the green commit carries `Pharn-Incident: <id>` in the same
  last paragraph as `Co-Authored-By`; the run renders `RUN-REPORT.md`, which names the incident. Implements CORE-533's
  D0–D6 and DECISION.md §5 items 1–10.
- layer(s): product surface — `pharn/pharn-contracts/` (a new contract + its JSON schema; three contracts edited),
  `pharn/floor/` (two new modules, seven edited), `.claude/commands/` (`pharn-loop` family + a new part, `pharn-spec`,
  `pharn-test`), and, after verify, four trusted-doc blocks in `pharn/THREAT-MODEL.md` / `pharn/LIMITS.md` by a user-run
  patch script. Minor bump: **7.29.0** (CORE-535 takes 7.28.0; this PR stacks on it). Apparatus: `.dev/floor/` tests,
  `.dev/guides/floor-*.md`. Repo-meta: `CHANGELOG.md`, `SKILLS_VERSION`, README badge + generated regions,
  `pharn-install.json`.
- constitution_refs: [P0, P1, P2, P3, P4, P5, P6, P7]

## Discovery (read this run, origin/main 455f9d9b, SKILLS_VERSION 7.27.1)

Binding inputs: CORE-533 `DECISION.md` and `PROTECTED-FOLLOWUPS.md` read from `FETCH_HEAD` of
`przemek/core-533-decide-the-fix-entry-what-a-fix-task-is-to` (8da6827c); Linear CORE-534 and its comment "Scope changes
from CORE-533"; CORE-508's field list (Linear, Backlog). CORE-535's branch is not on the remote yet (`git fetch` of it:
"couldn't find remote ref"), so the stacking decision is re-checked before the PR.

C1–C8 re-verified live at 455f9d9b:

- C1 — `pharn-loop-quick.md:19` and `:141` ("`RUN-REPORT.md` — not rendered"); the closeout skips the renderer for a
  quick record (`loop-closeout.mjs:33-34`, header steps 4–7). `render-run-report.mjs` itself has no loop-quick branch:
  its regress line reads "no regression-report.json — the run stopped before a regress" for any run but a quick
  `/pharn-ship` (`isQuickShip`, `:819-821`, used at `:893`), so a rendered quick loop report would mis-state regress.
- C3 — per-test `messages` exist only in parsed entries (`per-test-results-formats.mjs:78-82`); `buildRecord` copies
  `id/file/title/status` only (`per-test-results-core.mjs:220-271`); `gateResults` (`:284-286`) gives the parsed
  entries bound to the stamp. `pharn-json` entries carry `messages: []` (`per-test-results-formats.mjs:384`). The
  formats module's rule: report text is never "compiled into a RegExp" (`:85-86`).
- C4 — the frontmatter sits outside the pin except `spec_kind:` lines (`check-spec.mjs:213-241` `pinHash`,
  `spec-template-core.mjs:112-137` `specKindLines` / `kindLineOpensBody` / `specKindOf`).
- C5 — the commit subject is `pharn-loop(<feature>): …` (`loop-closeout.mjs`, `commitArgs`); `FEATURE_SLUG_RE =
/^[a-z0-9][a-z0-9-]{0,63}$/` (`gate-run-core.mjs:389`); S1 writes the candidate with the Write tool and
  `feature-name.mjs --fresh` prints it (`pharn-loop.md:317-333`).
- D4 — `commitArgs` ends with `"-m", AGENT_TRAILER` as its own paragraph (`loop-closeout.mjs`, after `excluded`), and
  the test suite already parses trailers with `git interpret-trailers --parse` (`loop-closeout.test.mjs:1612-1630`).
- C6 — a test-stage RED whose preflight exits other than 1 is S9 (`pharn-loop.md:1017-1031`); `OWN_REASONS`
  (`red-run-core.mjs:55-60`) is the red run's closed reason set; `RED_RUN_KEYS` is closed (`ac-tests-lock.mjs:140`),
  `SCHEMA = "ac-tests-lock/6"` (`:118`).
- Stuck-point ids: `BLOCKED_IDS` (`loop-record-core.mjs:50-74`, 23 ids) is held equal to the command table
  (`check-loop-record.test.mjs:957-966`), to the contract's marker list, and to `command-hygiene.test.mjs`'s
  `STUCK_POINTS` (count pinned at `:2029`).
- Parts: `PART_KINDS = ["quick", "stages", "close"]` (`.dev/floor/command-family.mjs:30`); a part is recognized by
  frontmatter only and loaded by one pointer.
- Lessons index: `node .dev/floor/check-lessons-index.mjs .` exit 0 (GREEN). Selected from the index and read in full
  from canon: L6, L15, L29, L33, L35, L36, L37, L43, L62, L72, L83, L84, L87, L88.

## Design (what is built, in run order)

**1. The task and its checker (D0, D3; §5 item 2).** `pharn/pharn-contracts/fix-task.v1.json` is the shared schema
(JSON Schema 2020-12 subset, `additionalProperties: false` at every object level), shaped from CORE-508's list:

- `schema` (const `fix-task/1`), `incident` (`^[A-Za-z0-9_-]{1,64}$`), `repository` (`owner/name`, a closed alphabet),
  `production_commit` (40 or 64 lowercase hex), `error` `{class, code}` (class: an identifier path, ≤128; code: a
  closed alphabet, ≤64, or null), `frames` (1–20 `{path, line, function}`: path repo-relative — segments of
  `[A-Za-z0-9._@+()\[\]-]`, no `.`/`..` segment, no leading `/`, ≤512; line 1–10,000,000; function a closed alphabet
  ≤128 or null), `introduced_by` (`{pull_request: 1–2^31, merge_commit: hex}` or null), `line_untested` (boolean or
  null), `fix_must` (a non-empty unique array over the closed enum `regression-test-fails-first`,
  `test-exercises-changed-lines`).
- No string alphabet admits a backtick, a line break, a control character, NUL or a backslash; the file is ≤64 KiB.
- Phase-5's allowed-paths list is NOT a v1 field (C7): v1 is closed, so it arrives as `fix-task/2`.

`pharn/floor/fix-task-core.mjs` READS that JSON file and interprets the subset it uses (closed objects, `const`, `enum`,
`pattern`, `minLength`/`maxLength`, integer `minimum`/`maximum`, `minItems`/`maxItems`/`uniqueItems`, nullable unions);
a keyword outside the subset throws at load (tested), so the schema has one owner (L35). Each refusal is a closed code
(`unknown-field`, `missing-field`, `over-long`, `bad-grammar`, `bad-path`, `bad-type`, `too-many`, `too-large`,
`not-json`, …) plus the JSON pointer of the field, never the value (L62's quoting rule where a value must appear).
Keys are tested with `Object.hasOwn` (L15).

**2. The CLI, `pharn/floor/fix-task.mjs` (D3, C5, C4; §5 items 2, 4, 5).** Four modes, exit `0` ok · `1` refused (the
code by name) · `2` unusable · `3` not a fix feature:

- `--intake` — reads the task PATH from `pharn/.run/fix-task/path.txt` (the model writes it with the Write tool, the S1
  pattern, so no path is typed into a shell), lstat-regular, ≤64 KiB, opened `O_NOFOLLOW`; checks the task; on success
  copies its bytes to `pharn/.run/fix-task/task.json` and writes the slug candidate `fix-<id lower-cased, _→->`
  (truncated to 60 characters so S2's `-<n>` fits) to `pharn/.run/feature-name/candidate.txt`, which
  `feature-name.mjs --fresh` then consumes unchanged. Nothing a model reads exists before this exit 0.
- `--witness --feature <name>` — requires `<name>` to be the derived slug or that slug plus `-<n>`, re-checks
  `task.json`, moves it to `pharn/.run/pharn-loop/<name>/fix-task.json` and writes
  `pharn/.run/pharn-loop/<name>/fix-witness.json` `{schema: "fix-witness/1", incident, sha256}`.
- `--render --feature <name>` — over the witnessed copy (re-checked, sha256 equal), prints the two fragments the SPEC
  must hold verbatim: the Intent fragment (one fixed sentence naming the checked id, then ONE fence ` ```text
fix-task-untrusted-data ` holding `key: value` lines of the task's values) and the AC-1 line, fixed text that names
  the frame and class only by reference to the block: `- **AC-1** Given an input that reaches frame 1 of the fix-task
block When the code at that frame runs Then the error class the fix-task block names is not raised there`. Exit `3`
  when the feature has no witness (a normal run).
- `--check-spec --feature <name>` — the SPEC's frontmatter `incident:` equals the witnessed id, the Intent fragment
  occurs exactly once in the body, and the first AC item's line equals the AC-1 line (its verify level is left to rule
  9: `unit` or `integration`).

**3. The SPEC pin covers `incident:` (C4).** `spec-template-core.mjs` gains `incidentLines` / `incidentOf` /
`incidentLineOpensBody` (the `spec_kind` pattern, the id grammar imported from `fix-task-core.mjs`); template rule 10
REDs two `incident:` lines or a value outside the grammar; `check-spec.mjs` `pinHash` hashes kind lines, then incident
lines, then the body, and REDs a body that opens with `incident:` (the `kind-in-body` argument, extended: kind lines
then incident lines then a body opening with neither reads back uniquely). A SPEC without the line pins exactly as
before, so no existing pin moves (tested over every committed SPEC fixture).

**4. The red run's reason check (D6, C3; §5 items 6, 7).** For a SPEC whose frontmatter carries `incident:`,
`red-run-core.mjs` `verdict` re-reads the witnessed task (absent or mismatched → `fix-task-unavailable`), and for AC-1
only — after its existing checks pass — reads the per-test `messages` of its matched entries through `gateResults` (the
same stamp-bound parse `testRecord` uses), then:

- format `pharn-json` (no per-test messages) → `fix-messages-unavailable`;
- the error class absent as a literal token (identifier boundaries both sides), or no `<frame-1 path>:` preceded by `/`,
  `(`, a space or the message start → `fix-reason-unmatched`;
- else red as required, plus `fix: {ac: "AC-1", incident, messages_sha256}` (sha256 over the JSON array of the messages
  read). Matching is `indexOf` over grammar-checked task strings; nothing is compiled into a RegExp.

The three codes join `OWN_REASONS`. `ac-tests-lock.mjs` writes `ac-tests-lock/7`: `red_run` gains a closed `fix` key
(null, or exactly `{ac, incident, messages_sha256}`); /6 and older stay readable; `--check --require-red-run` over a
SPEC carrying `incident:` REDs a lock whose `red_run.fix` is null or names another incident, so the test-stage gate, the
freshness check's check I and the AC gate all hold it. `check-red-run.mjs` prints the reason in its existing per-AC line.

**5. The closeout (D4, C1, C4; §5 items 5, 8).** `loop-closeout.mjs`: when the SPEC carries `incident:` or the run has
a witness, `fixIncident(feature)` re-checks the witnessed task through `fix-task-core` (shape, sha256 = witness, the
feature is the derived slug or `-<n>`, SPEC `incident:` = the id); any miss on a green stop →
`not committed: incident unverifiable` (exit 4, a new `NOT_COMMITTED_REASONS` member, added to the close part's closed
set). A checked id makes the last `-m` `Pharn-Incident: <id>\nCo-Authored-By: Claude <noreply@anthropic.com>`, so
`git interpret-trailers --parse` reads exactly those two; the subject's slug is the derived one; no other task text
reaches the message. The renderer runs for a fix record although its mode is quick; the document gains `incident`.
`render-run-report.mjs` gains `## Incident` (the checked id and a pointer to the SPEC's task block, or "not a fix run")
and a quick-loop regress line ("not part of this run").

**6. The commands (D1, D2, D5; §5 items 1, 3, 7).**

- `pharn-loop.md`: a separate `--fix <task-file>` entry paragraph (the pinned usage line is not reworded — L87) saying a
  fix run IS a quick run (marker `--mode quick`, record `mode: quick`, green only `STOP_GREEN_QUICK`) and loading a new
  part; two stuck-point rows: **S19** `blocked: fix-task-invalid` (intake exit non-zero; before any feature directory,
  no record) and **S20** `blocked: no-red-reproduction` (a fix run's test stage RED with the preflight exiting `0` and
  `check-red-run.mjs --verdict` exiting `1`: not collected, skipped, passes before the build, failed for another reason,
  or no per-test messages — the per-AC line copied as DATA). `allowed-tools` gains the four pinned `fix-task.mjs` lines.
- new part `pharn-loop-fix.md` (`part: fix`, read for a `--fix` run after the quick part): the path Write + intake
  before S1 (replacing the model-chosen slug), the witness line after the marker opens, the spec stage's fixed
  description, `--check-spec` after the kind read (non-zero → S9), the S20 mapping at the test stage, the record's
  `## Incident` section (id only), `RUN-REPORT.md` rendered in place of quick item 8's skip, and the summary lines.
- `pharn-loop-close.md`: `not committed: incident unverifiable` in Step 7's closed set and Step 6d; one claims bullet.
- `pharn-spec.md` (`--quick --model-approve`): when `fix-task.mjs --render --feature <name>` exits 0, copy both
  fragments verbatim, write `incident: <id>` (the printed id) in the frontmatter, add at most two more criteria (the
  quick cap); exit 3 → the normal quick path.
- `pharn-test.md`: for a SPEC carrying `incident:`, AC-1 is the regression test — call the code at frame 1 directly so
  the raised error's own stack is the failure; the three fix reasons are stops with no escape hatch, like
  `ac-test-passes-before-build`.

**7. Trusted docs (§5 item 10).** T1–T3 (`pharn/THREAT-MODEL.md`) and T4–T6 (`pharn/LIMITS.md`), re-checked against
what is built, `<…>` filled (7.29.0, `fix-task.mjs`, `no-red-reproduction`, CORE-536), in ONE Python patch script
`patch-CORE-534-1.py` handed over only after verify PASS; the script refuses unless `verify-report.json` reads `PASS`
(L88). Everything else is committed first.

## Applied lessons

- L6 — "is this a fix run" is read from structured locations only: the SPEC's raw `incident:` frontmatter line (pinned),
  the witness file's presence, and the checker's exit code; never a grep of the SPEC body or of stage prose.
- L15 — the task checker indexes untrusted keys with `Object.hasOwn` / null-prototype objects; a test feeds
  `__proto__`, `constructor` and `toString` keys and expects `unknown-field`, never a pass.
- L29 — the refusal codes, the three red-run reasons and the two stuck rows are each one exported enumeration the tests
  iterate (every refusal code has a fixture that produces it).
- L33 — T1–T6 are applied only in this PR, after the build exists, each sentence re-checked against the build; the
  quick part's "`RUN-REPORT.md` — not rendered" stays true for a non-fix quick run and the fix part states the override.
- L35 — the schema has one owner (the JSON file the checker interprets); the id grammar one owner
  (`fix-task-core.mjs`, imported by `spec-template-core.mjs`); the slug derivation one function used by intake,
  witness and closeout.
- L36 — closure, not presence: the closeout test parses the whole message and asserts its trailer set EQUALS
  `{Pharn-Incident, Co-Authored-By}`; the renderer test asserts the fenced block is the only place any task string
  occurs in the SPEC fragment.
- L37 — every quantified sentence about the task grammar ("no string admits a backtick or a line break") is executed:
  a test enumerates every string field and injects a backtick, CR, LF, U+2028, NUL and a backslash into each, expecting
  a refusal by name.
- L43 — the witness, the run copy and the SPEC line can agree and all be stale; the closeout binds the trailer's id to
  the task bytes (sha256 re-computed over the copy and re-checked by the schema), and the record says this is agreement
  between run-writable files, never provenance (R6).
- L62 — refusal messages name a code and a JSON pointer; where a raw value is shown it goes through `quote-core.mjs`
  `shown()`; a test feeds `{"toString":1}` into every string field and gets a refusal, not a crash.
- L72 — `OWN_REASONS`, `RED_RUN_REASONS`, `NOT_COMMITTED_REASONS`, `BLOCKED_IDS`, `RED_RUN_KEYS` and the lock schema
  constant gain members; every caller found by the grep (Discovery) is in `## Files`, and no existing member is renamed.
- L83 — the task is refused at intake, before S1 and before any model reads it; the SPEC rule (rule 10) and
  `--check-spec` catch a bad `incident:` at the spec stage, not at the closeout.
- L84 — each fix branch off a safe default gets a realistic test: a vitest-format results file whose AC-1 entry fails
  with a real `TypeError` stack naming the file (match), the same with another class (unmatched), and a `pharn-json` run
  (unavailable); a non-fix SPEC keeps its exact pre-7.29.0 verdict and lock bytes apart from the schema line.
- L87 — sentences this edit changes were matched against the test files: the pinned usage line
  (`entry-gates.test.mjs`), "line is SKIPPED" and the not-committed closed set (`command-hygiene.test.mjs`), and the
  stuck table (`command-hygiene.test.mjs` `STUCK_POINTS`, `check-loop-record.test.mjs`) — the first two are left
  unchanged and new sentences are added beside them; the tests that pin the others are in `## Files`.
- L88 — the trusted-doc patch script refuses unless this feature's `verify-report.json` reads `PASS`, and is handed to
  the orchestrator only after verify PASS.

## Files

- `pharn/pharn-contracts/fix-task.v1.json` — the closed task schema (new; D0) — pharn-contracts
- `pharn/pharn-contracts/fix-task.md` — the contract: fields, grammar, the four CLI modes, the witness, bounds (new) —
  pharn-contracts
- `pharn/pharn-contracts/spec-template.md` — the `incident` key, rule 10, the pin covering the line — pharn-contracts
- `pharn/pharn-contracts/ac-tests.md` — `ac-tests-lock/7`, `red_run.fix`, the three fix reasons — pharn-contracts
- `pharn/pharn-contracts/loop-record.md` — the two new blocked ids (marker list), the optional `## Incident` section —
  pharn-contracts
- `pharn/floor/fix-task-core.mjs` — schema interpreter, task check, slug derivation, renderer, SPEC check (new) — floor
- `pharn/floor/fix-task.mjs` — the CLI: `--intake`, `--witness`, `--render`, `--check-spec` (new) — floor
- `pharn/floor/fix-task-core.test.mjs` — every refusal code, grammar injection, hasOwn keys, renderer, slug (new) — floor
  tests
- `pharn/floor/fix-task.test.mjs` — the CLI over a scratch project: path file, links, sizes, witness, render (new) —
  floor tests
- `pharn/floor/fix-run-fixture.test.mjs` — the AC-1 chain over an in-repo fixture: intake → render → SPEC → red run with
  reason → lock → STOP_GREEN_QUICK → closeout trailers; the instruction-like task case (new) — floor tests
- `pharn/floor/test-fixtures/fix-task/valid.json` — a matched-error task (new) — floor test fixture
- `pharn/floor/test-fixtures/fix-task/unmatched.json` — an unmatched-error task (`introduced_by: null`) (new) — floor test
  fixture
- `pharn/floor/test-fixtures/fix-task/instruction-like.json` — instruction-like text inside the grammar (new) — floor test
  fixture
- `pharn/floor/spec-template-core.mjs` — `incidentLines` / `incidentOf` / `incidentLineOpensBody`, rule 10 — floor
- `pharn/floor/check-spec.mjs` — the pin covers `incident:` lines; `incident-in-body` RED — floor
- `pharn/floor/check-spec.test.mjs` — pin unchanged without the line, drift with it, rule 10, incident-in-body — floor
  tests
- `pharn/floor/red-run-core.mjs` — the AC-1 reason check and the three reasons — floor
- `pharn/floor/check-red-run.mjs` — prints the fix reason on the AC line — floor
- `pharn/floor/check-red-run.test.mjs` — matched / unmatched / pharn-json / task missing; non-fix unchanged — floor tests
- `pharn/floor/ac-tests-lock.mjs` — schema /7, `red_run.fix`, the incident requirement under `--require-red-run` — floor
- `pharn/floor/ac-tests-lock.test.mjs` — /7 shape, /6 still read, fix requirement both ways — floor tests
- `pharn/floor/loop-closeout.mjs` — `fixIncident`, the trailer paragraph, the report for a fix record, `incident` key —
  floor
- `pharn/floor/loop-closeout.test.mjs` — trailer set equality, mismatch → `incident unverifiable`, message closure — floor
  tests
- `pharn/floor/render-run-report.mjs` — `## Incident`; the quick-loop regress line — floor
- `pharn/floor/render-run-report.test.mjs` — the two sections — floor tests
- `pharn/floor/loop-record-core.mjs` — `fix-task-invalid`, `no-red-reproduction` in `BLOCKED_IDS` — floor
- `.claude/commands/pharn-loop.md` — the `--fix` entry paragraph, S19/S20, pointer, `allowed-tools`, `reads:` — command
- `.claude/commands/pharn-loop-fix.md` — the fix part (new) — command part
- `.claude/commands/pharn-loop-close.md` — the new not-committed reason, the incident lines, one claims bullet — command
  part
- `.claude/commands/pharn-spec.md` — the fix fragments under `--quick --model-approve` — command
- `.claude/commands/pharn-test.md` — AC-1 as the regression test; the fix reasons — command
- `.dev/floor/command-family.mjs` — `PART_KINDS` gains `fix` — apparatus
- `.dev/floor/command-family.test.mjs` — the new part's headings and pointer pins — apparatus
- `.dev/floor/command-hygiene.test.mjs` — byte ceilings, `STUCK_POINTS` S19/S20, the closed not-committed set, the new
  pinned lines — apparatus
- `.dev/floor/stage-load-budget.test.mjs` — the loop's load set with the fix part; ceilings re-measured — apparatus
- `.dev/guides/floor-checks.md` — a `## fix-task.mjs` section — apparatus
- `.dev/guides/floor-ac-tests.md` — /7 and the fix reasons — apparatus
- `.dev/guides/floor-orchestration.md` — the closeout's incident trailer and the report's `## Incident` — apparatus
- `CHANGELOG.md` — the 7.29.0 entry (states plainly that no live model-driven run happened; CORE-536 measures it) —
  repo-meta
- `SKILLS_VERSION` — 7.29.0 — repo-meta
- `README.md` — the badge, and the generated CURRENT-STATE counts (contracts, checkers) — repo-meta / generated
- `pharn-install.json` — regenerated by `npm run docs:generate` — generated

### Not in this list (excluded on purpose)

- `pharn/THREAT-MODEL.md` and `pharn/LIMITS.md` — human-only; T1–T6 land through `patch-CORE-534-1.py` after verify
  PASS (L68, L88), then `npm run docs:generate` re-run for `pharn-install.json` and `stage-load-budget` re-measured.
- `.dev/features/loop-fix-entry/` stage artifacts after this plan (GRILL, BUILD, VERIFY, REVIEW, SHIP) — each stage's own
  scope.

## Contracts satisfied

- `fix-task` (new) — owns the task shape, the CLI's modes and exits, the witness, and the bounds R1–R6 of DECISION.md §4.
- `spec-template` — an optional, pinned `incident` key (rule 10), cited by `fix-task`.
- `ac-tests` — "The red run" and "The lock" gain the fix reason and `ac-tests-lock/7`.
- `loop-record` — two blocked ids; an optional `## Incident` section (ids only), ignored by the checker.
- `finding-shape` / P2 — task strings are untrusted DATA: they reach the SPEC only inside one fence through the
  renderer, and no commit message, record or command line.

## Acceptance criteria → where each is met

1. Fixture repo + seeded bug + fixture task ends `STOP_GREEN_QUICK` with the regression test in `red_run` →
   `fix-run-fixture.test.mjs`, driving the floor pieces deterministically (intake, render, check-spec, red run + reason,
   lock, `check-loop.mjs` over a quick SPEC and a PASS verify report, the closeout with stubbed children and real git).
   **Not** a live model-driven run — that is CORE-536; the CHANGELOG and PR say so.
2. Unknown field / over-long string / `..` path refused by name → `fix-task-core.test.mjs` (`unknown-field`,
   `over-long`, `bad-path`).
3. Instruction-like text changes nothing → `instruction-like.json` through intake, render and closeout: the slug, the
   AC-1 line, the trailer and the commit message equal the plain task's apart from the id; the text appears only inside
   the fence. A floor test fixture, not a capability eval: no capability (role:) is involved, so P1's `evals/` does not
   apply.
4. A test passing before the build stops blocked and commits nothing → red run `ac-test-passes-before-build` on AC-1
   (exit 1 → S20); a blocked `no-red-reproduction` record through the closeout → exit 3, no branch.
5. Commit message holds the id and no other task text → `loop-closeout.test.mjs` scans the message for every task string.
6. Bump + CHANGELOG → 7.29.0.
7. (§5.9) Backtick / line break refused by name → `bad-grammar` for each string field.
8. (§5.9) Red run lacking the class or the file stops blocked → `fix-reason-unmatched` (both halves).
9. (§5.9) `git interpret-trailers --parse` yields exactly the two trailers → set equality in `loop-closeout.test.mjs`.

## Evals to write (P1)

No capability (`role:`) is added or changed, so no `evals/` pair is owed. Floor modules get `node:test` suites (above).

## Guarantee audit (P0)

- A task outside the schema never reaches a model in a `--fix` run → floor: enum-regex (the checker's exit), plus
  ADVISORY ordering (the model runs intake before reading anything; command prose).
- The SPEC holds the rendered block and AC-1 verbatim, and the right `incident:` → floor: enum-regex / string equality
  (`--check-spec`); the pin covers `incident:` → content-hash.
- AC-1 failed before the build naming the class and the file → floor: enum-regex (literal match over reporter text);
  ADVISORY beyond it — the test's own code can print both (R1), reporter text is untrusted (C8: it can only add a stop).
- The commit carries exactly the checked id in `Pharn-Incident:` and no other task text → tested code over floor checks
  (sha256 + schema + equality); agreement between run-writable files, never provenance (R6).
- A fix run ends green only on `STOP_GREEN_QUICK` → existing floor (`check-loop.mjs` over the quick SPEC kind).
- "The fix is correct", "a live run reproduces production incidents", "the model never reads a bad task" → struck /
  advisory; how often a model finds a reaching input is unmeasured (CORE-536).

## Trust audit (P2)

- The task file → checked before any read by a model; values reach the SPEC only inside one fence through the renderer
  (grammar excludes backtick and line breaks, so the fence cannot be closed or a heading started); the checked id alone
  reaches the slug, the SPEC frontmatter, the lock, the record and the commit; the path is passed through a file, never
  a shell line.
- Reporter `messages` → read only by `indexOf` for two grammar-checked strings; never stored (only their sha256), never
  echoed in a reason (the reason names the code and the AC).

## Determinism audit (P5)

Every new branch is an exit code or a set membership: intake/witness/render/check-spec exits, `--verdict` exit 1 → S20,
`fixIncident` → a closed not-committed reason. Ambiguity (no witness but an `incident:` line, or the reverse) fails
closed.

## Proposed split (for GATE 1)

The increment is ~45 files across three load-bearing floor modules (`check-spec.mjs` pin, `ac-tests-lock.mjs` schema,
`loop-closeout.mjs` commit), three contracts, three commands and a new part. Recommendation: **split in two**.

- **534a — the floor layer (7.29.0):** `fix-task.v1.json`, `fix-task.md`, `fix-task-core.mjs`, `fix-task.mjs` (all four
  modes), the `incident:` pin (`spec-template-core.mjs`, `check-spec.mjs`, `spec-template.md`), the reason check and
  `ac-tests-lock/7` (`red-run-core.mjs`, `check-red-run.mjs`, `ac-tests-lock.mjs`, `ac-tests.md`), their tests and
  guides. Touches no file CORE-535 touches, so it needs no stacking. Shipped, tested, and invoked by no command yet
  (the CHANGELOG says so). ACs 2, 7, 8 and the fix half of 4.
- **534b — the wiring (7.30.0, stacked on CORE-535):** the `pharn-loop` family + `pharn-loop-fix.md`, `pharn-spec.md`,
  `pharn-test.md`, `loop-closeout.mjs`, `render-run-report.mjs`, `loop-record-core.mjs`, `loop-record.md`, the dev
  command tests, `fix-run-fixture.test.mjs`, and T1–T6. ACs 1, 3, 4, 5, 9.

Single-PR alternative: everything above at 7.29.0, stacked on CORE-535.

## Open questions (HALT)

- (GATE 1) Split as proposed, or one PR?
- (GATE 1) Deviation to confirm: the "eval case" for instruction-like text (ticket AC 3) is a floor test fixture, not a
  capability eval, because no capability is involved (P1 evals belong to `role:` files).
- (GATE 1) The task path reaches the floor through `pharn/.run/fix-task/path.txt` written by the Write tool (the S1
pattern), not as a shell argument — a refinement of D3's "untrusted text reaches no command line"; confirm.
</content>

</invoke>
