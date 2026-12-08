# SHIP — fix-publish-retry

Stages run, in order: `/pharn-dev-plan` → GATE 1 → `/pharn-dev-grill` → `/pharn-dev-build` → `/pharn-dev-regress` →
`/pharn-dev-verify` (run twice, see below) → `/pharn-dev-review` → GATE 2.

## Gates (delegated model decisions, not human approvals)

- **GATE 1.** The first PLAN (`2e6461c4`, a republish design) was **not approved as written**. The orchestrator
  issued a correction under the user's delegation: settle Q6 (re-run failed jobs) first and prefer the smallest
  change. That correction was an orchestrator decision, not a human approval. The stage agent (a model) then chose
  **option A**: no code change, a test pinning `--publish` over an origin that already holds the branch, and
  corrected wording, as a 7.37.2 patch. It rewrote the PLAN (`209cae03`) and built it without a second GATE 1
  stop, as the correction allowed.
- **GATE 2.** Delegated to the stage agent by the brief: if verify is PASS and regress is clean, commit, push,
  open a PR against `main` and drive its CI green, **without merging**. This is a model decision under delegation,
  not a human approval. The merge decision stays with the human. Per the brief, the 7.37.1 PR
  (`loop-publish-followups`) merges first and this branch then merges it in.

## Verdict block

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

changelog-entry: exit 0

lesson: none — nothing here is a recurring failure (P7). The one oddity, a test stub written to fit a sibling branch
still in flight, is a one-off.

deferred: none

## Notes

- **Verify ran twice.** The first run passed (stamp `042c9ee4…`). After it, the test stub was made to answer both
  forms of loop-publish's label read, so the 7.37.1 branch's GraphQL read keeps these tests green, and one
  `CHANGELOG.md` sentence was corrected. All gates were re-run from `init`. The recorded verdict is the second run's
  (stamp `d5d2c7c6…`).
- **Regress ran before those two edits.** Both are inside the feature's declared files (`fix-workflow.test.mjs`,
  `CHANGELOG.md`), so the outside comparison they could affect is unchanged. The second verify's full `npm test` is
  green.
- **Compatibility with 7.37.1.** With this branch's test diff applied over `loop-publish-followups` (`62024fde`), the
  file's 27 tests pass, measured in a scratch worktree.
- **Merged `origin/main` after #539 (7.37.1) landed, and verified a third time.** The coordinator asked for this on
  2026-12-08. #539 merged as `95f20f26` and was merged into this branch as `d5ba3e6c`: no rebase, no force-push.
  - Main's `[7.37.1]` CHANGELOG section was kept byte-for-byte, checked with `cmp` against `origin/main`. It sits
    below this branch's `[7.37.2]`.
  - `SKILLS_VERSION` and the README badge stay 7.37.2. `pharn-install.json` was regenerated with
    `npm run docs:generate`, not merged by hand.
  - The re-run tests' gh stub dropped its legacy `gh label list` arm and now expects `api graphql`.
  - Verify was re-run from `init` without re-anchoring: **PASS**, stamp `42593219…`. reconcile came back CLEAN, with
    #539's 19 paths classified `merged`. That third run's verdict is the one recorded in the block above.
  - The per-PR checks against `origin/main` (`95f20f26`) all exited 0: `check:changelog-entry`, `check:changelog`,
    `check:surface-bump` and `check:instruction-growth`. `check:ship-record` was run after this file was committed.
  - Regress was not re-run. The merge brought only upstream bytes, which `reconcile` classifies as `merged`, and the
    third verify's full `npm test` over the merged tree is green.
- Review: `.dev/features/fix-publish-retry/REVIEW.md` (GREEN, 0 floor findings). Grill:
  `.dev/features/fix-publish-retry/GRILL.md` (advisory).
- No trusted-doc change is proposed: option A needs no edit to `pharn/THREAT-MODEL.md` or `pharn/LIMITS.md`.

The chain ran, and the named floor verdicts are as shown. This is NOT a judgment that the increment is good or wise;
that is the human's call at the post-review gate.
