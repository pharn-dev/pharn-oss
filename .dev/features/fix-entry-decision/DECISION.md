# CORE-533 decision record — the fix entry: what a fix task is to PHARN, and what a fix run must prove

- **Status:** decided 2026-11-29. The user delegated this owner decision to the orchestrator of epic CORE-492, so every
  decision below is a **model decision made under that delegation**, never a human approval. Nothing is built here.
- **Grounded at:** `origin/main` `455f9d9b` (SKILLS_VERSION 7.27.1). Every `file:line` below was read at that commit in
  this increment. The ticket's and the epic's line numbers are from `072f34ce` (7.26.1); where one moved or no longer
  says what the ticket says, §3 names it.
- **Beside this file:** `PROTECTED-FOLLOWUPS.md` holds the prepared `pharn/THREAT-MODEL.md` and `pharn/LIMITS.md` text,
  by section and by the PR that applies it. `PLAN.md` only declares this increment's writes-scope.
- **Labels:** **[S]** read in this repository at `455f9d9b`; **[L]** read in Linear on 2026-11-29; **[D]** decided
  here, not built, so no floor op below that is marked [D] exists yet (L2).

## 1. The problem in four facts

1. Every run starts from a person's prose: `/pharn-spec` takes "a user's prose description"
   (`.claude/commands/pharn-spec.md:30`) and treats it as `trust: untrusted` DATA (`:38-41`) [S]. The words `incident`
   and `bug` occur in none of `pharn-spec.md`, `pharn-loop.md`, `pharn-loop-quick.md`, `pharn-loop-close.md` and
   `pharn-test.md` (grep count 0 each) [S].
2. A fix task (pharn-app CORE-508) is a structured document from a hosted service whose strings come from a stack trace
   in someone's production [L]. It is new input, one step further from the user than prose.
3. The pipeline already proves the core of a fix: each criterion's test must fail before the build, pinned as
   `red_run` in `AC-TESTS.lock.json` (`pharn/pharn-contracts/ac-tests.md:261-266`, written only by
   `--record-red-run`, `:325-329`) [S]. A quick SPEC is test-first exactly as a feature SPEC is
   (`.claude/commands/pharn-loop-quick.md:80-82`) [S].
4. The red run records **that** a test failed, never **why**: it tells collected-and-failed from not-collected, and "a
   test that fails because the behaviour is missing" reads the same as "one that fails on a typo in its own body"
   (`pharn/floor/red-run-core.mjs:29-32`) [S].

## 2. The decisions

### D0. The external dependencies: pharn-oss owns the reader and does not wait

pharn-app CORE-508 (the task schema) and pharn-ci CORE-468 (the trailer) are both Backlog [L]. pharn-oss ships the
reader side now:

- A closed schema `fix-task.v1.json`, derived from CORE-508's field list: incident id, repository, production commit,
  error class name and code, the in-app frames `{path, line, function}`, the pull request and merge commit that brought
  the line when the match found one, whether that line had no test, and what the fix must contain [L]. The producer
  (pharn-app) emits to it. A mismatch is fixed by a schema version bump, never by loosening the reader.
- CORE-468's recommendation is adopted provisionally: commit trailer `Pharn-Incident: <id>`, id grammar
  `^[A-Za-z0-9_-]{1,64}$`, exactly one incident per fix run [L]. If pharn-ci decides otherwise, a follow-up renames it.

### D1. Shape: `/pharn-loop --fix <task-file>` is a quick loop whose SPEC is generated from the task

- It runs the `--quick` spine (`.claude/commands/pharn-loop-quick.md:15-22`) [S] and ends green only on
  `STOP_GREEN_QUICK`.
- **Criterion 1 is fixed-form and rendered by the floor, not the model:** "the reported error class is no longer raised
  at the reported frame". The criterion line names the frame and class only by reference to the task block (D3), so no
  task string sits in an AC line, and therefore none in an `AC-1:` test title. Its test is the regression test.
- The model may add at most two more criteria. The cap is the existing quick rule, `QUICK_MAX_ACS = 3`
  (`pharn/floor/spec-template-core.mjs:109`, enforced at `:691-700`; contract rule 9,
  `pharn/pharn-contracts/spec-template.md:176`) [S]; an intent needing more is S6c (`blocked: not-quick`,
  `.claude/commands/pharn-loop.md:505`) [S].
