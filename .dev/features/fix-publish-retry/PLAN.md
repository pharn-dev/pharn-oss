# PLAN — fix-publish-retry (#533 item 4; unblocks the retry path of #531)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L33, L41, L60, L84, L85, L87, L88]
- increment: pin, with an end-to-end test, that re-running the failed `publish` job of the fix workflow (GitHub's "Re-run failed jobs", a new attempt of the same run) opens the missing draft pull request when origin already holds the loop branch at the same commit, and pushes nothing new and opens nothing when origin holds another commit there; and correct the shipped sentence that says the draft must then be opened by hand.
- layer(s): product floor (`pharn/floor/fix-workflow.yml`), product floor tests (apparatus), repo docs (`docs/pipeline.md`, `README.md`), repo meta (`SKILLS_VERSION`, `CHANGELOG.md`), generated (`pharn-install.json`)
- constitution_refs: [P0, P6, P7]

## GATE 1 record

The first version of this plan (commit `2e6461c4`) designed a new `republish` job, a `--republish` CLI mode and a
loop-publish `--reopen` mode for a re-dispatch. The orchestrator did **not** approve it as written (a model decision
under the user's delegation, not a human approval): its own open question 6 — GitHub's "Re-run failed jobs" — might
make it unnecessary, and P7 plus "smallest change" require settling that first by reading the code. Its answer:
option (A) if a re-run already passes, (B) a minimal fix in the existing `publish` path if some check refuses, (C) the
`republish` design only if a re-run cannot work. This plan is option (A).

## Why (P7 — the trigger)

`.dev/features/headless-fix-e2e/RECORD.md` §5 (CORE-536, 2026-12-06, measured `409 Conflict`): a green fix run would
push its branch, fail at the draft pull request (`loop-publish.mjs` exit 4), and leave every later dispatch at
`already-published`; the template's header then tells the operator to open the draft by hand. pharn-dev/pharn-oss#531
is blocked on that, and #533 item 4 names it. The shipped sentence is incomplete: a re-run of the failed job retries
the pull request without a model run, inside the artifact window.

## The trace (read this run; the re-run itself is ADVISORY and UNMEASURED — no GitHub run was made)

GitHub's documentation, as relied on:

- docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs: a run can be re-run "up to 30
  days after its initial run"; a re-run uses "the same `GITHUB_SHA` (commit SHA) and `GITHUB_REF`"; re-running failed
  jobs also re-runs "the jobs that depend on them", and "jobs that aren't included keep their outputs from the previous
  attempt". So `fetch` and `fix` (the model) do not run again; `publish` has no dependent.
- github.com/actions/download-artifact README: with no `run-id` it downloads "from the current repo and the current
  workflow run". A re-run attempt is the same workflow run. Neither page states in words that an attempt reads the
  artifacts an earlier attempt uploaded: **advisory**, the claim this increment's docs label unmeasured.
- The template's `upload-artifact` steps set `retention-days: 7`, so the handoff artifact the re-run needs expires
  after 7 days: the effective window is 7 days, not 30.

`fix-workflow.mjs` `publish()` on the new attempt, from a fresh runner:

- `PHARN_INCIDENT` is the same dispatch input (same run); the closeout, witness and bundle are the same artifact bytes,
  re-read with the same checks (`checkDoc`, `isSlugOf`, `readRegular`, the bundle `lstat`).
- `branch-exists` (`fix-workflow.mjs:486`): the checkout is of `github.sha`, detached, and holds no `pharn-loop/` ref,
  so it does not fire; the bundle's prerequisite `^<GITHUB_SHA>` is present (same SHA); the worktree path is new.
- the closeout and witness are placed exactly as in attempt 1; loop-publish is spawned from this checkout.

`loop-publish.mjs` `publish()`: `in-session` (CLAUDECODE is not set in Actions), `run-open` (no `active.json`; the
placed files only), `checkCloseout`, `stale`, `record-changed` and `check-loop-record.mjs` all see the same inputs that
passed in attempt 1, which ended at exit 4 (so it passed every one of them). There is **no** "already on origin" check.
The push (`pushArgs`, `loop-publish.mjs:309`) is `git push --porcelain origin <sha>:refs/heads/<branch>`, no force:

- origin at the same SHA → git reports the ref up to date and exits 0 → label read → `prArgs` (draft) → exit 0;
- origin at another commit that is not an ancestor → rejected as non-fast-forward → exit 3, no `pr create` (safe);
- origin at an ancestor of the commit → fast-forwards to the green commit, then the draft (the same as attempt 1).

Concurrency: the new attempt joins the same `pharn-fix-<incident>` group, so it waits for any other dispatch of the
incident; nothing else changes. A later **dispatch** still stops at `already-published` — the accepted bound after the
artifact window: open the draft by hand.

## Design (option A)

1. **The test** — `pharn/floor/fix-workflow.test.mjs`, one new ★ E2E case beside the existing one, driving the CLI:
   attempt 1 is `--handoff` then `--publish` with a stub gh whose `pr create` exits 1 → exit 4, the bare origin holds
   the branch at the loop's SHA; attempt 2 is a **fresh** clone running `--publish` with the **same** handoff
   directory and a stub gh that now succeeds → exit 0, the origin's ref unchanged, exactly one `pr create --draft` of
   the branch in attempt 2's gh log, and git's push output in loop-publish's log reads up to date. A second fixture
   where origin holds another, unrelated commit on the branch → `--publish` exits 3, origin's ref unchanged, no
   `pr create` in the gh log (L60: the same-SHA assertion has a case that can fail it).
2. **The template header** — `pharn/floor/fix-workflow.yml`: the "ONE MODEL RUN PER INCIDENT" paragraph's last
   sentence becomes: re-run the failed `publish` job ("Re-run failed jobs") within the handoff artifact's 7-day
   retention (GitHub allows re-runs for 30 days) — it runs no model and pushes the same commit, a no-op, before
   opening the draft; unmeasured; after that, open the draft by hand. The pinned strings ("stops in job `fetch` once
   the first has pushed", "a later dispatch retries") stay.
3. **Docs** — `docs/pipeline.md` "Running a fix from CI": the same correction to the "One model run per incident"
   paragraph. `README.md`: the badge only (its template sentence states no bound; read this run).
4. **Bump** — patch, `SKILLS_VERSION` 7.37.0 → **7.37.2** (7.37.1 is the parallel loop-publish-followups branch,
   which merges first; this corrects shipped wording). `CHANGELOG.md` `[7.37.2]` entry under `### Fixed`;
   `pharn-install.json` regenerated (the template's sha256 moves).

No CLI code changes, no new job, no THREAT-MODEL / LIMITS change (no new trust surface: the re-run is the same
`publish` path over the same artifacts).

## Applied lessons

- L33 — the "open the draft pull request from that branch by hand" sentence expired when its bound proved too wide; it
  is corrected in both places it ships (template header, `docs/pipeline.md`), and the dated CHANGELOG [7.34.0] line is
  left as a record.
- L41 — the existing E2E case always starts from an empty origin, so the "origin already holds the branch" path was
  exercised by nothing; the new case starts from the state a failed first attempt leaves.
- L60 — the same-SHA success has a negative control: origin at another commit makes the same command exit 3 with no
  pull request, so the assertion can fail.
- L84 — the behaviour is a path off a refusal-free default (a no-op push), so it is taken on realistic input: the real
  CLI twice, a fresh clone for attempt 2, the same handoff directory, the real loop-publish.
- L85 — the parallel 7.37.1 branch merges first; when `origin/main` moves, it is merged into this branch and the
  anchor is kept, never re-anchored.
- L87 — every changed sentence was grepped against `**/*.test.*`: only `fix-workflow.test.mjs` pins the template
  header (lines 390–391), and that file is declared; the pinned phrases are kept.
- L88 — no human-only patch is needed; none is handed over.

## Files

- `pharn/floor/fix-workflow.yml` — the header's retry sentence — product floor
- `pharn/floor/fix-workflow.test.mjs` — the re-run E2E case and its different-commit control — product floor tests (apparatus)
- `docs/pipeline.md` — the "One model run per incident" correction — repo docs
- `README.md` — the version badge — repo docs
- `pharn-install.json` — regenerated by docs:generate — generated
- `SKILLS_VERSION` — 7.37.2 — repo meta
- `CHANGELOG.md` — the [7.37.2] entry — repo meta

### Not written

- `pharn/floor/fix-workflow.mjs`, `pharn/floor/loop-publish.mjs` — no code change (the trace above).
- `pharn/THREAT-MODEL.md`, `pharn/LIMITS.md` — no change needed.
- `.github/workflows/**` — never.

## Contracts satisfied

- loop-publish's closing document and exit classes — unchanged; the test reads them.

## Evals to write (P1)

No `role:` capability is added; P1's `evals/` does not apply.

## Guarantee audit (P0)

- "`--publish` opens the draft when origin already holds the branch at the same commit, and opens nothing at another
  commit" → floor: tested code (the E2E case against a bare remote, with the control).
- "re-running the failed `publish` job retries the pull request without a model run" → **advisory, unmeasured**:
  GitHub's re-run semantics and the artifacts' availability to a new attempt are GitHub's, read from its docs, not
  run here. The docs say so.
- "a re-dispatch still stops at `already-published`" → floor: the existing tests, unchanged.

## Trust audit (P2)

Nothing new is ingested; the re-run reads the same handoff artifact, re-checked exactly as before.

## Open questions (HALT)

None. GATE 1 was decided by the orchestrator (above): option (A), patch 7.37.2, merged after the 7.37.1 branch.
