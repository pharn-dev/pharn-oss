# PLAN — loop-fix-wiring (CORE-655, ex CORE-534b: wire `/pharn-loop --fix <task-file>` to the fix-task floor layer)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L6, L15, L29, L33, L35, L36, L37, L43, L44, L62, L68, L72, L83, L84, L87, L88, L89]
- increment: the wiring half of CORE-534 (534a, the floor layer, merged as PR #512 / 7.29.0): `/pharn-loop --fix
<task-file>` — a `--quick` loop whose task file is checked by `fix-task.mjs --intake` before any model reads it,
  whose SPEC the spec stage writes from `fix-task.mjs --render`, that stops blocked by name on an invalid task (S19
  `fix-task-invalid`) or on no red reproduction (S20 `no-red-reproduction`), whose closeout re-checks task, witness and
  SPEC `incident:` and commits `Pharn-Incident: <id>` in the same last paragraph as `Co-Authored-By` (else
  `not committed: incident unverifiable`), and whose closeout renders `RUN-REPORT.md` naming the incident (DECISION.md
  C1), which `loop-publish.mjs` already uses as the PR body. No live model run (CORE-536 does that).
- layer(s): product surface — `.claude/commands/` (pharn-loop family + a new `fix` part, pharn-spec, pharn-test),
  `pharn/floor/` (loop-closeout, render-run-report, loop-record-core, fix-task / fix-task-core / check-test-stage
  headers), `pharn/pharn-contracts/` (loop-record, fix-task, spec-template); after verify, THREAT-MODEL §2/§3/§5 and
  LIMITS §1d/§12 by a user-run patch script. Apparatus: `.dev/floor/` tests + `command-family.mjs`, `.dev/guides/`.
  Repo-meta: CHANGELOG, SKILLS_VERSION, README badge/generated regions, `pharn-install.json`.
- constitution_refs: [P0, P2, P3, P4, P5, P6, P7]

## Discovery (read this run, origin/main d360d887, SKILLS_VERSION 7.33.2)

- `grep -- --fix .claude/commands/pharn-loop*.md` finds nothing: 534b never landed. 534a's surface is live:
  `pharn/floor/fix-task.mjs` (`--intake` reads `pharn/.run/fix-task/path.txt`, writes the slug candidate to
  `pharn/.run/feature-name/candidate.txt`; `--witness --feature` writes `pharn/.run/pharn-loop/<name>/fix-task.json` +
  `fix-witness.json`, mkdir'ing the run dir; `--render`; `--check-spec`, exit 3 = not a fix feature), and
  `fix-task-core.mjs` `readWitnessed` (the one reader of the run state), `INCIDENT_ID_RE`, `slugOf`.
- Stuck-point table: S1–S18 plus S6b, S6c, S9b, S14b, S14c, S15b (24 rows; `command-hygiene.test.mjs` asserts 24).
  The next free ids are **S19** and **S20**. `loop-record-core.mjs` `BLOCKED_IDS` and the `LOOP-BLOCKED-IDS` region of
  `loop-record.md` are held equal to the table by tests.
- The test stage's row is checker-decided (`stage-agent-core.mjs` `CHECKER_ROW_STAGES`): `pharn-loop.md` Step 4 reads
  `check-test-stage.mjs --require-test-first`, then the preflight (exit 1 → S12, else S9). `check-red-run.mjs --verdict`
  (already granted in `allowed-tools`) exits 1 exactly when an AC is not red as required (534a's fix reasons included)
  and 2 when no finished stamp bound to this mapping and tree exists.
- `loop-closeout.mjs`: `NOT_COMMITTED_REASONS` (6), `DOC_KEYS` closed both ways, `commitArgs` ends with `-m
AGENT_TRAILER`; `runLedgerTail({quick})` skips `render-run-report` for `mode: quick`. `loop-publish.mjs` reads
  `closeout.json` without key closure (`checkCloseout` reads named keys) and puts the committed `RUN-REPORT.md` in the
  body, or `NO_REPORT_LINE` when none — so a fix run that renders and commits the report needs no publish change.
  Its title is `pharn-loop: <name>`, and a fix run's `<name>` is `slugOf(<checked id>)`: no task string.
- `render-run-report.mjs` `SECTIONS` is closed both ways; its regress line special-cases only a quick `/pharn-ship`.
- Command parts: `command-family.mjs` `PART_KINDS = [quick, stages, close]`; `command-family.test.mjs` `EXPECTED_PARTS`,
  pointer pins per kind and per file, R5b (a quick/stages part named once in its sibling close part's claims block).
- Trusted docs today: T5 landed in 534a (`LIMITS.md §9`), T7 as THREAT-MODEL §2 surface **11** (publish step) and T8
  in `LIMITS.md §6` (both #511). So T1 becomes surface **12**; THREAT-MODEL §3 has no publish row, T2's anchor (after
  the `plan as write-scope input` row) holds; T3's residual (6) anchor holds, T3 is residual (7); T4's anchor (the
  `amend-spec` bullet of §1d) holds; LIMITS ends at §11, T6 is §12.
- The deferred REVIEW item (`.dev/features/loop-fix-entry/REVIEW.md`): `check-test-stage.mjs:18` and `:147` still say a
  test-first lock's `--check` never reads SPEC.md, false since 534a's `fixReds`. Still applicable.
- Lessons index: `node .dev/floor/check-lessons-index.mjs .` exit 0 (GREEN); selected from the index and read in full
  from canon.

## Design

**1. Entry (`pharn-loop.md` + new part `pharn-loop-fix.md`, `part: fix`).** `/pharn-loop --fix <task-file>
[--allow-red-entry] [--refresh-entry] [--accept-host-execution] [--max-iter N]` — `--fix` only as the FIRST token,
`<task-file>` the next token, taken only from the line the person typed (ADVISORY, as `--quick`). A new
`## Fix mode` pointer section after `## Quick mode` loads the fix part at entry (same pointer shape: path, condition,
trusted status, compaction re-read, not-loaded rule → stop before Step 1a). A `--fix` run reads the quick part AND the
fix part and runs both; the fix part's deltas, in step order:

