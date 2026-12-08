# PHARN pipeline

How a PHARN run moves through its stages, what binds them, what your project needs for the test stage, and which
grillers and lenses it applies. This text moved here unchanged from the root [`README.md`](../README.md) in 6.68.1,
apart from re-based links and one "below" that pointed at the README's own layout.

## How the workflow works

PHARN splits an AI-assisted change into typed stages:

1. **Spec** — turn prose intent into `SPEC.md`, surface gaps, and stop for approval.
2. **Plan** — turn the approved spec into `PLAN.md`, including the concrete files the build may touch.
3. **Grill** — interrogate the plan before code exists.
4. **Test** — write each acceptance criterion's test, run it, and require it to fail before any code exists.
5. **Build** — implement the plan. With the hooks wired as they ship, Claude Code write/edit tools are
   denied outside the active scope, in whichever working tree Claude is currently in.
6. **Regress** — re-run existing project suites and record breakage outside the feature. The comparison base is
   the commit `/pharn-ship` and `/pharn-loop` captured before the build. Run alone, `/pharn-regress` picks one
   (HEAD on a dirty tree, else the merge-base with `origin/main`) and records which; pass `--base` once any of
   the build is committed, or the committed part sits inside the base (a fully committed build is refused as having
   nothing to compare).
7. **Verify** — run the project's gates, check declared artifacts and completeness signals (including missing
   concrete paths), and check that each acceptance criterion's locked test now passes.
8. **Ship** — write the ship/briefing artifacts and present the final human decision gate.

The approved spec body is pinned by a content hash, so later drift is detectable. Verification can also
report `INCOMPLETE` when a concrete path declared by the plan does not exist after the build.

Those are narrow checks, not magic. PHARN does not prove that the plan was wise, that every finding is
correct, or that the final code is secure. It makes the workflow legible and backs specific claims with
specific deterministic checks.

## The pipeline

Eight typed stages, each emitting a typed artifact:

```mermaid
flowchart LR
    S["spec"] --> G1{{"SPEC approved<br/>(by the model under /pharn-loop)"}}
    G1 --> P["plan"] --> GR["grill"] --> T["test"] --> B["build"] --> R["regress"] --> V["verify"]
    V -- "measurable red, under the cap<br/>(/pharn-loop only)" --> B
    V -- "green, cap reached,<br/>or a red it must not retry" --> G2{{"human decides<br/>merge / fix / abandon<br/>(/pharn-loop: after its summary)"}}
    G2 --> SH["ship"]
```

**What binds the chain is the SPEC→PLAN content-hash, not a field on every artifact and not a
stage-to-stage handoff.** Identity travels as the feature slug — `spec_id` ≡ `<name>` ≡ the feature
directory — and `check-plan-spec-agree.mjs` re-verifies the pin at **five** downstream stages (grill,
test, build, regress, verify). A literal `spec_id` field appears in `SPEC.md` (the root identity, read by
`check-spec.mjs --spec-id`), `PLAN.md` and `BRIEFING.md` — not on every artifact.

Stages do **not** each read the previous one's output. `/pharn-regress` reads the plan to derive the
inside/outside scope boundary; `/pharn-verify` reads the plan, its own gates (in a `/pharn-ship` or `/pharn-loop`
run it reuses the result `/pharn-regress` recorded at HEAD for a gate on the same inputs, 6.34.0) and, for the acceptance-criteria
check, the SPEC's criteria, `AC-TESTS.md` and the lock, and it **does not read `regression-report.json` at all**. The stage that reads everything is `/pharn-ship`, which orchestrates
the chain and preserves two human decision points: explicit spec approval before planning, and the
final merge/fix/abandon decision after verification.

The orchestration itself is not a deterministic guarantee: the agent invokes the stages. The proceed/stop
decisions inside the pipeline are read from the deterministic verdicts emitted by the relevant checkers.

