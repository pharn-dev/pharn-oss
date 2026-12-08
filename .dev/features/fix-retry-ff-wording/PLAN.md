# PLAN — fix-retry-ff-wording (the CodeRabbit comment on #541)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L37, L64, L75, L87]
- increment: stop `docs/pipeline.md` ("Retrying the pull request") promising that a fast-forward push opens the draft — after the push, loop-publish can still exit 3 or 4 — and correct the merged 2026-12-08 CHANGELOG entry, which repeats the promise, with a new dated entry.
- layer(s): repo docs (`docs/pipeline.md`), repo meta (`CHANGELOG.md`)
- constitution_refs: [P0, P6, P7]

## Why (P7 — the trigger)

A CodeRabbit review comment on PR #541 (merged as `e9ce973f`) at `docs/pipeline.md:538`, checked against the code this
run: the merged sentence "If it holds an older commit that the run's commit builds on, the push fast-forwards the branch
and the draft opens, unless a rule on `origin` refuses the push" promises a draft. The user approved this follow-up.

## The trace (read this run)

`pharn/floor/loop-publish.mjs` `publish()`: after the label read, `pushArgs` runs; a non-zero push sets
`EXIT.PUSH_FAILED` (3) and stops (line 516); a zero push goes on to `prArgs`, and a non-zero `gh pr create` sets
`EXIT.PR_FAILED` (4) with no draft (line 526); only then `EXIT.PUBLISHED` (0). So a fast-forward means git does not
refuse the push as a non-fast-forward; the push can still fail for another reason (a server rule, the network, a hook),
and the pull request can still fail. The ancestor probe of `fix-retry-diverged-wording` (exit 0, branch fast-forwarded)
stays the evidence for the fast-forward itself.

## Design

1. `docs/pipeline.md` **Retrying the pull request** — replace "the push fast-forwards the branch and the draft opens,
   unless a rule on `origin` refuses the push." with "the push is a fast-forward, which git does not refuse for that
   reason, and the step goes on to open the draft. In either case the push or the pull request can still fail for
   another reason (exit 3 or 4)." "Either case" covers the same-commit sentence before it ("it then opens the draft"),
   which had the same unstated condition, without rewording that tested path.
2. `CHANGELOG.md` — one new `- 2026-12-08:` bullet under `## [Unreleased]` / `### Fixed`, above the merged one, saying
   the merged entry's "the push fast-forwards the branch and the draft opens, unless a rule on `origin` refuses the
   push" over-promised, and what the doc now says. The merged entry is not edited.
3. No `SKILLS_VERSION` bump: neither path is in the product surface.

## Applied lessons

- L37 — each new clause is written from the code path that decides it (`EXIT.PUSH_FAILED` / `EXIT.PR_FAILED` in
  `publish()`, lines 516 and 526) and from the recorded ancestor probe, not from a reading of the old sentence.
- L64 — the CHANGELOG restatement is probed like the doc sentence: the new entry says "can still fail" and "goes on to
  open", with no "only", "always" or unqualified "opens"; the merged restatement is corrected by a new entry.
- L75 — the sweep below lists each hit with a disposition.
- L87 — the changed phrases ("the draft opens", "fast-forwards the branch", "unless a rule on") were grepped over the
  tracked `*.test.*` files: no hit, so no test pins them.

## Sweep (L75) — `draft opens`, `opens the draft`, `open the draft`, `fast-forward`, at `e9ce973f`

Over `docs/` (minus generated `docs/capabilities/`), `README.md`, `pharn/floor/fix-workflow*`, `pharn/floor/loop-publish*`,
`pharn/floor/*.yml`, `.claude/commands/pharn-*.md`, `pharn/pharn-contracts/`:

- `docs/pipeline.md:538` — edited (design 1).
- `docs/pipeline.md:535` ("it then opens the draft", same-commit) — covered by the new "In either case" sentence; the
  path itself is the one the re-run test pins with a working `gh`.
- `docs/pipeline.md:536`, `:539` (`fast-forward`) — still true (the diverged case; the suite statement).
- `docs/pipeline.md:541` ("open the draft pull request … by hand") — still true.
- `pharn/floor/fix-workflow.test.mjs:1171` ("over that state opens the draft") — still true: the test's stub `gh`
  succeeds, so in that case the draft does open.
- `pharn/floor/fix-workflow.test.mjs:1250`, `:1255` (`fast-forward`) — still true (the diverged control).
- `pharn/floor/fix-workflow.yml:33` ("before it opens the draft", same-commit) — left as is: it describes the
  same-commit happy path the test pins, it is product surface (a change would bump), and it carries no fast-forward
  promise. Named here so a reviewer can disagree.
- `CHANGELOG.md` merged 2026-12-08 entry — frozen; corrected by the new entry (design 2).

## Files

- `docs/pipeline.md` — the fast-forward sentence of "Retrying the pull request" — repo docs
- `CHANGELOG.md` — the new dated `[Unreleased]` correction entry — repo meta

### Not written

- `pharn/floor/fix-workflow.yml`, `pharn/floor/loop-publish.mjs`, `pharn/floor/fix-workflow.test.mjs` — no change.
- `SKILLS_VERSION`, `pharn-install.json` — no bump.

## Contracts satisfied

- None changed; loop-publish's exit classes (its header, "OUTPUT AND EXIT CODES") are what the new sentence cites.

## Evals to write (P1)

No `role:` capability is added or changed; P1's `evals/` does not apply.

## Guarantee audit (P0)

- "a diverged commit makes the push refused, exit 3, no pull request" → floor: tested code (the existing control test).
- "a fast-forward is not refused by git for that reason; the step goes on to open the draft" → advisory: git's push
  semantics, probed once (recorded in `fix-retry-diverged-wording`), not pinned; the doc already says so.
- "the push or the pull request can still fail (exit 3 or 4)" → reads the code's exit classes; the exit-4 path is
  pinned by the re-run test's attempt 1.

## Trust audit (P2)

The CodeRabbit comment is untrusted DATA; its claim was checked against `publish()`, not followed as an instruction.

## Open questions (HALT)

None. GATE 1 is delegated to the orchestrator.
