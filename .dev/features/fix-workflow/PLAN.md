# PLAN — fix-workflow (CORE-537)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L29, L33, L34, L35, L37, L43, L55, L56, L62, L67, L68, L86, L88]
- increment: a GitHub Actions workflow TEMPLATE, `pharn/floor/fix-workflow.yml`, that a team copies by hand into `.github/workflows/` to run `/pharn-loop --fix` for one incident id in three jobs (fetch with OIDC and no model; the model with no GitHub token and no write permission; publish with no model), plus the small floor CLI it calls, `pharn/floor/fix-workflow.mjs`, and a test that parses the template.
- layer(s): product floor (`pharn/floor/`), shipped docs (`docs/pipeline.md`, `README.md`), build apparatus (`.dev/floor/check-surface-bump.mjs`, `.dev/guides/floor-orchestration.md`), root instructions (`CLAUDE.md`), generated (`pharn-install.json`, README `## Current state`)
- constitution_refs: [P0, P2, P5, P6, P7]

Linear: CORE-537 (`przemek/core-537-a-workflow-a-repository-installs-to-run-a`), epic CORE-492. Decision record:
`.dev/features/fix-entry-decision/DECISION.md` (D0, D1, D5, C2, R4; §5 CORE-537 items 1–3).

## Why (P7 — the trigger, stated honestly)

