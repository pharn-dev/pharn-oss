# BUILD — loop-fix-wiring (CORE-655)

- feature: loop-fix-wiring
- skills_version: 7.34.0
- floor: `node pharn/floor/validate.mjs .` GREEN (37 capabilities)

`/pharn-loop --fix <task-file>` is wired: the new fix part `.claude/commands/pharn-loop-fix.md` (`part: fix`, spliced by
`command-family.mjs` at the end of `## Fix mode`), the `## Fix mode` pointer and S19/S20 rows in `pharn-loop.md`, the
fix-task paragraph in `/pharn-spec` Step 3, AC-1's regression-test advice in `/pharn-test`, `incident unverifiable` and
the incident claims in the close part, `fixIncident` + `incidentTrailers` in `loop-closeout.mjs`, `## Incident` in
`render-run-report.mjs`, two `BLOCKED_IDS`, and `pharn/floor/fix-run-fixture.test.mjs` driving the chain over scratch
projects (real intake/witness/render/check-spec, a real run-gates red run, a real commit parsed by git). Every file
written is in the plan's `## Files`; every stale "no command runs it yet / 534b" sentence the plan named is corrected.

## Decisions taken during the build

- **Deviation from the plan: fix-ness is decided by `isFixRun`, not by `--check-spec`'s exit 3.** The plan had the
  closeout run `fix-task.mjs --check-spec` on every quick green stop and treat exit 3 as "not a fix run". The build
  decides it first from the run's own state — a witness under `pharn/.run/pharn-loop/<name>/`, or an `incident:` line
  in the SPEC — so a run that is not a fix run spawns nothing new and its closeout steps and commit bytes are exactly
  the 7.33.2 ones (pinned: "a run that is not a fix run spawns no fix-task.mjs"). An `incident:` line with no witness is
  a fix run that cannot verify, so it stops `incident unverifiable` rather than committing a plain quick commit.
- A fix run that decides full-mode `STOP_GREEN` is `incident unverifiable` without spawning the CLI (GATE 1 rec. 3).
- The fixture's intake-before-spec assertion is over the command family text (the order a model obeys, advisory);
  the closeout half runs `closeLoop` with the stubbed runner except the real `--check-spec`. Both reaches are stated in
  the test's header.
- Ceilings re-measured (measured ×1.1, rounded up to 512): `pharn-loop.md`, `pharn-loop-close.md`, `pharn-spec.md`,
  `pharn-loop-fix.md` (command budget) and the `pharn-loop` stage load set (205,687 → 226,304). The trusted docs the
  patch edits are in no stage load set, so applying the patch changes no measured total.
- Local gates first ran against the parent checkout's stale `node_modules` (markdownlint-cli2 0.16.0 against `^0.24.2`,
  3 false MD038 errors); `npm ci` in the worktree fixed it.

## Iteration 2 (after `/pharn-dev-regress` run 1)

Regress run 1 (base `a8cfb1d8`) found two new failures outside the feature, both in
`pharn/floor/frontmatter-core.test.mjs`: its two closure tests list every floor module that reads the frontmatter
fence or calls `frontmatterEntries(`, and `render-run-report.mjs`'s new `isQuickLoop` read LOOP.md's `mode:` through
`frontmatterEntries`. Fixed inside `## Files` rather than by listing a new reader in a test outside it: `isQuickLoop`
now asks `loop-mode-core.mjs` `loopModeOf(dir)`, the one loop-mode reading `check-loop.mjs` decides by (the SPEC's
pinned `spec_kind: quick`; every doubt reads full) — a second mode reading was the L35 smell the closure caught. The
report test now drives the mode from the SPEC and pins that a LOOP.md `mode: quick` alone does not make a run quick.
`loop-mode-core.mjs`'s header ("two readers") is now one reader short: follow-up below.

## Iteration 3 (after the PR's first CI round, PR #530)

Re-anchored after the trusted-doc commit `173b594c`, the manifest commit `725f94d8` and the REVIEW + SHIP commit
`01c9ff0f`, so the baseline holds the human-patched docs. Fixes, all inside `## Files`:

