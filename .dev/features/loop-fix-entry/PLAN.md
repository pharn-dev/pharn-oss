# PLAN — loop-fix-entry (CORE-534a: the fix-task floor layer)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L6, L15, L29, L33, L35, L36, L37, L43, L62, L72, L83, L84, L87, L88]
- increment: the floor layer of `/pharn-loop --fix` (CORE-534, split at GATE 1 into 534a and 534b) — the closed fix-task
  schema `fix-task.v1.json` and its contract; `fix-task.mjs` (`--intake`, `--witness`, `--render`, `--check-spec`); the
  SPEC pin covering an `incident:` frontmatter line; and the red run's reason check for AC-1 of a SPEC carrying
  `incident:`, pinned in `ac-tests-lock/7`. No command invokes any of it yet: the `/pharn-loop --fix` wiring, the
  closeout trailer and the run report are 534b (7.30.0). Implements CORE-533's D0, D3, D4 (the SPEC line), D6 and the
  pin half of C4.
- layer(s): product surface — `pharn/pharn-contracts/` (a new contract + JSON schema; two contracts edited),
  `pharn/floor/` (two new modules; six edited), `.claude/commands/pharn-spec.md` and `pharn-test.md` (one sentence
  each, naming the new RED kind and the new red-run reasons); after verify, LIMITS §9's T5 block by a user-run patch
  script. Minor bump: **7.29.0**, based on origin/main, PR against main (not stacked). Apparatus: `.dev/floor/`
  `command-hygiene.test.mjs` (one byte ceiling), `.dev/guides/`. Repo-meta: `CHANGELOG.md`, `SKILLS_VERSION`, README
  badge + generated regions, `pharn-install.json`.
- constitution_refs: [P0, P1, P2, P3, P4, P5, P6, P7]

## GATE 1 (model decision by the orchestrator under the user's delegation — not a human approval)

Recorded 2026-11-29. The orchestrator approved the split proposed in the first draft of this plan (commit `71253ab6`):

1. **Split.** 534a = this plan, 7.29.0, based on origin/main, PR against main. 534b = 7.30.0, a separate plan later, on
   the orchestrator's go, stacked on CORE-535's and 534a's branches. The CHANGELOG says no command invokes 534a yet,
   that the wiring is a follow-up PR, and that no live run happened.
2. **Instruction-like text** (ticket AC 3): a floor test fixture. No `role:` capability is involved, so P1's `evals/`
   does not apply.