- The task carries no input and no message (CORE-508, CORE-499) [L], so the model must find an input that reaches the
  frame. How often it can is **unmeasured** until headless-fix-e2e (CORE-536).

### D2. No red reproduction means the run stops blocked, by name, and commits nothing

- A fix run whose regression test cannot be made to fail, or that passes before the build, or that fails for another
  reason than the reported one (D6), **stops blocked** with a named stop reason. A fix without a red regression test is
  not a fix run.
- "Commits nothing" already holds for every non-green stop: "Only a green stop is committed … Every other stop commits
  nothing" (`.claude/commands/pharn-loop.md:246-248`) [S], and the closeout writes `not committed: <decision>` for any
  decision outside `{STOP_GREEN, STOP_GREEN_QUICK}` (`pharn/floor/loop-closeout.mjs:39-41`) [S].
- What is new is the **name**: today a test that passes before the build ends the loop as S9
  (`blocked: stage-refused`), see §3 C6.

### D3. Task fields reach the SPEC only after the floor accepts the task, and only through a deterministic renderer

- **Intake check [D]:** closed schema at every level, size caps, a grammar for every string. Paths are repo-relative,
  with no `..` segment, no absolute form, no backslash, no NUL or control character. An invalid task stops the run
  before any model reads it.
- **Rendering [D]:** a deterministic renderer, not the model, writes paths, line numbers, function names and the class
  name and code into **one** fenced block in the SPEC, tagged as untrusted data. The string grammar must exclude the
  backtick and every line break, so no value can close the fence or start a heading: a fence the renderer did not close
  runs to the end of the body (`pharn/floor/spec-template-core.mjs:271`) [S].
- **Nothing from the task is executed, and no field names a file to write.** The writes-scope still comes only from the
  plan's `## Files` (`.claude/commands/pharn-build.md:95`, `set-writes-scope.cjs --from-plan`) [S].
- **P2:** untrusted text reaches no commit message, record or command line (`pharn/CONSTITUTION.md:53-64`) [S]. The loop
  already follows that rule for its own inputs: neither the description nor the slug is typed into a shell before code
  has checked it (`.claude/commands/pharn-loop.md:317-319`), and a stage agent receives the description in a fenced
  block labelled DATA (`.claude/commands/pharn-loop-quick.md:46`) [S].

### D4. The incident id: SPEC front matter and one commit trailer, from the checked id only

- SPEC front matter `incident: <id>`, holding the checked id only.
- The commit trailer `Pharn-Incident: <id>`, added by the floor closeout from the checked id. The commit message holds
  no other task text.
- The trailer goes into the **same last paragraph** as the agent trailer, because `git interpret-trailers` reads only
  the last paragraph and the closeout already appends `Co-Authored-By: Claude <noreply@anthropic.com>` as the last `-m`
  (`pharn/floor/loop-closeout.mjs:206-214`, `:361-363`) [S]. Two `-m` values would make the incident line invisible to
  git's trailer reader. See §3 C4 and C5 for what else the code requires.

### D5. A fix run approves its own SPEC (`--model-approve`)

- Yes, like every `/pharn-loop` run: "The model approves the SPEC, through `/pharn-spec --model-approve`"
  (`.claude/commands/pharn-loop.md:241`) [S]; the commit says so in its fixed body (`pharn/floor/loop-closeout.mjs:203-204`)
  [S].
- The compensating human gate is the **draft pull request**: PHARN opens it as a draft and never merges (CORE-535).
- Criterion 1 being floor-rendered (D1) limits what self-approval can change: the model can add up to two criteria and
  write the tests, but cannot reword what the run must prove.

### D6. "Failed for the reported reason" is a recorded text match, pinned in the lock

- The red run additionally records, **for the regression test only**, whether its failure text names the reported error
  class **and** a stack frame in the reported file. The result is pinned in the lock next to `red_run` with the sha256 of
  the text it was computed over. A red run that fails for another reason is blocked (D2).
- Which text, and how it is matched, is sharpened by the code (§3 C3): the regression test's own per-test failure
  messages, matched as literal substrings with boundaries, never a `RegExp` built from task text.
- **Residual, stated with the decision:** the test's own code can print a matching class and frame, so the check catches
  accidents, never an adversarial test. Beyond the match itself it is advisory.