- `pharn-ci`'s diff coverage was 98.76% against 100%. The two uncovered lines were `incidentSection`'s `catch`
  around `readWitnessed`, which returns states and lets only an I/O error propagate, as its contract says. The
  `catch` is removed, so that error propagates from the report too, as it does from the closeout.
- Seven CodeRabbit findings, each checked against the text:
  - S19 quotes `UNUSABLE` lines as well as `REFUSED` lines (`pharn-loop-fix.md`, the S19 row).
  - The summary and the close part say when `--intake` printed no id.
  - The honest line claims the red reproduction only after Step 4, and names the class-and-file match.
  - The S20 row describes a red-run failure, not only AC-1's.
  - `/pharn-spec` Step 1.2 judges a fix run's thin intent on the rendered fragments.
  - `/pharn-test` drives a declared public target instead of calling frame 1 directly, and states the match's bound.

## Iteration 4 (after merging `origin/main` at CORE-537, renumbered to 7.35.0)

The first `npm run check` after the merge failed one test, from #529:
`pharn/floor/fix-workflow.test.mjs` "checkDoc: the green shape passes…". Its green closeout fixture is pinned to
`loop-closeout.mjs`'s `DOC_KEYS`, which this PR extended with `incident`.

- `checkDoc` reads named fields only, so the product code needed no change.
- The fixture gains `incident: ID`, which is what a green fix run's closeout writes.
- The test file was declared in `## Files` first, then the build was re-anchored and the file written through Edit.

Two more CodeRabbit findings from the first review had not been read in iteration 3, because the listing was cut off.
Both are handled here:

- `fix-run-fixture.test.mjs`: the order assertion now requires both steps (`--check-spec` and the commit gate) to
  be present before comparing their indexes. A missing re-check no longer passes as `-1 < n`.
- `loop-closeout.mjs` "non-green fix runs exit 3, not 4" was judged against GATE 1 decision (3). The code is right:
  - a fix run that stops non-green commits nothing under the ordinary `not committed: <decision>`;
  - only the full green token reaches `fixIncident`'s `incident unverifiable`.

  `pharn-loop-fix.md` item 6 said "decided anything but `STOP_GREEN_QUICK`", which overstated the rule. It now names
  the full `STOP_GREEN` and the ordinary non-green outcome, trimmed to stay under the command's byte ceiling.

## Iteration 5 (CodeRabbit's second review, on `0419f4cf`)

`pharn/floor/fix-task.test.mjs` was declared in `## Files` and the build re-anchored before any write. Three findings,
all valid:

- **Major — a fix run that stops before its SPEC could never be retried.** In Step 1a, `--witness` runs before
  `--open`, the isolation check (S15), S15b and the entry gates, and the feature directory only appears at the spec
  stage. A retry therefore picks the same name through `feature-name.mjs --fresh`, and `--witness` refused it as
  `witness-exists` every time.
  - Fix in `fix-task.mjs`: an existing witness is a retry when it checks (`readWitnessed` ok), the staged bytes hash
    to its sha256, and `pharn/features/<name>` does not exist. The staged copy is consumed and the call exits 0.
  - Every other case stays `witness-exists`, and the witness is never rewritten.
  - `fix-task.test.mjs` pins the retry and three negative controls: another task, an existing feature directory, and
    no staged copy.
  - The contract and the CHANGELOG say so.
- **`render-run-report.mjs`: a quick SPEC with no current ledger.** `isQuickLoop` needs the ledger's command, so
  without `cost.json` an older `regression-report.json` was rendered as the verdict. With no current ledger and a
  quick SPEC, the regress line is now n/a: both quick ship and quick loop skip the comparison. A test pins this,
  with a feature-SPEC control.
- **`pharn-loop-close.md`:** the green-fix-run claim now names the class-and-file match instead of "failed for the
  reported error".

## Follow-ups (not in `## Files`)

- `pharn/floor/loop-mode-core.mjs`'s header says `loopModeOf` has two readers; `render-run-report.mjs` is a third.

- `pharn/floor/check-loop-record.mjs`'s comment still says "S1–S18".
- The trusted-doc text (THREAT-MODEL §2 surface 12, §3 row, §5 residual (7); LIMITS §1d bullet, §12) lands through
  `patch-CORE-655-1.py` after verify PASS (L68, L88).
