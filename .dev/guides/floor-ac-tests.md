# Floor CLI reference — acceptance-criteria tests

Moved out of the always-loaded root `CLAUDE.md` at `6ff4dd1` (SKILLS_VERSION 6.46.0) by `claude-md-bootstrap`. The text began as the moved text, plus
the `##` headings added for navigation and the leading indentation Prettier normalizes; later increments edit it. The root `CLAUDE.md`
still holds the rules every session needs; this file adds detail and does not override them.

**Read when:** before planning a change to, running, or citing one of the CLIs below.

Read only the section for the CLI you are touching. Positional words inside an entry (`above`, `below`, `further up`)
come from the single code block this text was moved from, so the entry they name may now sit in another
`.dev/guides/floor-*.md` file: search for it by file name.

## `check-ac-tests.mjs` / `ac-tests-lock.mjs` / `check-red-run.mjs` — AC tests and the red run

```bash
# AC TESTS BEFORE THE BUILD (added 6.17.0) — /pharn-test writes each Acceptance Criterion's test BEFORE /pharn-build,
# from the Approved SPEC, the PLAN and pharn/features/<name>/AC-TESTS.md, which /pharn-plan writes (Step 4c, templated
# SPEC only): frontmatter spec_id + spec_content_hash, `## Files` = exactly the test files (it is /pharn-test's
# --from-plan scope), `## Mapping` = one `- AC-<n> | <level> | `<file>` | <public target>` line per AC. check-ac-tests.mjs
# REDs on a closed kind set (missing/duplicate/unknown AC, level-mismatch, unlisted/unmapped file, in-plan-files — the
# build's scope would cover it —, claimed-elsewhere, bad-path, no-files, malformed-line, pin via the SHELLED
# check-plan-spec-agree.mjs, since 6.18.0 spec-kind, since 6.21.0 test-infra-in-plan — a ROOT runner config the lock's
# test-infra pin covers named in PLAN.md `## Files`, matched through ac-test-infra-core.mjs's own isRunnerConfigName, and
# since 6.31.0 also a root package-manager config (.npmrc/.yarnrc/.yarnrc.yml) or a file a level gate's script NAMES
# (ac-test-infra-core scriptNamedFiles over the tree — the review's H2 wB: a PLAN-scoped build wrote the pharn-json
# reporter) —, and since 6.31.0 ac-artifact-in-plan — THIS feature's AC-TESTS.md or AC-TESTS.lock.json in PLAN.md (the
# review's H2: a build scoped to the lock re-pinned its own change with every check green; LOCK_NAME is a literal,
# parity-tested against ac-tests-lock.mjs, never imported); package.json / pharn.config.json there print an ADVISORY
# `NOTE —` line and never change the exit code — every part of package.json the pin READS is still compared at verify
# and cannot be re-pinned through the build's scope, a composition a ★ HOOK test executes; the parts it does not read
# stay changeable, as the NOT-caught list states); exit 0/1/2. ac-tests-lock.mjs --write/--check pins the tests
# in AC-TESTS.lock.json (schema ac-tests-lock/7 since 7.29.0 — /6, /5, /4, /3, /2 and /1 still read; closed keys per mode; test_infra
# is the test-infrastructure pin, see THE AC GATE below); --check names a PATH, never content. Since 6.49.3 every file a
# mapping cell names must be in the lock's files (byte-equal, unlisted-file's comparison): --write refuses such a cell,
# and --check REDs a lock that holds one (lock-red at check-test-stage, ac-tests-modified at the AC gate; audit P3-K). The mapping grammar lives in ac-tests-core.mjs. AC-TESTS.md and the lock are PIPELINE_ARTIFACTS (regress-exempt); for reconcile
# AC-TESTS.md is exempt like PLAN.md (a re-plan rewrites it) but the LOCK is `pre_anchor_artifacts` (NOT exempt).
# Paths are compared as the setter SCOPES them (clean + isConcrete, case-folded). `--spec <SPEC.md>` decides
# templated (0) / legacy (3) / bootstrap (4, 6.18.0) before any mapping exists; in full mode a legacy or test-infra
# SPEC with a mapping is RED. A `spec_kind: quick` SPEC (6.25.0, /pharn-ship --quick) is TEMPLATED (0) and reaches
# full mode exactly like `feature` — both are TEST_FIRST_KINDS members (spec-template-core.mjs), so the full-mode
# gate REDs `spec-kind` on membership in that set, never a literal `=== "feature"` test.
# /pharn-regress's --declared is PLAN `## Files` u AC-TESTS.md `## Files`. BOUNDS: the build exclusion holds for the
# PLAN.md checked (a later PLAN edit reopens it until /pharn-build re-checks it first thing — since 6.19.0, via check-test-stage); /pharn-test runs before the
# reconcile anchor, so its own Bash writes are not reconciled; the tests' quality and "read only SPEC/PLAN" are
# advisory. Since 6.19.0 /pharn-ship and /pharn-loop run it (below). Contract: pharn/pharn-contracts/ac-tests.md.
#
# THE RED RUN (added 6.18.0) — /pharn-test RUNS the AC tests before the build and requires each to FAIL, so a test
# that cannot fail, is never collected or is skipped cannot pass unnoticed. check-red-run.mjs --preflight: every AC's
# level has a DISCOVERED gate (gate-run-core LEVEL_GATES: unit/integration → test, e2e → E2E_SET) with per-test
# results configured for EVERY such gate (6.36.0: a gate the project's gates.exclude lists is not discovered), else
# `ac-level-unavailable: AC-<n> (<level>)` and a closed last line `blocked: no-test-runner — …; suggested: <remedy>` —
# the `/pharn-ship "…(spec_kind: test-infra)"` command, or for an exclusion-caused AC the ids to remove from
# gates.exclude (since 6.36.0 check-ac-tests.mjs REDs that mapping row earlier, `level-excluded`) (/pharn-test --unattended prints it;
# interactive asks; never a nested run). run-gates --stage ac-test selects the gates BY ID from the levels and hands
# each its mapped files after `--` (--gates/--extra/--skip-style/--scope-json/--spec-from/--side/--base refused; no
# reconcile, no build). check-red-run.mjs --verdict (red-run-core.mjs): per AC, over the record of every gate its level
# maps to, entries whose `file` EQUALS the mapped file (not case-folded) and whose LEAF title starts `AC-<n>:` —
# ≥1 (else ac-test-not-collected), none passed (ac-test-passes-before-build — NO escape hatch), none skipped
# (ac-test-skipped); item 01's record refusals are REDs by name, and (6.31.0) so is a per-test anomaly in a file mapped
# to that AC — one in any other file is `unmapped_anomalies`, printed as `NOTE —` lines, never the exit (the review's M6:
# a parametrized duplicate elsewhere had refused every AC). BOUND to the run: validateStamp as ac-test for the
# feature, each run's files == the mapping's, LIVE fingerprint == stamp.fingerprint.final (the lock and the tests are
# in it). The convention it rests on: unit/integration AC tests import their target INSIDE the test body —
# a top-level import of a not-yet-built module is a file load failure, i.e. not collected (measured on real vitest
# 5.0.1: pharn/floor/test-fixtures/test-results/vitest-red.json, and Jest 30.5.2: jest-red.json). The in-body FORM must
# be one the runner's module mode can run, or it fails before AND after the build and the red run cannot tell (6.22.0,
# measured): `await import()` under vitest, Jest ESM mode, babel-jest+preset-env and next/jest; `require()` under plain
# CommonJS Jest, where `await import()` stays red forever (jest-after.json). ac-tests-lock.mjs --record-red-run re-derives the
# verdict and writes `red_run` {stamp_sha256, files_sha256, gates, acs}; `--check --require-red-run` is the question
# "did a red run happen" (plain --check GREEN never means that) — a bootstrap lock FAILS it unless the caller also passes
# --allow-bootstrap (only /pharn-test's Step B and check-test-stage.mjs's bootstrap branch do), and a bootstrap lock is written/checked only over an Approved,
# un-drifted SPEC (check-spec-approved.mjs, shelled). BOOTSTRAP: SPEC frontmatter `spec_kind: test-infra`
# (spec-template rule 8; the PIN covers a spec_kind line — check-spec pinHash — so flipping it after approval is
# drift) → no mapping, no tests, no run; --write-bootstrap records mode bootstrap + the SPEC's levels — WEAKER, and
# the lock says so. BOUNDS: "failed" is the record's status (a test failing on its own typo reads the same —
# advisory); agreement, not provenance (a self-consistent forged results file + stamp over the live tree passes);
# stamp/results digests are recorded, not re-checkable after the next init wipes <out>.
# THE FIX REASON (7.29.0, CORE-534a): for a SPEC carrying `incident:` (spec-template-core.mjs specIncident — the reading
# the pin hashes), AC-1 must also fail for the reported reason: the run's witnessed fix task must check and name the id
# (fix-task-unavailable), AC-1's matched failed entries must carry per-test messages (fix-messages-unavailable for
# pharn-json), and ONE message must name the task's error class as a whole token and `<frame-1 path>:<digit>` after a
# boundary (fix-reason-unmatched) — indexOf over grammar-checked strings, read through per-test-results-core.mjs
# gateResults (the stamp-bound parse testRecord uses). On GREEN the lock records red_run.fix {ac, incident, task_sha256,
# messages_sha256} (/7; absent for every other SPEC); --check REDs an incident SPEC without it or naming another id, and
# a fix on a SPEC without the line, so check-test-stage (lock-red) and the AC gate (ac-never-red) hold it. BOUND: R1 —
# the test can print the class and a frame itself; reporter text can only add a RED (CORE-533 C8). Since 7.35.0
# `/pharn-loop --fix` writes an incident SPEC; its red run failing this check stops `blocked: no-red-reproduction`.
node pharn/floor/check-ac-tests.mjs <AC-TESTS.md> <SPEC.md> <PLAN.md> [--features-dir <dir>]
node pharn/floor/check-ac-tests.mjs --spec <SPEC.md>
node pharn/floor/ac-tests-lock.mjs (--write | --write-bootstrap) <name> [--base <features-dir>]
node pharn/floor/ac-tests-lock.mjs --record-red-run <name> --out <dir> [--base <features-dir>]
node pharn/floor/ac-tests-lock.mjs --check <name> [--require-red-run [--allow-bootstrap]] [--base <features-dir>]
node pharn/floor/check-red-run.mjs --preflight --ac-tests <AC-TESTS.md> --discover <package.json> --root <dir>
node pharn/floor/check-red-run.mjs --verdict --ac-tests <AC-TESTS.md> --out <dir> --root <dir>
```

## `check-ac-style.mjs` — the AC tests must not break a style gate

```bash
# THE STYLE CHECK (added 7.2.0, ac-tests-style-gate, issue #409) — /pharn-test Step 2c (`--before`, before Step 3 writes
# any test) and Step 3b (`--after`, before Step 4 pins them). The trigger: a test-first /pharn-loop run pinned five AC
# test files that failed the project's `prettier --check .`; the build may not touch pinned tests, so its full gate and
# verify stayed red. The gate set is STYLE_SET (lint, format:check, lint:md) ∩ package.json scripts − gates.exclude, each
# run as `npm run <id>` through run-gates.mjs spawnGate, one after another, `--timeout-ms` per gate (REQUIRED, no
# default; /pharn-test pins 170000 so three gates fit the 600000 ms Bash maximum). Records + logs under
# pharn/.run/pharn-test/style/ (`--before` recreates it; containment-walked). VERDICT (ac-style-core.mjs styleVerdict),
# per gate: after measured 0 → nothing; after not measured (timed out, 126/127 — gate-run-core unmeasuredRuns' rule) →
# NOTE; measured non-zero after and 0 before → RED `ac-tests-unformatted` (flipped); red/unmeasured before and no mapped
# test file existed at --before → NOTE (not attributed); red/unmeasured before and a mapped test file already existed →
# RED (tests-existed — fail-closed, the re-run-after-refusal case). An empty set is GREEN on its own line. A different
# gate set between the runs or a record of another feature is UNUSABLE. Exit 0 recorded/GREEN · 1 RED · 2 UNUSABLE (a
# crash exits 2 too). /pharn-test: exit 1 → fix only its own test files once with Write/Edit (never a --write/--fix form
# through Bash), --after again, still 1 → refusal `ac-tests-unformatted`; exit 2 → `style-check-unusable`. Neither
# needs a /pharn-loop mapping: the refusal leaves check-test-stage non-zero, which the loop reads as S9. BOUNDS (the
# module header owns them): advisory that the command runs it (check-test-stage does not re-check); a NOTE gate's
# failure by the new tests is still pinned; the hook confines only the write tools between the runs; a style script
# that writes runs twice before the reconcile anchor; the logs are never parsed; agreement, not provenance (L43).
node pharn/floor/check-ac-style.mjs --before <name> --timeout-ms <N>
node pharn/floor/check-ac-style.mjs --after <name> --timeout-ms <N>
```

## `check-ac-types.mjs` — the AC tests must not carry their own type errors

```bash
# THE TYPECHECK CHECK (added 7.25.0, CORE-347) — /pharn-test Step 3c, after Step 3b and before Step 4 pins the tests. The
# trigger: a CORE-311 test-first run pinned an AC test vitest ran without type-checking; after the build regress and
# verify reported `typecheck` red on TS2741 in that pinned file, which the build may not edit (L83: surface the refusal
# at the earliest stage that pins the input). ONE run, no before/after: attribution is by LOCATION. The gate set is
# TYPE_SET (typecheck, type-check) ∩ package.json scripts − gates.exclude, each `npm run <id>` through spawnGate,
# `--timeout-ms` per gate REQUIRED (/pharn-test pins 170000: two gates fit 600000). Logs under
# pharn/.run/pharn-test/types/ (recreated each run; containment-walked). For a gate measured non-zero both logs are
# read (unreadable → exit 2) and parsed by ONE anchored rule per tsc form — plain `path(l,c): error TSn:` and pretty
# `path:l:c - error TSn:` (ANSI stripped; measured on tsc 6.0.3, pharn/floor/test-fixtures/typecheck/). VERDICT
# (ac-types-core.mjs typesVerdict): a diagnostic whose path resolves (case-folded, toward refusing) to a mapped test
# file and whose code is outside the closed MISSING_TARGET_CODES list → RED `ac-tests-typecheck`; a listed code there →
# NOTE (expected before the build); any other file → one "not attributed" NOTE; a red gate with no tsc-format line →
# NOTE; not measured → NOTE (the error may still reach the post-build gates); no gate → explicit GREEN line. Exit 0
# GREEN · 1 RED · 2 UNUSABLE (a crash exits 2). /pharn-test: exit 1 → fix only its own test files once with
# Write/Edit, then Step 3b's --after and this line again, still 1 → refusal `ac-tests-typecheck`; exit 2 →
# `typecheck-check-unusable`; no /pharn-loop mapping (no lock → check-test-stage non-zero → S9). BOUNDS (the module
# header owns them): the list is membership, not cause, wrong BOTH ways — a legitimate test passing a value only the
# built target accepts (TS2322/TS2345) IS refused, and a test-own TS2339 passes; only tsc's two forms at line start are
# read (a runner prefix or another checker → NOTE, i.e. no change); advisory that the command runs it
# (check-test-stage does not re-check); a tsconfig that excludes the tests sees nothing; agreement, not provenance.
node pharn/floor/check-ac-types.mjs <name> --timeout-ms <N>
```

## `check-test-stage.mjs` — the test-stage gate

```bash
# THE TEST-STAGE GATE (added 6.19.0) — did the test stage complete for this feature's CURRENT SPEC and PLAN? ONE checker,
# read by /pharn-build (Step 0, BEFORE its scope set and anchor, so a refusal leaves neither), /pharn-ship and
# /pharn-loop (after /pharn-test, between grill and build), and check-loop-fresh.mjs check I (after every build and at
# the commit gate). It SHELLS the checkers above and owns only the branch: `--spec` 0 → the full mapping check + a
# test-first lock with `--check --require-red-run` AND (6.20.0) the test-infra pin → READY test-first; 4 → a bootstrap lock with
# `--allow-bootstrap` → READY bootstrap; 3 → no AC-TESTS.md and no lock → NOT-APPLICABLE legacy-spec. Else
# `RED <reason>` ∈ {spec-unusable, no-mapping, mapping-red, no-lock, lock-red, lock-unusable, lock-mode-mismatch,
# legacy-with-mapping, mode-not-allowed}; `--require-test-first` (passed by /pharn-loop and check-loop-fresh) turns any
# other pass into mode-not-allowed — the loop's policy in the checker; lock-mode-mismatch exists because a test-first lock's own --check never reads SPEC.md. Children
# run in the caller's cwd (test paths resolve there). BOUNDS: NOT-APPLICABLE is decided by spec_template, which the pin
# does not cover — /pharn-loop (which never writes a legacy SPEC) refuses it as S9; tree identity, not recency; a
# pinned test rewritten by a mutating gate after the red run is a STOP in the loop, never a re-run (/pharn-test cannot
# re-run after the build). /pharn-loop's S12 `blocked: no-test-runner` is decided by its own pinned
# check-red-run --preflight exit, never by relayed text, and its Step 6c commit stages the lock and every pinned test
# (exit 4, `not committed: stage failed`, if one is not a regular, non-ignored file). Exit: 0 READY/NOT-APPLICABLE ·
# 1 RED · 2 unusable — including (6.20.6) a child that CRASHED: exit 1 without its closing `RED — ` stdout line, which
# before read as that child's RED (S13 in the loop); and (6.21.1) a child reporting that a checker IT shells crashed —
# exit 2 with `UNUSABLE child-crashed — …` first (check-plan-spec-agree under check-ac-tests, check-spec-approved under
# ac-tests-lock; one rule, pharn/floor/shelled-verdict-core.mjs). A crash one level further down is still read by its
# parent as its own RED (bound in the contract). (7.37.0, CORE-539) After either READY reading the gate shells
# `spec-contract.mjs --check-scope <name>` and maps it in fromScopeCheck (exported, tested in-process): 0 or 3 (no
# contract, or no scope) → the READY stands; 1 with a RED line → contract-scope-changed (the PLAN's lists differ from,
# or no longer derive, the pinned scope); 2 → contract-unusable; 1 without a RED line or any other code → unusable.
# Cost: one more node spawn per gate, plus the setter once or twice when the contract carries a scope (a few hundred
# ms per loop iteration through check-loop-fresh check I). Deleting the contract or its scope reads as pre-7.37.0.
# Contract: pharn/pharn-contracts/ac-tests.md, "The test-stage gate".
node pharn/floor/check-test-stage.mjs <name> [--base <features-dir>] [--require-test-first]
```

## `check-verify.mjs --ac-gate` — the AC gate

```bash
# THE AC GATE (added 6.20.0) — was every Acceptance Criterion DELIVERED on the head verify run? pharn/floor/ac-gate-core.mjs,
# folded into /pharn-verify's FLOOR verdict by check-verify.mjs --stamp … --ac-gate (stage-verify.mjs's verdict call; the flag
# requires --stamp, the root is the invoking directory, the per-test files sit beside the stamp). An AC is delivered =
# a locked, once-red test titled AC-<n>:, in a file mapped to AC-n, passed on the head run — matched FILE-SCOPED by
# red-run-core.mjs observeAc (the one copy), so another feature's AC-1: never counts; PHARN does not judge whether the
# test captures the AC's intent. The SPEC's ACs are the set (an unmapped AC is ac-never-red). Reasons, a closed
# partition: DELIVERY {ac-untested, ac-not-passed, ac-skipped} → failing_gates += ac-delivery (FAIL; /pharn-loop
# iterates); EVIDENCE {ac-tests-modified, ac-never-red, test-infra-changed, test-infra-unpinned} → += ac-evidence (FAIL;
# check-loop.mjs STOP_TERMINAL with terminal_cause ac-evidence → S13 blocked: ac-evidence-invalid); item 01's record
# reasons → INCONCLUSIVE over green gates (a red gate beats it; no reason_code). OVER AN INCOMPLETE BUILD (6.20.4):
# only a red real gate or an EVIDENCE reason beats INCOMPLETE — delivery and unmeasured readings yield to it (the
# ac_gate block stays in the report), because before 6.20.4 the AC gate came first and INCOMPLETE was unreachable
# under --ac-gate, which /pharn-verify always passes, so /pharn-ship Step 2b's rebuild could not fire. A level gate run
# through an explicit --gates is test-infra-changed (test-first) / ac-untested (bootstrap) BY DESIGN; its detail names
# the explicit source and /pharn-verify's reference section says not to pass --gates for such a feature. Both ids are
# RESERVED_IDS and never enter `gates`. Legacy SPEC → NOT-APPLICABLE, stated (with AC evidence beside it → ac-tests-modified); spec_kind:
# test-infra → BOOTSTRAP, weaker, labelled. THE TEST-INFRA PIN (lock schema ac-tests-lock/6 since 6.68.0, /5 since 6.36.0, /4 since 6.31.0,
# ac-test-infra-core.mjs, written by --write BEFORE the red run): the level gates' package.json script VALUES + pre/post
# scripts + testResults formats, root vitest/vite/playwright/jest config files in a CLOSED name set (matched FOLDED since
# 6.21.0 — on APFS a `Vitest.config.mjs` is the runner's config), and since 6.31.0 (the review's H2 + the GATE-1
# amendment) every script a pinned value CHAINS to (transitively, own-property only, REFUSED past MAX_CHAIN_HOPS = 8),
# every regular file a pinned value NAMES (script_files — a pharn-json reporter), package.json's `jest` key (a canonical
# JSON digest, null when absent) and the root .npmrc/.yarnrc/.yarnrc.yml (hash only) — all through ONE closed literal
# token pass (scriptTokens/scriptPathCandidates/chainedIds; never a shell parse; outputs after `>`, -o or an
# --out… flag skipped); the gate also requires each level gate to have run as the pinned `npm run <id>`. NOT caught,
# stated ONCE in ac-test-infra-core.mjs's header (restated in the contract), FIRST the in-process bound: code the build
# writes runs INSIDE the test process and can switch off the assertions or the reporter there (`assert.equal = () =>
# {}` → verify PASS, measured) — so a green pin NEVER means the build could not forge the AC gate; then imports of a
# pinned file, env-driven config and user/global npmrc, other package.json keys (mocha, ava, dependencies), chains the
# rule does not read (npm-run-all, --prefix, bun), tsconfig, and more. STATED COSTS: a source file a test-reachable
# script names literally (a bundler entry) is pinned too, and a committed .npmrc digest lets a low-entropy credential
# in it be guessed offline. /2 and /1 locks are still read (mode, never schema, decides bootstrap) and read
# test-infra-unpinned at verify, and (6.31.0) a /3 lock is judged by what it pinned, while what only /4 pins in the live
# tree reads `unpinned` (--check RED, AC gate test-infra-unpinned) — the remedy sets the build aside and re-runs
# /pharn-test (its red run cannot pass over a built tree). A /4 lock is lock-unusable to a pre-6.31.0 floor, never
# GREEN (rolling back means re-running /pharn-test there). 6.36.0 (/5): the pin adds `exclude`, the project's whole
# declared `pharn.config.json` `gates.exclude` list (GATE EXCLUSION, further up); a /4 lock reads `unpinned` only when a
# non-empty declaration exists, and every --write now writes /5, so a pre-6.36.0 floor reads it lock-unusable. 6.68.0
# (/6, audit SEC-4): the pin adds `other_gates` — {id, script, pre, post} for EVERY other ALLOWLIST gate package.json has
# (lint, typecheck, build, format:check, lint:md, an unmapped e2e gate), so gates ∪ other_gates == every gate discovery
# finds, an excluded one included (closure-tested; a superset of what verify runs) — and `other_chained`, the scripts those chain to by the same token pass; a rewritten, removed or
# ADDED one is test-infra-changed (fail-closed). Only the COMMAND is pinned for those gates: the files their scripts
# name and their own configs (eslint, tsconfig, prettier) are not, and scriptNamedFiles stays level-gate-only. A /5, /4
# or /3 lock reads every other gate the tree has as `unpinned` (so almost every in-flight old lock: verify FAIL
# test-infra-unpinned until /pharn-test is re-run); a pre-6.68.0 floor reads a /6 lock lock-unusable. DETECTION, never
# prevention: the changed command has already run at the build gate, regress head and verify. IN THE LOOP: check-loop-fresh E re-derives WITH --ac-gate and compares ac_gate (when the tree moved,
# 6.20.6: it re-derives WITHOUT the flag and compares what the stamp alone decides — gates, the non-AC failing ids and
# the verdict rule — so only the AC part defers to F; the AC ids come from gate-run-core AC_RESERVED_IDS, not from
# ac-gate-core, so the checker's own load graph does not grow); J re-hashes per-test results files;
# check I's test-stage RED (exit 1, a RED token) is its own code, ac-evidence-invalid → S13 (the other front checks,
# and a test-stage exit 2 or crash, keep front-stage-red).
# BOUNDS: "passed" is the reporter's word; agreement, never provenance (L43); since 6.31.0 a flaky test or expected
# failure the report MARKS, or a duplicate id, makes UNMEASURED only an AC whose mapped file holds it (the anomaly's own
# reason, INCONCLUSIVE) and is otherwise reported in ac_gate.unmapped_anomalies, read by no verdict — before, one
# ANYWHERE voided the record; an unmarked one reads as its raw status (test-results-record.md); the file an anomaly
# names is the reporter's word. check-verify.mjs still spawns nothing. Contract: pharn/pharn-contracts/
# ac-tests.md "The AC gate" + verify-report.md "The additive ac_gate block".
node pharn/floor/check-verify.mjs --stamp <stamp.json> --feature <name> --ac-gate
```

## `spec-contract.mjs` — the spec contract a CI reader compares against

```bash
# THE SPEC CONTRACT (7.36.0, CORE-538) — pharn/features/<name>/spec-contract.json, the small tool-neutral file a CI
# reader (pharn-ci, CORE-473) compares a pull request against. /pharn-spec Step 5 item 4 runs --start after the pin:
# the APPROVED part (schema, spec {id, content_hash, path}, approval {by: model | unstated}, criteria [{id}]), derived
# from the pinned SPEC alone, replacing any earlier contract. /pharn-test Step 6b runs --complete after the red run is
# recorded: it re-derives the approved part and REFUSES (approved-part-changed, nothing written) when the file's part
# differs, then adds tests [{criterion, test}] from red_run.acs and pinned [{path, sha256}] = the lock's files, read
# from a lock checkLock finds clean with requireRedRun (a bootstrap lock: see THE SCOPE below); no contract on
# disk (a SPEC pinned before 7.36.0) → the approved part is written too, with a NOTE. --check re-derives both and
# compares (RED kinds in the module header); no contract → exit 3. Canonical bytes: sorted keys, JSON.stringify(v,
# null, 2), one trailing LF. The schema's tool-neutral half is spec-contract.v1.schema.json (draft-07);
# .dev/floor/spec-contract-schema.test.mjs validates written contracts with ajv (skips only when ajv cannot be
# resolved — the stdlib-only floor workflow) and binds the schema's keys, enum and patterns to the floor validator.
# CLASSIFIED like the lock: PIPELINE_ARTIFACTS (regress-exempt), reconcile `pre_anchor_artifacts` (NOT exempt), the
# fingerprint INCLUDES it, loop-closeout STAGE_ARTIFACTS stages it, and check-ac-tests.mjs ownArtifacts REDs a PLAN
# naming it (ac-artifact-in-plan; CONTRACT_NAME is a literal, parity-tested). The lock itself does not change (D7).
# THE SCOPE (7.37.0, CORE-539): --complete also writes scope {allowed, forbidden} in pharn-ci glob syntax — allowed =
# the PLAN's and AC-TESTS.md's `## Files` (each first put through the setter's own --check, shelled from the root) plus
# <features-dir>/<name>/**; forbidden = the PLAN's `### Explicitly not touched` items, read by pathsFromPlanFiles over a
# synthetic copy whose line numbers are the PLAN's. A bootstrap lock now writes the approved part + scope, exit 0 (was
# exit 3, nothing written). --scope (read-only, /pharn-plan Step 4b) and --check-scope (read-only, shelled by
# check-test-stage.mjs) are new. RED kinds: plan-scope-refused, exclusions-unusable, scope-unexpressible,
# scope-symlink, scope-changed. The glob rule (globError / GLOB_RE, bound to the schema's `glob`) models pharn-ci
# e1c0cf4d; the drift check and the SC03 fixture are pharn-ci CORE-476's.
# BOUNDS: agreement, not provenance (LIMITS §9) — the SPEC, lock, PLAN and contract are all writable; approval.by never
# names a person; a Bash write reaches it (LIMITS §6). Contract: pharn/pharn-contracts/spec-contract.md.
node pharn/floor/spec-contract.mjs (--start | --complete | --check | --scope | --check-scope) <name> [--base <features-dir>]
```
