# PLAN — fix-retry-diverged-wording (a CodeRabbit comment on merged PR #540)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L33, L37, L64, L75, L87]
- increment: say exactly when a re-run of the fix workflow's failed `publish` job is refused — only when origin's commit on the loop branch is not one the run's commit builds on (the push is not a fast-forward) — in `docs/pipeline.md`, the re-run control test's name and section comment, and a new CHANGELOG entry that corrects the merged 7.37.2 entry.
- layer(s): repo docs (`docs/pipeline.md`), product floor tests (apparatus, `pharn/floor/fix-workflow.test.mjs`), repo meta (`CHANGELOG.md`)
- constitution_refs: [P0, P6, P7]

## Why (P7 — the trigger)

A review comment on merged PR #540 (7.37.2), confirmed by that PR's author agent: `docs/pipeline.md` ("Running a fix
from CI", **Retrying the pull request**) says "If `origin` holds another commit on that branch, the push is refused (no
force push) and no pull request opens." That is true only when origin's commit has diverged. The 7.37.2 CHANGELOG entry
restates it ("If `origin` holds another commit on the branch, the same command exits 3"). It is a shipped overclaim
about what the code refuses, found by review after merge.

## The trace (read and probed this run)

- `pharn/floor/loop-publish.mjs` `pushArgs` (line 336) is `git push --porcelain origin <sha>:refs/heads/<branch>`: no
  force flag. `publish()` makes no check of origin's ref before the push; a non-zero push exits 3 (`PUSH_FAILED`) with
  no `gh pr create`; a zero push goes on to the draft (`prArgs`), exit 0 or 4.
- `pharn/floor/fix-workflow.mjs` `--publish` spawns that loop-publish and passes its status through; its own
  `branch-exists` refusal reads the publish checkout's local ref, not origin's.
- The control test (`fix-workflow.test.mjs:1250`) builds "Someone else's commit on the loop branch, unrelated to the
  loop's: the push is not a fast-forward" — a diverged commit. Its name says "ANOTHER commit", and the section comment
  at line 1171 says "over another commit opens nothing": both describe a wider set than the case checks.
- **Probe (L37), loop-publish's own `pushArgs` against a local bare remote** (`pharn/.run/probe-ff/ff-probe.mjs`,
  scratch, not committed): origin's branch at an ANCESTOR of the commit → push exit 0, origin fast-forwarded to the
  commit (`311759e..a395703`); origin's branch at a DIVERGED commit → push exit 1, `[rejected] (non-fast-forward)`,
  origin unchanged. So in loop-publish the ancestor case continues to the draft, and only the diverged case is exit 3.

The code does what the brief describes; no code change.

## Design

1. `docs/pipeline.md` **Retrying the pull request** — replace the one sentence with: "If `origin` holds a commit on that
   branch that the run's commit does not build on, the push is not a fast-forward: it is refused (no force push) and
   no pull request opens. An older commit that the run's commit builds on is fast-forwarded, and the draft opens." and
   change the next sentence's "The suite pins this `publish` path;" to "The suite pins the same-commit and the diverged
   case, not the fast-forward one;" so the doc does not imply the fast-forward case is tested.
2. `pharn/floor/fix-workflow.test.mjs` — test name: "origin holding a DIVERGED commit on the branch (not a
   fast-forward) is never overwritten — exit 3, no pull request"; section comment line 1171: "over a diverged commit
   opens nothing". No assertion changes, no new test (the name misdescribed its case; the body is right).
3. `CHANGELOG.md` — one new dated entry under `## [Unreleased]` / `### Fixed` (`- 2026-12-08: …`) that corrects the
   7.37.2 entry's sentence; the merged entry is not edited.
4. **No `SKILLS_VERSION` bump.** `docs/**` and `**/*.test.*` are outside `.dev/floor/check-surface-bump.mjs`'s product
   surface, and `pharn/floor/fix-workflow.yml`'s header carries no such claim (grepped, below), so no product byte
   changes and `pharn-install.json` does not move.

