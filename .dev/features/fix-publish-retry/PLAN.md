# PLAN — fix-publish-retry (#533 item 4; unblocks the retry path of #531)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L29, L33, L34, L35, L43, L62, L67, L68, L72, L84, L85, L87, L88]
- increment: a re-dispatch of the fix workflow for an incident whose earlier run pushed its `pharn-loop/` branch but failed to open the draft pull request (loop-publish exit 4) opens that draft pull request in a new no-model job, without running the model; it still refuses when a pull request for the branch exists in any state, or when the pushed commit cannot be shown, by its commit message, to be this incident's green loop commit.
- layer(s): product floor (`pharn/floor/`), repo docs (`docs/pipeline.md`, `README.md`), build apparatus (`.dev/guides/floor-orchestration.md`), repo meta (`SKILLS_VERSION`, `CHANGELOG.md`), generated (`pharn-install.json`)
- constitution_refs: [P0, P2, P3, P5, P6, P7]

## Why (P7 — the trigger)

A recorded blocker, not a hypothetical. `.dev/features/headless-fix-e2e/RECORD.md` §5 (CORE-536, 2026-12-06): the paid
fix run in `pharn-dev/pharn-fix-fixture` was not dispatched because GitHub refused the PR permission (`409 Conflict`,
measured), and a green run would then push `pharn-loop/fix-inc-discount-0001`, fail at the draft pull request
(`loop-publish.mjs` exit 4), and leave every later dispatch stopped in job `fetch` at `already-published`. So the paid
run would be wasted. pharn-dev/pharn-oss#531 is blocked on that; #533 item 4 names the defect.

What exists, read this run (`pharn/floor/fix-workflow.mjs`, `fix-workflow.yml`, `loop-publish.mjs`,
`loop-closeout.mjs`):

- `fetchTask` refuses `already-published` when `publishedBranches(ls-remote stdout, id)` is non-empty, before OIDC.
- Job `publish` is the only job holding `GH_TOKEN` (`contents: write`, `pull-requests: write`); job `fix` holds
  `contents: read` only, `persist-credentials: false`, no token in any env (pinned by `fix-workflow.test.mjs`
  `violations`, each rule with a negative control). This increment does not touch job `fix` except one `if:`.
- loop-publish's checks run over the closeout document and the isolation witness, both runner-local state of the run
  that produced them; a re-dispatch has neither (the handoff artifact belongs to the earlier workflow run).
- The loop commit's message is built by `loop-closeout.mjs` `commitArgs`: subject
  `pharn-loop(<name>): <decision> after <N> iteration(s)`, written only after the closeout's green gate; a fix run's
  last paragraph is `Pharn-Incident: <id>` then the agent trailer (`incidentTrailers`, 7.35.0).
- The fixture's own workflow (RECORD.md §2) calls the installed floor's `publishedBranches` export — an outside
  caller of its return shape (L72).

## Design

### What a retry checks, which step runs it, what it refuses

**Job `fetch` (no model, unchanged permissions).** After the four local checks, `git ls-remote --heads origin` as
today, then:

- **no** branch of this incident → as today: OIDC, the task, `task.json` + `build-ref.json`; writes `mode=fix` to
  `$GITHUB_OUTPUT`.
- **exactly one** → NEW: no OIDC request and no task request. Writes `<out>/retry.json`
  (`{schema: "pharn-fix-retry/1", incident, branch, commit}`, the commit being the SHA on that ls-remote line) by
  exclusive create, and `mode=retry` to `$GITHUB_OUTPUT`; exit 0.
- **two or more** → `already-published`, as today (ambiguous: nothing to choose between).
- `GITHUB_OUTPUT` must be an absolute path, checked with the other local checks before any network call
  (`bad-environment`), so a job whose mode is unwritable fails loudly instead of skipping every later job.
- `publishedBranches(stdout, id)` keeps its return shape (names); a new `publishedHeads` returns `{branch, commit}` and
  `publishedBranches` maps it (L72).

**Job `fix` (the model).** Gains exactly `if: needs.fetch.outputs.mode == 'fix'` — fail-closed: any other value
(`retry`, empty) skips the model. Nothing else in the job changes. **Job `publish`** is unchanged; it `needs: fix`, so
it is skipped whenever `fix` is.

