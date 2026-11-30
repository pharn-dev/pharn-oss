# PLAN — orchestrator-share-record (Linear CORE-597)

- spec_id: none (a direct task in the CORE-584 batch; no `/pharn-dev-ship` run)
- applied_lessons: none

A direct, apparatus-only task. This file exists to declare the writes-scope (`set-writes-scope.cjs --from-plan`) for the
two paths outside the default-safe-set, and to say what the task wrote. No `/pharn-dev-ship` stages ran over it.

## Goal

Record the orchestrator's share of weighted cost in run 2 of `.dev/measurements/loop-real-run-7.22.0-2026-11-23.md`
against CORE-113's first reopening condition (`.dev/features/loop-driver-spike/RECORD.md` §7), re-derived from the
committed evidence bundle and the machine-local transcript, with the commands that produce each figure. It does not
reopen CORE-113.

## Files

- `.dev/measurements/orchestrator-share-7.22.0-2026-11-29.md` — the record: both readings, the commands, why they
  differ, which one the condition names, n = 1, the verdict, what CORE-321 can cite — layer: dev apparatus
- `.dev/features/orchestrator-share-record/share.mjs` — the read-only derivation script (cost, tokens and transcript
  modes) over `pharn/floor/transcript-core.mjs` and `pharn/floor/render-cost-ledger.mjs` — layer: dev apparatus
- `.dev/features/orchestrator-share-record/PLAN.md` — this file — layer: dev apparatus
- `CHANGELOG.md` — one dated `[Unreleased]` entry, no `SKILLS_VERSION` bump — layer: repo meta

## Lessons

`applied_lessons: none` — the task changes no checker, guard or shipped text; it computes figures from recorded counts.
