# SHIP — loop-fix-entry (CORE-534a, 7.29.0)

`/pharn-dev-ship` roll-up for the floor layer of `/pharn-loop --fix` (Linear CORE-534, split at GATE 1 into 534a and
534b). Run by a subagent of the CORE-492 batch orchestrator; the user delegated every owner decision to the
orchestrator.

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md` (first draft `71253ab6`, a full-scope plan with a split proposal).
2. **GATE 1 — a model decision by the orchestrator under the user's delegation, not a human approval:** split approved;
   534a = this floor layer at 7.29.0 against `main`; the instruction-like case is a floor test fixture; the task path
   goes through `pharn/.run/fix-task/path.txt`; names `fix-task-unavailable` and `incident unverifiable`; trusted-doc
   blocks split by what each describes. Plan trimmed to 534a (`add5c5d8`).
3. `/pharn-dev-grill` → `GRILL.md` (20 advisory concerns, 0 blocking-severity); the plan was revised within GATE 1's
   scope before build (`addd3917`, "Revision after grill").
4. `/pharn-dev-build` → `cc08eb51`; floor GREEN.
5. `/pharn-dev-regress` run 1 → `no-regressions`.
6. `/pharn-dev-review` (delegated read-only reviewer over the build) → 0 floor-gate, 6 advisory findings; 5 fixed in
   `06ec37f7`, 1 deferred (`REVIEW.md`, "Dispositions").
7. `/pharn-dev-regress` run 2 (after the fixes) → `no-regressions` (`regression-report.json`).
8. `/pharn-dev-verify` → `PASS` (`verify-report.json`; run 1 was abandoned after its `test` gate when the fixes changed
   the tree, `VERIFY.md` "History").
9. **GATE 2 — pre-approved by the orchestrator under the user's delegation (verify PASS, regress clean, no blocking
   review finding), a model decision, not a human approval.**

## Verdicts

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

Review: `.dev/features/loop-fix-entry/REVIEW.md` (advisory). Grill log: `.dev/features/loop-fix-entry/GRILL.md`
(advisory).

changelog-entry: exit 0

lesson: none — no candidate cleared L20's bar: the two P0 overclaims review caught are instances of L33 and L37, which
canon already names; nobody was available to ask at 2b.3 (the run is delegated), and no candidate was carried.

deferred: none

## Trusted docs

Block T5 (`pharn/LIMITS.md` §9, reworded to what 534a ships) goes to the orchestrator as the user-run
`patch-CORE-534-1.py`, handed over only after this verify PASS (L88). It refuses unless `verify-report.json` reads
`PASS`. T1–T4 and T6 describe the fix run and wait for 534b.

**Applied (2026-11-29):** the user ran `patch-CORE-534-1.py` after verify PASS; the orchestrator checked the post-image
(`pharn/LIMITS.md` sha256 `b97933ff45dbae98e9e12827bad6b6d3bacba9c1d13b026fbaea194b4bba05cd`) and deleted the script.
The doc and the regenerated `pharn-install.json` are committed after the verify-report. **Expected, and accepted by the
orchestrator under the user's delegation:** a local `npm run check:reconcile` re-run now reads `ESCAPE` on
`pharn/LIMITS.md` (`denied_by: protect-trusted-paths.cjs`) — the human's patch landing inside this build's open
anchor→reconcile window (L68, L88). It was not reverted and re-applied; the recorded verify PASS predates the patch.

## Decisions after GATE 2 (model decisions by the orchestrator under the user's delegation — not human approvals)

- The five deviations from CORE-533's `DECISION.md` are accepted: `red_run.fix` optional under `ac-tests-lock/7`; a
  body opening with `incident:` reuses `kind-in-body`; `INCIDENT_ID_RE` owned by `spec-template-core.mjs`; an unknown
  key named by position, never echoed; the CHANGELOG's precise "no command invokes the fix-task CLI or writes an
  `incident:` line" with the stated pin-compatibility cost.
- The `check-test-stage.mjs` header fix (`REVIEW.md`, the deferred finding) moves to 534b.
- PR #512's pharn-ci diff-coverage gate (100%) read 97.93%. The orchestrator's instruction was to add tests inside the
  plan's files, and the follow-up commit does that, with two small code changes recorded in `VERIFY.md` ("History").
  `/pharn-dev-verify` was not re-run over it. CI's full `check` job judges that commit.
- The orchestrator directed four follow-ups, all applied in the PR #512 review commit with a test for each.
  - CodeQL alerts #33, #34 and #35 are fixed in the code, not dismissed. Reads go through one descriptor
    (open, then fstat and read that descriptor), every write is owner-only (mode 0o600), and exclusive writes use `wx`.
  - CodeRabbit asked that `red_run.fix.ac` be exactly `AC-1`, with the refusal naming that value.
  - CodeRabbit asked that a witness which cannot be written be removed, keeping STAGED.
  - CodeRabbit asked that overlapping `--witness` runs never half-land. The copy is now an exclusive temporary file,
    renamed only after the witness exists.
- **Rebased twice onto a moving `main`** (as directed): first onto `23944364` (#510, CORE-533), then onto `e1386100`
  (#511, CORE-535, 7.28.0). On the second rebase:
  - the CORE-533 entry stays under main's `7.28.0`, and this PR's `7.29.0` section holds only its own entry, above it;
  - `pharn-install.json` and the README's generated block were regenerated;
  - git merged `pharn/LIMITS.md` itself, with main's CORE-535 human patch in §1d and §6 and this PR's T5 in §9. The
    post-image sha256 is `76951fe018b96bae2741863adc27451fff9e46831ee0b833d79770c063e28f0c`.
    The commit SHAs named above are from before the rebases. The stage verdicts were measured on base `455f9d9b`. Over
    the rebased tree, the gates that ran are the local gates and CI.
- **CodeRabbit's second round on PR #512** (13 threads at `d08ed703`, plus one reply on an older thread) was handled in
  one commit, as directed. Each valid finding has a test:
  - a failed copy rename rolls back the witness and temporary copy;
  - writes loop to the last byte, and a write with no progress fails;
  - STAGED is removed only when it still holds the consumed bytes;
  - the read is bounded at cap + 1 bytes, and a linked run directory is refused on read;
  - the first criterion must be AC-1;
  - an object schema node must declare its properties;
  - the lock's digests must be strings;
  - the L29 rows assert pointers, and the racing test asserts the code;
  - the CHANGELOG calls the match a heuristic, and the contract documents the `bad-value` precedence.
  - declined: the anchored-mutation finding (P7: no stdlib openat; run-writable state per fix-task.md R6);
  - `/pharn-dev-verify` was not re-run: the local gates and CI judge that commit.

_chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is
the human's call at the post-review gate._
