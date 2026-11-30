# SHIP — instruction-total-budget (Linear CORE-595)

Stages run, in order: `/pharn-dev-plan` → GATE 1 → `/pharn-dev-grill` → `/pharn-dev-build` → `/pharn-dev-regress` →
`/pharn-dev-verify` → `/pharn-dev-review` → GATE 2.

- **GATE 1 (plan acceptance):** decided by the batch orchestrator under the user's delegation ("you make all decisions,
  do not ask me"). All six plan decisions were accepted as proposed. This is a model decision made under delegation, not a
  human approval.
- **Human-only edit:** the user ran the apply script for `pharn/LIMITS.md` §3e/§3f after GATE 1 and before build Step 0. The orchestrator verified post-image sha256 `0d60ca4d4c3563b94d60708e249d9522d87e9be11d92af04953fc4d396cfbf46`.
  The agent committed the doc alone (`97c52828`) before the anchor, so `reconcile` read no escape.
- **GATE 2 (post-review decision):** delegated to the agent by the orchestrator's brief. The floor verdicts below are
  green, so the decision is to open the pull request. This is a model decision under delegation, not a human approval.
  Nothing is merged by this run.

verdict-grill: exit 0
verdict-build: exit 0
verdict-regress: no-regressions
verdict-verify: PASS
run-ended: GATE 2

- Grill: `GRILL.md` — 3 advisory concerns, 0 blocking-severity.
- Review: `REVIEW.md` — 0 floor-gate findings, 2 minor advisory findings.
- Regress: the base side was red on two install-manifest equality tests. They are pre-existing: the base commit carries
  the human-applied doc without a regenerated `pharn-install.json`. Both pass at head, and there are no new failures.

changelog-entry: exit 0

lesson: none — the L68/L88 pre-build route for the human-only patch worked as prescribed; nothing recurrence-prone
failed.

deferred: none

## After GATE 2 — merging `origin/main`

`origin/main` moved during the run, to `c58b023c` (7.29.1, CORE-598 and CORE-594). It was merged with `git merge`,
with no rebase. `SKILLS_VERSION` stays 7.30.0. Main's CHANGELOG sections are kept byte for byte, and its one
`[Unreleased]` entry (CORE-594) moved into the 7.30.0 section, as CONTRIBUTING requires of a bumping PR.
`pharn-install.json` was regenerated. `pharn/LIMITS.md` now holds both human-applied edits (§3e/§3f here and §3g from
CORE-598), merged by git with no conflict. The verdicts above were measured before the merge. Afterwards,
`check:changelog-entry`, `check:surface-bump`, `check:ship-record`, `docs:check`, `check:changelog` and `check:badge`
are GREEN. A local `check:reconcile` now reads `pharn/LIMITS.md` as an escape, because the merged bytes equal neither
side's, and lists main's other files under `merged`. That is expected after a merge (reconcile has no attribution), and
the baseline was not touched. CI runs reconcile on a fresh clone, where there is no epoch.

chain ran; the named floor verdicts are as shown — this is NOT a judgment that the increment is good or wise; that is the
human's call at the post-review gate.