`/pharn-loop` runs the same chain without either human gate. A full run also adds a triage stage after the grill
(`/pharn-triage`, 7.7.0): a `replan` disposition costs up to two re-plan rounds, and a `spec` one, or a `replan` with
no round left, goes to `/pharn-supervise` (7.9.0), whose model decision stops the run, proceeds with the escalated
findings as known risk, or amends the spec once ([`ARCHITECTURE.md` §6](../pharn/ARCHITECTURE.md)). The model approves the spec, and the build →
regress → verify middle repeats until a deterministic stop: green, the iteration cap, or a red it must not
retry (an inconclusive result; a reconcile red — a retry would re-anchor the baseline and erase the
detected escape; or, since 6.20.0, acceptance-criterion evidence that changed after `/pharn-test`, which another
build cannot restore — `blocked: ac-evidence-invalid`). Before it reads that stop, and again before it commits, `check-loop-fresh.mjs` checks that
the evidence belongs to the tree: each report must be its checker's output from a stamp that validates, bound
to it by hash, and the verify stamp must describe the live tree. A skipped or stale stage is re-run inside
the same iteration under a counted budget. A forged verdict or a spent budget ends the run as a recorded
blocked stop, not as a summary that names the skipped gates. That is tree identity, not recency: an iteration
whose build changed nothing can still reuse the previous iteration's evidence. Only a green result is
committed, to a new local branch, and only if its recorded decision re-derives from the reports it cites
(`check-loop-decision.mjs` re-runs the loop's stop computation and compares); a green that does not
re-derive is not committed. None of this proves the reports are honest: a self-consistent forged set of
stamps and reports still passes. Every other outcome reverts a
model-approved spec to `Draft`, or the run says it could not; a spec the run never approved (a stop on a
clarification marker, say) simply stays a `Draft`. The human decision comes after the run, on the branch or the
working tree it leaves. A stage the loop routes runs as its own agent, and the loop waits for that agent's result on
disk after every Agent call, so a background launch is waited out (up to the wait's cap) instead of stopping the run; a
`finish` that returns no result or crashes still stops it (`blocked: stage-refused`). In the
measured runs, Claude Code 2.1.310's interactive CLI launched every stage agent in the background and the loop waited
each one out ([one completed `--quick` run on 7.1.1](../.dev/measurements/loop-interactive-cli-2026-10-26.md)).

**Standalone:** `/pharn-review` is not a pipeline stage. It runs review lenses in parallel as subagents
and merges their structured findings deterministically. You can run it against code independently of the
shipping pipeline.

### Your own SPEC template

`/pharn-spec` fills PHARN's default SPEC template unless your project has its own. To use your own, copy
`pharn/pharn-contracts/templates/spec-template.md` to `pharn/spec-template.md` and edit it
there: rename or reword sections, change the guidance comments, adjust the example. `/pharn-spec` then picks it
up on its next run, and every SPEC it writes records `project@sha256:…` as its template.

Edit that file yourself, outside Claude Code's write tools. This is by design: its guidance comments are
instructions `/pharn-spec` follows, so the path is fixed and the write guard denies Write/Edit to it, whether or
not the file exists. An existing install gets that protection when `pharn update` replaces the hook script. A
Bash write is not blocked (see [Current limitations](limitations.md#current-limitations)), and neither is a change that
arrives by pull request or `git pull`: review edits to this file like code.

Before `/pharn-spec` fills a template it is checked. It needs the five required sections (Intent, Scope,
Acceptance Criteria, Constraints, Assumptions) as visible headings, one example criterion in the `- **AC-<n>**
Given … When … Then …` shape with one `verify:` line, the `**Out of scope…**` label under Scope, and a
`spec_template:` line in its frontmatter. It must also be a regular file named exactly `pharn/spec-template.md`,
not a symlink, and PHARN's own `pharn/` must not be reached through a symlink. If your template fails, `/pharn-spec` stops and names the reason; it does not fall back to the
default. Deleting the file later switches future SPECs back to the default, and it does not affect SPECs
already approved.

### Per-test results

A gate's exit code says whether the whole suite passed, not whether one named test ran: a suite exits 0 with
a skipped test. PHARN can also read a per-test record — each test's id, file, title and `passed`, `failed` or
`skipped` — from a JSON report your test runner writes. `/pharn-test` reads it, and since 6.20.0 so does
`/pharn-verify`'s acceptance-criteria check (both below).

To turn it on, name your reporter's format for each gate in `pharn.config.json`. The gates are `test` and the
e2e gates (`test:e2e`, `e2e`). The formats:

- `vitest-json`, `jest-json` and `playwright-json` are each their runner's own built-in report, so there is
  nothing to install.
- `pharn-json` is a neutral format PHARN defines. Use it for any other runner.

For example:

```json
{ "testResults": { "test": "vitest-json", "test:e2e": "playwright-json" } }
```

An e2e gate exists only when your `package.json` has a `test:e2e` or `e2e` script. `/pharn-verify` runs it after
`build`, last among your project's gates; `/pharn-regress` never discovers it (a gate you name yourself with
`--gates` still runs). It gets the same per-gate time limit as every other gate (540 s, or the longer
`gates.timeoutMs` you declare — "Lengthening the per-gate timeout", below), and
under `/pharn-loop` it runs on every iteration. Starting servers and installing browsers stay your script's job.

Then have the reporter write to the path PHARN passes in `PHARN_TEST_RESULTS`. PHARN sets that variable only
while its own stages run your gates, so an ordinary test run is unchanged. With vitest:

```js
// vitest.config.js
import { defineConfig } from "vitest/config";

const results = process.env.PHARN_TEST_RESULTS;
export default defineConfig({
  test: {
    // ...your other test options...
    ...(results ? { reporters: ["default", "json"], outputFile: { json: results } } : {}),
  },
});
```

With Playwright:

```js
// playwright.config.js
const { defineConfig } = require("@playwright/test");

const results = process.env.PHARN_TEST_RESULTS;
module.exports = defineConfig({
  // ...your other options...
  ...(results ? { reporter: [["list"], ["json", { outputFile: results }]] } : {}),
});
```

With Jest (`"test": "jest-json"`), which has no config option for its JSON report, add the flags in the script.
The `${…:+…}` form adds them only while the variable is set:

```json
{
  "scripts": {
    "test": "jest ${PHARN_TEST_RESULTS:+--json \"--outputFile=$PHARN_TEST_RESULTS\"}"
  }
}
```

That form needs a POSIX shell. On Windows npm runs scripts under `cmd.exe`, which hands the text to Jest
unexpanded. Things to know about Jest:

- Name `jest-json`, not `vitest-json`. `vitest-json` also parses Jest's report, because vitest copies its shape. But
  it skips Jest's retry and `test.failing` fields, so under it those tests read as passes.
- The record was checked on Jest 29.7.0 and 30.5.2. A report from a Jest that does not write `invocations` is
  refused rather than guessed.
- Jest reads the file arguments PHARN passes as path patterns, so a similarly named test file can run too, and its
  tests enter the record. Jest's `--runTestsByPath` makes them exact paths.
- The lock's test-infrastructure pin covers a `jest.config.*` file and, since 6.31.0, a `jest` key inside
  `package.json` too.

For any other runner, write a small reporter that emits `pharn-json`. The schema, with an example, is in
`pharn/pharn-contracts/test-results-record.md`, "The neutral format". Name the reporter file literally in the `test`
script (`--reporter=./tools/pharn-reporter.mjs`, say): since 6.31.0 the lock pins every file a test script names
that way, and a plan that puts it in the build's scope is refused.

What the record can and cannot tell you is in `pharn/pharn-contracts/test-results-record.md`. In short, "passed"
means your reporter said so. A flaky test or an expected failure that the report marks is never counted as a pass:
Playwright's `flaky` and `test.fail()`, Jest's pass on a retry, and Jest 30's `test.failing`. Since 6.31.0 the record
lists such a test, and every test name two tests share, as an **anomaly** beside the tests it can read. An anomaly
decides a criterion only when it sits in a file that criterion maps, and is reported otherwise — before, one anywhere
in the suite voided the whole record. One the report does not mark reads as a pass. Measured cases are vitest's
`test.fails` and pass on a retry, and Jest 29's `test.failing`. `pharn.config.json` is not write-protected, so review
changes to it like changes to your test script.

### Excluding a gate (6.36.0)

If one of your gates cannot run on your machine — an `e2e` suite that needs more memory than it has, say — leave it
out of discovery in `pharn.config.json`:

```json
{ "gates": { "exclude": ["e2e"] } }
```

Each id must be one of the gates PHARN discovers (`test`, `lint`, `format:check`, `lint:md`, `typecheck`,
`type-check`, `build`, `test:e2e`, `e2e`). Anything else stops the run with an error, and so does a
`pharn.config.json` that is not valid JSON. The rules:

- `/pharn-regress`, `/pharn-verify` and `/pharn-test`'s red run then skip that gate. A list you pass yourself with
  `--gates` is never filtered.
- Every verify and regression report says which gates were excluded, directly under its verdict. A PASS over fewer
  gates means less than a full PASS: an excluded gate is not evidence either way.
- **Declare it and commit it before the run.** `/pharn-test` pins the list, so a change made during the build fails
  verify. An uncommitted change also reads as the build writing outside its plan.
- A criterion whose level only an excluded gate runs (an `e2e` criterion with `e2e` excluded) is refused at
  `/pharn-plan`. Re-specify it at another level, or keep the gate.

### Lengthening the per-gate timeout (7.16.0)

Every gate PHARN runs is killed after 540 s (one exception, below), and a killed gate is **not measured**, never a pass:
`/pharn-loop` stops `blocked: gates-unmeasured-at-entry`, and a regress or verify run that loses a gate this way stops
too. If a gate of yours is slow but healthy — a test suite that takes nine minutes, say — declare a longer limit beside
`exclude` in `pharn.config.json`:

```json
{ "gates": { "timeoutMs": 900000 } }
```

- The value is milliseconds, from 100 to 1800000 (30 min), and it may only **lengthen** the 540 s limit. A smaller
  value is refused: the start-of-run check reports it, `/pharn-ship` asks you there, and `/pharn-loop` goes on and
  stops at `/pharn-regress`, after the build (`timeout-unusable`) — so fix it before you start. Anything that is not
  such an integer stops discovery with an error, as a bad `exclude` list does.
- **What it costs.** A gate that hangs now runs the whole declared time before it is killed: at the start of the run,
  on both sides of `/pharn-regress` (and its base install) and at `/pharn-verify`. Declare the smallest value your
  slowest healthy gate needs.
- **Where it applies.** `/pharn-loop` and `/pharn-ship` use it for the entry check and for the regress and verify
  stages they run, and both sides of one regress comparison use the same value. Since 7.22.1 `/pharn-build`'s gate
  (both its targeted and its full run) and `/pharn-regress` and `/pharn-verify` run by hand use it too; a call that
  then runs past the tool's own time limit carries on in the background, and the command waits for it. Only
  `/pharn-test` keeps fixed limits: its red run, which runs your acceptance tests alone, keeps 540 s, and its
  typecheck step (7.25.0, below) gives each typecheck gate 170 s; a typecheck gate that does not finish in time is
  noted, not refused.
- **Declare it and commit it before the run.** The value the entry check used is pinned for the run: if the
  declaration changes before regress or verify, that stage stops (`timeout-changed`). Restore the value or start a new
  run.
- **An older PHARN** (7.15.0 or earlier) does not know the key and stops discovery with
  `` pharn.config.json `gates` has the key "timeoutMs"; its only key is `exclude` ``. Update PHARN
  (`npx @pharn-dev/pharn@latest update`), or remove the key. From 7.16.0 an unknown key in `gates` names that remedy
  itself.

### Declaring the base install (6.66.0)

`/pharn-regress` installs dependencies into a checkout of the base commit with your one lockfile's frozen command
(`npm ci`, …). With no lockfile, or with two lockfile families, it has to ask how — and `/pharn-loop` cannot ask, so
it stops. Declare the answer once in `pharn.config.json`:

```json
{ "regress": { "install": "head-node-modules" } }
```

- `npm`, `pnpm`, `yarn` or `bun` — use that family's frozen install (its lockfile must be in the base commit).
- `none` — install nothing. If your project declares dependencies, a gate that needs them is red at the base, and a
  gate red at both base and head stops the stage (`base-install-unreliable`).
- `head-node-modules` — install nothing, and let the base checkout use your project's installed `node_modules`. The
  base is then measured with your current dependencies, so a regression caused only by a dependency change is not
  attributed to the change; the report says so. This is the usual choice for a library that commits no lockfile.

A `--install` or `--no-install` you pass yourself wins. Commit the declaration before the run, as for
`gates.exclude`.

### Acceptance-criteria tests, before the build

For a SPEC filled from the template, `/pharn-plan` maps each acceptance criterion to a test file and the public
interface it drives (`AC-TESTS.md`), and `/pharn-test` writes those tests **before** `/pharn-build`, into files the
build is not allowed to write. Since 6.18.0 it also **runs** them and requires every criterion's test to **fail**:
a test that cannot fail, is never collected, or is skipped would otherwise pass unnoticed. The evidence — which
tests failed, bound to the files it pinned — goes into the committed `AC-TESTS.lock.json`. Since 6.19.0
`/pharn-ship` and `/pharn-loop` run it between `/pharn-grill` and `/pharn-build`, and `/pharn-build` refuses to start
until `check-test-stage.mjs` reads that evidence as complete. A feature planned or tested before 6.19.0 has to go
back through `/pharn-plan` and `/pharn-test` before it builds.

What it needs from your project:

- **A runner for each criterion's level, with per-test results.** `unit` and `integration` criteria run under your
  `test` script, `e2e` ones under `test:e2e` or `e2e`, and each of those gates needs its reporter configured as in
  [Per-test results](#per-test-results). Without them `/pharn-test` stops before writing anything and says which
  criterion has no runner. Set the runner up first, as its own increment: a SPEC with `spec_kind: test-infra` in its
  frontmatter gets a **bootstrap** lock instead — no tests before the build, which is weaker, and the lock says so.
- **Tests that import their target inside the test body.** Before the build the module under test does not exist.
  `await import("../src/reset.js")` inside the test makes that a failed test, which is what the red run wants; a
  top-level `import` makes the whole file fail to load, so none of its tests is collected, and the red run refuses
  that as the wrong reason. `/pharn-test` writes them this way. The form must be one your runner can run, or the
  test fails before and after the build alike. Plain Jest in its default CommonJS mode cannot run an in-body
  `await import()`, so there `/pharn-test` uses `require()` inside the test; Jest's ESM mode is the reverse. A
  runner that type-checks each file as it loads it (ts-jest with diagnostics on, for example) fails the file anyway;
  use its transpile-only mode.
- **An e2e runner that serves the app itself.** The red run does not run `build`; Playwright's `webServer` option
  is the usual way.
- **Tests that type-check, if you have a `typecheck` or `type-check` gate.** Since 7.25.0 `/pharn-test` runs that
  gate before it pins the tests. A type error located in one of its own test files, with a code outside a closed
  list of missing-target codes (`TS2307` cannot find module, `TS2339` property does not exist, and others a
  not-yet-built target causes), gets one fix attempt; if it remains, the stage refuses (`ac-tests-typecheck`). The list is set
  membership, not cause, so it is wrong both ways: `pharn/floor/ac-types-core.mjs` states the bound.

A criterion's test that already **passes** before the build is refused, with no override: either the test is
vacuous, or the behaviour exists and the criterion restates it. What the red run proves is limited to what the
record shows. "Failed" is the runner's status, so a test that fails on a typo of its own reads the same as one
that fails because the feature is missing (the typecheck step above catches only a typo the type checker reports
with a code outside its list). Details: `pharn/pharn-contracts/ac-tests.md`.

### What verify proves about acceptance criteria

Since 6.20.0 `/pharn-verify` checks each criterion, not only whole gates. **An AC is delivered = a locked, once-red
test titled `AC-n:`, in a file mapped to AC-n, passed on the head run. PHARN does not judge whether that test fully
captures the AC's intent.** The match is by file, so another feature's `AC-1:` in the same suite never counts. The
verify report carries a per-AC table (id, level, matched tests, status, reason), and `RUN-REPORT.md` shows it.

- **An AC not delivered yet** (its test is missing from the run, failed, or skipped) fails verify, and `/pharn-loop`
  builds again, like any failing gate.
- **AC evidence that changed** fails verify and stops `/pharn-loop` (`blocked: ac-evidence-invalid`): a pinned test
  or the lock was edited, the tests were never shown red, or the test infrastructure moved. Another build cannot fix
  that. `/pharn-test` now also pins what runs the tests: the level gates' `package.json` scripts (with their
  `pre`/`post` scripts), their `testResults` format, and root `vitest`/`vite`/`playwright`/`jest` config files — and,
  since 6.31.0, the scripts those chain to (`npm run test:unit`), the files they name (your reporter, a runner
  script), a `jest` key in `package.json`, and a root `.npmrc`/`.yarnrc`/`.yarnrc.yml` — and, since 6.36.0, the
  `gates.exclude` list in `pharn.config.json` ("Excluding a gate", above) — and, since 6.68.0, the script (with its
  `pre`/`post` scripts) of every other allowlisted gate verify runs (`lint`, `typecheck`, `build`, `format:check`,
  `lint:md`) and the scripts those chain to; for those gates only the command is pinned, not the files or configs it
  reads. A plan may not put the
  named files, those configs or the feature's own lock in the build's scope; it may still name `package.json` (a
  dependency is ordinary build work), and a change there to anything the lock pins fails verify. What the pin does not see — code the build writes can still
  switch off assertions or the reporter from inside the test process, and a setup file a config imports,
  environment-driven configuration, a chain through another runner, `tsconfig` and the runner's version are unpinned
  too — is listed in `pharn/pharn-contracts/ac-tests.md`. After the build, re-running `/pharn-test` means setting the
  build aside first, because its red run would now pass.
- **What the wider pin costs (6.31.0).** A source file a test script names literally is pinned too — a bundler entry
  reached through `"pretest": "npm run build"`, a runner script — so a feature that edits it fails verify with
  `test-infra-changed`; name a directory, a glob or a config file there instead, as its own `spec_kind: test-infra`
  increment. The lock records a digest of `.npmrc`: keep registry credentials in an environment variable or your
  user-level npmrc, never in the project's.
- **A feature locked before 6.20.0** has no infrastructure pin, and verify reports `test-infra-unpinned` until it goes
  back through `/pharn-test` that way. **A feature locked by 6.20–6.29** keeps its lock; verify reports
  `test-infra-unpinned` only if its test scripts chain to another script, name a file, or read a `jest` key or a
  package-manager config — the things only the 6.31.0 lock pins — and `test-infra-changed` if the 6.31.0 pin cannot be
  taken over its tree at all (a symlinked `.npmrc` or named file, a chain deeper than 8 scripts), which no 6.31.0 lock
  could record either.
- **A per-test record that cannot be read** makes verify inconclusive, never a pass. A flaky test, an expected
  failure the report marks, or a duplicate test name makes a criterion inconclusive only when it sits in that
  criterion's test file; anywhere else it is listed in the report and decides nothing (6.31.0 — see
  [Per-test results](#per-test-results)).
- **A SPEC not filled from the template** is reported `not-applicable (legacy spec)` in the report, not silently
  passed. A `spec_kind: test-infra` SPEC gets **bootstrap** evidence: the level's gate ran and reported at least one
  passed test. That is weaker, and the report says so.

## Quick mode

For a small, well-scoped change, `--quick` (6.25.0) runs a shorter spine — both human gates, a
`spec_kind: quick` mini-SPEC of 1–3 criteria, the grill's two floor stops without its interrogation,
test-first evidence and `/pharn-verify` — and skips `/pharn-regress`'s base-and-head comparison, the plan
interrogation, `BRIEFING.md` and `RUN-REPORT.md`. Its ship record lists what it did not check, and a file the
run changed outside the plan's declared files still stops the run (`/pharn-regress`'s scope check is kept).

```text
/pharn-ship --quick fix the off-by-one in the pagination cursor
```

`--quick` counts only as the first token of the arguments. That rule is an instruction to the orchestrating
model, not a parser, so it is advisory. The deterministic backstop is the SPEC: quick mode first reads the
approved, pinned `spec_kind` and stops on anything but `quick`, so a misread `--quick` over a full SPEC meets
that stop. It cannot tell a typed `--quick` from a misread one over a SPEC you already approved as quick.

The unattended loop has the same mode (6.28.0), without the human gate:

```text
/pharn-loop --quick fix the off-by-one in the pagination cursor
```

The model writes **and** approves the quick SPEC, so nobody is told the trade before the run; an intent that does
not fit a quick SPEC stops the run (`blocked: not-quick`) instead of widening into a full one. Every iteration skips
`/pharn-regress`'s base-and-head comparison and keeps its scope check, and the stop is decided over `/pharn-verify`'s
verdict alone — in a table the SPEC's pinned kind chooses, never the flag. Its green is `STOP_GREEN_QUICK`, which is
not `STOP_GREEN`; the record (`LOOP.md`, `mode: quick`), the commit message and the summary name the mode and list
what was not checked. It writes `cost.json` but no `RUN-REPORT.md`.

### Running /pharn-loop in a container

An unattended `/pharn-loop` runs your project's tests and the code its build wrote with nobody watching, and PHARN
cannot sandbox the shell it uses ([`pharn/LIMITS.md`](../pharn/LIMITS.md) §6). So since 7.1.0 the loop's first step,
`pharn/floor/check-run-isolation.mjs`, refuses to start (`blocked: not-isolated`) unless it finds a container marker
(`/.dockerenv`, `/run/.containerenv`, a container runtime in `/proc/1/cgroup`, a dev-container, Codespaces, Gitpod
or GitHub Actions variable, or `PHARN_ISOLATED=1`) and none of the credentials it lists (`~/.ssh`, an SSH agent, gh,
git credentials and helpers, `.netrc`, AWS, npm tokens and a few deploy-platform tokens). Pass
`--accept-host-execution` before the description to run anyway; the record, the run report and the commit message
then say so. The full lists and their reasons are in
[`loop-record.md`](../pharn/pharn-contracts/loop-record.md), "The isolation field".

The check reads a fixed list, so it is not proof of isolation. A credential it does not list (a project `.env`, a
keychain, a cloud metadata endpoint) is not seen. A container it does not recognize (containerd or Kubernetes on
cgroup v2, where `/proc/1/cgroup` reads `0::/`) needs `PHARN_ISOLATED=1`, which is your assertion, not a detection.
Claude Code's own credential (`ANTHROPIC_API_KEY`) is always present, so a compromised run can still send data out
through it.

An example, illustrative and **advisory**: no file in this repository builds or checks it. It mounts only the
repository and passes only the model credential:

```bash
docker run --rm -it \
  -v "$PWD":/work -w /work \
  -e ANTHROPIC_API_KEY \
  -e GIT_AUTHOR_NAME="pharn-loop" -e GIT_AUTHOR_EMAIL="pharn-loop@localhost" \
  -e GIT_COMMITTER_NAME="pharn-loop" -e GIT_COMMITTER_EMAIL="pharn-loop@localhost" \
  node:24 bash -c 'npm install -g @anthropic-ai/claude-code && claude'
```

Git gets its identity from the environment, not from a mounted `~/.gitconfig`. A mounted config would bring its
credential helper (refused as `cred:credential-helper`) and its signing settings: with `commit.gpgsign=true` and no
signing key in the container, the loop's green commit fails and the run ends `not committed: commit failed`. Inside
the container, run `/pharn-loop <description>` as usual, in an interactive `claude --permission-mode auto` session or
headless with `claude -p --permission-mode auto`. Both forms are measured, outside a container: the interactive one
completed a `--quick` loop with its stage agents in the background (PHARN 7.1.1, Claude Code 2.1.310), and the headless
one ran its stage agents in the foreground but stopped at the entry check (6.73.2, which sent `run_in_background:
false`; 7.1.1 sends no such parameter, and no full headless loop has run since). In a GitHub Actions job (PHARN 7.35.0,
Claude Code 2.1.333) a no-model preflight measured how a headless run starts there, not a run itself: see
[Running a fix from CI](#running-a-fix-from-ci). The green branch it commits lives
in the mounted repository. The loop pushes nothing; the optional publish step below does, when you run it.

### Publishing a green branch

Since 7.28.0, `pharn/floor/loop-publish.mjs` pushes the branch a green `/pharn-loop` run committed and opens a **draft**
pull request against the repository's default branch. It runs no model. You run it yourself, after the loop's session
has ended, from the project root. The run's summary prints the line with the real branch name:

```bash
node pharn/floor/loop-publish.mjs --feature <name> --branch pharn-loop/<name>
```

It reads the document the loop's closeout keeps (`pharn/.run/pharn-loop/<name>/closeout.json`) and does nothing unless
that document says `committed <branch>` with a green decision, a GREEN decision check, fresh evidence and a GREEN
record check. The branch you name must be the one it names, byte for byte. Before anything goes over the network it
also checks, on your machine, that the branch still points at the commit the closeout made, that `LOOP.md` is the
committed one and that `check-loop-record.mjs` passes. It refuses inside a Claude Code session (when `CLAUDECODE` is set)
and while any PHARN run marker is present under `pharn/.run/`. The session check catches an accidental run from the
session that just closed the loop. A session that unsets the variable gets past it.

When every check passes it makes three network calls, in this order:

1. It looks up the repository's `agent` label by its exact name (`gh api graphql`, a read, before anything is
   pushed), so the label is found however many labels the repository has. This also checks that `gh` works.
2. It pushes that one commit to `refs/heads/<branch>` on `origin`, without force.
3. It runs `gh pr create --draft`, with `--repo` set to `origin`'s repository and the `agent` label only when the
   repository already has it.

It never merges, never pushes another ref, never creates a label, and has no option that turns the draft off. The
title is always `pharn-loop: <name>`, built from the checked slug and nothing else. The body is a fixed header
followed by the committed `RUN-REPORT.md`. A `--quick` run renders no report, so the body is then the header and the
line "No RUN-REPORT.md: a quick run renders none." and the summary's `report` reads `absent`. Exit `0` means published, `2` means refused with nothing pushed, `3` means the push
failed, and `4` means the branch was pushed but the pull request failed. After a `4`, running the same line again is
safe.

**The token.** `loop-publish.mjs` never reads a token. `git` and `gh` use whatever you have configured, for example
`GH_TOKEN` with `gh auth setup-git` as git's credential helper. That token needs **Contents: read and write** and
**Pull requests: read and write** on the one repository, and nothing else. A fine-grained token can be scoped that way.
The publish step's own credentials do the push. Never put them in the loop's environment. Outside GitHub Actions the
loop's entry check counts `GH_TOKEN`, `GITHUB_TOKEN` and gh's own credentials. Inside GitHub Actions it does not count
`GITHUB_TOKEN` (7.3.0), and it does not see a token a checkout step stored in git's config. So in CI, keeping the
model's job free of a push token is the workflow's job, not the floor's. Use `permissions:` that grant no write, a
checkout with `persist-credentials: false`, and no token in that step's environment. Then run the publish step as a
separate job. With only those permissions, a branch that changes `.github/workflows/` cannot be pushed, because GitHub requires the
workflows permission for that. This is intended.

What it checks is agreement, not provenance. The closeout document is git-ignored state that a shell command can
rewrite, so a forged document that agrees with the branch and the record passes. A repository pre-push hook runs during
the push. The pull request is a draft so that a person reviews it before it is marked ready.

### Running a fix from CI

Since 7.34.0 PHARN ships a GitHub Actions workflow template, `pharn/floor/fix-workflow.yml`. When you dispatch it for
one pharn.dev incident, it runs `/pharn-loop --fix` and opens a draft pull request if the run is green. The live
dispatch is **unmeasured**: no run of it has happened yet. It needs the pharn.dev route that serves a fix task
(pharn-app CORE-508, not live yet); `/pharn-loop --fix <task-file>`, which it runs, shipped in 7.35.0 (CORE-655).

What is measured (2026-12-06, PHARN 7.35.0, Claude Code 2.1.333, `ubuntu-latest`): a copy of the template in a fixture
repository, its fetch job reading a committed task in place of pharn.dev, dispatched before any model credential was
set. In the fix job, before the model step, the steps got no `GITHUB_TOKEN`, no `GH_TOKEN` and no git
`http.*.extraheader`; PHARN's isolation check read `ISOLATED` with `env:GITHUB_ACTIONS` as its only evidence; and
`claude -p --permission-mode auto` started headless with `/pharn-loop` loaded, then stopped because it had no
credential. A full headless fix run, its stop decision, its cost and its duration are **not measured** yet: that run
needs the GitHub setting below, and it is tracked as #531
([the record](../.dev/features/headless-fix-e2e/RECORD.md)).

pharn-cli installs the template below `pharn/` with the rest of the floor and never writes into `.github/`, because an
installer that adds a workflow could run code in your CI. Copy it yourself, from the project root:

```bash
mkdir -p .github/workflows && cp pharn/floor/fix-workflow.yml .github/workflows/pharn-fix.yml
```

The workflow has one input, the incident id, and three jobs. Each runs `pharn/floor/fix-workflow.mjs` in one mode:

1. **`fetch`** (no model; `contents: read`, `id-token: write`). Before the CLI makes any git, OIDC or task request it
   checks the id against `^[A-Za-z0-9_-]{1,64}$` and that the run is on the default branch. The job's checkout of the
   default branch runs before that. It then stops if `origin` already has a
   `pharn-loop/` branch for this incident. Otherwise it fetches the fix task from pharn.dev with the job's OIDC token,
   checks it against the fix-task schema and hands it to the next job as a file.
2. **`fix`** (the model; `contents: read` only). It runs `claude -p "/pharn-loop --fix pharn/.run/fix-workflow/task.json"`
   with your model key. The task reaches the loop as a file path, never as text on a command line. This job has no
   permission that can write to the repository, no `id-token` permission, a checkout with `persist-credentials: false`
   and no GitHub token in any environment. A process on a GitHub-hosted runner can read what the runner holds for its
   own job, so the `permissions:` block is the limit that counts: any token this job could reach can only read. After
   the loop it bundles the green branch and the run's closeout document and isolation witness for the last job.
3. **`publish`** (no model; `contents: write`, `pull-requests: write`). It checks out the default branch, checks that
   the handed-off run's feature is this incident's slug, adds a worktree on the handed-off branch and runs
   `loop-publish.mjs` from its own checkout, never from the model's branch. Git runs with hooks and the git-lfs filter
   turned off, so neither runs while the branch is checked out or pushed. A branch can select a filter in
   `.gitattributes` but cannot define one, so only a filter the runner itself configures could still run; GitHub's
   images configure git-lfs only.

**One model run per incident.** The concurrency group allows one run per incident at a time and never cancels the
running one. GitHub keeps at most one waiting run per group, and a newer dispatch replaces a waiting one. A queued second
dispatch stops in `fetch` once the first has pushed its branch, before any model runs. A first run that ended blocked
pushed no branch, so a later dispatch retries. A run whose push succeeded but whose draft pull request failed
(`loop-publish.mjs` exit 4) left its branch on `origin`. A later dispatch then stops at `already-published` and does not
retry the pull request.

**Retrying the pull request.** Use **Re-run failed jobs** on that run within 7 days. That is the handoff artifact's
`retention-days` in the template; GitHub allows re-runs for 30 days. Only `publish` runs again, with the same commit and
the same artifacts, so no model runs. Its push of the same commit changes nothing, and it then opens the draft. If
`origin` holds a commit on that branch that the run's commit does not build on, the push is not a fast-forward: it is
refused (no force push) and no pull request opens. If it holds an older commit that the run's commit builds on, the push
is a fast-forward, which git does not refuse for that reason, and the step goes on to open the draft. With the same
commit or an older one, the push or the pull request can still fail for another reason (exit 3 or 4). The suite pins
the same-commit and the diverged case, not the fast-forward one; GitHub's re-run behaviour comes from its documentation and
has not been measured in a live run. **Re-run all jobs** runs `fetch` again, which stops at `already-published`.
After 7 days, open the draft pull request from the branch by hand.

**Setup.** Add a repository secret named `ANTHROPIC_API_KEY`. A team that uses a Claude subscription can change the
loop step to `CLAUDE_CODE_OAUTH_TOKEN` instead; the template uses one secret. Turn on Settings → Actions → General →
"Allow GitHub Actions to create and approve pull requests". A pull request opened with the job token does not start
any workflow run of its own (GitHub's rule), so run your checks on the draft by hand or by pushing to it.

**What it does not cover.** Claude Code is installed with `npm install --global` at a pinned version. Update the pin on
purpose. A global install is not locked by `package-lock.json`, so the template trusts the npm registry to serve the
published bytes for that version. The bundle and the closeout document come from the model's job, so `publish` checks
that they agree with each other, not who made them. The person who reviews the draft is the gate.

## Capability coverage

Capabilities are named for the problem they inspect, not the framework they run in. Grillers interrogate
a **plan** before implementation; lenses read **code** after implementation or during standalone review.

**Grillers** — a11y, architecture, comprehension, coupling, documentation, error-handling, i18n,
migrations, observability, performance, privacy, security, testability.

**Lenses** — injection, SSRF, path traversal, insecure crypto, unsafe deserialization, secrets in code,
input validation, hallucinated APIs, missing `await`, missing timeouts, null dereference, off-by-one,
race conditions, resource leaks, swallowed exceptions, missing error handling, n-plus-one queries,
duplicated logic, copy-paste drift, magic values, placeholder-as-done, and a trust fence.

Every capability ships with eval cases and expected outputs. The floor refuses a capability whose
declared rules are not exercised by at least one eval.

This section is a tour, not the authoritative inventory. The drift-guarded lists are generated from the
repository: [`docs/capabilities/`](capabilities/README.md) and the
[current-state block](../README.md#pharn-builds-pharn) in the README.
