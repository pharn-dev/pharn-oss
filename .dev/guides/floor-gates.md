# Floor CLI reference — the gate runner and the regress/verify/build stage scripts

Moved out of the always-loaded root `CLAUDE.md` at `6ff4dd1` (SKILLS_VERSION 6.46.0) by `claude-md-bootstrap`. The text began as the moved text, plus
the `##` headings added for navigation and the leading indentation Prettier normalizes; later increments edit it. The root `CLAUDE.md`
still holds the rules every session needs; this file adds detail and does not override them.

**Read when:** before planning a change to, running, or citing one of the CLIs below.

Read only the section for the CLI you are touching. Positional words inside an entry (`above`, `below`, `further up`)
come from the single code block this text was moved from, so the entry they name may now sit in another
`.dev/guides/floor-*.md` file: search for it by file name.

## `run-gates.mjs` / `worktree-fingerprint.mjs` — the gate runner

```bash
# PRODUCE the verify/regress floor input map with TESTED CODE instead of model-typed prose (added 6.8.0).
# THE RECORDED FAILURE (P7, not a hypothetical): both stages compute a FLOOR verdict from a
# `{gate-id: exit-int}` map, and the MODEL typed it — verify's Step 3c captured five exit codes in Bash
# (`=$?`) and wrote the JSON by hand; regress's 4b said "record `0`" for an empty test set and "assemble
# each side into a flat map". So the KEYS (which gates are in the set) and the VALUES were both
# model-authored, and each checker judged whatever map it was handed. CHANGELOG 6.3.0 records a dogfooded
# /pharn-loop run that "skipped /pharn-grill, /pharn-regress and /pharn-verify entirely, hand-executed the
# equivalent work by judgment" and still wrote a floor-grade-looking decision; #222's fix re-derives a
# decision from the reports it cites and BY ITS OWN STATEMENT cannot see a report never honestly produced.
# L5 names the class, L30 why the ASKED-FOR gate is the skipped one, L20/L46 make the recurrence the
# trigger. THREE FILES, three reasons to change (P3): gate-run-core.mjs is PURE (grammar, coverage, the
# closed reason_code set, stamp validation — no child_process, so both checkers' "no child process"
# headers stay true); worktree-fingerprint.mjs is git+hashing; run-gates.mjs is execution.
# FLOOR, given the stamp: the map's values ARE the exit codes the runner recorded from the listed argv (for a REUSED
# verify entry, 6.34.0, the exit recorded for the SOURCE execution its `reused` block names — see HEAD→VERIFY REUSE);
# the keys COVER the resolved source set (+ `reconcile` for verify); NO tree edit happened between
# consecutive gates (fp_after[k-1] == fp_before[k]); and `reconcile` ran LAST so it judges any write an
# earlier gate made. NOT COVERED BY THE STAMP ALONE, each stated: FRESHNESS (`fingerprint.final` is WRITTEN
# here; since 6.10.0 check-loop-fresh.mjs, below, is the consumer that compares it to the live tree);
# whether the stage ran AT ALL and whether the report on disk is the checker's output (both NARROWED by
# check-loop-fresh.mjs, never proven); WHO wrote an explicit --gates (only `source` is recorded); and FORGERY — it certifies
# INTERNAL CONSISTENCY, never provenance, a self-consistent FABRICATED stamp passes and a test BUILDS one
# to prove it (L43, in check-cost-ledger.mjs's words).
# BUILD-COMPLETENESS IS NOT A GATE, and that separation is load-bearing: the runner CAPTURES
# check-build-complete.mjs's exit (so it is not model-typed) into `aux.completeness`, a SIBLING of runs[],
# and check-verify.mjs reads it onto its EXISTING --complete path. Folding it into the gates map would make
# an incomplete build a RED GATE, so the verdict would be FAIL (exit 1) and INCOMPLETE (exit 3) UNREACHABLE
# — silently disabling /pharn-ship Step 2b's single bounded rebuild (reachable only from INCOMPLETE) and
# collapsing check-loop.mjs's `v in {FAIL, INCOMPLETE}` distinction. Surfaced as GRILL finding R1 BEFORE the
# build, not at review. `reconcile` is the opposite case and IS a gate, exactly as it is today.
# THE FINGERPRINT'S TWO EXCLUSIONS answer a DIFFERENT question from reconcile-ignore.json's (L39): reconcile
# asks "may this change after the build anchor?", this asks "does a change here alter what the gates
# judged?". They diverge on SPEC/PLAN/GRILL/BUILD.md, which reconcile exempts and this INCLUDES (and, since
# 6.17.0, AC-TESTS.md / AC-TESTS.lock.json, which this INCLUDES and reconcile does NOT exempt either — they are
# `pre_anchor_artifacts`, written before the build's anchor). A partition test pins EXCLUDED u INCLUDED ==
# reconcile-ignore.json pipeline_artifacts.names u pre_anchor_artifacts.names, so a new pipeline artifact
# fails CI until someone classifies it for both consumers — and its bound is L43's: it certifies the three
# stores AGREE, never that the set is correct. `pharn/.run/` is excluded EXPLICITLY and that is load-bearing in
# THIS increment, not only the next: enumerate() derives exclusion from git-ignore, so in an install that
# does NOT ignore `pharn/.run/` the runner's own logs would move the fingerprint between EVERY pair of gates and
# refuse every run. MEASURED, never inherited (L24): 1925 paths, ~463 ms cold / ~75-85 ms warm on this repo.
# BOUNDS: POSIX only; gates assumed order-independent; a `setsid` descendant escapes the group kill; a
# harness SIGTERM/SIGINT/SIGHUP before --timeout-ms is FORWARDED to the gate's group and the runner dies by it,
# recording nothing (6.50.1); a harness SIGKILL orphans the group until the next `run --next` recovers the stale
# lock, which first stops the group <out>/lock.child names (audit P3-P) — and since 7.15.1 a stage script's fresh
# start stops it too, through the exported `reapLeftoverGate`, before deleting its gate directory (the record `init`'s
# own reap would otherwise never see) — so the Bash-tool timeout must still
# EXCEED it; test-level gates (CI_GATE_IDS) get CI=1 unless CI is already defined, so vitest/Jest refuse a new
# snapshot (audit P2-F); validateStamp and finalize also refuse fingerprint.init != runs[0].fp_before as
# tree-changed-between-gates (audit P3-J); --timeout-ms is REQUIRED (floor code carries no harness-specific default, so there is no default for a
# test to leave unexercised — L41); `--gates` splits on commas, so a command containing one needs a wrapper;
# gate stdout/stderr are UNTRUSTED free text, written by fd and reduced to a sha256, and NO verdict reads
# their content; logs are bounded per stage by init's recreate of <out> and are otherwise unbounded across
# /pharn-loop iterations. The runner writes ONLY inside the state root (containment-checked, no symlink
# component), so it needs NO reconcile-ignore.json exemption. EVERY path operand (--out, --spec-from,
# --discover, --scope-json, --ac-tests) resolves against the INVOKING directory, whose `pharn/.run/` is that state root;
# --cwd moves only where gates RUN and which tree is fingerprinted (6.9.3 — before it, init resolved --out
# and --spec-from against --cwd while `run --next` did not, so /pharn-regress's base side, the one --cwd
# caller, failed at init with spec-mismatch; its pinned lines are now EXECUTED by stage-regress.test.mjs, since
# 6.23.0 moved them from pharn-regress.md's own prose into pharn/floor/stage-regress.mjs; /pharn-verify's runner lines
# moved the same way in 6.26.0, into pharn/floor/stage-verify.mjs, whose ★ WIRING test executes pharn-verify.md's
# pinned line). Contract:
# pharn/pharn-contracts/gate-run-record.md. Ships: bumps SKILLS_VERSION.
# GATE DURATION (7.12.0, gate-durations): every run the runner SPAWNED records `duration_ms` — one performance.now()
# interval from just before the spawn to the settle; `run --next` prints it (null when nothing was spawned). A no-files or
# reused run carries none and validateStamp refuses one that does. The kill timer re-arms until --timeout-ms has passed on
# that clock, so a timed-out run lasts at least the timeout (tested behaviour, not floor). OBSERVATIONAL: outside the
# execution identity and the BASE requirement; gate-durations.test.mjs pins that no verdict, reuse or route reads it.
# Exit: init 0 ok | 2 runner error (closed reason_code) | 3 EMPTY SOURCE SET (nothing written; routes to the
# existing no-gates HALT, and to /pharn-loop's unattended S4 `blocked: no-gates`) ·
# run 0 an entry ran (a FAILING GATE IS DATA, not a runner error) | 2 runner error | 3 nothing left.
node pharn/floor/run-gates.mjs init --stage verify|regress|entry [--side base|head] --feature <name> --out <dir> [--cwd <dir>] [--discover <package.json>] [--gates "<cmd>[::<id>],…"] [--extra <json>] [--scope-json <f>] [--skip-style] [--spec-from <dir>] [--reuse-stamp <f> --reuse-sha256 <hex>] [--base-tests <json-array-file>] [--test-whole-suite]   # --base-tests: entry only (6.49.0); --test-whole-suite: regress/head only (7.18.0)
node pharn/floor/run-gates.mjs init --stage ac-test --feature <name> --out <dir> --discover <package.json> --ac-tests <AC-TESTS.md> [--cwd <dir>]   # 6.18.0, /pharn-test's red run
node pharn/floor/run-gates.mjs init --stage build --feature <name> --out <dir> (--discover <package.json> | --gates "<c>[::<id>],…") [--targets <json-file>] [--cwd <dir>]   # 6.39.0, build-gate.mjs
node pharn/floor/run-gates.mjs run --next --out <dir> --timeout-ms <N>
node pharn/floor/worktree-fingerprint.mjs [--base <dir>] [--feature <name>]
```

## Gate exclusion (`gates.exclude`)

