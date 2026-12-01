# SHIP — guard-nul-parity

`enforce-writes-scope.cjs` denies a write whose payload path holds a NUL byte, as `protect-trusted-paths.cjs` has since
6.73.1; the 7.33.1 parity exception in `guard-pathless-write.test.cjs` is gone; `pharn/LIMITS.md` §7 names the row as a
write-call deny; release 7.33.2.

## Stages, in order

1. `/pharn-dev-plan` → `PLAN.md`, GATE 1: the maintainer answered "accepted. go!" (plan as written, LIMITS clause in).
2. Human patch 1: the maintainer ran `apply.mjs` (sha256 `f8ed8c49…`); both targets `cmp`-equal the scratch proof;
   committed alone as `cd02db2a`, before build Step 0 (L68, L88).
3. `/pharn-dev-grill` → `GRILL.md` (4 advisory concerns; G1, the in-scope NUL row and the wider CHANGELOG wording, and
   G3, the NUL fixed-text test, were acted on inside `## Files`).
4. `/pharn-dev-build` → anchored after `cd02db2a`; 6 declared files written; `validate` GREEN.
5. `/pharn-dev-regress` run 1 → base `cd02db2a`; `no-regressions`.
6. `/pharn-dev-verify` run 1 → PASS; reconcile CLEAN.
7. `/pharn-dev-review` → 0 floor-gate findings; 3 advisory (1 important: the LIMITS clause lacked "write call").
8. GATE 2 (first): the maintainer chose "Fix in this PR".
9. Human patch 2: the maintainer ran `apply2.mjs` (sha256 `3bd7d618…`, refuses without verify PASS, L88); both targets
   `cmp`-equal the scratch proof; committed alone as `0e4adda5`.
10. `/pharn-dev-build` re-run → re-anchored after `0e4adda5`; test, CHANGELOG, NOTES updated, manifest regenerated, all
    inside the same 6 declared files; `validate` GREEN.
11. `/pharn-dev-regress` run 2 → base `0e4adda5` (L89); `no-regressions`.
12. `/pharn-dev-verify` run 2 → PASS; reconcile CLEAN.
13. `/pharn-dev-review` re-review → the 3 advisory findings fixed, no new finding.

Run ended at GATE 2. The verdict lines below are run 2's, the run the committed reports hold.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: none — the one defect review found (the LIMITS clause's missing "write call" qualifier) is L37's existing shape,
caught by L37's own remedy at review; no new failure mechanism clears L20's bar.

deferred: none

## For the GATE 2 decision

- Findings: `REVIEW.md` (advisory, all fixed; nothing there gates). Grill concerns: `GRILL.md`. Measurements:
  `NOTES.md`.
- `check:surface-bump`, `check:ship-record` and `check:changelog-entry` are GREEN against `origin/main` `f9431d27`,
  which has not moved during the run.
- Nothing is pushed and no PR exists. The two human patches are committed (`cd02db2a`, `0e4adda5`); the build's files
  and the feature directory are uncommitted on `przemek/guard-nul-parity`.

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is the
human's call at the post-review gate.