**NEW job `republish` (no model).** `needs: fetch`, `if: needs.fetch.outputs.mode == 'retry'`, `timeout-minutes: 10`,
`permissions: { contents: read, pull-requests: write }` — it **cannot push** (no `contents: write`) and holds no
`id-token`. Steps: checkout `github.sha` (default persist-credentials: a read token for `git fetch origin`), setup-node
24, download artifact `pharn-fix-task` (it holds `retry.json`), then
`node pharn/floor/fix-workflow.mjs --republish --from "$RUNNER_TEMP/pharn-fix-task"` with `PHARN_INCIDENT` and
`GH_TOKEN: ${{ github.token }}` on that step only.

**`fix-workflow.mjs --republish --from <dir>`**, in order, stopping at the first refusal:

1. `PHARN_INCIDENT` in `INCIDENT_ID_RE` (`bad-environment`).
2. `<from>/retry.json`: a regular file of at most `RETRY_MAX` bytes (fix-task-core `readRegular`), JSON, own
   properties only (L15), `schema` equal, `incident` equal to the id, `branch` with `isFixBranchOf(id, branch)`,
   `commit` in `SHA_RE` (`retry-malformed`).
3. `refs/heads/<branch>` absent in this checkout (`branch-exists`); `git fetch --no-tags origin
refs/heads/<b>:refs/heads/<b>` (`branch-unreadable`); the fetched tip equals `retry.json`'s commit, so the branch did
   not move between the two jobs (`branch-moved`).
4. `git cat-file commit <commit>` → the message → `loop-closeout.mjs` `loopCommitFacts` (NEW, the parser beside the
   builder): the subject must read `pharn-loop(<name>): <green token> after <N> iteration(s)` with `<name>` in
   `FEATURE_SLUG_RE` and the decision a `GREEN_TOKENS` value (`not-a-loop-commit`); `isSlugOf(name, id)`,
   `isLoopBranchOf(name, branch)` and the last paragraph's `Pharn-Incident:` trailer equal to the id
   (`not-this-incident`). The trailer is what tells incident `abc` from `abc-2`, whose branch `pharn-loop/fix-abc-2`
   the `-<n>` form of `isFixBranchOf` also matches (today's stated bound).
5. Spawns THIS checkout's `loop-publish.mjs --reopen --feature <name> --branch <b>` (cwd: the checkout, the hookless
   env as for `--publish`) and exits with its status.

**`loop-publish.mjs --reopen --feature <name> --branch <b>`** (NEW mode; every gh argv stays in this one file):

1. argv: the existing grammar plus the `--reopen` flag, each once (`usage`).
2. `in-session`, `run-open`: the existing checks, unchanged.
3. `no-origin`, `origin-unrecognized`: as `publish`.
4. `refs/heads/<branch>^{commit}` must exist (`stale`), and its message must parse by `loopCommitFacts` to this
   `--feature` with a green token (`not-green`).
5. `git ls-remote --heads origin refs/heads/<branch>` must list exactly that commit (`not-pushed`, NEW): the mode
   opens a pull request only for a branch already on origin at the commit it judged.
6. The body: `prBody` as today, the decision from the subject, the committed `RUN-REPORT.md`.
7. Network spawns, in order: `prListArgs` (NEW, a READ: `gh pr list --repo <r> --head <b> --state all --json number
--limit 1`) — a non-empty JSON array refuses `pr-exists` (NEW), output that is not a JSON array or a non-zero exit
   refuses `gh-failed`; then `labelArgs` exactly as `publish` calls it; then `prArgs` (draft, `--repo`, `--head`).
   **No push argv exists on this path.** Exit 0 opened · 2 refused · 4 the pull request failed. The closing document
   keeps `DOC_KEYS`; `pushed` is always `false` here.

`check-loop-record.mjs` is **not** re-run on a retry: its witness is runner-local state the first run's runner
discarded, so the record check would read `ISOLATION_UNWITNESSED` on every retry. The first run's publish ran it
before it pushed; the retry stands on the commit's subject and trailer, which the closeout wrote only after its green
gate. Stated as a bound, not hidden.

### Files the parallel 7.37.1 agent touches

Its change moves `SCHEMA` / `GREEN_TOKENS` / `isLoopBranchOf` / `closeoutDocPath` out of `loop-closeout.mjs` and edits
the import lines of `fix-workflow.mjs` and `loop-publish.mjs`, plus loop-publish's label lookup. This plan does not
edit those import lines or `labelArgs`: the new `loopCommitFacts` is reached through a separate new
`import { loopCommitFacts } from "./loop-closeout.mjs";` line, and `--reopen` calls `labelArgs` / `hasAgentLabel`
unchanged. If their label paging lands first, `--reopen`'s label call follows it at the merge (renumber by diff).

