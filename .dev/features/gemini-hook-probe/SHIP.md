# SHIP — gemini-hook-probe

`/pharn-dev-ship` for Linear CORE-642, the Gemini CLI hook probe: it commits the record, kit and evidence of a
measurement that had already finished. Dev apparatus only; no product-surface byte changes.

## Stages, in order

1. **`/pharn-dev-plan`.** Wrote `PLAN.md`, including a comparison of the Linear comments with the evidence. The GATE-1
   halt was reported to the orchestrating agent.
   - **GATE 1 was decided by the orchestrating agent under the user's delegation** (a model decision, not a human
     approval). It approved with changes, recorded in PLAN.md "Decisions at GATE 1": five corrections to state in the
     record's body, ignore entries for the kit and the evidence, four more evidence files, the replay rows and outputs,
     and a three-trial smoke test of the committed kit. The plan was amended before the build's anchor, every new path
     on its own `## Files` line (24 paths).
2. **`/pharn-dev-grill`.** `check-plan-lessons.mjs` exited 0 (12 cited ids). The interrogation raised 2 advisory
   concerns, both handled in the build (`GRILL.md`): the host name joined the forbidden strings, and the smoke test
   recorded `stat` size and modification time of every entry in `~/.gemini/` before and after.
3. **`/pharn-dev-build`.** Build note: a copy-and-scrub script (gitignored, not committed) wrote the 11 kit files and
   the 9 evidence files from the scratch root and the archive, asserting each kit replacement matched exactly once with
   the surrounding bytes equal to the measured file, and refusing on any forbidden string. Then the smoke test ran
   (`RECORD.md` §10), then `RECORD.md`, the two ignore entries and the CHANGELOG entry were written. Step 2b ran as
   explicit per-path prettier and markdownlint calls (the pinned `xargs` forms are refused in this isolated worktree);
   the kit and evidence are prettier-ignored, and ESLint over the kit reports every file ignored. `validate.mjs` exited
   0 (`FLOOR: GREEN — 37 capabilities`). Three `RECORD.md` sentences were corrected later, during regress, under the
   build scope re-set from the plan (see `REGRESSION.md`).
4. **`/pharn-dev-regress`.** `no-regressions` (`regression-report.json`, `REGRESSION.md`); base `HEAD` `51e7efe2`, 7477
   tests passed on both sides.
5. **`/pharn-dev-verify`.** PASS (`verify-report.json`, `VERIFY.md`); `reconcile` CLEAN.
6. **`/pharn-dev-review`.** GREEN: 0 floor-gate findings, 2 advisory (`REVIEW.md`).

**GATE 2 was decided by this agent under the orchestrator's delegation** (a model decision, not a human decision).
The decision was **merge-ready, no fix**: neither advisory finding changes a measured fact. The first (the ignore
comments say the kit changed "only in the root lookup", where `run.mjs` also gained the `PROBE_ROOT` environment line)
is left as written because both comments point at `RECORD.md`, whose §10 lists that line; fixing two comments would
cost another full verify run. The second (`@REPO` in `rows-captured.json`) is already stated in `RECORD.md` §10.

The merge itself is not this run's: a pull request is opened and left unmerged, with no auto-merge.

## Deviations from the brief and the plan

- The kit is excluded from prettier and ESLint, and the evidence from prettier (approved at GATE 1).
- `run.mjs` gained one line beyond the root lookup: `PROBE_ROOT` in the environment the CLI is launched with, so the
  hooks and the MCP server can read it. A hook started by the committed kit sees 21 variables, not 20.
- The first smoke attempt stopped before Gemini CLI started, because the new root had no `state/` directory
  (`run.mjs` writes `state/current-case` without creating it). The second root was set up with `kit/` and an empty
  `state/`; the kit was not changed. `RECORD.md` §10 says so and tells a reader to create `state/`.
- `trials.json` also carries each trial's start time, and `cli-output.json` carries the a6 migration command's own
  output (`pre`).
- The host name was added to the forbidden strings (grill).
- The record's d7 correction gives three generic stderr lines and lists d1, d2, d3a, d3b, d5, d8 and d9. The reply
  posted on Linear quotes two of the lines and names d1, d2 and d5; the evidence holds the third line (the same text
  without its `[WARNING]` prefix) and the other cases.

## Scrub proofs (run after every file of the feature existed except this one, then again over the finished tree)

- The macOS user name, the home-directory prefix, the per-user temp directory segment and the host name (each built
  at run time from `id -un`, `id -u` and `hostname -s`, never typed): 0 files in `.dev/features/gemini-hook-probe/`,
  and none in the lines this branch adds to `CHANGELOG.md`, `.prettierignore` and `eslint.config.mjs`.
- Raw UUIDs: 0; `<uuid>` placeholders: on 131 lines of `evidence/hook.jsonl`.
- Discoverable agent files (`.gemini`, `.claude`, `GEMINI.md`, `AGENTS.md`, `CLAUDE.md`, `settings.json`) below the
  feature directory: 0. Symlinks: 0.
- Temp paths (`/private/tmp`, `/var/folders`): hits only where `PLAN.md` and this file describe the check.
- Credential shapes (Google API key and OAuth token prefixes, GitHub token prefixes, private-key headers,
  `refresh_token`, `access_token`): hits only in this file's line describing the check.
- `hook.jsonl` has 262 lines, each the measured line scrubbed in place; `RECORD.md` §10 holds its measured sha256 and
  each kit file's measured and committed sha256.

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

## Pointers

- Review: `.dev/features/gemini-hook-probe/REVIEW.md`. Grill (advisory): `.dev/features/gemini-hook-probe/GRILL.md`.
- The record: `.dev/features/gemini-hook-probe/RECORD.md`. Its recommendation is to tell Gemini users the guards do
  nothing there, and not to ship Gemini wiring on the strength of this probe.

changelog-entry: exit 0

lesson: none — the review proposed no candidate; the one recurring point (the writes-scope guard not recognising the
desktop session's scratchpad) is a product follow-up already listed in `RECORD.md` §9, not a lesson about building
PHARN.

deferred: none

_Chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate._