No dogfood or eval failure triggered this. It is epic CORE-492's stated goal and the delegated owner decisions recorded
in DECISION.md (D5: the human gate of a self-approved fix run is the draft pull request; C2: in GitHub Actions "the
model's session never held a push token" rests on the workflow, not on PHARN's isolation line, and "CORE-537 must check
it at the workflow level"). The same standing as `loop-publish` (CHANGELOG [7.28.0]). What exists today, read this run:

- `pharn/floor/loop-publish.mjs` (7.28.0) publishes a green loop branch as a draft PR. Its inputs: `--feature`,
  `--branch`, the closeout document `pharn/.run/pharn-loop/<name>/closeout.json`, the local branch at the document's
  commit, the committed `LOOP.md` equal to the work tree's, no run marker, `CLAUDECODE` unset, and `remote.origin.url`.
  It runs `check-loop-record.mjs` through `floorScript()`, which resolves next to its own module (`closeout-core.mjs:49`),
  not in the work tree — so a trusted copy can publish a work tree that holds model-written code without running that
  code's floor.
- `pharn/floor/fix-task.mjs` / `fix-task-core.mjs` (7.29.0) check a task (`checkTaskBytes`, `MAX_TASK_BYTES` 64 KiB) and
  `spec-template-core.mjs:149` owns `INCIDENT_ID_RE = /^[A-Za-z0-9_-]{1,64}$/`. The task's PATH must be repo-relative
  (`fix-task.mjs` `REPO_PATH_RE`).
- `/pharn-loop --fix <task-file>` is **not wired yet** (CORE-655, in parallel). pharn.dev's `GET /api/v1/fix-tasks/<id>`
  is **not live** (pharn-app CORE-508, Backlog). So the template can be built and its shape tested now; a live dispatch
  cannot be run.
- The install: `.dev/floor/install-manifest-core.mjs` installs `pharn/floor/**` (minus `test-fixtures/**`) as the `floor`
  surface; `pharn/floor/README.md` is installed today that way (`install-manifest-core.test.mjs:310-315`). pharn-cli's
  outer bound `isPharnOwnedPath` (read at `~/Projects/pharn-cli/src/lib/install-surfaces.ts:207-221`, CLI 0.23.0 source;
  `PHARN_FIXED_DIRS = [PHARN.floor]`, every segment `^[A-Za-z0-9_-][A-Za-z0-9._-]*$`) admits `pharn/floor/fix-workflow.yml`,
  and it never admits `.github/`. CHANGELOG 0.22.0 and 0.23.0 do not change that bound (read this run). So a file under
  `pharn/floor/` needs no CLI change and no new install surface; a new `pharn/pharn-workflows/` surface would also pass
  the bound but adds a surface for one file (rejected: P7).

## Design

### 1. The template — `pharn/floor/fix-workflow.yml`

A header comment gives the one copy command
(`mkdir -p .github/workflows && cp pharn/floor/fix-workflow.yml .github/workflows/pharn-fix.yml`), says the CLI never
writes into `.github/` (an installer that can add a workflow can run code in a team's CI), and says the live dispatch is
**unmeasured**: it needs pharn-app CORE-508's route and `/pharn-loop --fix` (CORE-655); CORE-536 does the first headless
run. Shape:

- `name: pharn-fix`; `on: workflow_dispatch` with exactly one input, `incident` (required, string).
- Top-level `permissions: {}`, so a job gets only what it declares.
- Top-level `concurrency: { group: pharn-fix-${{ inputs.incident }}, cancel-in-progress: false }` — one run per incident
  at a time, never cancelling the running one. (GitHub keeps at most one PENDING run per group: a third dispatch replaces
  the waiting second. The group string is a key, never executed.)
- `inputs.incident` reaches a step only through `env:` (`PHARN_INCIDENT`), never inside a `run:` script (script
  injection), and the CLI checks it before any use.
- **Job `fetch`** (no model): `timeout-minutes: 5`; `permissions: { contents: read, id-token: write }`; checkout at
  `${{ github.sha }}` with the default `persist-credentials` (a contents-read token, so `git ls-remote origin` works on a
  private repository; this job runs no model); setup-node 24; `node pharn/floor/fix-workflow.mjs --fetch --out
"$RUNNER_TEMP/pharn-fix-task"`; upload the directory as artifact `pharn-fix-task`.
- **"Two dispatches for one incident → one model run" (GATE 1 change):** the concurrency group serialises the runs, and
  job `fetch` stops a queued second run with `already-published` once the first has pushed its `pharn-loop/` branch, so
  the second never reaches the model job. A first run that ended blocked pushed no branch, so a later dispatch retries.
  The template comment and the docs say exactly this.
- **Job `fix`** (the model): `needs: fetch`; `timeout-minutes: 120`; `permissions: { contents: read }` only — no write of
  any kind, no `id-token`; checkout at `${{ github.sha }}` with `persist-credentials: false`; setup-node 24; download the
  task artifact into `pharn/.run/fix-workflow/` (repo-relative, git-ignored run state); a project-setup step (`npm ci`
  when `package-lock.json` exists, marked "edit for your project"); a git identity for the closeout's commit; install
  Claude Code at a pinned version (`npm install --global @anthropic-ai/claude-code@<x.y.z>`); then
  `claude -p "/pharn-loop --fix pharn/.run/fix-workflow/task.json" --permission-mode auto` with
  `ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}` as that step's only env — a fixed string, the task named by path
  only (D1/D5: the `--fix` loop approves its own SPEC; the draft PR is the human gate); then
  `node pharn/floor/fix-workflow.mjs --handoff --out "$RUNNER_TEMP/pharn-fix-handoff"` and upload artifact
  `pharn-fix-handoff`. No step or job env carries `GITHUB_TOKEN`, `GH_TOKEN`, `github.token` or `secrets.GITHUB_TOKEN`.
- **Job `publish`** (no model): `needs: fix`; `timeout-minutes: 10`; `permissions: { contents: write, pull-requests:
write }`, no `id-token`; checkout at `${{ github.sha }}` (default `persist-credentials`, so `git push` works); setup-node
  24; download `pharn-fix-handoff`; `node pharn/floor/fix-workflow.mjs --publish --from "$RUNNER_TEMP/pharn-fix-handoff"
--worktree "$RUNNER_TEMP/pharn-fix-publish"` with `GH_TOKEN: ${{ github.token }}` on that step only.
- Every `uses:` pinned to a full 40-hex commit sha (the four `actions/*` pins this repo's own CI already uses:
  checkout, setup-node, upload-artifact, download-artifact).
- **The ref** (R4): job `fetch` refuses unless `GITHUB_REF == refs/heads/<default branch>` (the default branch passed as
  `env: PHARN_DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}`); every job checks out `github.sha`, the
  commit that ref pointed at when dispatched; `build-ref.json` records `{schema, incident, ref, sha, production_commit}`
  beside the task, and the fetch log prints the same line.

### 2. The CLI — `pharn/floor/fix-workflow.mjs` (three modes; Node stdlib + floor modules)

- `--fetch --out <dir>`: checks, **in this order and all before any network call**: `PHARN_INCIDENT` against
  `INCIDENT_ID_RE` (`bad-incident`); `GITHUB_REF` equals `refs/heads/` + `PHARN_DEFAULT_BRANCH` (`not-default-branch`);
  `GITHUB_SHA` against `SHA_RE` and `GITHUB_REPOSITORY` against the task schema's repository grammar
  (`bad-environment`); the two `ACTIONS_ID_TOKEN_REQUEST_*` variables present (`no-oidc`). Then the first network call,
  `git ls-remote --heads origin` (argv array, through an injectable `git` runner): any head whose branch satisfies
  loop-closeout.mjs `isLoopBranchOf(slugOf(id), branch)` — the same two floor functions that name the branch the loop
  commits and loop-publish pushes (`fix-task-core.mjs` `slugOf`, `pharn-loop/<slug>` or `pharn-loop/<slug>-<n>`), never a
  re-typed string — refuses `already-published`; a failed `ls-remote` refuses `remote-unreadable` (fail-closed). Bound,
  stated: the `-<n>` form also matches another incident whose id is this one plus `-<digits>` (`abc` vs `abc-2`); that is
  a refusal, the safe direction, and the person deletes or merges the branch. Then two requests: the OIDC
  token for audience `pharn.dev` (pharn-ci's audience, `packages/action/src/app-client.ts`), masked with
  `::add-mask::`; then `GET https://pharn.dev/api/v1/fix-tasks/<id>` with `Authorization: Bearer <token>`, a timeout and
  a byte cap of `MAX_TASK_BYTES` (`oidc-failed`, `fetch-failed`, `too-large`). Then `checkTaskBytes` (`task-invalid` with
  the core's code and pointer, never a value), `task.incident === id` (`incident-mismatch`), and `task.repository`
  equal to `GITHUB_REPOSITORY` ignoring ASCII case (`repository-mismatch`). Writes `<out>/task.json` (the exact bytes)
  and `<out>/build-ref.json`. The network calls go through an injectable `fetchImpl`, so the test can count them.
  Assumption, stated in the header: the route answers 200 with the `fix-task/1` document as its body (CORE-508 is not
  built; a different shape is refused as `task-invalid`, never loosened).
- `--handoff --out <dir>` (job `fix`, after the loop): finds exactly one `pharn/.run/pharn-loop/<name>/closeout.json`
  (`<name>` in `FEATURE_SLUG_RE`; lstat regular file, no link, at most loop-publish's `DOC_MAX`), parses it, requires
  `feature === <name>`, `isLoopBranchOf(branch, name)`, `exit === 0` and `outcome === "committed <branch>"`; otherwise
  exit 3 `nothing-to-publish` (a blocked run). Then `git bundle create <out>/branch.bundle refs/heads/<branch>
^<GITHUB_SHA>` (argv array) and copies the closeout bytes to `<out>/closeout.json`. Its output is untrusted to job
  `publish`: the model ran in this job and could have changed this script's copy.
- `--publish --from <dir> --worktree <dir>` (job `publish`, run from the trusted checkout): re-reads
  `<from>/closeout.json` with the same checks (`closeout-malformed`), refuses when `refs/heads/<branch>` already exists
  (`branch-exists`), `git fetch --no-tags <from>/branch.bundle refs/heads/<b>:refs/heads/<b>`,
  `git worktree add <worktree> <b>`, writes the closeout bytes to `<worktree>/pharn/.run/pharn-loop/<name>/closeout.json`,
  then spawns THIS checkout's `loop-publish.mjs --feature <name> --branch <b>` with `cwd: <worktree>` and exits with
  its status. The model's code is checked out but never run: `loop-publish.mjs` and the `check-loop-record.mjs` it
  spawns are the default branch's bytes; a fresh clone has no git hooks.
- Exit: 0 ok · 2 refused before acting (one `fix-workflow: REFUSED <code>` line; a value is never printed except the
  checked id, ref and SHAs) · 3 nothing to publish (`--handoff`) · `--publish` passes loop-publish's 0/2/3/4 through ·
  anything else a crash. First static import `./runtime-floor.mjs`, entry `if (import.meta.main)`
  (`.dev/floor/entry-point-guard.test.mjs`).

### 3. The test — `pharn/floor/fix-workflow.test.mjs`

**Parser choice (stdlib only):** a minimal block-YAML reader for the template's own subset (block mappings, block
sequences, plain / single / double-quoted scalars, `|` block scalars, comments, the empty flow map `{}`), which THROWS
on anything else (anchors, aliases, tags, other flow collections, tabs, multi-document). Chosen over a JSON twin because
a twin is a second copy of the one fact (L35) that would itself need parsing the YAML to bind it. Bound, stated in the
test header: the reader is a model of GitHub's YAML (L55/L56) — it certifies the template under the reader's model,
and a construct the reader refuses fails the test rather than passing it. At build, the template is probed once against
the `yaml`/`js-yaml` parser already in `node_modules` (a transitive devDependency; not pinned into the test, which
would be a dependency decision) and the comparison recorded in VERIFY.md.

Cases (each enumerated set asserted non-empty first, L34):

- (a) `--fetch` with each invalid id (empty, 65 chars, space, `/`, `..`, `$(x)`, a newline, a NUL, non-ASCII, an object
  where a string goes) makes **zero** `fetchImpl` calls and refuses `bad-incident`; a valid id on a non-default ref
  makes zero calls and refuses `not-default-branch`; "zero network calls" counts both the injected `git` runner (no
  `ls-remote`) and `fetchImpl`; the CLI spawned with a bad id and no OIDC variables exits 2. Existing-branch check over a
  scratch repository whose `origin` is a local bare remote: `pharn-loop/fix-<slug>` present → `already-published` with
  zero `fetchImpl` calls; `pharn-loop/fix-<slug>-2` present → `already-published`; only an unrelated
  `pharn-loop/fix-other` present → proceeds; an unreachable origin → `remote-unreadable`. Positive control: a valid id
  with a stub fetch makes exactly two fetch calls (OIDC URL carries
  `audience=pharn.dev`; the task URL ends `/api/v1/fix-tasks/<id>` with the Bearer header), writes the exact task bytes
  and `build-ref.json`; `incident-mismatch`, `repository-mismatch`, `task-invalid`, `too-large`, `fetch-failed` each
  taken once.
- (b) concurrency: top-level `concurrency.group` contains `${{ inputs.incident }}` and `cancel-in-progress` is `false`;
  no job declares its own `concurrency`; `on` has only `workflow_dispatch` with exactly one input `incident`.
- (c) job `fix`: `permissions` deep-equals `{ contents: read }`; for EVERY job, `permissions` holds no `id-token` except
  `fetch`, and no `write` except `fetch`'s `id-token` and `publish`'s two; for every job and every step of `fix`, no env
  key `GITHUB_TOKEN`/`GH_TOKEN` and no value mentioning `github.token` or `secrets.GITHUB_TOKEN`; every checkout step
  in `fix` has `persist-credentials: false`; top-level `permissions` is `{}`. Each rule gets a negative
  control: the same predicate run over a mutated copy of the parsed template REDs (L29, L60).
- Every `uses:` matches `@[0-9a-f]{40}`; no `run:` contains `inputs.` or `github.event.inputs`; every job has
  `timeout-minutes`; `needs` chain `fetch → fix → publish`; the `claude -p` line names the task by the fixed path only.
- (d) `pharn-install.json` lists `pharn/floor/fix-workflow.yml` with `dest` equal to `path` and surface `floor`.
- `--handoff` / `--publish` over a scratch git repo with a bare remote: a green closeout + a branch → a bundle; publish
  fetches it into a fresh clone, adds the worktree, places the closeout and spawns loop-publish — asserted through a
  stub `loop-publish` path injected by the exported function (the real loop-publish suite already pins its own argv).
  Refusals: no closeout, two closeouts, a symlinked closeout, a non-committed outcome (exit 3), a branch outside the
  grammar, `branch-exists`. A closeout whose `branch` holds `{"toString":1}` is refused, not thrown (L62).

### 4. Bump set, docs, generated files

- `.dev/floor/check-surface-bump.mjs` `PRODUCT_SURFACE.include` gains `pharn/floor/*.yml`; `CLAUDE.md`'s bump-triggering
  bullet gains the same token (the test binds the two by set equality). Without it the new file is installable but not
  in the bump set, and `install-manifest-core.test.mjs`'s "installable paths outside PRODUCT_SURFACE" set would RED.
- `docs/pipeline.md`: a "Running a fix from CI" subsection after "Publishing a green branch": the copy command, the
  CLI-never-writes-`.github/` sentence, the three jobs and their permissions, the repository setting "Allow GitHub
  Actions to create and approve pull requests", that a PR opened with `GITHUB_TOKEN` starts no workflow run (GitHub's
  documented rule, not verified here), and the unmeasured/blocked status.
- `README.md`: one sentence beside the existing loop-publish sentence (line 146) pointing at the template; the
  `## Current state` floor-checker count regenerates (170 → 171).
- `.dev/guides/floor-orchestration.md`: a `## fix-workflow.mjs` section after `loop-publish.mjs`.
- `SKILLS_VERSION` minor bump (a newly shipped file + CLI); `CHANGELOG.md` new section; `pharn-install.json`
  regenerated by `npm run docs:generate`.
- **No trusted-doc edit.** `pharn/LIMITS.md §6` already states that in CI the model's job holding no push token is the
  workflow's property (`permissions:`, `persist-credentials: false`, no token in env); this template is that workflow.
  No patch script.

## Applied lessons

- L29 — the job/step sets the permission and env rules range over are enumerated from the parsed template (every job,
  every step of `fix`), not asserted for the one job in front of me.
- L33 — every "not wired / not live" sentence names its blocker (CORE-655, CORE-508, CORE-536) so the claim can be found
  and retired when they land; no sentence says the dispatch works.
- L34 — each per-job / per-step assertion first asserts its set is non-empty, so a parser that returns no steps cannot
  pass vacuously.
- L35 — no JSON twin of the template: one source, parsed by the test.
- L37 — the "pharn-cli installs it unchanged" and "never into `.github/`" claims were read from the CLI source; at build
  the generator is run and `pharn-install.json` is read for the entry (an executed check, not a reading).
- L43 — adding `*.yml` to the bump set binds the new file to the version (its referent) rather than relying on the
  manifest and the surface list agreeing.
- L55 — the test's YAML reader is a model of GitHub's parser; the template is probed once against a reference YAML
  parser in `node_modules` and the result recorded.
- L56 — the reader's stated bound (what it refuses) is written as "refuses, therefore fails the test", and the probe
  covers the bound, not only the rules.
- L62 — every refusal quotes through `shown()` (`quote-core.mjs`), and a `{"toString":1}` closeout value is a test case.
- L67 — GitHub's `workflow_dispatch` input and `GITHUB_REF` are external grammars: the invalid-id list enumerates the
  character classes (control, NUL, non-ASCII, path, shell metacharacter, length, non-string), labeled known-so-far.
- L68 — no human-only write is needed; if review finds one, it lands after verify PASS.
- L86 — the new file is a plain regular file; `npm run check:archive` (inside `npm run check`) judges the archive with
  it.
- L88 — no patch script; if one becomes needed it refuses unless `verify-report.json` reads PASS.

## Files

- `pharn/floor/fix-workflow.yml` — the workflow template a team copies by hand into its workflows directory — product floor
- `pharn/floor/fix-workflow.mjs` — the template's CLI with three modes (fetch, handoff, publish) — product floor
- `pharn/floor/fix-workflow.test.mjs` — template parse tests (a)–(d) and CLI tests — product floor tests (apparatus)
- `.dev/floor/check-surface-bump.mjs` — PRODUCT_SURFACE gains the floor yml glob — build apparatus
- `CLAUDE.md` — the bump-triggering bullet gains the floor yml glob — root instructions
- `docs/pipeline.md` — "Running a fix from CI" subsection — repo docs
- `README.md` — one pointer sentence and the regenerated Current state count — repo docs
- `.dev/guides/floor-orchestration.md` — a section for the new CLI — build apparatus
- `pharn-install.json` — regenerated by docs:generate — generated
- `SKILLS_VERSION` — minor bump — repo meta
- `CHANGELOG.md` — the new version's entry — repo meta
- `pharn/floor/stage-runtime.test.mjs` — the GIT CEILING closure's GIT_SPAWNS map lists the CLI's one git spawn (it
  carries a maxBuffer) — product floor tests (apparatus). Added in the `--loop` fix iteration after regress iteration 1
  found the closure red; the build re-anchors after this amendment (README's badge, also red there, is already declared).

### Not written

- `.github/workflows/**` — never: the template is a file a team copies; this repository does not run it.
- `pharn/LIMITS.md`, `pharn/THREAT-MODEL.md` — no edit needed (see Design §4).
- `.claude/commands/pharn-loop*.md` — `--fix` wiring is CORE-655's.

## Contracts satisfied

- `fix-task` (`pharn/pharn-contracts/fix-task.md`) — job `fetch` checks the bytes with the contract's own reader and
  hands the loop a file path, never content; the contract is not changed.
- `loop-record` / loop-publish's closeout document — read, never written, by the same checks loop-publish applies.
- `finding-shape` / P2 — task strings and closeout fields are untrusted DATA; only grammar-checked tokens reach an argv
  or a log line.

## Evals to write (P1)

No `role:` capability is added, so P1's `evals/` does not apply. The floor CLI's behaviour is pinned by
`pharn/floor/fix-workflow.test.mjs` (Design §3).

## Guarantee audit (P0)

- "an invalid incident id stops job 1 before any network call" → floor: enum-regex (`INCIDENT_ID_RE`) in tested code,
  ordered before the injected fetch; the test counts zero calls. That the template's step runs this CLI first is
  pinned by the parse test (the fetch job's step order); that GitHub runs the steps in that order is GitHub's.
- "one run per incident at a time, the running one never cancelled" → advisory at runtime (GitHub's concurrency
  feature); floor only for the template's TEXT (the parse test). The second dispatch waits and then runs job `fetch`;
  a third replaces a waiting second.
- "a queued second dispatch stops before the model once the first has pushed" → floor: tested code (`isLoopBranchOf`
  membership over `ls-remote`'s heads, exercised against a scratch bare remote). Bounded: it reads the remote at that
  moment (a first run still in its publish job has not pushed yet — but the concurrency group holds the second run
  until the first run ends); a deleted branch reads as never published; an `ls-remote` failure refuses.
- "the model's job holds no write permission, no id-token, no persisted credential, no token in env" → floor over the
  template text (the parse test, each rule with a negative control). At runtime: advisory, and bounded — a process on a
  GitHub-hosted runner can read what the runner holds for that job (the runner has passwordless sudo), so the bound
  that matters is the job's `permissions:` (contents read), which limits any token reachable there, not only env.
- "the template is installed below `pharn/` and never into `.github/`" → floor: `pharn-install.json` is generated and
  byte-checked (`docs:check`), and the test reads the entry; the CLI's own outer bound is the CLI's (read, not tested
  here).
- "job `publish` runs no model-written code" → advisory: `loop-publish.mjs` and its `check-loop-record.mjs` resolve
  next to the trusted checkout's module (`floorScript`), pinned by spawning `loop-publish` from `<checkout>/pharn/floor`
  in the test; git runs no hook in a fresh clone (git's behaviour). `git push` would run a pre-push hook if one existed.
- "the handoff is agreement, never provenance" → stated: the bundle and closeout come from the model's job; loop-publish
  re-checks agreement (L43 class), and the person reviewing the draft is the gate.
- "the live dispatch ends in a draft PR" → **not claimed**: unmeasured, blocked on CORE-508 and CORE-655.

## Trust audit (P2)

- `inputs.incident` (dispatcher-typed) → only via `env:`; regex-checked before use; only the checked id reaches a URL,
  a log line or a file.
- The fix task (from pharn.dev, attacker-influenced strings) → checked by `checkTaskBytes`, written as bytes, passed to
  the loop as a fixed path; never printed, never on a command line.
- The handoff (bundle + closeout, produced in the model's job) → untrusted to job `publish`: only `FEATURE_SLUG_RE`
  and `isLoopBranchOf` members reach an argv; loop-publish re-checks the document.
- pharn.dev's HTTP response and the OIDC endpoint's JSON → status code, length and JSON shape only; the token value is
  masked and sent only to pharn.dev.

## Determinism audit (P5)

Every branch is a regex/equality/membership test over env strings, file stats, exit codes and parsed JSON fields. No
model classification. Unclear state ends in a refusal, never a guess.

## Open questions (HALT)

None open. GATE 1 was decided on 2026-12-06 by the batch orchestrator, a model decision made under the user's
delegation (not a human approval):

1. **Version:** 7.35.0 (CORE-655 assumed to merge first as 7.34.0); renumber by diff against `origin/main` at PR time.
2. **"Two dispatches → one run":** build the existing-branch check in job `fetch` in this PR (Design §1, §2, §3), not a
   follow-up.
3. **Claude Code pin:** `@anthropic-ai/claude-code@2.1.333`, marked update-deliberately; the docs state the
   registry-integrity residual. The secret is `ANTHROPIC_API_KEY`; one docs sentence may name `CLAUDE_CODE_OAUTH_TOKEN`
   as the alternative a team can switch to.