3. **The task path** reaches the floor through `pharn/.run/fix-task/path.txt`, written with the Write tool; the checker
   validates its content as a repo-relative path before reading. **Probed live at plan time** (2026-11-29, the
   worktree's four hooks copied into scratch projects, `CLAUDE_PROJECT_DIR` unset, a `Write` payload): both
   `enforce-writes-scope.cjs` and `protect-trusted-paths.cjs` exit 0 for `pharn/.run/fix-task/path.txt` in a dev
   checkout with no scope, in an installed project with an open `pharn/.run/pharn-loop/demo/active.json`, and in an
   installed project with a set scope. Controls in the same runs: `pharn/.run/pharn-loop/demo/fix-task.json` exits 2
   at `protect-trusted-paths.cjs` in all three, and `src/a.ts` exits 2 at `enforce-writes-scope.cjs` in the first two
   (fail-closed). The build pins this as the ★ GUARD test in `pharn/floor/fix-task.test.mjs`.
4. **Names.** Red-run reason `fix-task-unavailable`; not-committed reason `incident unverifiable` (534b).
5. **T1–T6.** A block goes in 534a's `patch-CORE-534-1.py` only when it is honestly true of what 534a ships; the rest
   wait for 534b (`patch-CORE-534-2.py`). Judged below under "Trusted-doc blocks".

## Discovery (read this run, origin/main 455f9d9b, SKILLS_VERSION 7.27.1)

Binding inputs: CORE-533 `DECISION.md` and `PROTECTED-FOLLOWUPS.md` (branch
`przemek/core-533-decide-the-fix-entry-what-a-fix-task-is-to`, 8da6827c); Linear CORE-534 and its comment "Scope changes
from CORE-533"; CORE-508's field list (Linear, Backlog).

- C3 — per-test `messages` exist only in parsed entries (`per-test-results-formats.mjs:78-82`); `buildRecord` copies
  `id/file/title/status` only (`per-test-results-core.mjs:220-271`); `gateResults` (`:284-286`) returns the parsed
  entries bound to the stamp exactly as `testRecord` is. `pharn-json` entries carry `messages: []`
  (`per-test-results-formats.mjs:384`). Report text is never compiled into a RegExp (`:85-86`).
- C4 — only `spec_kind:` lines sit inside the pin (`check-spec.mjs:213-241` `pinHash`; `spec-template-core.mjs:112-137`
  `specKindLines` / `kindLineOpensBody` / `specKindOf`). The `kind-in-body` RED routes `/pharn-spec` to Draft and never
  to "recompute", pinned by `check-spec.test.mjs:1210-1236`; `pharn-spec.md:258-261` lists the RED kinds.
- C6 — `OWN_REASONS` (`red-run-core.mjs:55-60`); `RED_RUN_KEYS` closed (`ac-tests-lock.mjs:140`); `SCHEMA =
"ac-tests-lock/6"` (`:118`); the pin version is chosen by a `Map` over the schema (`:417-423`), so /7 shares /6's
  `test_infra` shape and `ac-test-infra-core.mjs` needs no change. `ac-gate-core.mjs` calls `lockShapeError` and
  `redRunReds` (`:81`, `:236-260`), so the lock's fix rule reaches the AC gate without editing it.
  `check-red-run.test.mjs:908` pins `ac-tests-lock/6`.
- `pharn-test.md:282-286` names the red-run reasons a test may revise once and the stops; `pharn-test.md` is 25,007
  bytes against a 25,088 ceiling (`command-hygiene.test.mjs` `COMMAND_BYTE_CEILINGS`), so its one added sentence
  raises that ceiling (measured + 10%, next 512). `pharn-spec.md` is 32,104 against 32,768.
- Guards: `protect-trusted-paths.cjs` denies the write tools only under `pharn/.run/pharn-{loop,ship,review}/**`
  (`protect-trusted-paths.test.cjs:1352-1364` lists `pharn/.run/feature-name/candidate.txt` as admitted); the
  default-safe-set admits other `pharn/.run/**`, and a set scope replaces the default only outside `pharn/.run`
  (`.dev/guides/writes-scope.md`, "Fail-closed").
- Lessons index: `node .dev/floor/check-lessons-index.mjs .` exit 0 (GREEN). Selected from the index and read in full
  from canon: L6, L15, L29, L33, L35, L36, L37, L43, L62, L72, L83, L84, L87, L88.

## Design

**1. The schema (D0, C7).** `pharn/pharn-contracts/fix-task.v1.json`, a JSON Schema 2020-12 subset with
`additionalProperties: false` at every object level, shaped from CORE-508's list:

- `schema` (const `fix-task/1`); `incident` (`^[A-Za-z0-9_-]{1,64}$`); `repository` (`owner/name`, closed alphabet);
  `production_commit` (40 or 64 lowercase hex); `error` `{class, code}` (class an identifier path ≤128; code a closed
  alphabet ≤64, or null); `frames` (1–20 of `{path, line, function}` — path repo-relative, segments of
  `[A-Za-z0-9._@+()\[\]-]`, no `.`/`..` segment, no leading `/`, ≤512; line 1–10,000,000; function a closed alphabet
  ≤128, or null); `introduced_by` (`{pull_request, merge_commit}` or null); `line_untested` (boolean or null);
  `fix_must` (non-empty, unique, over `regression-test-fails-first`, `test-exercises-changed-lines`).
- No string alphabet admits a backtick, a line break, a control character, NUL or a backslash. The file is ≤64 KiB.
- CORE-508's phase-5 allowed-paths list is NOT a v1 field: v1 is closed, so it arrives as `fix-task/2` (C7).

**2. `pharn/floor/fix-task-core.mjs`.** Reads that JSON file and interprets only the keywords it uses (`type`, `const`,
`enum`, `pattern`, `minLength`/`maxLength`, `minimum`/`maximum`, `minItems`/`maxItems`/`uniqueItems`, `required`,
`additionalProperties: false`, a nullable union); any other keyword throws at load, so the schema has one owner. A
refusal is a closed code (`not-json`, `too-large`, `bad-type`, `missing-field`, `unknown-field`, `over-long`,
`bad-grammar`, `bad-path`, `out-of-range`, `too-many`, `not-unique`, …) plus the field's JSON pointer, never the value.
Keys are tested with `Object.hasOwn`. Also: `slugOf(id)` (`fix-` + id lower-cased, `_`→`-`, cut to 60 so S2's `-<n>`
fits, checked against `FEATURE_SLUG_RE`); `renderFragments(task)` (below); `checkSpecText(spec, task)`.

**3. `pharn/floor/fix-task.mjs`** — exit `0` ok · `1` refused (the code by name) · `2` unusable · `3` not a fix feature:

- `--intake` — reads `pharn/.run/fix-task/path.txt`; its one line must be a repo-relative path (the frame-path grammar,
  plus `/`-joined segments; no absolute form, no `..`, no backslash, no control character); every component lstat'ed
  with no symlink (`containmentWalk`), the leaf a regular file ≤64 KiB opened `O_NOFOLLOW`; checks the task; on success
  writes its bytes to `pharn/.run/fix-task/task.json` and the slug candidate to `pharn/.run/feature-name/candidate.txt`
  (which `feature-name.mjs --fresh` consumes unchanged), and prints the candidate and the id.
- `--witness --feature <name>` — `<name>` must be `slugOf(id)` or that plus `-<n>`; re-checks `task.json`, writes
  `pharn/.run/pharn-loop/<name>/fix-task.json` and `fix-witness.json` `{schema: "fix-witness/1", incident, sha256}`,
  removes the staging copy.
- `--render --feature <name>` — re-checks the witnessed copy (shape + sha256 = witness), prints the Intent fragment
  (one fixed sentence naming the checked id, then ONE fence ` ```text fix-task-untrusted-data ` of `key: value` lines)
  and the AC-1 line: `- **AC-1** Given an input that reaches frame 1 of the fix-task block When the code at that frame
runs Then the error class the fix-task block names is not raised there`. No task string appears outside the fence.
- `--check-spec --feature <name>` — the SPEC's `incident:` equals the witnessed id, the Intent fragment occurs exactly
  once, and the first AC item's line equals the AC-1 line (its verify level is rule 9's: `unit` or `integration`).

**4. The pin covers `incident:` (C4).** `spec-template-core.mjs` gains `incidentLines` / `incidentOf` /
`incidentLineOpensBody` (the `spec_kind` pattern; the grammar imported from `fix-task-core.mjs`). Template rule 10 (RED
kind `incident`) refuses two `incident:` lines or a value outside the grammar. `check-spec.mjs` `pinHash` hashes kind
lines, then incident lines, then the body; a body opening with `incident:` is the existing `kind-in-body` RED (same
remedy, same Draft route, so `/pharn-spec`'s routing and its pinned test stay valid; the reading-back argument extends:
kind lines, then incident lines, then a body opening with neither). A SPEC without the line pins exactly as before.

**5. The reason check (D6, C3, C8).** For a SPEC whose frontmatter carries `incident:`, `red-run-core.mjs` reads the
witnessed copy (absent, unchecked or another id → `fix-task-unavailable` on AC-1), and for AC-1 only — once its existing
checks pass — reads the matched entries' `messages` through `gateResults`:

- format `pharn-json` → `fix-messages-unavailable`;
- the error class not present as a literal token (identifier boundaries), or no `<frame-1 path>:` preceded by `/`, `(`,
  a space or the message start → `fix-reason-unmatched`;
- else red as required, with `fix: {ac: "AC-1", incident, messages_sha256}` (sha256 of the JSON array read).

`indexOf` only, nothing compiled into a RegExp. The three codes join `OWN_REASONS`. `ac-tests-lock.mjs` writes
`ac-tests-lock/7`: `red_run` gains `fix` (null, or exactly `{ac, incident, messages_sha256}`); /6 and older stay
readable; for a SPEC carrying `incident:`, `redRunReds` REDs a `red_run` whose `fix` is null or names another id, so
`--check --require-red-run`, `check-test-stage.mjs`, the freshness check's check I and the AC gate all hold it.
`check-red-run.mjs` names the match on the AC-1 line. A SPEC without `incident:` keeps its verdict and its lock
unchanged apart from the schema line and `fix: null`.

**6. Command sentences.** `pharn-spec.md`: `incident` joins the RED-kind list and `kind-in-body` also names
`incident:`. `pharn-test.md`: `fix-reason-unmatched` is a test defect revised once (call the frame directly so the
raised error's stack is the failure); `fix-messages-unavailable` and `fix-task-unavailable` are stops.

## Applied lessons

- L6 — "is this a fix SPEC" is the SPEC's raw `incident:` frontmatter line (pinned) and the witness file, never a grep
  of the body or of prose.
- L15 — every untrusted key goes through `Object.hasOwn` / null-prototype objects; a test feeds `__proto__`,
  `constructor` and `toString` keys and expects `unknown-field`.
- L29 — the refusal codes and the three red-run reasons are each one exported array the tests iterate (each member has
  a fixture producing it).
- L33 — no shipped text says the loop runs a fix (it does not yet); the contract and CHANGELOG say "no command invokes
  it yet", and T1–T4 and T6 wait for 534b, which makes them true.
- L35 — one owner each: the schema (the JSON file the checker interprets), the id grammar (`fix-task-core.mjs`, imported
  by `spec-template-core.mjs`), the slug derivation (`slugOf`).
- L36 — closure: the renderer test asserts the fenced block is the only place any task string occurs in the fragments;
  the lock test asserts `red_run.fix`'s key set EQUALS `{ac, incident, messages_sha256}`.
- L37 — "no string admits a backtick or a line break" is executed: a test injects backtick, CR, LF, U+2028, NUL and a
  backslash into every string field and expects a refusal by name; the guard sentence in GATE 1 item 3 is executed by
  the ★ GUARD test.
- L43 — the witness, the copy and the SPEC line agree as run-writable files; the contract says agreement, never
  provenance (R6), and the check binds to the task bytes (sha256 recomputed + schema re-checked), not to each other.
- L62 — a raw value appears in a message only through `quote-core.mjs` `shown()`; a test feeds `{"toString":1}` into
  every string field and gets a refusal, not a crash.
- L72 — `OWN_REASONS`, `RED_RUN_REASONS`, `RED_RUN_KEYS` and the lock schema gain members; every caller found by the
  grep (`ac-gate-core.mjs`, `check-test-stage.mjs`, `check-red-run.test.mjs`) was read, and no member is renamed.
- L83 — a bad task is refused at intake, before anything a model reads; a bad `incident:` is refused by rule 10 at the
  spec stage, not later.
- L84 — each fix branch has a realistic test: a vitest-format results file whose AC-1 entry fails with a real
  `TypeError` stack naming the file (match), another class (unmatched), a `pharn-json` run (unavailable), and a non-fix
  SPEC whose verdict is byte-identical to before.
- L87 — the sentences changed (`pharn-spec.md:258-261`, `pharn-test.md:282-286`) were matched against the test files:
  the only pin is `check-spec.test.mjs`'s routing test, which keeps passing because `kind-in-body` keeps its route; the
  byte ceiling for `pharn-test.md` is in `command-hygiene.test.mjs`, declared below.
- L88 — `patch-CORE-534-1.py` refuses unless this feature's `verify-report.json` reads `PASS`, and is handed over only
  after verify PASS.

## Files

- `pharn/pharn-contracts/fix-task.v1.json` — the closed task schema (new) — pharn-contracts
- `pharn/pharn-contracts/fix-task.md` — the contract: fields, grammar, the four CLI modes, the witness, the bounds; says
  no command invokes it yet (new) — pharn-contracts
- `pharn/pharn-contracts/spec-template.md` — the `incident` key, rule 10, the pin covering the line — pharn-contracts
- `pharn/pharn-contracts/ac-tests.md` — `ac-tests-lock/7`, `red_run.fix`, the three fix reasons — pharn-contracts
- `pharn/floor/fix-task-core.mjs` — schema interpreter, task check, slug, renderer, SPEC check (new) — floor
- `pharn/floor/fix-task.mjs` — the CLI: `--intake`, `--witness`, `--render`, `--check-spec` (new) — floor
- `pharn/floor/fix-task-core.test.mjs` — every refusal code, grammar injection, hasOwn keys, renderer closure, slug
  (new) — floor tests
- `pharn/floor/fix-task.test.mjs` — the CLI over a scratch project (path file, links, sizes, witness, render,
  check-spec) and the ★ GUARD test (new) — floor tests
- `pharn/floor/test-fixtures/fix-task/valid.json` — a matched-error task (new) — floor test fixture
- `pharn/floor/test-fixtures/fix-task/unmatched.json` — an unmatched-error task, `introduced_by: null` (new) — floor test
  fixture
- `pharn/floor/test-fixtures/fix-task/instruction-like.json` — instruction-like text inside the grammar (new) — floor
  test fixture
- `pharn/floor/spec-template-core.mjs` — `incidentLines` / `incidentOf` / `incidentLineOpensBody`, rule 10 — floor
- `pharn/floor/check-spec.mjs` — the pin covers `incident:` lines; `kind-in-body` also for `incident:` — floor
- `pharn/floor/check-spec.test.mjs` — pin unchanged without the line, drift with it, rule 10, the layout RED — floor
  tests
- `pharn/floor/red-run-core.mjs` — the AC-1 reason check and the three reasons — floor
- `pharn/floor/check-red-run.mjs` — names the match on the AC-1 line — floor
- `pharn/floor/check-red-run.test.mjs` — matched / unmatched / pharn-json / task missing; non-fix unchanged; the /7
  literal — floor tests
- `pharn/floor/ac-tests-lock.mjs` — schema /7, `red_run.fix`, the incident rule in `redRunReds` — floor
- `pharn/floor/ac-tests-lock.test.mjs` — /7 shape, /6 still read, the fix rule both ways — floor tests
- `pharn/floor/check-test-stage.test.mjs` — `--require-test-first` REDs an incident SPEC whose lock has `fix: null`
  (revision after grill) — floor tests
- `pharn/floor/ac-gate-core.test.mjs` — the AC gate reads that lock as not test-first (revision after grill) — floor
  tests
- `pharn/floor/per-test-results-formats.mjs` — header: the red run's reason check is the second reader of `messages`
  (revision after grill) — floor
- `pharn/pharn-contracts/test-results-record.md` — "Failure messages are never in a record" names the second reader
  (revision after grill) — pharn-contracts
- `.claude/commands/pharn-spec.md` — `incident` in the RED-kind list; `kind-in-body` names `incident:` — command
- `.claude/commands/pharn-test.md` — the three fix reasons' dispositions in Step 5 — command
- `.dev/floor/command-hygiene.test.mjs` — the `pharn-test.md` byte ceiling, re-measured — apparatus
- `.dev/guides/floor-checks.md` — a `## fix-task.mjs` section — apparatus
- `.dev/guides/floor-ac-tests.md` — /7 and the fix reasons — apparatus
- `CHANGELOG.md` — the 7.29.0 entry — repo-meta
- `SKILLS_VERSION` — 7.29.0 — repo-meta
- `README.md` — the badge, and the generated CURRENT-STATE counts (contracts, checkers) — repo-meta / generated
- `pharn-install.json` — regenerated by `npm run docs:generate` — generated

### Not in this list (excluded on purpose)

- `pharn/LIMITS.md` — human-only; T5 lands through `patch-CORE-534-1.py` after verify PASS (L68, L88), then
  `npm run docs:generate` is re-run for `pharn-install.json`.
- `.dev/features/loop-fix-entry/` stage artifacts after this plan — each stage's own scope.

## Deferred to 534b (7.30.0, stacked on CORE-535 and 534a)

- `/pharn-loop --fix`: `pharn-loop.md` (entry paragraph, S19 `fix-task-invalid`, S20 `no-red-reproduction`,
  `allowed-tools`), a new part `pharn-loop-fix.md`, `pharn-loop-close.md`, `pharn-spec.md`'s fix fragments,
  `pharn-test.md`'s AC-1 regression-test advice.
- `loop-closeout.mjs` (`fixIncident`, `not committed: incident unverifiable`, the `Pharn-Incident:` trailer in the
  `Co-Authored-By` paragraph, the report for a fix record), `render-run-report.mjs` (`## Incident`, the quick-loop
  regress line), `loop-record-core.mjs` `BLOCKED_IDS`, `loop-record.md`.
- Dev tests: `command-family.mjs` (`part: fix`), `command-family.test.mjs`, `command-hygiene.test.mjs` (`STUCK_POINTS`,
  the closed not-committed set, ceilings), `stage-load-budget.test.mjs`; guide `floor-orchestration.md`.
- `fix-run-fixture.test.mjs` (ticket ACs 1, 3, 4, 5, 9 over the chain).
- Trusted-doc blocks T1, T2, T3, T4, T6 (`patch-CORE-534-2.py`).

## Trusted-doc blocks (GATE 1 item 5)

- **T5 (`pharn/LIMITS.md` §9) → 534a**, reworded to what 534a ships: for a SPEC carrying `incident:`, the red run also
  records whether AC-1's own failure messages name the reported class and a frame in the reported file, pinned with
  their sha256 in `ac-tests-lock/7`; a literal match that the test's code can satisfy itself; a format without
  per-test messages (`pharn-json`) is RED `fix-messages-unavailable`. "`--fix` runs only" and the stop reason are
  dropped (534b adds them).
- T1, T2, T3, T4, T6 → 534b: each describes the fix run, the commit or the approval, none of which exists in 534a.

## Contracts satisfied

- `fix-task` (new) — owns the task shape, the CLI's modes and exits, the witness, and DECISION.md §4's R1, R3, R4, R6.
- `spec-template` — an optional, pinned `incident` key (rule 10).
- `ac-tests` — "The red run" and "The lock" gain the fix reason and `ac-tests-lock/7`.
- `finding-shape` / P2 — task strings are untrusted DATA: they reach a SPEC only inside one fence through the renderer.

## Acceptance criteria (534a's share)

1. Unknown field / over-long string / `..` path refused by name → `fix-task-core.test.mjs` (`unknown-field`,
   `over-long`, `bad-path`).
2. Backtick / line break refused by name → `bad-grammar` for each string field (DECISION §5.9).
3. A red run whose failure text lacks the class or the file is RED → `fix-reason-unmatched`, both halves
   (`check-red-run.test.mjs`); stopping the run on it is 534b's S20.
4. A regression test that passes before the build is RED (`ac-test-passes-before-build` on AC-1 of an incident SPEC) —
   the floor half of ticket AC 4; the blocked stop and "commits nothing" are 534b.
5. Instruction-like task text: the slug, the AC-1 line and the Intent sentence equal the plain task's apart from the
   id, and the text appears only inside the fence → `fix-task-core.test.mjs` over `instruction-like.json`. A floor test
   fixture: no `role:` capability is involved, so P1's `evals/` does not apply.
6. `SKILLS_VERSION` 7.29.0 with a CHANGELOG entry saying no command invokes it yet, the wiring is a follow-up PR, and no
   live run happened.

## Evals to write (P1)

No capability (`role:`) is added or changed, so no `evals/` pair is owed. The floor modules get `node:test` suites.

## Guarantee audit (P0)

- A task outside the schema is refused by name → floor: enum-regex (the checker's exit). That no model reads it first
  is 534b's ordering, advisory.
- The SPEC holds the rendered block and AC-1 verbatim with the right `incident:` → floor: string equality
  (`--check-spec`); the pin covers `incident:` → content-hash.
- AC-1 failed naming the class and the file → floor: literal match over reporter text; ADVISORY beyond it (R1: the
  test's code can print both; C8: reporter text can only add a RED, never grant).
- The lock records it → content-hash + closed shape (`--check`); agreement between run-writable files, never
  provenance (R6).
- Struck: "the fix is correct", "a live run happened", "the loop runs a fix" (not until 534b).

## Trust audit (P2)

- The task file → checked before its bytes are copied anywhere a model reads; its values reach a SPEC only inside one
  fence through the renderer (no backtick, no line break, so the fence cannot be closed and no heading started); the
  checked id alone reaches the slug, the SPEC frontmatter and the lock; the path is passed through a file, never a
  shell line.
- Reporter `messages` → read only by `indexOf` for two grammar-checked strings; stored only as a sha256; never echoed in
  a reason.

## Determinism audit (P5)

Every branch is an exit code or a set membership. An `incident:` line without a witness, or a witness for another id,
fails closed (`fix-task-unavailable`; `--check-spec` exit 1).

## Revision after grill (before build; within GATE 1's approved scope)

`GRILL.md` raised 20 advisory concerns. Each is resolved here, and the design above is to be read through these rules:

- **The leftover markup** at the end of the previous revision (an editing slip, never followed) is removed.
- **Messages stop being build-gate's alone.** `pharn/pharn-contracts/test-results-record.md` ("Failure messages are
  never in a record") and the `pharn/floor/per-test-results-formats.mjs` header now name the red run's AC-1 reason
  check as the second reader. It reads them and keeps only a digest, never the text: still no record carries message
  text. Both files join `## Files`.
- **`pharn-test.md:245`'s lock schema line** moves to `ac-tests-lock/7` in the same edit as Step 5's sentence. The
  ceiling is re-measured after both.
- **The schema loads lazily**, on the first task check, never at import. `spec-template-core.mjs` imports only the
  `INCIDENT_ID_RE` constant from `fix-task-core.mjs`, a module with no import-time side effect, so `check-spec` never
  reads the JSON. The lazy loader throws when the schema's `incident.pattern` is not `INCIDENT_ID_RE.source`, and a test
  pins it. That makes two literal copies bound by code; one owner would need a JSON-Schema runtime in every SPEC read
  (L35, stated). That the installer ships the JSON is checked in the regenerated `pharn-install.json` (the `contracts`
  surface is `pharn/pharn-contracts/**`).
- **One reader of `incident:`** is `spec-template-core.mjs` `incidentOf`, and `red-run-core.mjs` and
  `ac-tests-lock.mjs` import it. `fix-task-core.mjs` imports nothing from `spec-template-core.mjs`: `checkSpecText`
  takes the SPEC's incident value as a parameter, and the CLI reads it through `incidentOf`. No cycle.
- **`red_run.fix` is exactly `{ac, incident, task_sha256, messages_sha256}`.** `task_sha256` names the task the match
  was computed against. `messages_sha256` is the sha256 of `JSON.stringify` of the one matching message string. Both
  are RECORDED, not re-checkable, like the stamp digests: the next `init` wipes `<out>`, and the run state is gitignored.
  The contract says this, and the guarantee audit's content-hash covers the lock's own bytes, not the reporter text.
- **The match:** the class token and the `<path>:` frame must occur in the SAME message of one matched AC-1 entry.
- **Exit 3** means "no witness for this feature AND the SPEC has no `incident:` line" (`--check-spec`), and "no witness"
  (`--render`). An `incident:` line without a witness is exit 1, `no-witness`.
- **`--witness`** refuses when a witness already exists (it never overwrites). It writes `fix-task.json`, then
  `fix-witness.json` (the sha256 last), then removes the staging copy. With no staging copy it is exit 1, `no-staged-task`.
  A crash between the writes leaves no witness, so `--render` exits 3 and a re-run refuses only on an existing witness.
- **Every CLI write** goes through a containment walk with no symlink component and an lstat of the leaf: an existing
  link or non-regular file is refused, never followed or overwritten.
- **`--check-spec`** checks AC-1's verify level itself (`unit` or `integration`), not through rule 9.
- **`fix_must`** is data: no 534a or 534b check enforces `test-exercises-changed-lines`, and the contract says so (it is
  pharn-ci CORE-470's rule at the pull request).
- **Rollback:** a floor older than 7.29.0 reads a `/7` lock as unusable (`lock-unusable`, `ac-tests-modified`), never as
  GREEN, following the existing /6 note. Stated in the lock header and the contract.
- **Tests for the other consumers:** one test each in `pharn/floor/check-test-stage.test.mjs` (`--require-test-first`
  REDs an incident SPEC whose lock has `fix: null`) and `pharn/floor/ac-gate-core.test.mjs` (the AC gate reads that lock
  as not test-first). Both files join `## Files`. Criterion 4's test is `check-red-run.test.mjs`.
- **The layer line** now counts six edited floor modules: spec-template-core, check-spec, red-run-core, check-red-run,
  ac-tests-lock, and the per-test-results-formats header.
- **`--intake` / `--witness` have no caller until 534b.** The contract and the CHANGELOG say so.

### Files added by this revision

These are also listed in `## Files` above, which is the list the build reads:
`pharn/pharn-contracts/test-results-record.md`, `pharn/floor/per-test-results-formats.mjs`,
`pharn/floor/check-test-stage.test.mjs`, `pharn/floor/ac-gate-core.test.mjs`.

## Open questions (HALT)

None. The four GATE-1 questions are answered above (GATE 1 items 1–4).