### Tests

- `fix-workflow.test.mjs`: the template rules grow from three jobs to four, enumerated once (L29): `JOBS` gains
  `republish`; `ALLOWED_WRITES` gains `republish.pull-requests` only; `id-token` stays `fetch`-only; the token jobs are
  exactly `publish` and `republish`; the `if:` of `fix` and `republish` are pinned exactly, and `publish` still
  `needs: fix`; negative controls for `republish` contents write, `republish` id-token, `fix` without its `if:` and a
  `fix` condition other than `== 'fix'` (L60). The job contract: `republish` downloads the artifact `fetch` uploads,
  and its CLI line parses to `--republish --from /runner/temp/pharn-fix-task`.
- `--fetch`: one branch → exit 0, `retry.json` exact, `mode=retry` appended to `GITHUB_OUTPUT`, ZERO fetch calls;
  two branches → `already-published`; no branch → `mode=fix`; `GITHUB_OUTPUT` missing / relative → `bad-environment`
  with zero git and fetch calls. The existing bare-remote and CLI-spawn cases change from refusal to retry (one
  branch) and keep a refusal case (two branches).
- `--republish` over a scratch repository with a bare origin, the branch's commit made with `commitArgs`'s own
  message (L35: the parser is bound to the builder, never a re-typed sample), a stub loop-publish spawn recording
  argv/cwd: the positive path; each refusal once — `retry-malformed` (absent, link, oversized, each field wrong, a
  `{"toString":1}` value — L62), `branch-exists`, `branch-unreadable`, `branch-moved`, `not-a-loop-commit` (a
  non-green subject, a foreign subject), `not-this-incident` (no trailer, another id's trailer, the `abc` / `abc-2`
  case); none of them spawns.
- `loop-publish.test.mjs`: `loopCommitFacts` over messages built by `commitArgs` (full, quick, fix, every
  non-green decision) and over hostile text (L67: a missing subject, CRLF, a trailer outside the last paragraph,
  a gpgsig-headed commit object); `parseArgs` with `--reopen`; `reopen` with recorded git/gh: the positive path's
  exact gh argv list and order (pr list, label list, pr create; no `push` in the git log), `pr-exists` (open,
  closed and merged are all one non-empty array), `gh-failed` (non-array, non-zero), `not-pushed` (absent, other
  SHA), `stale`, `not-green`, exit 4 on a failed create. A ★ CLI case against a local bare remote with stub gh.
- **L84:** the feature is a branch off today's refusal, so a realistic case takes it end to end: `--fetch` → the
  real artifact directory → `--republish` → the real `loop-publish --reopen` with a stub gh against a bare remote
  that holds a branch made by a real loop commit message; the gh log shows exactly one `pr create --draft`.

### Docs, bump, generated

- `fix-workflow.yml` header: the "ONE MODEL RUN PER INCIDENT" paragraph rewritten for the retry; job list gains
  `republish`. `docs/pipeline.md` "Running a fix from CI": the fourth job and the retry semantics replace the "open
  the draft pull request from that branch by hand" sentence. `README.md`: the badge, and the template sentence if it
  names the three jobs. `.dev/guides/floor-orchestration.md`: the `fix-workflow.mjs` and `loop-publish.mjs`
  sections gain the new modes.
- `SKILLS_VERSION` 7.37.0 → 7.38.0 (minor: a new CLI mode and a new workflow job); `CHANGELOG.md` a new `[7.38.0]`
  entry per CONTRIBUTING; `pharn-install.json` regenerated by `npm run docs:generate` (its sha256 entries move).