- **S1 replaced.** Write `<task-file>` alone to `pharn/.run/fix-task/path.txt` with the Write tool (never the shell,
  never Read the task file), then `node pharn/floor/fix-task.mjs --intake`. Exit 0 → it wrote the slug candidate; run
  S1's `feature-name.mjs --fresh` line as written. Non-zero → **S19** (`blocked: fix-task-invalid`), quote its
  `REFUSED <code> at <pointer>` lines (no task value is ever printed); no feature directory → no record, Step 7.
- **After the snapshot line, before `--open`:** `node pharn/floor/fix-task.mjs --witness --feature '<name>'`. Non-zero
  → **S19** (no record yet, Step 7).
- **Marker mode `quick`** (a fix run is a quick run); the record writes `mode: quick`.
- **Step 3.** The spec stage runs as the quick part says; the description handed to it is the one fixed line
  `fix incident <id>`, `<id>` the id `--intake` printed. `/pharn-spec --quick --model-approve` itself detects the fix
  run (below). After `check-spec-approved.mjs` and the quick kind read: `node pharn/floor/fix-task.mjs --check-spec
--feature '<name>'` — exit 0 → on; anything else → **S9** (the spec stage did not write the fragments).
- **Step 4, the test-stage row.** After `check-test-stage.mjs --require-test-first` exits non-zero and the preflight
  exits other than 1: run the already-granted `check-red-run.mjs --verdict …` line; exit 1 → **S20**
  (`blocked: no-red-reproduction`: a test passes before the build, fails for another reason than the reported one, the
  format has no per-test messages, or the task copy is unavailable — 534a's reasons), quoting its `RED —` lines as DATA
  in `### next_steps`; any other exit → S9 as written. A non-fix run never runs it.
- **Step 6.** The closeout renders `RUN-REPORT.md` for a fix run (DECISION.md C1) and stages it; the quick part's
  "`RUN-REPORT.md` — not rendered" item is left out of the record's not-checked list. Step 7 names the incident id.
- The two new rows S19, S20 go into Step 2's table (the one enumeration), whose intro moves to "S4–S20 stop it".
  `allowed-tools` gains exactly the four pinned `fix-task.mjs` lines; `reads:` gains `pharn/floor/fix-task.mjs`.

**2. `pharn-spec.md` — the fix fragments (Step 3, under `--quick --model-approve` only).** Before filling: `node
pharn/floor/fix-task.mjs --render --feature <name>`. Exit 3 → not a fix run, continue as written. Exit 0 → write
`incident: <id>` (the id it printed) in the frontmatter, the Intent fragment verbatim as the start of `## Intent`, the
AC-1 line verbatim as the first criterion with `verify: unit` or `integration`; add at most two criteria; copy no
fenced value outside the fence. Any other exit → report back blocked (the caller's S9). With the Draft GREEN: `node
pharn/floor/fix-task.mjs --check-spec --feature <name>` must exit 0 (fix the Draft and re-run once; else blocked).

**3. `pharn-test.md` — AC-1 is the regression test (Step 3).** One bullet: for a SPEC carrying `incident:`, AC-1's test
drives an input that reaches frame 1 of the fix-task block and calls that code directly, letting the error propagate
(no catch turned into an assertion), so its own failure message names the class and the frame-1 file the red run
matches.

**4. `loop-closeout.mjs`.** `fixIncident(feature, {run})`: runs `fix-task.mjs --check-spec --feature <f>` as a closeout
step (one owner of the SPEC check, L35) and reads the id through `fix-task-core.mjs` `readWitnessed`. Exit 3 → not a fix
run (`incident: null`, nothing changes — byte-identical message). Exit 0 with a checked witness whose id equals the
SPEC's → `{incident}`. Anything else, or a fix run whose decision is not `STOP_GREEN_QUICK` → `not committed: incident
unverifiable` (exit 4: the revert is owed), checked after the spec-amend gate, before the commit-gate freshness check.
On success `commitArgs` ends with ONE `-m` holding `Pharn-Incident: <id>\nCo-Authored-By: …` (D4); otherwise the agent
trailer alone, as today. `NOT_COMMITTED_REASONS` gains `incident unverifiable`; `DOC_KEYS` gains `incident`. The report
step: `runLedgerTail({quick: mode === "quick" && !fixRun})`, `fixRun` = a witness present or an `incident:` line.

**5. `render-run-report.mjs`.** A new closed section `## Incident` after `## Outcome`: not applicable (no `incident:`
line, no witness); else the id from the SPEC's `incident:` line (spec-template-core `specIncident`, grammar-checked)
and the witness's state from `readWitnessed` (agrees / absent / does not check by code / names another id), each a
fixed sentence; no task value. And the quick-loop regress line: a `/pharn-loop` record with `mode: quick` renders
"regress: not part of this run: a quick `/pharn-loop` run starts no `/pharn-regress`".

**6. Records and contracts.** `BLOCKED_IDS` + `loop-record.md` `LOOP-BLOCKED-IDS` gain `fix-task-invalid`,
`no-red-reproduction` (table order). `fix-task.md`, `spec-template.md`, `fix-task-core.mjs`, `fix-task.mjs` drop "no
command invokes / writes it yet" for what now runs it (L33). `check-test-stage.mjs` header: the two stale sentences.
`loop-record.md`: a `--fix` run writes a `RUN-REPORT.md` (its "A `--quick` run writes no `RUN-REPORT.md`" sentence).

**7. Trusted docs (after verify PASS, `patch-CORE-655-1.py`).** T1 as surface 12, T2, T3 as residual (7), T4, T6 as
§12, `<X.Y.Z>` = 7.34.0, `<task checker>` = `pharn/floor/fix-task.mjs --intake`, `<stop reason>` =
`blocked: no-red-reproduction`, CORE-536's record named as "CORE-536 (headless-fix-e2e)"; every sentence re-checked
against this build (rule 2 of PROTECTED-FOLLOWUPS). The script refuses unless this feature's `verify-report.json` reads
`PASS` (L88) and each anchor matches; then `npm run docs:generate` for `pharn-install.json`. The stage-load ceilings
are raised in the build by the measured post-patch bytes (a scratch copy with the patch applied), so CI stays green
after the patch commit.

## Applied lessons

- L6 — "is this a fix run" is read from structured locations: the first argument token (entry), the witness file and
  the SPEC's pinned `incident:` line (closeout, report), `--check-spec`'s exit code — never prose or the description.
- L15 — the closeout and the report read the witness only through `readWitnessed` (own-property JSON checks); no new
  parsing of task JSON is added.
- L29 — S19/S20 are added to every enumeration that ranges over the table (`STUCK_POINTS`, `BLOCKED_IDS`, the contract
  region) and `incident unverifiable` to `NOT_COMMITTED_REASONS` and the close part's closed set, with the existing
  set-iterating tests extended, not a per-member test.
- L33 — every "no command invokes it yet / 534b" sentence (fix-task.md, spec-template.md, fix-task-core.mjs,
  fix-task.mjs, floor-checks.md, floor-ac-tests.md) is rewritten in this PR; the CHANGELOG says no live model run
  happened (CORE-536).
- L35 — one owner each: the SPEC-fragment check stays `fix-task.mjs --check-spec` (the closeout runs it, never
  re-implements it); the witness reader stays `readWitnessed`; the trailer grammar is `INCIDENT_ID_RE`.
- L36 — the `not committed:` and `blocked:` closure tests already collect every spelling in the command text; the new
  members join the sets they compare against, so a variant spelling fails.
- L37 — the trailer claim is executed: `fix-run-fixture.test.mjs` commits in a real scratch repo and parses the last
  paragraph with `git interpret-trailers --parse`, asserting exactly the two trailers; the T-block sentences are
  re-checked against the built code before the patch script is written.
- L43 — witness, copy and SPEC line agree as run-writable files; the closeout and report wording says agreement, never
  provenance (DECISION.md R6).
- L44 — no fenced block in the fix part carries a shell variable; `<name>` and `<id>` are substituted literally.
- L62 — the report's incident lines print only grammar-checked ids and closed codes; no raw value is quoted.
- L68 — the trusted-doc edit lands outside the anchor→verify window: the patch script is handed over after verify PASS.
- L72 — `NOT_COMMITTED_REASONS`, `DOC_KEYS`, `BLOCKED_IDS`, `SECTIONS` and `PART_KINDS` gain members, none is renamed;
  their readers (`loop-publish.mjs` `checkCloseout`, `check-loop-record.mjs`, `check-loop-decision.mjs`, the renderer
  tests, `capability-catalog-core.mjs`) were grepped and read.
- L83 — the task is refused at the earliest point (S1, before the slug and before any model reads it); the SPEC's
  fragments are checked at the spec stage (`/pharn-spec` and the loop's post-spec read), not first at the closeout.
- L84 — each new branch has a realistic test: a fixture task through intake → witness → render → a SPEC → closeout with
  a real git commit (trailers), a tampered witness (unverifiable), a non-fix run byte-identical to before, and a red
  run whose message lacks the class (S20's verdict exit 1).
- L87 — every command sentence this plan changes was matched against `.dev/floor/*.test.mjs`; the pinned ones
  (`command-hygiene.test.mjs` loop-family lists, grant tests, the "its two parts" sentence, the stuck-point count,
  `command-family.test.mjs` pointer pins) are in `## Files`.
- L88 — `patch-CORE-655-1.py` refuses unless `.dev/features/loop-fix-wiring/verify-report.json` reads `PASS`.
- L89 — the patch lands after verify, above regress's base; regress's base is this branch's merge-base and is not moved.

## Files

- `.claude/commands/pharn-loop.md` — entry usage, `## Fix mode` pointer, S19/S20 rows, four grants, `reads:` — command
- `.claude/commands/pharn-loop-fix.md` — the fix part (new, `part_of: pharn-loop`, `part: fix`) — command part
- `.claude/commands/pharn-loop-close.md` — `incident unverifiable` in Step 6c/6d/7, the fix report, claims block — command
- `.claude/commands/pharn-loop-quick.md` — one sentence: a `--fix` run is a quick run that also reads the fix part —
  command part
- `.claude/commands/pharn-spec.md` — the fix fragments under `--quick --model-approve` — command
- `.claude/commands/pharn-test.md` — AC-1's regression-test advice — command
- `pharn/floor/loop-closeout.mjs` — `fixIncident`, the trailer, the fix report, reason + doc key — floor
- `pharn/floor/loop-closeout.test.mjs` — fix / non-fix / unverifiable / full-mode fix / trailer argv — floor tests
- `pharn/floor/render-run-report.mjs` — `## Incident`, the quick-loop regress line — floor
- `pharn/floor/render-run-report.test.mjs` — the section both ways, closure, the regress line — floor tests
- `pharn/floor/loop-record-core.mjs` — `BLOCKED_IDS` + 2 — floor
- `pharn/floor/fix-task-core.mjs` — header: what runs it now — floor
- `pharn/floor/fix-task.mjs` — header: its callers — floor
- `pharn/floor/check-test-stage.mjs` — the two stale header sentences (deferred REVIEW item) — floor
- `pharn/floor/fix-run-fixture.test.mjs` — the chain: invalid task, red run lacking class/file, green commit trailers,
  mismatch (new) — floor tests
- `pharn/floor/fix-workflow.test.mjs` — added after the merge of CORE-537 (#529): its green closeout fixture mirrors
  `DOC_KEYS`, which now holds `incident` — floor tests
- `pharn/floor/fix-task.test.mjs` — added for CodeRabbit's second review: `--witness` treats the same task, with no
  feature directory yet, as a retry — floor tests
- `pharn/pharn-contracts/loop-record.md` — `LOOP-BLOCKED-IDS` + 2; a `--fix` run's report — pharn-contracts
- `pharn/pharn-contracts/fix-task.md` — the wiring, the closeout's re-check, the trailer — pharn-contracts
- `pharn/pharn-contracts/spec-template.md` — `incident`: who writes it now — pharn-contracts
- `.dev/floor/command-family.mjs` — `part: fix`, spliced at the end of `## Fix mode` — apparatus
- `.dev/floor/command-family.test.mjs` — expected parts, pointer pins, R5b, headings — apparatus
- `.dev/floor/command-hygiene.test.mjs` — `STUCK_POINTS`, the not-committed set, ceilings, loop-family lists — apparatus
- `.dev/floor/stage-load-budget.test.mjs` — the loop/spec/test ceilings, measured with the patch applied — apparatus
- `.dev/guides/floor-orchestration.md` — closeout, report, the fix run — apparatus
- `.dev/guides/floor-checks.md` — the fix-task section's "no command invokes" — apparatus
- `.dev/guides/floor-ac-tests.md` — "until CORE-534b" — apparatus
- `.dev/guides/product-commands.md` — the loop's third part — apparatus
- `CHANGELOG.md` — the 7.34.0 entry — repo-meta
- `SKILLS_VERSION` — 7.34.0 — repo-meta
- `README.md` — badge and generated CURRENT-STATE — repo-meta / generated
- `pharn-install.json` — regenerated — generated

### Not in this list (excluded on purpose)

- `pharn/THREAT-MODEL.md`, `pharn/LIMITS.md` — human-only; T1, T2, T3, T4, T6 land through `patch-CORE-655-1.py` after
  verify PASS (L68, L88), then `npm run docs:generate` again.
- `pharn/floor/loop-publish.mjs` — unchanged: it already reads the committed `RUN-REPORT.md` and a key-open closeout
  document; its title is built from the derived slug.
- Other tests a build finds pinning a changed sentence are added by a re-plan, never silently (L87).

## Contracts satisfied

- `fix-task` — the CLI's four modes now have callers (`/pharn-loop --fix`, `/pharn-spec`, the closeout); D4's trailer.
- `loop-record` — two new blocked ids; the closeout's new reason and key; a fix run's report.
- `spec-template` — `incident` is written by a fix SPEC through `/pharn-spec`.
- `finding-shape` / P2 — task strings reach a model only inside the rendered fence; only the checked id reaches the
  slug, the commit, the report and the summary.

## Acceptance criteria (CORE-655)

1. The task is checked before any model reads it; an invalid task stops `blocked: fix-task-invalid`, committing
   nothing → `fix-run-fixture.test.mjs` (intake refuses, no candidate, no witness; the id is in `BLOCKED_IDS`); the
   command order is pinned by `command-hygiene.test.mjs` (intake before `feature-name.mjs --fresh`, no Read of the task).
2. No red reproduction stops `blocked: no-red-reproduction`, committing nothing → fixture: a red run whose AC-1 message
   lacks the class exits `check-red-run.mjs --verdict` 1; a blocked record with that id closes as
   `not committed: INCONCLUSIVE` with no commit.
3. A green fix commit's last paragraph parses to exactly `Pharn-Incident: <id>` + `Co-Authored-By` → fixture with a
   real repo + `git interpret-trailers --parse`.
4. A task/witness/SPEC mismatch → `not committed: incident unverifiable` → fixture (tampered copy, SPEC naming another
   id) + `loop-closeout.test.mjs`.
5. The run report names the incident → `render-run-report.test.mjs`.
6. Green CI, `SKILLS_VERSION` 7.34.0, a CHANGELOG entry saying no live model run happened (CORE-536 measures it).

## Evals to write (P1)

No `role:` capability is added or changed, so no `evals/` pair is owed; the floor changes get `node:test` suites.

## Guarantee audit (P0)

- A task outside the schema stops the run before a model reads it → floor: enum-regex (`fix-task.mjs` exit); that the
  loop runs intake first and never Reads the file → ADVISORY (command order, pinned as text).
- S19 / S20 are named stops → the ids are floor enum members (`BLOCKED_IDS`); S20's trigger is a checker exit; that the
  orchestrator branches on it → ADVISORY, as every loop row.
- No commit without an agreeing task, witness and SPEC → floor: tested code over `--check-spec`'s exit, `readWitnessed`
  (content-hash of the copy) and string equality; agreement between run-writable files, never provenance.
- The last paragraph holds exactly the two trailers → floor: tested argv + a real `git interpret-trailers` run.
- The report names the incident → floor-rendered, annotates and gates nothing.
- Struck: "the fix is correct", "a live fix run happened", "the incident trailer proves anything" (R5: a claim).

## Trust audit (P2)

- The task file: no model reads it — the model writes its path to a file (Write tool), `--intake` checks and stages it,
  the spec stage sees only `--render`'s output (checked values inside one fence). The id (grammar `INCIDENT_ID_RE`) is
  the only value that reaches the slug, the spec description line, the commit trailer, the report and the summary.
- `--intake` / `--witness` refusal lines carry codes and JSON pointers only (534a), quoted as DATA in the summary.
- `check-red-run.mjs --verdict` lines quoted in `### next_steps` are DATA (they carry reporter ids, JSON-quoted).

## Determinism audit (P5)

Every new branch is an exit code (`--intake`, `--witness`, `--check-spec`, `--verdict`) or a membership/equality test
(decision token, id equality). A fix run that cannot be checked fails closed: `incident unverifiable`, no commit.

## Open questions (HALT) — each with the recommended answer

1. S20's trigger: in a `--fix` run, after a non-zero test-stage gate and a preflight exit other than 1, the granted
   `check-red-run.mjs --verdict` line's exit 1 → S20, else S9. **Recommended: yes** (deterministic; a red run that is
   RED is exactly "no red reproduction"; no new floor code).
2. `--check-spec` non-zero after the spec stage → **S9** (`stage-refused`), not S19. **Recommended: S9** — S19 names a
   task that failed its check; a SPEC missing the fragments is a stage defect.
3. A fix run whose record decides `STOP_GREEN` (mode full) → `incident unverifiable`. **Recommended: yes** (D1: green
   only on `STOP_GREEN_QUICK`).
4. `loop-publish.mjs` stays unchanged. **Recommended: yes** (body = committed report; title from the derived slug).
5. Version **7.34.0** (minor: a new mode, a new part, a new closeout reason and doc key); `MIN_CLI` unchanged (an older
   pharn-cli copies every top-level non-dev `pharn-*.md`, so the part installs).