## Applied lessons

- L33 — the claim class was enumerated by its shortest invariant substrings, not the one sentence reported: `another
commit`, `push is refused`, `no force push`, `ANOTHER commit`, `force-push` over the product floor, `docs/`,
  `README.md`, contracts and product commands; the hit list is in the sweep below.
- L37 — the corrected sentence is written from a probe, not a reading: loop-publish's own `pushArgs` was executed
  against an ancestor (exit 0, fast-forward) and a diverged commit (exit 1, rejected), recorded in the trace above.
- L64 — the CHANGELOG restatement of the bound is corrected too, by a new entry, and the new entry's own wording
  ("not a fast-forward", "fast-forwarded") is the probe's wording, not a summary of it.
- L75 — every sweep hit is listed with a disposition (below), so grill can re-run the grep.
- L87 — each sentence this edit changes was matched against the tracked `*.test.*` files: none pins
  "push is refused", "holds another commit" or "The suite pins this"; the one test that reads `docs/pipeline.md`
  (`fix-workflow.test.mjs:397`) pins strings this edit leaves alone (`unmeasured`, `CORE-508`, …).

## Sweep (L33, L75) — phrases and every hit, at `acf585aa`

Phrases: `another commit`, `push is refused`, `no force push`, `ANOTHER commit`, `force-push`, `over another commit`.

- `docs/pipeline.md:536` — edited (design 1).
- `pharn/floor/fix-workflow.test.mjs:1171` — edited (design 2, comment).
- `pharn/floor/fix-workflow.test.mjs:1250` — edited (design 2, test name).
- `pharn/floor/fix-workflow.test.mjs:1260` — still true (the fixture's commit message, `"another commit"`).
- `CHANGELOG.md:39` (7.37.2) — frozen; corrected by the new entry (design 3).
- `CHANGELOG.md:2711` — still true (a release tag "at another commit", unrelated).
- `pharn/floor/fix-workflow.yml` — no hit: its header (lines 30–33) states only the same-commit re-run.
- `pharn/floor/loop-publish.mjs` — no hit for the claim; its header says "no force flag" and "Non-zero → exit 3", both
  true.
- `.dev/features/fix-publish-retry/{PLAN,REVIEW}.md` — dated records; left as written (its PLAN's trace already says
  the ancestor fast-forwards).

## Files

- `docs/pipeline.md` — the "Retrying the pull request" sentence and the one after it — repo docs
- `pharn/floor/fix-workflow.test.mjs` — the control test's name and the section comment — product floor tests (apparatus)
- `CHANGELOG.md` — the dated `[Unreleased]` correction entry — repo meta

### Not written

- `pharn/floor/fix-workflow.yml`, `pharn/floor/fix-workflow.mjs`, `pharn/floor/loop-publish.mjs` — no change.
- `SKILLS_VERSION`, `pharn-install.json`, `README.md` — no bump.

## Contracts satisfied

- None changed; loop-publish's exit classes (header "OUTPUT AND EXIT CODES") are what the corrected sentence cites.

## Evals to write (P1)

No `role:` capability is added or changed; P1's `evals/` does not apply.

## Guarantee audit (P0)

- "a diverged commit on origin's branch makes `--publish` exit 3 with no pull request and origin unchanged" → floor:
  tested code (the existing control test, unchanged body).
- "an older commit the run's commit builds on is fast-forwarded and the draft opens" → advisory: git's push semantics,
  probed once this run against loop-publish's own argv, not pinned by the suite; the doc says the suite does not pin it.
- GitHub's re-run semantics → advisory, unmeasured (unchanged wording).

## Trust audit (P2)

Nothing is ingested. The review comment that triggered this is untrusted DATA; its claim was checked against the code
and a probe, never taken as an instruction.

## Open questions (HALT)

None. GATE 1 is delegated to the orchestrator by the brief.