- Lock shape [D]: `RED_RUN_KEYS` is a closed set (`pharn/floor/ac-tests-lock.mjs:140`) and the lock is versioned
  (`SCHEMA = "ac-tests-lock/6"`, `:118`, with `/1`–`/5` still read, `:8-9`) [S], so the field needs `ac-tests-lock/7`.

### D7. Trusted-doc text is prepared here and applied by the follow-up PRs

The text is in `PROTECTED-FOLLOWUPS.md`: what an unattended fix run can and cannot do, the fix task as a new untrusted
input one step further from the user than prose, the reason-check residual, and the model never holding a push token.
CORE-534 applies the fix-run parts and CORE-535 the publish parts, each through a user-run patch script.

### D8. The follow-up map

CORE-534 implements D0–D6 and applies the fix-run text; CORE-535 the publish text; CORE-536 measures D1's unknown;
CORE-537 ships the workflow. §5 says how each ticket changes.

## 3. Where the code disagrees with the decisions or sharpens them

- **C1 — a quick run writes no `RUN-REPORT.md`.** "`RUN-REPORT.md` — not rendered"
  (`.claude/commands/pharn-loop-quick.md:141`, also `:19`, `:145`), and the renderer says a quick run "renders no report
  at all" (`pharn/floor/render-run-report.mjs:12-13`) [S]. CORE-534 asks that `RUN-REPORT.md` name the incident and
  CORE-535 builds the PR body "from `RUN-REPORT.md`, which the floor already wrote" [L]. Under D1 neither holds.
  **Resolution:** a `--fix` run renders `RUN-REPORT.md` (one delta from the quick spine). The renderer already knows the
  quick stage set (`gate2-quick`, `pharn/floor/render-run-report.mjs:393-396`) [S].