```bash
# GATE EXCLUSION (added 6.36.0, gate-exclusion-config) — a project may declare in pharn.config.json
# `{"gates": {"exclude": [<ALLOWLIST ids>]}}` (pharn/floor/gate-exclusion-core.mjs, closed both ways; a bad one is
# `bad-gate-exclusion`, and an unparseable pharn.config.json now refuses discovery). `init --discover <m>` (no --gates)
# reads it beside <m> and resolveSet drops those ids from DISCOVERY at verify, at regress (after the e2e rule) and at the
# ac-test red run; an explicit --gates is never filtered. The stamp carries an optional `excluded` {declared_in, ids}
# only when discovery removed one (validateStamp shape-checks it), gateRunBlock copies it into both reports, and
# VERIFY.md / REGRESSION.md show a line under the verdict (6.65.0: so does /pharn-loop's RUN-REPORT.md, and the loop
# closeout names them in its document and commit message — gate-run-core.mjs excludedFacts, the one reader). /pharn-test pins the whole list (lock /5, below), and the red
# run's preflight REDs an AC whose level gates are all excluded. THE RECORDED FAILURE (P7): a user's e2e gate could not
# run on their machine and --gates makes the AC gate read test-infra-changed — two of three real loops stopped on it.
# BOUND: FLOOR when init resolves the set, never re-derived later (only the red run's bindStamp re-resolves); legacy and
# bootstrap SPECs pin nothing; /pharn-test runs before the reconcile anchor. Contract: gate-run-record.md.
# THE PER-GATE TIMEOUT (7.16.0, gate-timeout-above-bash-cap — CORE-87): `gates.timeoutMs` sits beside `exclude`
# (GATES_KEYS), read by the same block reader (so every reader refuses a malformed value as `bad-gate-exclusion`); its
# value rule — an integer 100..1800000 that may only LENGTHEN the pinned --timeout-ms — is pharn/floor/gate-timeout-core.mjs.
# Applied by entry-gates.mjs --start (a value below the pinned one is `unusable bad-gate-timeout`) and stage-direct.mjs
# (`timeout-unusable`; `timeout-changed` against this run's entry record), and since 7.22.1 (CORE-298) by build-gate.mjs
# (both modes; budget raised by the difference) and stage-regress.mjs / stage-verify.mjs on a fresh invocation (budget
# NOT raised, as under stage-direct; `unusable bad-gate-timeout`) — all through gate-timeout-core.mjs resolveRunTimeout.
# /pharn-test's red run keeps 540000. An unknown `gates` key now names the update remedy. TRIGGER (P7): .dev/measurements/loop-baseline-2026-11-11.md §7/§12.
# Contract: gate-run-record.md, "A longer per-gate timeout".
```

## Per-test results (`PHARN_TEST_RESULTS`)