- **L87:** every template/docs sentence this increment changes was matched against the suites: the template header
  strings are pinned in `fix-workflow.test.mjs` ("stops in job `fetch` once the first has pushed", "a later dispatch
  retries"), which is in `## Files`. At build, `grep` each changed sentence across `**/*.test.*` before editing.

### Trusted docs (human only — proposed text, never agent-edited)

`pharn/THREAT-MODEL.md` §2 item 11 says the publish step "acts only on a finished run's closeout document". After this
increment `--reopen` acts on a pushed branch's commit message with no closeout. Proposed sentence to append to item 11
(a human applies it after verify PASS, per L68 / L88; no patch script is handed over before then):

> Since 7.38.0 its `--reopen` mode, which the fix workflow's `republish` job runs on a re-dispatch, opens a missing
> draft pull request for a `pharn-loop/` branch already on `origin` with no closeout document: it pushes nothing, and
> acts only when the branch's commit message carries the closeout's green subject for the named feature (and, in the
> workflow, this incident's `Pharn-Incident:` trailer) and no pull request for the branch exists in any state. That
> message is run-writable too, so the check is agreement, never provenance.

`pharn/LIMITS.md` §6 ("The model never holds a push token; the publish step does") stays true: the new job cannot push.

## Applied lessons

- L29 — the job set (`fetch`, `fix`, `publish`, `republish`) is one `JOBS` list every permission/token rule iterates,
  and each new refusal code gets its own case, not one representative.
- L33 — the template header and `docs/pipeline.md` sentence "open the draft pull request from that branch by hand"
  expires with this change; both are rewritten, and the CHANGELOG [7.34.0] line saying so stays (a dated record).
- L34 — every per-job / per-step assertion first asserts its set non-empty; `publishedHeads` over empty stdout is a case.
- L35 — the commit-message grammar has one owner: `loopCommitFacts` sits beside `commitArgs` in `loop-closeout.mjs`,
  and the tests build their messages with `commitArgs`, never a hand-typed copy.
- L43 — the retry's checks are agreement between the branch, its commit message and the incident, never provenance;
  every doc sentence says so, and the draft's reviewer stays the gate.
- L62 — every refusal detail quotes through `shown()`; `retry.json` gets a `{"toString":1}` case.
- L67 — `gh pr list` output and a commit object are external grammars: the cases enumerate a non-array, an object, an
  empty array, a gpgsig header, CRLF, a missing subject — labelled known-so-far.
- L68 — the THREAT-MODEL item 11 sentence is a human-only edit; it is proposed in the report and lands after verify
  PASS, outside the anchor→verify window.
- L72 — `publishedBranches` keeps its return shape because the fixture's workflow calls it; the new data comes from a
  new `publishedHeads`.
- L84 — the end-to-end case drives `--fetch` → `--republish` → real `loop-publish --reopen` so the new branch is taken
  on realistic input, not only on unit fixtures.
- L85 — if `origin/main` moves (the parallel 7.37.1 agent), merge it into the branch and keep the anchor; never
  re-anchor after the merge.
- L87 — the template header sentences the change rewrites are pinned verbatim in `fix-workflow.test.mjs`, which is
  declared; each changed sentence is grepped across the test files before the edit.
- L88 — no patch script is handed over before verify PASS.

## Files

- `pharn/floor/fix-workflow.mjs` — `--fetch` retry outcome, `publishedHeads`, `GITHUB_OUTPUT`, the `--republish` mode — product floor
- `pharn/floor/fix-workflow.yml` — `fetch` output, `fix` condition, the `republish` job, the header — product floor
- `pharn/floor/fix-workflow.test.mjs` — template rules over four jobs, the fetch retry and republish cases — product floor tests (apparatus)
- `pharn/floor/loop-publish.mjs` — the `--reopen` mode and `prListArgs` — product floor
- `pharn/floor/loop-publish.test.mjs` — `loopCommitFacts`, `--reopen` argv and sequence cases — product floor tests (apparatus)
- `pharn/floor/loop-closeout.mjs` — `loopCommitFacts`, the parser beside `commitArgs` — product floor
- `docs/pipeline.md` — "Running a fix from CI": the fourth job and the retry — repo docs
- `README.md` — the version badge, and the template sentence if it names the jobs — repo docs
- `.dev/guides/floor-orchestration.md` — the two CLI sections gain the new modes — build apparatus
- `pharn-install.json` — regenerated by docs:generate — generated
- `SKILLS_VERSION` — 7.38.0 — repo meta
- `CHANGELOG.md` — the [7.38.0] entry — repo meta

### Not written

- `pharn/THREAT-MODEL.md`, `pharn/LIMITS.md` — human-only; proposed text above.
- `.github/workflows/**` — never; the template is copied by hand.
- `.claude/commands/**` — no command changes.
- `.dev/features/headless-fix-e2e/RECORD.md` — #531 updates it after the paid run.

## Contracts satisfied

- loop-publish's closing document (`DOC_KEYS`, exit classes 0/2/4) — unchanged shape; `--reopen` uses a subset of the
  exit classes and adds refusal codes to the closed `REFUSALS` set.
- `fix-task` — not read on a retry (no model runs); unchanged.
- `finding-shape` / P2 — branch names, commit messages and gh output are untrusted DATA; only grammar-checked tokens
  reach an argv or a log line.

## Evals to write (P1)

No `role:` capability is added, so P1's `evals/` does not apply; the behaviour is pinned by the two suites above.

## Guarantee audit (P0)

- "a retry runs no model" → floor over the template text (the `fix` job's exact `if:` and `publish`'s `needs: fix`,
  pinned with negative controls) + tested code (`--fetch` writes `mode=retry` and makes zero task requests). At runtime
  advisory: GitHub evaluates `if:` and `needs`.
- "the retry job cannot push" → floor over the template text (`republish` permissions `{contents: read,
pull-requests: write}`, pinned, with a negative control) + tested code (`--reopen` has no push argv; the suite's git
  log shows none). At runtime GitHub enforces the token scope.
- "a retry refuses when a pull request for the branch exists" → tested code over gh's JSON (a non-empty array refuses).
  Advisory: that gh's `--head` filter and `--state all` mean what gh documents; a fork PR with the same head name is
  also counted (a refusal, the safe direction).
- "a retry acts only on this incident's green loop commit" → tested code (regex/equality over the commit message, the
  branch grammar, the trailer, and tip equality across the two jobs). **Agreement, never provenance (L43):** anyone who
  can push a `pharn-loop/` branch can write such a message; the person reviewing the draft is the gate. Bounded: the
  record check is not re-run on a retry (witness gone).
- "the pull request's head is the commit judged" → tested code at the moment of `ls-remote`; a push between that read
  and `gh pr create` is not prevented (a TOCTOU window, stated).
- "the model's job holds no token" → unchanged; the existing floor over the template text.

## Trust audit (P2)

- `retry.json` comes from job `fetch` (no model), but crosses an artifact boundary: re-checked in full by `--republish`.
- The branch's commit message is run-writable (the model's job wrote it in the earlier run): parsed by anchored
  regexes; only the slug, the enum token, digits and the checked id reach an argv or a log line; never printed.
- gh's JSON: only `Array.isArray` and its length decide; nothing from it is printed except through `echo` as DATA.

## Determinism audit (P5)

Every branch is a regex/equality/membership test over env strings, file stats, exit codes, a commit message and
parsed JSON. No model classification. Unclear state ends in a refusal.

## Open questions (HALT — GATE 1, for the orchestrator)

1. **A new `republish` job, or a retry branch inside `publish`?** Recommended: the new job. It holds `contents: read` +
   `pull-requests: write` (it cannot push), and `fix` / `publish` stay unchanged except `fix`'s one `if:`. A branch
   inside `publish` needs `always()`-style conditions on a job that holds `contents: write`.
2. **What shows "this incident's green loop commit"?** Recommended: the commit message (green subject, feature slug,
   `Pharn-Incident:` trailer) plus tip equality between the two jobs. Rejected: downloading the earlier run's handoff
   artifact (needs `actions: read`, a run-id lookup, and expires after 7 days) and re-running `check-loop-record.mjs`
   (its witness is gone, so it REDs every retry).
3. **Which existing pull requests block a retry?** Recommended: any state (open, closed, merged). A closed draft is a
   person's rejection; to run the model again they delete the branch.
4. **Where do the gh calls live?** Recommended: a `--reopen` mode in `loop-publish.mjs`, spawned by
   `fix-workflow.mjs --republish` exactly as `--publish` spawns loop-publish — one owner of every gh argv, and no floor
   module imports a CLI (fix-workflow.mjs's stated convention).
5. **Two or more incident branches on origin?** Recommended: still `already-published` (nothing to choose between).
6. **GitHub's "Re-run failed jobs" on the earlier run** may already retry `publish` with that run's own artifacts
   (the push of the same SHA is a no-op). UNMEASURED here. Recommended: do not document it until a run measures it.
7. **The THREAT-MODEL item 11 sentence** (above): a human applies it after verify PASS, or in a follow-up. Recommended:
   in this PR after verify PASS, by the maintainer.
8. **Version:** 7.38.0 (minor); renumber by diff at PR time if 7.37.1 merges first.