- **C2 — in GitHub Actions the isolation check does not see the job token.** Since 7.3.0 `GITHUB_TOKEN` counts as a
  credential everywhere **except** under `GITHUB_ACTIONS=true` (`pharn/floor/check-run-isolation-core.mjs:28-31`,
  `:108-110`, `:166-168`) [S]. The epic and CORE-536 cite `:68` as the refusal of a step that exports it [L]; that is
  stale. The git probe reads only `credential.*helper` (`pharn/floor/check-run-isolation.mjs:165-166`) [S], so a token
  stored as an `http.<url>.extraheader` (where `actions/checkout`'s default `persist-credentials: true` keeps it, per
  that action's own documentation, not verified in this repository) is not seen either. `GH_TOKEN` still counts
  everywhere (`check-run-isolation-core.mjs:98-99`) [S]. Probed in this increment against the live functions, not read
  off them (L37): `evidenceOf` over `{GITHUB_ACTIONS: "true", GITHUB_TOKEN: "x"}` returned `["env:GITHUB_ACTIONS"]`
  only, while `{GITHUB_ACTIONS: "true", GH_TOKEN: "x"}` added `cred:env:GH_TOKEN`; `credentialHelper` over a repository
  whose config held only an `http.https://github.com/.extraheader` returned `false`, and `true` once
  `credential.helper store` was set (both with `GIT_CONFIG_NOSYSTEM=1`, so this machine's system config did not
  decide it). **Consequence:** in CI, "the model's session never held a push
  token" rests on the workflow (`permissions:`, `persist-credentials: false`, no token in the step's environment), not
  on PHARN's isolation line, and CORE-536 and CORE-537 must check it at the workflow level.
- **C3 — "captured output" is per gate; the per-test failure text is `messages`, and one format has none.** Each gate's
  stdout and stderr are captured and hashed into the stamp (`pharn/floor/run-gates.mjs:1493-1494`) [S], but that output
  covers the whole AC run, so a class and frame in it cannot be attributed to the regression test. The per-test text
  is each parsed entry's `messages` (vitest and Jest `failureMessages`, Playwright's per-result errors;
  `pharn/floor/per-test-results-formats.mjs:78-82`), reachable through `gateResults`
  (`pharn/floor/per-test-results-core.mjs:280-286`) and deliberately copied into no record (`buildRecord` keeps
  `id/file/title/status` only, `per-test-results-formats.mjs:80-82`) [S]. `pharn-json` has no message field
  (`:79`, entries built with `messages: []` at `:384`) [S]. **Resolution:** the reason check reads the regression
  test's matched entries' `messages`; a results format that carries no per-test messages cannot answer, so the run is
  blocked by name, not passed. The match is a literal substring test with token boundaries over grammar-checked task
  strings, because the formats module's own rule is that report text is never "compiled into a RegExp"
  (`per-test-results-formats.mjs:85-86`) [S]. The class name is matched; the frame is matched on the **file**, not the
  line (the run's checkout may not be the production commit, §4 R4).
- **C4 — the SPEC front matter sits outside the approval pin, except `spec_kind:`.** "The frontmatter sits outside the
  body hash" (`pharn/pharn-contracts/spec-template.md:132-133`); only a `spec_kind:` line is hashed into the pin
  (`:195-200`) [S]. An `incident:` line could be changed after approval with no drift. **Resolution:** the trailer's id
  comes from the task file, re-checked at the closeout and bound by sha256 to a witness written at entry under
  `pharn/.run/pharn-loop/<name>/`; the SPEC's `incident:` must equal it, else no commit; and the pin covers the
  `incident:` line as it covers `spec_kind:` (a contract change in `spec-template.md`).
- **C5 — the commit subject carries a model-chosen slug.** The subject is `pharn-loop(<feature>): …`
  (`pharn/floor/loop-closeout.mjs:346`) and the model picks the slug at S1 (`.claude/commands/pharn-loop.md:317`) [S].
  The slug grammar is closed (`FEATURE_SLUG_RE`, `pharn/floor/gate-run-core.mjs:389`) [S], but in a fix run the model
  could still build it from task strings, which D4 forbids. **Resolution:** in a fix run the floor derives the slug from
  the checked id (`fix-` plus the id lower-cased, `_` as `-`, validated against `FEATURE_SLUG_RE`; S2's `-<n>` suffix
  handles a collision).
- **C6 — a test that passes before the build is a generic S9 today.** The loop reads
  `check-test-stage.mjs --require-test-first`; a non-zero exit other than the no-runner preflight is S9 `blocked: stage-refused`
  (`.claude/commands/pharn-loop.md:1017-1031`); `/pharn-test` treats `ac-test-passes-before-build` as a stop with "no
  escape hatch" (`.claude/commands/pharn-test.md:284-286`) [S]. D2's named stop is a new stuck-point row, and the red
  run's reason enum (`OWN_REASONS`, `pharn/floor/red-run-core.mjs:55-60`) gains the D6 reasons.
- **C7 — CORE-508 plans an optional field inside v1.** It says phase 5 adds an allowed-paths list "as an optional field,
  so `fix-task.v1.json` stays valid" [L]. Under D0 a v1 reader closed at every level refuses that document. The field
  must be `fix-task.v2` (the reader may accept v1 and v2), or be reserved in v1 from its first version.
- **C8 — P2's violation clause and the reason check.** P2 forbids untrusted free text "used as the sole input to a
  guaranteed gate" (`pharn/CONSTITUTION.md:63-64`) [S]. The reason check reads reporter text, which is untrusted. It is
  consistent with P2 only because it can **add** a stop and never grants anything, and its pass is never called a
  guarantee of cause. That is the class the red run is already in: test ids and statuses are "untrusted DATA from the
  project's reporter" (`pharn/floor/red-run-core.mjs:42-43`) [S].

## 4. Residuals (named, not zeroed)

- **R1 — the reason check catches accidents, not an adversary (D6).** A test can print the class and a frame in the
  file itself. Bounded by the regression test being one the model writes and the floor pins; not closed.
- **R2 — self-approval (D5).** The fix SPEC is model-approved; `pharn/LIMITS.md §1d` already states that "Approved" is
  forgeable at the write surface. The floor-rendered criterion 1 narrows what it can change; the draft PR is the person.
- **R3 — task strings are attacker-influenced text of a limited alphabet.** CORE-508 says so itself [L]. A path or a
  function name that passes the grammar still reaches the model as data inside the fenced block (P2's fence, enforced
  by the model that may be compromised: `pharn/LIMITS.md §1b`).
- **R4 — the run builds on its checkout, not on the production commit.** The task's production commit is recorded data;
  the loop does not check it out. A moved line still matches (C3 matches the file); a renamed or deleted file cannot be
  reproduced and the run stops blocked.
- **R5 — the incident trailer is a claim.** Anyone who can push can write one, and a squash merge keeps it only if the
  squash message does (CORE-468) [L]. It only links; it loosens nothing.
- **R6 — the witness and the lock are run-writable state.** Like `isolation.json`, a task witness under
  `pharn/.run/pharn-loop/<name>/` is denied to the write tools since 7.3.0 and reachable through `Bash`; agreement
  between files, never provenance (`pharn/LIMITS.md §6` and `§9`).

## 5. Follow-ups: how CORE-534 to CORE-537 must change

The orchestrator updates Linear from this list; nothing here edits an issue.

- **CORE-534 (loop-fix-entry)** — implements D0–D6 and applies the fix-run text of `PROTECTED-FOLLOWUPS.md`. Changes to
  its scope:
  1. Name the mode: `/pharn-loop --fix <task-file>` runs the `--quick` spine (D1), green on `STOP_GREEN_QUICK`.
  2. Ship `fix-task.v1.json` closed at every level with the grammar of D3, plus: no backtick, no line break in any string;
     a mismatch with pharn-app is a schema version bump (D0, C7).
  3. The floor renders criterion 1 (fixed form, task values by reference only) and the one fenced task block; the model
     adds at most two criteria (D1, D3).
  4. The floor derives the slug from the checked id (C5).
  5. Record the task's sha256 in an entry witness under `pharn/.run/pharn-loop/<name>/`; the closeout re-checks the task,
     compares the witness and the SPEC's `incident:`, and adds `Pharn-Incident: <id>` in the same last paragraph as
     `Co-Authored-By` (D4, C4). The pin covers the `incident:` line (a `spec-template.md` contract change). A mismatch is
     a new closed `not committed:` reason.
  6. The D6 reason check over the regression test's `messages`, literal matching, in `ac-tests-lock/7`; a format without
     per-test messages (`pharn-json`) blocks by name (C3).
  7. Named stops (a new stuck-point row and red-run reasons) for: no red reproduction, passes before the build, failed
     for another reason, no per-test messages (D2, C6).
  8. A `--fix` run renders `RUN-REPORT.md`, which names the incident (C1).
  9. Add acceptance criteria: a task string with a backtick or line break is refused by name; a red run whose failure
     text lacks the class or the file stops blocked; the commit's last paragraph parses
     (`git interpret-trailers --parse`) to exactly the two trailers.
  10. Read `.dev/guides/versioning.md` for the lock, SPEC-pin and command changes; apply the trusted-doc patch only after
      its verify has passed (L68, L88).
- **CORE-535 (loop-publish)** — applies the publish text of `PROTECTED-FOLLOWUPS.md`. Changes:
  1. The PR body comes from the `RUN-REPORT.md` a `--fix` run renders (C1); a quick run without `--fix` has none, so the
     step must refuse it or say what it uses instead.
  2. The draft PR title is fixed text plus the checked incident id, never a task string.
  3. Its docs must not say the isolation check refuses the job token in Actions (C2): the step's own token is what pushes,
     and the model's job holds none by the workflow's construction.
- **CORE-536 (headless-fix-e2e)** — measures D1's unknown. Changes:
  1. Its "Why" cites `check-run-isolation-core.mjs:68` as the refusal of an exported `GITHUB_TOKEN`; since 7.3.0 that
     is not refused in Actions (C2). The AC "the model's step had no `GITHUB_TOKEN` or `GH_TOKEN`; the record shows the
     check" must be a workflow-level check (the step's environment and the checkout's git config), not the isolation
     line.
  2. The fixture project's results format must carry per-test messages (vitest or Jest JSON), or the run blocks by
     design (C3).
  3. Record how often the model found an input that reaches the frame, and each blocked reason, as D1's measurement.
- **CORE-537 (fix-workflow)** — ships the workflow. Changes:
  1. The model's job checks out with `persist-credentials: false` and receives no `GITHUB_TOKEN` or `GH_TOKEN`; a test
     parses that (C2).
  2. The ref it builds on is a choice the workflow states (default branch, per its scope), recorded beside the task's
     production commit (R4).
  3. The incident id input is checked against D0's grammar before any use, as already scoped.
- **Outside pharn-oss, for the orchestrator to pass on:** pharn-app CORE-508 should make the phase-5 field a v2 or
  reserve it in v1 (C7); pharn-ci CORE-468, if it chooses another trailer or grammar, triggers a rename follow-up here
  (D0).

## What this record may claim (P0)

It records decisions and where the code at `455f9d9b` supports or contradicts them. Every check marked [D] is unbuilt
until CORE-534 or CORE-535 merges with its tests; none of them is a floor guarantee today. Line numbers are of
`455f9d9b` and go stale with later commits.