```bash
# PER-TEST RESULTS (added 6.15.0) — the runner hands EVERY gate one env var, PHARN_TEST_RESULTS, valued with
# that gate's OWN absolute path under <out> (gate-run-core's resultsFileName, one copy); a project's reporter
# config writes a machine-readable report there. The runner unlinks the path before the gate (a stale-lock
# re-run is not covered by init's wipe) and records runs[].results_sha256 — sha256 of a REGULAR file, else
# null — read through O_NOFOLLOW|O_NONBLOCK + fstat in chunks, so a symlink/FIFO/device is never followed or
# blocked on. The field is OPTIONAL: SCHEMA is unchanged and a pre-6.15 stamp still validates; a malformed
# value is stamp-malformed. `testRecord({stamp, outDir, gateId, root})` in pharn/floor/per-test-results-core.mjs
# (NO CLI, no defaults — L41) derives {id, file, title, status ∈ passed|failed|skipped} from that file, opted
# in by pharn.config.json `testResults: {"test" | "test:e2e" | "e2e": "jest-json" | "pharn-json" | "playwright-json" |
# "vitest-json"}` (jest-json and pharn-json since 6.22.0: Jest's built-in `--json` report, checked on Jest 29.7.0 and
# 30.5.2, and PHARN's own neutral schema `pharn-test-results/1`, closed in both directions, for any other runner; JUnit
# and CTRF were measured and not chosen, in per-test-results-formats.mjs's header; a Jest report still PARSES under
# vitest-json, which skips Jest's retry/failing markers — follow-up vitest-json-refuses-jest-shape) (the e2e
# gates, E2E_SET, since 6.16.0: discovered from a test:e2e/e2e script, run after build at /pharn-verify — resolveSet
# drops them from a DISCOVERED regress source (an explicit --gates string is not filtered), so an e2e-only manifest
# is empty-source-set there); the adapters live in
# per-test-results-formats.mjs (a reporter's format is its own axis, P3). Closed reasons (RECORD_REASONS), fail-closed
# PER RECORD for its integrity (a refusal voids it); since 6.31.0 PER TEST for its anomalies (ANOMALY_REASONS): one
# flaky test or expected failure the report MARKS (Playwright flaky/test.fail(), Jest's invocations > 1 and Jest 30's
# failing: true) is an `unknown-status` entry in the record's `anomalies[]`, and every id two tests share is ONE
# `duplicate-test-id` entry — never a test, never counted, the record still ok; the CONSUMER decides (below). Before
# 6.31.0 one such test ANYWHERE voided the record. An UNMARKED one reads as its raw status — vitest test.fails and pass on
# retry, Jest 29's test.failing, each measured and pinned. FLOOR: derived from the exact bytes the runner hashed
# (a later write is results-hash-mismatch — L58). NOT provenance (L43): "passed" means the reporter said so,
# and the test script, reporter config and pharn.config.json are all agent-editable; results-exit-contradiction
# (a failed test or suite error under exit 0) narrows a forgery, never closes it. No stage read the record in
# 6.15.0 (verify/regress verdicts are unchanged for every stamp the runner writes, but a malformed results_sha256
# is stamp-malformed and a results path the runner cannot clear is refused); since 6.18.0 /pharn-test's red run
# reads it, and since 6.20.0 /pharn-verify's AC gate does (check-verify.mjs --ac-gate — with that flag the verify
# verdict DEPENDS on the record; both below). Contract: pharn/pharn-contracts/test-results-record.md.
```

## `check-verify.mjs --stamp` / `check-regress.mjs verdict` — the stamp surface

```bash
# The two verdict cores gain an OPT-IN stamp surface; FLAG-LESS BEHAVIOR IS BYTE-IDENTICAL (regression-
# guarded by every pre-existing fixture, asserted as EQUIVALENCE over the whole fixture set, not one case).
# It is a PROVENANCE change, not a semantics change — neither decision table moved. `--stamp` is mutually
# exclusive with the positional map and requires --feature; an explicit --complete may accompany it and must
# then AGREE with aux.completeness. On regress, --base must be a RESOLVED 40-hex SHA, never a symbolic ref
# (a ref is re-resolvable, a stamp is not), and two checks exist only on that path: the base stamp's recorded
# `head` == --base, and the two sides' SPECS agree. Both reports gain an ADDITIVE, ADVISORY `gate_run` block
# and a `reason_code` on fail-closed exits — verified safe by READING all seven consumers, none of which
# validates a closed top-level key set.
# ONE ROW EXISTS ONLY ON THE STAMP PATH (6.59.0, unmeasured-gates-inconclusive — the 2026-10-12 review's LOOP-1): a run
# the runner did not measure — `timed_out: true` whatever its exit (measured: 124, a runner's own 1, and 0 from a gate
# trapping SIGTERM, which read PASS before), or exit 126/127 (could not start) — makes check-verify INCONCLUSIVE
# `gate-not-measured`, FIRST in the precedence (before a red gate, an AC id and INCOMPLETE), with `unmeasured_gates:
# [{id, cause}]` and `failing_gates: []`; gate-run-core.mjs `unmeasuredRuns` is the one owner. A signal exit (>= 128) the
# runner did not cause stays a measured FAIL. check-regress gains the HEAD twin of the base rule (`head-timed-out`,
# `head_timed_out`; 126/127 at regress are compared as before — a stated bound). The three codes are in gate-run-core.mjs
# UNMEASURED_CODES, which check-loop-fresh B passes through to check-loop.mjs (STOP_TERMINAL / unmeasured). The
# positional map is unchanged (it carries no `timed_out`), so /pharn-dev-regress (positional) is byte-identical. Since
# 7.3.0 (dev-verdict-discipline) /pharn-dev-verify reads a run-gates.mjs stamp through `--stamp`, so the dev verify
# verdict gains this row, INCOMPLETE and the stamp refusals; .dev/floor/check-ship.mjs (`--loop`) still reads only
# PASS/FAIL/INCONCLUSIVE, so an INCOMPLETE dev verify stops a `--loop` run INCONCLUSIVE (fail-closed).
# THE FLUSH RULE (6.20.4): check-verify, check-regress, check-loop and check-red-run END by setting
# process.exitCode (the first three unwind with a module-private sentinel only their top-level catch swallows) —
# never by an immediate exit, which dropped queued stdout: on darwin a piped verdict was cut at 64 KiB, and
# check-loop-fresh.mjs check E JSON.parses check-verify's through spawnSync. A crash still exits non-zero.
# Since 6.67.1 (audit TST-5) run-gates (sentinel; a crash still exits 2), count-verifiers and the five scan-plan-*
# scanners (`process.exitCode = main()`) are in the set too — each is JSON-parsed by a floor caller. run-gates' emit
# still releases the lock on every emission; a crash still leaves it for the stale-lock recovery and its orphan reap.
# Since 6.71.1 the three that 6.67.1 named as outside it — count-grillers (griller-extract), count-lenses
# (render-review-assignments, check-review-assignments) and check-model-config (stage-agent-core parses `resolve`) —
# end `process.exitCode = main()` and are in the set too. The test file's header keeps the list of parsed CLIs outside
# the set OPEN and names the sweep it rests on.
# pharn/floor/cli-stdout-flush.test.mjs pins the set statically (the platform-independent guard) and round-trips
# >64 KiB through a pipe (which discriminates only where piped stdout is asynchronous — not on CI's Linux).
node pharn/floor/check-verify.mjs --stamp <stamp.json> --feature <name>
node pharn/floor/check-regress.mjs verdict --base-stamp <p> --head-stamp <p> --base <40-hex> [--inside <list>]
```

### `check-regress.mjs verdict --per-test` — one gate compared test by test (6.72.0)

```bash
# POSITIONAL PATH ONLY: the stamp path refuses the flags (usage-error) and, since 7.17.0, reads its stamps' own records
# instead (the next block). /pharn-dev-regress passes them for its outside `tests` gate:
# Step 2 runs `node --test` through .dev/floor/node-test-results-reporter.mjs on each side (an ABSOLUTE path into the
# working tree — the base checkout has no reporter of its own), Step 3 adds the three flags. The files are
# pharn-test-results/1 documents, read by per-test-results-core.mjs's readResultsFile + buildRecord and
# per-test-results-formats.mjs's parseResults (one grammar). For that gate, red on BOTH sides is a REGRESSION when a test failed at head whose base status is not
# `failed` (passed / skipped / absent), or head has more suite errors; otherwise `pre_existing`. Every other row is
# unchanged; the report adds `per_test` (regression-report.md). Fail-closed, exit 2: usage-error,
# per-test-record-refused (unreadable, malformed, over a cap, failures under exit 0, an anomaly),
# per-test-unaccounted-red (a red gate whose record shows no failure — L34). Why: a load-red base masked 11 real head
# failures behind one `tests` exit code (.dev/features/frontmatter-parser-parity/REGRESSION.md). The trade is stated:
# under load a test red at head only now reads as a regression (a false RED instead of a false GREEN).
node pharn/floor/check-regress.mjs verdict <base.json> <head.json> --base <ref> --inside <list> \
  --per-test tests --base-tests <base-tests.json> --head-tests <head-tests.json>
```

### The stamp path's per-test comparison of `test` (7.17.0, regress-per-test-product)

```bash
# /pharn-regress (product, stamp path): when pharn.config.json declares testResults.test AND `test` is red at BOTH sides
# (the only row a per-test view can change), check-regress reads each side's results file beside its stamp — bound by
# results_sha256 through per-test-results-core.mjs gateResults — maps a BASE checkout's absolute paths back with
# base-worktree.mjs baseCheckoutRelative, and applies the 6.72.0 rule over a DOMAIN: the files the HEAD stamp's `test` run
# was given (outside_tests), so inside tests are ignored by FILE MEMBERSHIP. Report: `per_test` (+ `ignored`). Refusals,
# inconclusive exit 2: per-test-record-refused (config unreadable; a record absent, null, changed, timed out, malformed,
# over a cap, an anomaly in a compared file), per-test-unaccounted-red (whole-record L34). Both are UNMEASURED_CODES now
# (check-loop-fresh B passes, check-loop STOP_TERMINAL / unmeasured). After the timed-out rules (their bytes kept). No new
# checker input, so check-loop-fresh E reproduces it; J binds the results files. The entry-derived BASE stamp carries the
# entry base:test results file on its `test` slot (entry-base-evidence-core.mjs resultsPlan; validateStamp admits a digest
# there only). Not declared → byte-identical. Trade (PR #381's): under load a head-only red reads as a regression.
# CORE-89 (one HEAD `test` run for regress and verify) must supply its own domain (the inside complement): files: [].
# 7.18.0 (head-test-single-run, CORE-89) — THE WHOLE-SUITE MODE: with testResults.test declared (and no --no-tests),
# stage-regress passes run-gates `--test-whole-suite`, so the HEAD `test` run is `files: []` + `compare_files` (the outside
# tests; gate-run-core.mjs wholeSuiteTestRun, the one owner; validateStamp admits the field on a regress/head `test` run
# only) and baseSpecFrom hands the BASE side those files to run (BASE bytes unchanged). check-regress reads the mode from
# the HEAD stamp: whenever HEAD `test` is red, over compare_files, HEAD L34 over the WHOLE record; a red with no compared
# failure and no suite error is NOT a regression (BASE not read, per_test.base null) — inside failures are verify's; else
# the BASE record is read (no-files BASE = empty record). Declaration gone at verdict time → per-test-record-refused.
# Block: head_run "whole-suite". Trade: an inside-file suite error reads as a regression.
node pharn/floor/check-regress.mjs verdict --base-stamp <p> --head-stamp <p> --base <40-hex>
```

## `stage-regress.mjs` — the /pharn-regress stage script

```bash
# THE /pharn-regress STAGE SCRIPT (added 6.23.0, stage-regress-script) — every deterministic step of the regress
# stage in ONE tested script, so `.claude/commands/pharn-regress.md` becomes a THIN CALLER: it pins one line and
# branches on the script's EXIT CODE. THE RECORDED TRIGGER (P7): a user's own /pharn-ship cost.json ledgers showed
# pharn's own stages at ~48% of relative cost on large features and ~81% on three small fixes, with /pharn-regress
# alone ~63% of the small fixes — today's command prescribed one Bash call per gate per side plus ~20 setup calls,
# each a full model turn re-reading a 36 KB prompt.
# THE PROTOCOL is `pharn/pharn-contracts/stage-exit.md` + `pharn/floor/stage-exit-core.mjs`: ONE `pharn-stage-exit/1`
# JSON object per exit — `{schema, status, stage, feature}` plus a status-specific closed key set (`done` adds
# verdict/report/render; `refused` adds reason_code/render; `question` adds reason_code/question/options/resume;
# `continue` adds phase/resume; `unusable` adds reason_code/detail) — CLOSED in both directions
# (`validateStageExit`). EXIT CODES: 0 done · 2 unusable · 3 refused · 4 question · 5 continue · anything else (1
# included) = CRASHED, deliberately never chosen by an emission (mirrors 6.21.1's "a crash is not read as a
# verdict"). A `question`'s text and every option's `label` are FIXED, registry-held strings per
# `(stage, reason_code)` — nothing untrusted is ever interpolated. `mayStartSlowStep` (the shared budget decision:
# a slow step starts on the invocation's first attempt, or while elapsed+timeout <= budget) lives here too, so every
# stage script reuses it without importing a sibling stage's core. The registry is keyed by stage; each stage script
# adds its own entry.
# THE SCRIPT, `pharn/floor/stage-regress.mjs` (execution) + `pharn/floor/stage-regress-core.mjs` (pure rules):
# 13 named phases in order (`fresh` -> `chain` -> `base` -> `partition` -> `head-init` -> `drain-head` ->
# `worktree` -> `install` -> `base-init` -> `drain-base` -> `verdict` -> `cleanup` -> `render`). "fresh" removes
# THIS feature's earlier regression-report.json/REGRESSION.md BEFORE any step that can fail, so a stop before the
# verdict leaves no earlier verdict on disk; an argv refusal (before that point) removes nothing, and since 6.26.0 a
# removal that FAILS for any reason but ENOENT is a crash (stage-runtime.mjs's removeIfPresent). The four CLOSED
# rules moved out of command prose: TEST_FILE_RULE (vitest/Jest/`node --test` conventions), STYLE_CONFIG_RULE (the
# config-touch skip for style/format gates), INSTALL_RULE (exactly one lockfile family at the BASE commit resolves
# the install command — npm MEASURED, pnpm/yarn/bun UNMEASURED, labelled as such), BASE_RULE (`--base` / a dirty
# tree / origin/main's merge-base / ask). `REGRESS_PATHS` is the ONE owner of the stage's `pharn/.run/pharn-regress/`
# scratch layout; `loop-fresh-core.mjs`'s `DEFAULT_STAMPS.regressHead`/`regressBase` derive from it.
# THE BUDGET (`--budget-ms`) solves the 600 s Bash-tool cap: a slow step (the base-commit install, or one gate)
# starts only if it is the FIRST slow step of THIS invocation, or `elapsed + timeoutMs <= budgetMs`; otherwise the
# script persists `pharn/.run/pharn-regress/stage.json` (schema `pharn-stage-regress-progress/4` since regress-base-integrity — `/2` (6.33.0) added the BASE-reuse decision, `/3` (6.49.0) the entry decision and `installOverride`, `/4` `baseSource`, `baseWorktree` and `installNeeded`) and exits 5
# `continue`. `--resume` accepts ONLY `--budget-ms` and reads everything else from that record, so the resume line
# carries no state (L44). With no `--budget-ms` (a code caller, never a Bash-tool caller), nothing is budgeted.
# `pharn/floor/render-regression.mjs` (pure, no CLI) renders `REGRESSION.md` from the verdict JSON, the scope
# partition and the stage's progress; a CHECKER'S MESSAGE (a chain-red/scope-escaped detail, a cleanup error, an
# inconclusive reason) is quoted as FENCED DATA; a GATE ID is quoted INLINE, via `dataText` alone — never fenced,
# and NARROWED here (M1, GATE 2 review — a prior version of this line overclaimed "as fenced DATA" for both): it
# is always preceded by fixed prose on the same line so it can never sit at column 0 and be read as a heading, but
# an inline link or raw HTML in an attacker-nameable id (a `structural:<path>` id, say) is NOT fenced away, only
# kept off a line of its own. (`pharn/floor/quote-core.mjs`'s `dataText`/`quoteData`, moved byte-for-byte out of
# `render-run-report.mjs` so a second renderer does not drag in the cost-ledger load graph.) Every path the SCRIPT
# itself supplies is repo-relative, so `/pharn-loop`'s later commit of the file can never carry an absolute path
# THAT SCRIPT SUPPLIED (M2, GATE 2: narrowed — a human's own `--install`/`--gates` text renders verbatim, and a
# `--gates` id defaults to its own command string, so the render is not proof that NO absolute path can appear at
# all, only that the script never introduces one).
# THE WEAKER CLAIM, stated plainly: before 6.23.0, fix #7's hook PREVENTED a Write-tool write outside the two
# declared regress artifacts. Now the script writes them through `fs`, reached via Bash and outside that hook
# (L19, declared) — a write anywhere else is DETECTED, never PREVENTED, by `/pharn-verify`'s `reconcile` gate.
# Offsetting it, STRONGER since 6.23.0: the command's writes-scope is set to the strictest one the setter can
# express, `pharn/.run/pharn-regress/stage.json` (which resolves to `pharn/.run/**` alone, since `writes: []` is refused
# by the setter), so no Write-tool write may land outside `pharn/.run/**` at all while the script runs — a real,
# probed guarantee (`.dev/floor/command-hygiene.test.mjs`'s STAGE_SCRIPT_WIRING).
# BASE-EVIDENCE INTEGRITY (regress-base-integrity, the 2026-10-07 audit's P1-B/P2-C/P2-D/P2-E). (1) The report records
# `base_source` (stage-regress-core.mjs BASE_SOURCES: explicit | dirty-head | merge-base); /pharn-ship now captures
# `git rev-parse --verify HEAD` right after its GATE-1 backstop and passes `--base`, as /pharn-loop does from S3. (2) The
# partition refuses `no-change-under-test` when nothing but this feature's artifacts or a trusted doc changed since the
# base (check-regress.mjs changedUnderTest) — a committed build under either implicit rule. (3) check-regress.mjs verdict
# reads a timed-out BASE run (gate-run-core.mjs timedOutRunIds, also the reuse rule's) as `inconclusive`/`base-timed-out`
# when its head is red, and lists `base_timed_out`; stamp-only, so check-loop-fresh E agrees (6.59.0: the HEAD twin,
# `head-timed-out` over a base that is not a measured red, and check-loop-fresh B passes both codes through to
# check-loop.mjs instead of stopping S11). (4) The BASE checkout is a
# temp-root mkdtemp directory OUTSIDE the project (pharn/floor/base-worktree.mjs: name bound to the project's realpath,
# prefix clear that unlinks links and skips foreign entries, resume validation, path redaction in REGRESSION.md;
# `base-worktree-unplaceable` when TMPDIR points into the project) — so base gates no longer resolve HEAD's
# node_modules/.bin; and because a skipped-over-something or failed install then leaves the base without dependencies,
# a `no-regressions` with a gate red on both sides over such a base is refused `base-install-unreliable`
# (unreliableInstallMasking + baseInstallNeeded). That closes the former `regress-failed-install-false-green`
# residual for an install that exits non-zero or times out; it stays open for an `--install` that exits 0 without
# preparing anything and for dependencies the base neither locks nor declares. (5) A total-glob `## Files` entry (only `*` and `/`, or `.`) is refused `plan-files-total-glob`
# (check-regress.mjs declaredClasses; quick scope: `total-glob-declared`), and hook-dropped globs are reported as
# `unenforced_globs`. Refusals, not verdicts, wherever a stamp alone cannot decide — so check E never re-derives one.
# NAMED RESIDUAL: a partially committed build with another uncommitted change still compares against a base holding
# the committed part — only `--base` closes it.
# THE DECLARED BASE INSTALL (6.66.0, regress-install-config, audit LOOP-11): `pharn.config.json` `regress.install`
# (pharn/floor/regress-install-config-core.mjs reads it; stage-regress-core.mjs DECLARED_INSTALL_VALUES owns the values:
# none | head-node-modules | npm | pnpm | yarn | bun) answers `install-unresolved` when no --install/--no-install was
# given — /pharn-loop could not, so a no-lockfile or mixed-lockfile project never finished a full loop. A family runs its
# frozen line only when its lockfile is at BASE; `head-node-modules` links the base checkout's node_modules to the
# project's (an APPROXIMATION: dependency-caused regressions read pre_existing; disclosed in the report's `base_install`
# block and REGRESSION.md; exempt from the unreliable-install mask; never reused). Anything that cannot answer is
# `unusable install-config-invalid`. Not pinned at /pharn-test (it decides regress's base, not verify's AC gate).
# THE PER-GATE TIMEOUT (7.22.1, CORE-298): a fresh invocation resolves `gates.timeoutMs` itself (gate-exclusion
# section above) into the progress record; the budget is not raised; below --timeout-ms is `unusable bad-gate-timeout`.
# THE CLONE FALLBACK (7.32.0, CORE-616, sandbox-regress-base): Claude Code's Bash sandbox refuses `<git-dir>/worktrees/`
# and no allowWrite lifts it (.dev/measurements/sandbox-probe-2026-11-29.md, G/G2), so `git worktree add` failed and the
# stage stopped `unusable git-failed`. On `add`'s non-zero exit (status, never git's text) the "worktree" phase clears,
# makes a fresh base dir and runs base-worktree.mjs `cloneBaseCheckout`: `git clone --shared --no-checkout` of
# `rev-parse --show-toplevel` (the same top-level tree `add` checks out, at the same place) + `checkout --detach <base>`;
# nothing is written under the project's `.git`. The progress record's optional `baseCheckout` (stage-regress-core.mjs
# BASE_CHECKOUTS; absent = `worktree`, so a pre-7.32.0 `/4` record still resumes) routes "cleanup" to `removeBaseCheckout`
# (an `isOurBaseDir` path only; a link is unlinked, never followed). The report gains `base_checkout: "clone"` after
# `base_install`, REGRESSION.md one fixed line; a successful `add` changes no output byte. A failed clone = `git-failed`
# naming both failures, redacted. Bounds (local config/attributes/hooks not carried, submodules, LFS, shallow sources,
# `.gitmodules` under the sandbox) in base-worktree.mjs and regression-report.md. Tests simulate the refusal with an
# unwritable `.git/worktrees` holding an entry (an EMPTY one is removed by the stage's own `worktree prune`); the real
# sandbox is not re-measured — ADVISORY.
# Ships: bumps SKILLS_VERSION. Exit: 0 done · 2 unusable · 3 refused · 4 question · 5 continue · anything else
# (1 included) = crashed.
node pharn/floor/stage-regress.mjs --feature <name> --timeout-ms <N> [--budget-ms <B>] [--base <ref>] [--gates "<cmd>[::<id>],…"] [--install "<cmd>" | --no-install] [--tests "<pathspec>,…" | --no-tests]
node pharn/floor/stage-regress.mjs --resume [--budget-ms <B>]
```

## Base-evidence reuse (regress)

```bash
# BASE-EVIDENCE REUSE (6.33.0, regress-base-reuse) — inside ONE /pharn-loop or /pharn-ship run, a later regress reuses the
# BASE side an earlier one produced (no base worktree, no install, no base gate) when tested code proves it was produced
# for exactly the current BASE requirement; the HEAD side always runs. pharn/floor/regress-base-reuse-core.mjs is the
# rule (the requirement: base SHA, the spec base-init copies — gate-run-core.mjs baseSpecFrom, one owner —, the install
# decision, the timeout, the stamp/fingerprint versions, and the content of every root-level HEAD path in `inside`,
# because the base worktree was nested in the HEAD tree until regress-base-integrity moved it to the temp root — kept,
# since binding more than is reachable can only cause a miss; no-install, failed-install and timed-out evidence is never
# reused); pharn/floor/regress-base-reuse.mjs is the storage. The evidence stays in pharn/.run/pharn-regress/base-gates/
# (the fresh start now keeps that one directory); the binding record is <git rev-parse --absolute-git-dir>/
# pharn-regress-base-reuse.json, out of the write tools' reach (the composed guards deny it: protect-trusted-paths in a main checkout, enforce-writes-scope in a linked worktree), bound to the run marker's bytes and
# mtime (the write guard's own 24 h rule; markers are hashed, never parsed). A persisted HIT is re-decided in full at
# "verdict"; a record is published only if the predicate accepts it, for the run and requirement the decision saw. check-regress.mjs and
# validateStamp are UNCHANGED. regression-report.json gains the additive, advisory `base_evidence` block
# {reused, miss, requirement_sha256, recorded}. FLOOR: the reuse decision (content hashes + closed enums). ADVISORY:
# that a reused result equals a fresh base run (determinism; ignored root content, env, machine). BOUNDS, named: a Bash
# writer can forge record + evidence together; the base side's in-progress scratch is write-tool reachable while a chain
# is paused at `continue` (follow-up regress-paused-chain-integrity); a stale marker (≤ 24 h) binds a later standalone
# regress. /pharn-dev-regress (prose) is unchanged. Contract: pharn/pharn-contracts/regression-report.md.
```

## Entry evidence as BASE (regress)

```bash
# ENTRY-DERIVED BASE EVIDENCE (6.49.0, entry-run-as-base-evidence) — when 6.33.0's retained BASE evidence is not reused, a
# /pharn-regress of an open /pharn-loop or /pharn-ship run takes its BASE from THAT run's validated entry execution when
# tested code shows it is exactly the BASE evidence needed; no base worktree, no install, no base gate. The rule (and every
# bound): pharn/floor/entry-base-evidence-core.mjs; storage + the materialization: entry-base-evidence.mjs; the closed misses:
# stage-regress-core.mjs ENTRY_BASE_MISSES (first failure decides, a MISS runs the BASE side exactly as before, never a
# question or a stop). Pieces:
#   • the entry `base:test` slot — entry-gates.mjs --start hands run-gates `--base-tests` = scope-inputs.mjs
#     defaultTestUniverse (regress's own default test rule, moved there, ONE owner) minus changedPaths(HEAD); reserved id,
#     right after the style gates, never an entry red; any problem with the list = no slot (never unusable);
#   • the OFFER — <git dir>/pharn-entry-base-offer.json, published by --wait only after its own checks pass on a green or
#     red verdict, bound to the run marker + the entry stamp's sha256; --start discards it; ★ HOOK-probed;
#   • the decision — after drain-head and after decideFromDisk; re-decided in full at "verdict" before anything is written;
#     needs the pre-run snapshot at this BASE listing only this run's feature dir, byte-equal shapes per mapped slot (`test`
#     with files → base:test), completed runs, style gates with the feature dir absent, no tree movement through the last
#     mapped run, entry timeout <= regress timeout, no explicit --install/--no-install;
#   • the DERIVED regress/base stamp — runs ran:false, reason "reused", reused {stage: "entry", side: null, seq,
#     stamp_sha256}; logs copied + verified; algo ENTRY_ALGO; gate-run-core.mjs REUSE_PAIRS is the closed matrix
#     (verify ← regress/head, regress/base ← entry).
# check-regress.mjs and check-loop-fresh.mjs unchanged. Report: base_evidence.source (fresh|reused|entry) + .entry; work
# record evidence "entry". NOT CLAIMED: equality with a nested-worktree BASE (different environments). ADVISORY,
# inherited and now pointing the other way: a non-style entry gate reading the front stages' feature-dir writes can hide
# a regression as pre_existing. Contracts: gate-run-record.md (matrix), regression-report.md (block), cost-ledger.md.
```

## Head→verify gate reuse

```bash
# HEAD→VERIFY GATE REUSE (6.34.0, verify-head-gate-reuse) — inside ONE /pharn-loop or /pharn-ship run, /pharn-verify records a
# gate's result from a COMPLETED execution of that run's /pharn-regress HEAD side instead of spawning the gate again, when
# tested code proves every input it binds is equal (agreement, never that the executions are the same):
# pharn/floor/gate-reuse-core.mjs (pure) is the rule — the EXECUTION
# IDENTITY (command, ordered files, cwd realpath, --timeout-ms, git HEAD, the PHARN_TEST_RESULTS variable's name, the
# tree fingerprint algo + fp_before; `run-gates.mjs` records it on every run as `runs[].identity_sha256`) and the
# eligibility (a completed process exit 0..125 — a completed RED is reused like a green —, not timed out, not mutated,
# no regular results file, never an id in gate-run-core.mjs NON_REUSABLE_IDS = every AC level gate, every STYLE_SET gate
# (a whole-tree style run reads the fingerprint-excluded REGRESSION.md/VERIFY.md, grill B1), reconcile and instruction-growth). The source is
# offered only through pharn/floor/head-reuse-offer.mjs's record in the GIT DIR (`pharn-regress-head-offer.json`; the
# module also holds the acceptance rule) — denied to the write tools in a main checkout and a linked worktree (★ HOOK),
# NOT for a separate git dir under a temp root in an installed project with no run open (GATE-2 review, the BASE record's
# bound too); a stamp planted under `pharn/.run/` by a --quick build is never offered (grill B2): stage-regress
# discards it at its fresh start and publishes it once the HEAD stamp is final, bound to the stamp's bytes and the open
# run marker; stage-verify passes `--reuse-stamp`/`--reuse-sha256` only when that offer names THIS run and these bytes.
# A HIT is recorded as `ran: false, reason: "reused"` + `reused: {stage, side, seq, stamp_sha256}` with the source's
# exit and log digests (its logs copied, verified, under verify's own names) — nothing spawned; every MISS runs the gate
# exactly as before, never an error. verify-report.json gains the additive, advisory `gate_reuse: {reused: [...]}` and
# VERIFY.md says "reused, not re-executed". UNCHANGED: resolveSet, the AC gate, completeness, check-verify.mjs,
# check-regress.mjs, check-loop-fresh.mjs (J/E pass over the copied logs), the drain/budget/resume. FLOOR: the decision
# (content hashes + equality) at the moment it is made. ADVISORY: that a reused result equals a fresh run (determinism;
# the inherited env, the git index and ignored files are unbound), and verify loses its second sample of a flaky gate.
# NAMED residuals: verify-reuse-rederive (nothing re-derives the decision later), verify-paused-chain-integrity (the
# in-progress `reuse` binding is write-tool reachable while a verify chain is paused), verify-reuse-inherited-env,
# verify-reuse-excluded-artifacts, a Bash writer can forge offer + stamp together (L19). pharn/LIMITS.md's "/pharn-verify re-runs
# the project's own gates" is human-only and now partly stale — flagged, not edited. Contracts: gate-run-record.md
# "Reused entries", verify-report.md "The additive gate_reuse block".
# `test` IS NEVER REUSED, AND NOT ONLY FOR THE AC GATE (6.72.2, audit LOOP-8 closed won't-fix): regress HEAD runs `test`
# over outside_tests only (test files unchanged since the base — never the feature's AC tests), so its files differ from
# verify's whole-suite run and the identity misses it; a copied results file would hold no AC test. Prerequisite for any
# reuse: regress running the whole suite (CORE-89); since 7.17.0 it judges outside tests per test (regress-per-test-product).
# Record: .dev/features/verify-test-reuse/PLAN.md.
# LOOP-8 REOPENED (7.18.0, head-test-single-run — CORE-89) on measured durations (`test` 286.3 s of 346.7 s on the
# measured project, .dev/measurements/gates-within-side-parallel-2026-11-16.md), a model orchestrator's decision under the
# maintainer's delegation: a WHOLE-SUITE regress HEAD `test` (above) is the one reusable `test` source. findReusable needs
# its results digest (miss `results-absent`); tryReuse copies the results file LAST into verify's resultsFileName, verified
# before/after (a failed copy is removed, miss log-unverified); the reused entry records the digest (validateStamp requires
# it on a reused `test` only). AC gate + check-loop-fresh J bind the copy; VERIFY.md states the lost second sample
# (pharn/LIMITS.md §9). Bound: nothing re-binds the copy to the source afterwards (verify-reuse-rederive). Record:
# .dev/features/head-test-single-run/.
# NOT A SOURCE: the build's full gate run (7.23.2, CORE-345, decided, not built). Same `npm run test` at the same HEAD
# and timeout as regress HEAD, but a different fp_before (CORE-310 run2: a234ec98… vs bc340bab…), so a different
# identity: the build writes BUILD.md (fingerprinted, INCLUDED_ARTIFACTS) after its full gate. Matching it needs a weaker
# identity; reasons and the reopen condition: gate-reuse-core.mjs header, gate-run-record.md CORE-89 section.
# Record: .dev/features/core-345-build-regress-reuse/PLAN.md.
```

## `stage-verify.mjs` — the /pharn-verify stage script

```bash
# THE /pharn-verify STAGE SCRIPT (added 6.26.0, stage-verify-script) — the same move for verify: every deterministic
# step of the stage in ONE tested script, so `.claude/commands/pharn-verify.md` is a THIN CALLER that pins one line
# and branches on the script's EXIT CODE (the shared stage-exit.md protocol; verify's own registry entry — question
# `no-gates`; refused `missing-artifact`/`chain-red`/`plan-files-unparseable`/`head-install-drift`; unusable `usage-error`/
# `no-feature`/`path-containment`/`git-failed`/`child-crashed`/`child-refused`/`no-progress`/`progress-malformed`/
# `bad-gate-timeout`). THE TRIGGER
# (P7) is Phase 1.1's: the command prescribed 14 + d + G + P tool calls over a 55,683-byte prompt. PHASES
# (stage-verify-core.mjs, the one owner): fresh -> chain -> pairs -> verifiers -> init -> drain -> verdict -> render.
# "fresh" removes THIS feature's earlier verify-report.json/VERIFY.md and clears `pharn/.run/pharn-verify/` (the progress
# record first) right after the slug and the lstat containment walk, BEFORE the rest of argv is validated; ONLY
# ENOENT counts as absence, so a removal that fails is a crash, never a verdict. The verdict is
# `check-verify.mjs --stamp … --ac-gate`, read only when its exit AGREES with its printed verdict (classifyVerdict —
# a crash exits 1, FAIL's own code). The report is the checker's object verbatim plus the runner's `completeness`
# capture (shape-checked: a crashed check-build-complete.mjs is `child-crashed` before any gate runs, never
# INCOMPLETE — a disclosed behaviour change) and a `verifiers` block (counted, none run). A refusal writes NO
# verify-report.json. EVAL_PAIR_RULE: one `structural:` gate per `<capDir>/evals/expected/<x>.json` whose colocated
# findings.json exists, for a capability directory the PLAN declares — committed, or untracked and NOT git-ignored
# (disclosed). BOUND (GATE 2 review F3): a git-ignored pair gets no gate, and neither does a declared path that differs
# from the tree only in letter case (the rule compares exactly, while on a case-insensitive volume the completeness
# check counts that path present) — both fail open, fewer gates. Every write
# into the feature directory walks containment first. THE SHARED MECHANICS live once in pharn/floor/stage-runtime.mjs
# (the argv rules, the containment walk, the stale-output removal, the atomic write, git helpers, the budget tracker,
# the drain) for both stage scripts; regress's CLI behaviour is unchanged except that a stale-report removal that
# FAILS (anything but ENOENT) is now a crash there too, never swallowed (GATE 2 F5; follow-up
# regress-stale-unlink-swallow closed). THE WEAKER CLAIM, stated: the two artifacts are `fs` writes through
# Bash (L19) AFTER this stage's own reconcile gate, so a stray write by the script is neither prevented nor
# detected; the command's writes-scope is `pharn/.run/pharn-verify/stage.json` (it resolves to `pharn/.run/**` alone). BOUNDS:
# a resume re-derives the verdict from the same stamp, but the AC gate reads live files, so a resume over a moved
# tree may differ — check-loop-fresh F catches that in the loop; /pharn-ship has no such check, and a resume over a
# moved tree still ends `done` (GATE 2 review F4). A SEPARATE residual: a stop before the slug and containment point,
# or a crash, can leave an EARLIER run's report on disk; /pharn-ship answers that one by reading `.verdict` only after a
# `done` exit in the same run. Contracts: pharn/pharn-contracts/stage-exit.md, verify-report.md.
# THE PER-GATE TIMEOUT (7.22.1, CORE-298): as stage-regress.mjs (`gates.timeoutMs` on a fresh invocation, budget not
# raised, `unusable bad-gate-timeout`).
# Ships: bumps SKILLS_VERSION. Exit: 0 done · 2 unusable · 3 refused · 4 question · 5 continue · anything else
# (1 included) = crashed.
node pharn/floor/stage-verify.mjs --feature <name> --timeout-ms <N> [--budget-ms <B>] [--gates "<cmd>[::<id>],…"]
node pharn/floor/stage-verify.mjs --resume [--budget-ms <B>]
```

## `install-drift.mjs` — the head install check

```bash
# THE HEAD INSTALL CHECK (6.40.0, regress-head-install-drift) — no CLI: pharn/floor/install-drift.mjs (reads the tree)
# + install-drift-core.mjs (the pure rule; its header IS the spec). First thing in stage-regress.mjs's head-init and
# stage-verify.mjs's init, before any gate, it compares npm's record of the installed tree (node_modules/.package-lock.json)
# with the lockfile (npm-shrinkwrap.json first, npm's own order). THE RECORDED FAILURE (P7): a user's 92-min /pharn-loop
# reported a false `typecheck` regression — HEAD gates over a stale node_modules, BASE over a fresh `npm ci`. A changed,
# missing or extraneous package (`drifted`) or a lockfile with packages and no node_modules (`not-installed`) is
# `refused head-install-drift` (remedy `npm ci`, the command INSTALL_RULE resolves — measured to clear all three kinds);
# in /pharn-loop an S9 stop by the existing status rule. GATE 1 + review R1 (orchestrator, delegated): an absent
# `optional` package (or `devOptional` with os/cpu/libc) is `missing_unchecked`, never drift; an absent dev/peer/
# devOptional package is drift only when npm's record holds a present entry of that class (an omit=dev install would
# otherwise be refused forever); pnpm/yarn/bun and every unreadable state are `not-checked` with a closed `why` and
# proceed as before. A workspace-filtered install (`npm ci -w`) refuses (remedy: a full install); no bypass. Every
# non-refusing state is the additive, advisory `head_install` block in both reports. LOCKFILE_FAMILIES
# (stage-regress-core.mjs) is the one owner of the lockfile names, BASE and HEAD alike. BOUND (L43): agreement of two npm
# records, never "node_modules is right" — a tree changed outside npm, or by `npm install --package-lock-only`
# (measured), reads clean; a false clean leaves the pre-6.40.0 behaviour and never causes a refusal. `readInstallCheck(root)` + `refuses` are
# exported for the follow-up `entry-preflight-install-drift`. Contracts: regression-report.md / verify-report.md "The
# additive `head_install` block", stage-exit.md.
```

```bash
# WHY RECONCILE FAILED (6.55.0, reconcile-reasons-in-reports) — no CLI: pharn/floor/reconcile-detail-core.mjs (pure;
# imports quote-core.mjs only). At "verdict", stage-verify.mjs finds the reconcile run in the stamp bytes the verdict
# read, reads `<seq>-reconcile.out` under pharn/.run/pharn-verify/gates/ (one O_NOFOLLOW fd, fstat regular file, <= 8 MiB) only when its
# sha256 equals the run's stdout_sha256, and `reconcileDetail` parses check-bash-reconcile.mjs's JSON document into
# verify-report.json's `reconcile_detail` (last merged key; null with no reconcile run). Closed states: parsed |
# log-missing | log-unreadable | log-digest-mismatch | not-checker-json — a non-parsed state renders ONE line plus the
# re-run command (the runner's own reconcile argv), never a row (L34). `reconcileDetailLines` is the ONE renderer for
# VERIFY.md's `## Reconcile` (shown on a non-zero exit, a merged path, or a failing reconcile with no block) and for
# RUN-REPORT.md on a reconcile stop (L35). Rows capped at 20 + "and N more"; file/denied_by/scope_set_by JSON-quoted in
# a fence; a reason and the checker verdict inline only after membership. The core owns ESCAPE_REASONS (the checker
# re-exports it). ADVISORY: no verdict reads the block, and reading this one gate log does not change the runner's
# "no verdict reads gate content" rule. The dev twin /pharn-dev-verify writes VERIFY.md by prose — not covered.
# Contract: verify-report.md "The additive `reconcile_detail` block".
```

## `build-gate.mjs` — /pharn-build's project gate

```bash
# /pharn-build's PROJECT GATE (6.39.0, build-gate-bounded) — Step 4 runs the project's gates ONLY through this helper.
# THE RECORDED FAILURE (P7): in a user's 92-minute /pharn-loop run the routed build agent chose its own set (a full
# `vitest run` twice, a `test:db` script /pharn-verify never runs twice, `typecheck | grep -v` hiding pre-existing errors,
# never `build`) — 7.8 min blocked on suites (.dev/measurements/loop-wall-clock-2026-10-05.md §4). Correction recorded in
# the PLAN: its gate output was ~18 KB of 484 KB of Bash results, so the context growth was NOT gate output.
# `targeted`: the `test` gate over this feature's declared test files (PLAN ∪ AC-TESTS `## Files`, through badPath +
# isTestFile + a regular-file lstat, e2e-mapped files left out); `full`: the set /pharn-verify discovers minus E2E_SET (the
# project's gate exclusion applies), whose exit is the build's gate. Both through run-gates.mjs's new `build` stage,
# stage-runtime.mjs's drain and budget (unchanged), logs under pharn/.run/pharn-build/<name>/<mode>/. The summary is bounded
# (per gate exit + runner-call wall time; failing tests' ids with a fenced excerpt of their first message — the adapters
# now carry `messages` on parsed entries, NO record does — or a fenced log tail; at most 16,384 bytes, enforced). The same
# line starts and continues a run (only while the tree fingerprint and --gates spec are unchanged). No gate to run (no
# package.json, none allowlisted) → exit 4; a HUMAN may then name the gates with --gates, as at /pharn-verify (appended
# verbatim, never model-typed, never filtered); /pharn-loop maps 4 to S4. FLOOR: the set (resolveSet), the exit
# codes (the stamp). ADVISORY: that the agent runs nothing else, that an excerpt holds the diagnostic, that a targeted
# GREEN predicts a full one. Follow-up `build-gate-execution-reuse`. Since 7.22.1 (CORE-298) the project's
# `gates.timeoutMs` replaces --timeout-ms in both modes and the budget rises by the difference (the line's 30 s slack
# kept); below --timeout-ms is UNUSABLE `bad-gate-timeout`. Exit: 0 GREEN · 3 RED · 4 NO-GATES · 5 CONTINUE ·
# 2 UNUSABLE · anything else (1 included) = crashed. Ships: bumps SKILLS_VERSION.
node pharn/floor/build-gate.mjs --feature <name> --mode targeted|full --timeout-ms <N> [--budget-ms <B>] [--gates "<cmd>[::<id>],…"]
```

## `apply-plan-deletions.mjs` / `check-build-complete.mjs` — plan-declared deletions

```bash
# PLAN-DECLARED DELETIONS (6.56.0, plan-declared-deletions). THE RECORDED FAILURE (P7): a /pharn-loop hygiene run in a
# user's project could not delete orphaned files — undeclared, a deletion escaped the scope checks; declared,
# check-build-complete.mjs required the path to EXIST, so verify read INCOMPLETE. THE MARKER (plan-files-core.mjs, the
# one owner): ``- `path` (delete)`` — exactly `(delete)` after the closing back-tick; `entries[]` gain `delete` and
# `deleteNearMiss` (a variant spelling, refused by both readers — L36); `value` is unchanged, so the setter (untouched,
# hook-protected) still scopes the bare path, which /pharn-loop's commit (loop-closeout.mjs buildStageList) needs to stage
# the tracked deletion. COMPLETENESS: marked paths must be ABSENT by lstat ENOENT (L54) → `deletions[]`, `undeleted[]`;
# complete iff missing[] and undeleted[] are empty; an only-deletions plan can be complete (the empty-domain refusal is
# over declared ∪ deletions, L34); near-miss / conflicting declaration / non-ENOENT lstat → inconclusive, every output in
# the shape stage-verify-core.mjs checkCompleteness accepts. THE DELETION: /pharn-build runs apply-plan-deletions.mjs once,
# unconditionally, last in Step 3 — the pinned line carries only <name> (no PLAN path reaches a shell; SHELL_VALUES).
# Validate-all-then-unlink; refusals are a closed set (REFUSALS): usage, no-plan, plan-files-unparseable,
# delete-near-miss, conflicting-declaration, delete-not-concrete, bad-path (ac-tests-core badPath + `pharn/.run/`,
# `pharn/features/` and a `.git` segment in any letter case + a backslash), control-path (reconcile-ignore.json's
# always-reconciled set, exact and case-folded, plus dev/ino against the existing exact members), containment,
# not-a-regular-file (links never followed, L59), unlink-failed. GATE-2 REVIEW FIX (same release): bad-path and
# control-path also run over the leaf's realpathSync.native spelling — the spelling-only first version deleted
# pharn/LIMITS.md via `LIMITſ.md` (U+017F, folded by APFS, not by toLowerCase); realpath failure refuses (fail closed).
# BOUNDS added there: validate-all-then-unlink is check-then-act (a parent swapped for a symlink in between is followed;
# non-adversarial model); the always-reconciled set is imported from reconcile-ignore-core.mjs (6.57.0, the former
# follow-up `apply-deletions-core-extract`; before, from the reconcile CLI module); the marker is exactly ONE space then `(delete)` — two spaces or a tab is a near-miss,
# and `(delete)` after the description is an ordinary item nothing reports. It UNLINKS and never stages: a tracked file then stays
# in git's index, so check-bash-reconcile.mjs judges it against the anchored scope (holding the bare path); an untracked
# one, or one a `git rm` removed, was only a WARN in 6.56.0 and since 6.57.0 is judged the same way (reconciliation-record.md §3). THE SCOPE CHECKS ARE
# UNCHANGED (decision D3): they read the bare path, so a deleted marked path is declared; a marked path left in place is
# caught at verify as undeleted. BOUNDS: absent is not "deleted by this build"; a synonym (`(remove)`) is an ordinary
# item; the unlink is a Bash-side write, so that /pharn-build deletes nothing another way is advisory; a marked directory
# is refused; /pharn-loop's fix-list (FIX_LIST_SOURCES) does not carry undeleted[] (the rebuild re-runs the helper);
# the dev loop has no deletion path. Ships: bumps SKILLS_VERSION.
# Exit (apply-plan-deletions): 0 applied (possibly nothing) · 2 refused (closed reason_code) · anything else = crashed.
# Exit (check-build-complete): 0 complete · 1 incomplete (missing[] or undeleted[]) · 2 inconclusive.
node pharn/floor/apply-plan-deletions.mjs --feature <name>
node pharn/floor/check-build-complete.mjs <PLAN.md> [repoDir]
```

## `check-quick-scope.mjs` — the quick scope check

```bash
# THE QUICK SCOPE CHECK (6.28.0, loop-quick-mode GATE 2, review F1) — the partition check `/pharn-ship --quick`'s item 7
# and every `/pharn-loop --quick` iteration keep when they skip /pharn-regress. THE RECORDED FAILURE (P7): 6.25.0's
# pinned line had the MODEL paste the changed and declared lists into DOUBLE-QUOTED shell arguments of
# `check-regress.mjs scope`, so a file named `src/$(touch X).js` ran in the orchestrator's shell and a `$Q` or comma
# name passed falsely (REVIEW.md F1, reproduced). Now the pinned line carries ONLY the slug and a resolved 40-hex base,
# both validated (FEATURE_SLUG_RE; SHA_RE + `git rev-parse --verify <base>^{commit}`), and the code builds both sets:
# pharn/floor/scope-inputs.mjs — the ONE owner stage-regress.mjs's partition phase also calls (L35) — lists the changed
# paths (`git diff --name-only --no-renames -z <base>` ∪ `git ls-files -z --others --exclude-standard`, minus `pharn/.run/`)
# and the declared writes (PLAN.md ∪ AC-TESTS.md `## Files`), and check-regress.mjs's exported `partitionScope` decides
# with its closed exemptions. Paths travel as ARRAYS: no shell, no comma list, no trim, no flag scan reads one
# (check-quick-scope.test.mjs EXECUTES both commands' committed lines on hostile names, 6.25.0's line as the control).
# check-regress.mjs now runs its CLI only under `import.meta.main`. `regress-scope-list-grammar`, found by this fix, is
# CLOSED in the same release: /pharn-regress's partition phase calls partitionScope in-process over the same arrays, so a
# name with surrounding spaces or a lone changed path spelled `--declared` can no longer pass falsely there
# (stage-regress.test.mjs runs both through the real script, the comma-list CLI as the control). One ordinary-looking name
# moved there (round-2 re-review R3): git lists an untracked nested repository as `vendor/lib/`, a trailing slash the
# CLI stripped, so a bare `vendor/lib` declaration now reads scope-escaped (stricter; `vendor/**` covers it), as it
# always did here. NAMED RESIDUAL,
# `regress-inside-echo-list`: the verdict call's `inside` echo (ADVISORY, read by no floor op) is still a comma list, so a
# comma or newline changed path is still refused (`unrepresentable-path`, fail-closed). BOUNDS: changed-since-base, not written-by-the-build
# (L17); a plan that rewrites its own `## Files` defeats it; a git-ignored path is outside it; it LEAVES NO RECORD (in
# /pharn-loop nothing downstream re-checks it). THE ENTRY (round-2 re-review R2): check-quick-scope.mjs has NO static
# import and loads the checker, pharn/floor/quick-scope-core.mjs, through import() — check-loop-fresh.mjs's 6.21.1
# pattern — so a module that cannot load, a throw while checking, or a result outside the checker's contract exits 2
# `crashed`, never 1. NOT CAUGHT, and stated: the entry file itself unloadable (a run from outside the project root, where
# the pinned relative path names no file) is node's own exit 1 with no document; both callers stop on 1.
# regress-base-integrity: a total-glob `## Files` entry exits 2 `total-glob-declared` (the same refusal the regress
# partition makes); hook-dropped globs are listed as `unenforced_globs`. /pharn-ship --quick's base is the one Step 2
# item 1 captured after GATE 1, never re-derived.
# Exit: 0 clean · 1 escaped · 2 inconclusive (closed reason_code, `crashed` included).
node pharn/floor/check-quick-scope.mjs --feature <name> --base <40-hex>
```

## `check-instruction-files.mjs` — the instruction-growth gate

```bash
# THE INSTRUCTION-GROWTH GATE (6.38.0). A user's CLAUDE.md + 14 rules (634,379 B) rode in every stage agent's prefix.
# `--report` (ADVISORY): the always-loaded set — root CLAUDE.md files, their `@` imports, rules without `paths:` —
# per-file bytes, a bytes/4 estimate, notes (`globs-not-read`, …). `--growth` (FLOOR over this MODEL of the loader, never
# the loader itself): bytes ADDED since the base (removals never offset) vs `budget.instructionGrowthBytes` in
# pharn.config.json AT THE BASE (default 2048). Under-count routes are listed as known-so-far (L67).
# /pharn-verify injects it before `reconcile` as `instruction-growth` (`--base-rule`: dirty → HEAD, else merge-base
# origin/main, else INCONCLUSIVE); never reused. Spec/bounds: instruction-files-core.mjs. THIS REPO (stage-load-budget,
# CTX-2): the dev loop does not run it, but ci.yml's "Instruction-growth check" runs `--growth --base HEAD^1` on every pull
# request (this repo's set = CLAUDE.md; budget from pharn.config.json at the base, default 2048), and
# `npm run check:instruction-growth` runs `--growth --base-rule` locally — kept OUT of `npm run check`, which a clone
# with no origin/main would turn INCONCLUSIVE. Wiring pinned and the CI line executed: .dev/floor/instruction-growth-wiring.test.mjs W1–W3.
# 6.65.0 (audit CTX-14): /pharn-loop Step 1a runs `--report` into pharn/.run/pharn-loop/<name>/instruction-files.json, and
# RUN-REPORT.md's ## Tokens shows its estimate (advisory; /pharn-ship records none — follow-up ship-instruction-set).
# 7.30.0 (instruction-total-budget, CORE-595): `--growth` also judges the HEAD set's TOTAL against
# `budget.instructionTotalBytes` read at the same base (no key = no cap; malformed = threshold-malformed); `exceeded`
# lists which budget failed (["growth","total"] order); a reached submodule under a cap the readable bytes do not exceed
# is `submodule-unmeasured`. Not wired at /pharn-loop entry (an over-cap base fails every verify — stated bound).
# THIS REPO sets 40960 in pharn.config.json, so the CI step caps CLAUDE.md for PRs after the one that added the key.
# Exit: 0 within/reported · 1 over · 2 inconclusive (closed reason_code).
node pharn/floor/check-instruction-files.mjs --report
node pharn/floor/check-instruction-files.mjs --growth (--base <ref> | --base-rule)
```

## `pre-run-snapshot.mjs` — the pre-run snapshot

```bash
# THE PRE-RUN SNAPSHOT (6.37.0, regress-pre-run-snapshot) — a path already changed when a /pharn-loop or /pharn-ship run
# began is not that run's scope escape. THE RECORDED FAILURE (P7): two of three post-6.35.0 /pharn-loop runs in a user's
# project stopped at /pharn-regress `scope-escaped` on paths the run never wrote — an abandoned run's untracked
# `pharn/features/<other>/` folder (a 19-minute human wait) and the user's own uncommitted edit — both listed in the
# loop's own pre-run-status.txt, which the partition never read. `--capture` runs right after the run marker opens
# (/pharn-loop Step 1a; /pharn-ship Step 2 item 1; both STOP on non-zero) and writes `<git dir>/pharn-pre-run-snapshot.json`:
# every `changedPaths(HEAD)` path (scope-inputs.mjs, the partition's own listing) with ONE digest rule (`pathDigest`:
# content, a link's own text, `absent`, or `unhashable` — never subtracted), bound to the marker's bytes (6.33.0's
# deliveryRunIdentity, reused), the base and the feature; write-once per run (`already-captured`). The partition
# (stage-regress.mjs, quick-scope-core.mjs → check-regress.mjs partitionScope's optional `preRunUnchanged`) subtracts an
# undeclared, non-exempt path only when the snapshot applies (closed PRE_RUN_STATUSES, first miss decides) and its live
# digest is EQUAL, and REPORTS it: `pre_run_snapshot: {status, unchanged}` in scope.json, regression-report.json (after
# base_evidence), the quick check's document and REGRESSION.md. No run / no snapshot → exactly today's partition, where
# "a run" is a marker's presence and age (≤ 24 h), so an interrupted run's leftover marker makes a later standalone regress
# apply that run's snapshot; the `check-regress.mjs scope` CLI is byte-identical. FLOOR: the subtraction (content hashes + closed enums). BOUNDS, in
# pre-run-snapshot-core.mjs's header: agreement, never provenance (a Bash writer can forge the git-dir record; the write
# tools cannot — ★ HOOK); never attributed (an earlier run's escape is pre-run state for a re-run); escape set ONLY —
# `inside` is unchanged, so a pre-run change that breaks a gate still reads as a regression (follow-up
# `regress-base-pre-run-overlay`) and a pre-run-changed test file is not compared at regress; a green loop never commits
# a subtracted path — and since 7.3.0 not a SCOPE path the snapshot holds unchanged either (loop-closeout.mjs
# buildStageList asks preRunUnchanged; the document's `left_dirty` names them). pharn/LIMITS.md §3a/§6 understate it: .dev/features/regress-pre-run-snapshot/PROTECTED-FOLLOWUPS.md.
# Exit: 0 recorded · 2 refused (closed REASON_CODES, `crashed` a caught throw); a module that cannot load is node's 1.
node pharn/floor/pre-run-snapshot.mjs --capture <name>
```

## `check-run-isolation.mjs` — the entry isolation check

```bash
# THE ENTRY ISOLATION CHECK (7.1.0, loop-isolation-stop) — an unattended /pharn-loop starts only with evidence of an
# isolated environment holding none of the listed credentials, or after the operator's --accept-host-execution. THE
# TRIGGER (P7): audit SEC-1/SEC-3/SEC-5 (2026-10-12) each reproduced prompt-free execution in an unattended run; each fix
# left pharn/LIMITS.md §6's residual (only a sandbox prevents a Bash write), which pharn-loop.md met with one advisory
# sentence. /pharn-loop Step 1a runs it after `require-loop-record.cjs --open` and before `pre-run-snapshot.mjs
# --capture`, stdout redirected to the witness `pharn/.run/pharn-loop/<name>/isolation.json`; any non-zero exit is S15
# (`blocked: not-isolated`), a Step 1a stop: no feature directory, no record, the Final step closes the marker.
# /pharn-ship does NOT run it (two human gates). THE RULE (check-run-isolation-core.mjs, pure, the one owner): frozen
# ISOLATION_CODES (fs:dockerenv, fs:containerenv, fs:proc1-cgroup, the REMOTE_CONTAINERS / CODESPACES /
# GITPOD_WORKSPACE_ID / GITHUB_ACTIONS env codes, operator:PHARN_ISOLATED) and CREDENTIAL_CODES (17: ~/.ssh, an SSH
# agent, gh hosts.yml, GH_TOKEN, GITHUB_TOKEN outside GitHub Actions, .git-credentials, a plain or URL-scoped credential helper, .netrc, .aws/credentials,
# an .npmrc _authToken in HOME or the project, and six token env vars) → HOST (no isolation code) /
# ISOLATED_WITH_CREDENTIALS / ISOLATED; only ISOLATED exits 0 without the flag. Unknown evidence (unreadable HOME, a
# git that cannot answer) refuses WITH the flag too. PROBES (the CLI): lstat first, never followed, ENOENT/ENOTDIR the
# only absence, a non-regular credential path a hit, only regular files opened (O_NOFOLLOW|O_NONBLOCK, 64 KiB cap), the
# git spawn bounded at 10 s; codes only leave it, never a value (L62). THE RECORD: LOOP.md's mandatory `isolation:` is
# the witness line verbatim; check-loop-record.mjs REDs it MISSING / MALFORMED / INCONSISTENT / UNWITNESSED / MISMATCH
# (it does not gate the commit); the commit message and RUN-REPORT.md's `## Verdicts` print `isolation: <outcome>`
# (+ " (host execution accepted by operator)") from the WITNESS. BOUNDS (P0): a refusal, never a sandbox; every input
# is environment-supplied — the operator AND a project's own .claude/settings.json `env` can fake it (hook-wiring.test.cjs
# pins this repo's files only); the lists are partial (a project .env, a keychain, cloud metadata unseen); an unlisted
# container on cgroup v2 needs PHARN_ISOLATED=1; the floor sees argv, never who typed the flag; the record agrees with a
# run-writable witness, never provenance (L43) — git-ignored `pharn/.run/` state a Bash write reaches (the write tools are
# denied it since 7.3.0, protect-trusted-paths.cjs RUN_STATE_SUBTREES) and
# reconcile never sees, so every line built from it (record, report, commit) repeats a rewrite; a witness no admitted
# run can write is marked NOT ADMITTED; the agent's own model credential is always present — the exfiltration
# residual this stop does not touch. Exit: 0 admitted (record on stdout) · 2 refused (`check-run-isolation: refused
# <reason> — …` on stderr; the record on stdout for not-isolated / credentials-present only) · node's 1 on a module that
# cannot load.
# 7.3.0: the flag is accepted only FIRST (a trailing one is `usage`), because /pharn-loop pre-approves the unflagged
# line with a `*` after --feature that a trailing flag would ride; the flagged line itself is in no grant.
node pharn/floor/check-run-isolation.mjs [--accept-host-execution] --feature <name>
```

## `check-entry-context.mjs` — the entry-context guard

```bash
# THE ENTRY-CONTEXT GUARD (7.13.0, entry-context-guard, Linear CORE-103) — /pharn-loop stops at entry when the context
# running it already holds more tokens than `budget.entryContextTokens` (pharn.config.json; default 320,000), because
# every later request of the run re-sends that context. THE TRIGGER (P7): .dev/measurements/loop-baseline-2026-11-11.md
# §4 — the 12 of 36 runs started in a main session entered at a median 484k tokens (210k–905k) on their first
# orchestrator request and carried 505k per request; the 24 started inside an agent entered at 163k–280k.
# /pharn-loop Step 1a item 5 runs it right after `mark-phase.mjs --kind run-start`, as its own Bash call once that line's
# result is back, stdout redirected to the witness `pharn/.run/pharn-loop/<name>/entry-context.txt`; exit 3 is S15b
# (`blocked: context-too-large`), a Step 1a stop: no feature directory, no record, the close part's Step 7 quotes the
# witness and the Final step closes the marker. Step 7 also quotes an `unknown` witness line, so a malformed key is
# never silent. /pharn-ship runs it at Step 1 after its run-start and only warns at GATE 1 (`over` or `unknown`).
# THE RULE (entry-context-core.mjs, the one owner): bind the run to the ONE context whose tool results carry this
# run's marker lines — the cost ledger's rule 6, through the same imports (runWindow, bindingMarkers, markerLine,
# sessionScan, bindRun) — then the LAST request of that context in walk order (one context is one append-only file),
# size = input + cache_creation + cache_read tokens; size > threshold → exit 3. A subagent's Bash sees its parent's
# session id, so reading the session's main thread alone would have refused the 24 agent runs whose parent session
# was large. UNKNOWN ALWAYS MEANS GO ON (exit 0), closed reasons: no-session, no-transcript, several-transcripts,
# window-unknown, no-holder, several-holders, no-request, usage-unreadable, threshold-malformed, crashed.
# THE THRESHOLD (GATE 1): a safe integer in [1, 1,000,000], own-property reads; absent → 320,000 (no shipped config
# carries the key, so no MIN_CLI change; whether pharn-cli refuses an unknown `budget` key is unchecked). On the 36
# baseline runs (first orchestrator request of the ledger's own context):
#   stopped        main 10 of 12: 344,983 · 384,284 · 458,441 · 461,657 · 507,209 · 600,657 · 654,507 · 797,162 ·
#                  798,271 · 904,823
#   let through    main 2 of 12: 210,150 (github-login) · 217,278 (pricing-plan-catalog); agent 24 of 24: 162,620–280,210
#   margins        39,790 above the largest agent run (14%); 24,983 below the smallest main run it stops. 320k sits
#                  above the midpoint (312.6k) because orchestrators inside an agent grow with pharn-loop.md.
# BOUNDS (P0): FLOOR is the compare and the exit over the transcript's counts; ADVISORY is that those counts are this
# context's size (an undocumented, agent-writable format: a forged line trips the stop or lifts it), that the run-start
# result is on disk by the next Bash call (probed once, one client, one Claude Code version), that the last request is
# the one issuing the check, and that a run obeys the exit. The witness is run-writable state (Bash reaches it), so the
# Step 7 quote repeats whatever it holds. Writes nothing itself. The projects-dir default is a fourth inline copy
# (follow-up `projects-dir-default-one-owner`). Exit: 0 within or unknown · 3 over · 2 usage · node's 1 on a module
# that cannot load (the loop goes on: only 3 stops).
node pharn/floor/check-entry-context.mjs --feature <name> [--session <id>] [--projects-dir <dir>] [--markers-base <dir>] [--root <dir>]
```

## `entry-gates.mjs` — the entry gates

```bash
# THE ENTRY GATES (6.42.0, loop-entry-preflight) — /pharn-loop and /pharn-ship run /pharn-verify's discovered gates once
# on the starting tree, in a detached background runner, during spec/plan/grill; the verdict is read before /pharn-test.
# A red gate is /pharn-loop S14; since 6.75.0 a gate the runner did not measure (killed at --timeout-ms, or exit 126/127)
# is never red but `unmeasured`, /pharn-loop S14b when no gate is red (`--allow-red-entry` opts out of both); /pharn-ship
# asks on either. A gate's own writes are recorded beside
# the pre-run snapshot (regression-report.md `entry_gate_changes`). Rules, bounds and the P7 trigger:
# pharn/floor/entry-gates.mjs and entry-gates-core.mjs headers; gate-run-record.md's `entry` bullet.
# Since 6.48.0 each mode also appends observations for the cost ledger to `pharn/.run/cost/<name>/entry.jsonl`
# (entry-observations.mjs; cost-ledger.md "Entry gate observations") — after its control record, best-effort, read by
# nothing here; exits and stdout documents are unchanged (a test runs every append failing and compares them).
# Since 7.5.0 (entry-verdict-early-read) `--peek` reads once — no wait, no takeover, no write — after /pharn-loop's spec
# and plan stages and /pharn-ship's plan stage: a finished result decided as --wait decides it, or a RED among the gates
# finished so far (entry-gates-core.mjs `inProgressStampView`); anything else is `continue`, left to the final --wait.
# Since 7.26.0 (CORE-398) /pharn-loop also peeks once before its spec stage, so a red already finished stops the run
# (S14/S14b, before pharn/features/<name>/ exists: no record, the summary names the ids) before any spec request.
# Since 7.16.0 --start uses the project's `gates.timeoutMs` in place of the pinned --timeout-ms when one is declared
# (runner.json `timeout_ms`, the runner's argv, the cache inputs); below the pinned value → `unusable bad-gate-timeout`,
# exit 2 (observation `init-refused`). With no declaration every record is byte-identical.
# Since 7.32.2 (sandbox-ps-free-liveness, CORE-615) `--abort` (and `--start`'s supersede) works when `ps` cannot run
# (Claude Code's Bash sandbox refuses the setuid /bin/ps on macOS): the runner's worker thread rewrites
# pharn/.run/pharn-entry/beat.json every 250 ms, and the pid counts as this runner when two reads bound to the record's
# nonce/feature/pid show a greater seq within 10 s (entry-gates-core.mjs `beatAdvanced`; it verifies, never refutes —
# otherwise nothing is signalled, as before). With no `ps -A` the gate group is run-gates' gates/lock.child, read after
# the runner's group is frozen (a gate's own detached groups are not reached). `ps` stays first when it runs; --wait,
# run-gates' orphan reap and stage-direct keep their fail-closed no-`ps` readings (PLAN.md of that feature says why).
# Exit (--wait): 0 green · 4 red · 6 unmeasured · 3 no-gates · 5 continue (run again) · 2 unusable; --peek the same
# codes (5 = not decided yet, never re-run); --start 0 · 3 · 4 (cached red) · 2; --abort 0.
node pharn/floor/entry-gates.mjs --start [--refresh] --feature <name> --timeout-ms <N>
node pharn/floor/entry-gates.mjs --wait --feature <name> --budget-ms <B>
node pharn/floor/entry-gates.mjs --peek --feature <name>
node pharn/floor/entry-gates.mjs --abort --feature <name>
```

## `entry-gate-cache.mjs` — cached red evidence at entry

```bash
# CACHED RED EVIDENCE (7.14.0, gate-evidence-cache, Linear CORE-86) — no CLI: pharn/floor/entry-gate-cache-core.mjs (pure;
# its header IS the spec — the key, the 14 closed MISSES in decision order, NOT_CACHED, every bound) + entry-gate-cache.mjs
# (the two git-dir files and the input capture). THE TRIGGER (P7), stated as an upper bound:
# .dev/measurements/loop-baseline-2026-11-11.md §6 — 5 of the 16 entry stops reused an earlier run's base commit, tree
# equality unverifiable then; §12 rated it needs-evidence, and the orchestrator (maintainer's delegation) scoped it to REDS
# ONLY. FLOW: `entry-gates.mjs --start`, after `run-gates.mjs init`, writes this run's inputs to
# <git rev-parse --absolute-git-dir>/pharn-entry-cache-inputs.json, then reads <git rev-parse --absolute-git-dir>/
# pharn-entry-gate-cache.json (ONE per worktree since 7.25.1, CORE-358; before it one per repository in the git common
# dir, so a red one worktree measured stopped another's run — CORE-342 — and no cross-worktree hit was ever measured to
# save one; schema `/2`, so a pre-7.25.1 `/1` record reads `record-unusable`, a miss); all inputs equal → exit 4, an `unusable`
# `cached-red` result, the start observation `cached-red`, no runner, no offer (discarded before init, as before). Every
# miss prints `entry-gates: cached evidence — miss <member>` and the run goes on unchanged. `--wait`, after a decided
# verdict and after the offer, records a cacheable red (completed; no unmeasured or mutated run, base:test included; a
# HEAD; at least one non-style red — only those ids are kept) or CLEARS the slot; silent on success (an existing test pins
# a successful --wait's empty stderr), a failure is one `note —` line. `--peek` writes nothing. /pharn-loop S14c
# (`blocked: gates-red-cached`, a Step 1a stop with no record); `--refresh-entry` and `--allow-red-entry` run the
# `--refresh` line; /pharn-ship asks Stop/Continue on 4 (Continue = the `--refresh` line). FEATURE-NEUTRAL: the lookup's
# tree digest is worktree-fingerprint.mjs `fingerprint(…, {alsoExclude: <source feature>})` — with one directory excluded
# it is the ENTRY_ALGO digest itself, so the record carries the source stamp's `fingerprint.init`. BOUNDS (P0): FLOOR is
# the hit decision (sha256/JSON equality, closed enums) and the ★ HOOK deny of both git-dir files (protect-trusted-paths:
# a `.git` segment in a main checkout; enforce-writes-scope: another git tree from a linked worktree). ADVISORY: that a
# cached red equals a fresh run — env, machine load, flaky tests, ignored files outside INSTALL_FILES and the ABSOLUTE
# cwd are unbound (a record never leaves its worktree's git dir); the 24 h age limit (fixed, no config key, no MIN_CLI
# change) bounds the drift. A Bash writer can forge the record; a forged record can only STOP a run, and --refresh lifts
# it. One slot per worktree, last writer wins; a clear only removes a hit. RESET: delete
# <git rev-parse --absolute-git-dir>/pharn-entry-gate-cache.json, remove the worktree, or run the `--refresh` line.
# Clearing pharn/.run/ alone does NOT reset it, on purpose — the write tools reach pharn/.run/**, so a record kept there
# could be planted or dropped by any write-tool edit.
```
