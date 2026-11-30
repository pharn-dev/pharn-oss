# SHIP — sandbox-ps-free-liveness (Linear CORE-615)

Stages run, in order: `/pharn-dev-plan` → GATE 1 → `/pharn-dev-grill` → `/pharn-dev-build` → `/pharn-dev-regress` →
`/pharn-dev-verify` (attempts 1 and 2 FAIL, environmental — see below) → `/pharn-dev-review` → GATE 2 (fix) →
`/pharn-dev-build` (fix round) → `/pharn-dev-regress` → `/pharn-dev-verify` (attempt 3) → `/pharn-dev-review`
(re-review of the delta). The run ended at **GATE 2**. The verdicts below are the fix round's.

**Both gates were decided by the orchestrator (a model) under the user's delegation, never by a human.** GATE 1: the
orchestrator approved the plan with two conditions — (a) a plan line on whether stage-direct's and run-gates'
degraded no-`ps` paths are hit by a normal sandboxed loop (answered in `PLAN.md`: no, only after a crash or a pid
reuse), (b) tests leave no process behind on failure and are load-tolerant (bystanders started through an exiting
launcher and killed by group in `finally`, each with a 180 s self-exit; seq-based beat check, until-loops with
ceilings). Its answers: stage-direct stays degraded, run-gates' macOS reap stays degraded with the Linux `/proc` route
a named follow-up, version 7.31.1 (now 7.32.2, below). GATE 2: pre-decided as "fix every review finding that is a real defect, then
ship"; the fix round below resolved them.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

- Grill (advisory): `GRILL.md` — four concerns (worker error handling, polling for the first beat and a 10 s window,
  an L80 fixture with `pharn/.run/` visible to git, a guarantee-audit wording), all folded into the build before the
  anchor (`PLAN.md` § Grill folded in).
- Build: the beat worker and its two-read decision, the `ps`-free gate-group route through run-gates' `lock.child`
  read after the freeze, headers, ★ AC1 (no `ps` on PATH; a non-executable `ps`), ★ AC2 (never signalled without a
  verifying beat; the positive twin signalled), the L80 fixture, core unit tests, the guide line, the version bump, the badge,
  the regenerated `pharn-install.json`, the CHANGELOG section. L60 negative control: with the beat route disabled AC1
  went red. Floor: `validate.mjs` GREEN (exit 0).
- Regress (base `66c487cf`): round 1 and round 2 both `no-regressions`; round 2 per test 7,325 passed / 0 failed on
  both sides (`REGRESSION.md`, `regression-report.json`).
- Verify: attempt 1 FAIL — `lint:md` red on two untouched plans because this worktree had no `node_modules` and `npx`
  used the main checkout's stale markdownlint-cli2 0.16.0; fixed with `npm ci`, re-run. Attempt 2 FAIL — one
  load-timing test (cache AC3, a 1000 ms per-gate timeout at load 145); fixed in the fix round inside `## Files`.
  Attempt 3 PASS, all seven gates exit 0 (`VERIFY.md`, `verify-report.json`). No verifiers registered.
- Review (advisory): `REVIEW.md` — 0 floor-gate findings; the important P2 finding (the beat is weaker than `ps`
  against a forger: its pid is self-reported) and the P0/P1 findings were fixed in the fix round; two minors deferred.

- After the run: `origin/main` moved to `a3e080f8` (CORE-616, 7.32.0, #520 — `base-worktree.mjs`, `stage-regress*`,
  `render-regression.mjs`, none of this increment's files). It was merged into the PR branch (no rebase), main's
  `[7.32.0]` section kept byte for byte, and this release renumbered 7.31.1 → 7.32.1 (SKILLS_VERSION, badge,
  CHANGELOG section, code and test comments, the guide line; `pharn-install.json` regenerated). `PLAN.md` keeps the
  7.31.1 it was approved with (its Q3 named the renumber). The verdicts above were measured before the merge; the local
  gates and the four per-PR gates were re-run on the merged tree.
- `origin/main` moved again, to `05e0cb81` (CORE-617, 7.32.1, #522 — `render-review.mjs`, `check-review-assignments.mjs`,
  none of this increment's files). Merged the same way, main's `[7.32.1]` section kept byte for byte, and this release
  renumbered 7.32.1 → 7.32.2 everywhere it is this increment's; the local and per-PR gates were re-run again.
- CI on the merged head: the pharn-ci diff coverage gate read 99.11% (222/224); the two uncovered added lines were
  `startBeat`'s catch (a Worker that cannot be created). One test was added in `entry-gates.test.mjs` (inside
  `## Files`, test-only, no production byte changed): a preload makes `new Worker` throw, and the run still decides
  green with no beat. Its lines were checked covered locally in the lcov output; the entry-gates suite and the per-PR
  gates were re-run before the push.
- Post-PR fixes, after every check was green on `69371610` (`REVIEW.md` § Post-PR review items): CodeRabbit's
  `killRunner` finding was a real defect (a failed re-listing dropped earlier-frozen descendant groups from the TERM +
  CONT set and widened the no-listing KILL) — fixed in `entry-gates.mjs`, with a test that failed before the fix; and
  CodeQL's four `js/bad-code-sanitization` alerts on the test's bystander program — the program is now a constant that
  reads argv. Both inside `## Files`; the release stays 7.32.2. The verdict block above predates these two fixes: the
  entry-gates suite, the local gates and the four per-PR gates were re-run on them, and CI re-ran in full; the dev
  regress and verify stages were not re-run (orchestrator's instruction for post-PR review items).

changelog-entry: exit 0
lesson: none — the run's one recurrence-prone failure (an isolated worktree without its own `node_modules`, so `npx`
used another checkout's stale devDeps) is an environment fact with no promotable mechanism and no prior canon
occurrence.
deferred: a no-`ps` test of `--start`'s supersede (shares `killRunner`); one owner for the `lock.child` name (run-gates'
`childPath`, not exported); follow-ups `run-gates-proc-start-time` and `stage-direct-ps-free-liveness` (PLAN.md).

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate.
