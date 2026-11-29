# PLAN — loop-publish (CORE-535)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L15, L19, L35, L43, L50, L54, L60, L62, L68, L73, L75, L87, L88]
- increment: a separate step with no model, `pharn/floor/loop-publish.mjs`, pushes the one branch a green `/pharn-loop` closeout committed and opens a draft pull request against the default branch; the closeout persists its closing document so the step has something to read
- layer(s): product floor (`pharn/floor/`), product command part (`.claude/commands/pharn-loop-close.md`), shipped docs (`docs/pipeline.md`, `docs/guarantees.md`, `README.md`), build apparatus (`.dev/`)
- constitution_refs: [P0, P2, P5, P6, P7]

Linear: CORE-535 (`przemek/core-535-a-separate-step-with-no-model-pushes-the`), epic CORE-492. Owner decisions that bind
this plan (DECISIONS-533, delegated to the orchestrator): #5 — a fix run approves its own SPEC, and the compensating
human gate is the draft pull request, which PHARN opens draft and never merges; #7 — the model never holds a push
token, the publish step does.

## Why (P7 — the trigger, stated honestly)

No dogfood or eval failure triggered this. It is the epic's stated goal (CORE-492: "the result reaches GitHub as a
draft pull request ... the model's session never held a token that can push") and the owner's decision #5/#7 above —
the same standing as `loop-closeout-script`, which was adopted at the user's request (CHANGELOG [6.44.0]). What exists
today, read this run:

- `/pharn-loop` commits to a new local branch, "never pushed, never merged" (`.claude/commands/pharn-loop.md:247`);
  its close part must "never run `git push` or `git merge`" (`.claude/commands/pharn-loop-close.md:195`); the closeout
  carries no `push` literal (pinned by `pharn/floor/loop-closeout.test.mjs` and `.dev/floor/command-hygiene.test.mjs`).
- A run holding a GitHub token is refused at entry: `cred:env:GH_TOKEN`, `cred:env:GITHUB_TOKEN`, `cred:gh-hosts`
  (`pharn/floor/check-run-isolation-core.mjs` `CREDENTIAL_CODES`) make an isolated run `ISOLATED_WITH_CREDENTIALS`,
  exit 2 without the operator's flag. So the push has to come from a step that runs after the model stopped.
- **The closeout's document is not on disk today.** `loop-closeout.mjs` prints its closing document (`DOC_KEYS`:
  `outcome`, `branch`, `commit`, `decision`, `decision_check`, `record_check`, `freshness`, …) as stdout's last line
  only. The durable outcome is `LOOP.md`'s `## Outcome` `commit:` line, which the model writes BEFORE the commit as the
  expected `committed <branch>` (`pharn-loop-close.md` Step 6b) — a prediction that misses a `-2` suffix — and the
  decision re-derivation cannot be re-run afterwards: `check-loop-decision.mjs` reads the run's Stop-guard marker
  (`pharn/.run/pharn-loop/<name>/active.json`), which the closeout's own `--close` deletes on exit 0, so a re-run after
  the close is RED `CAP_UNWITNESSED` by construction. The close-time verdicts therefore have to be kept.

## Design

### 1. `loop-closeout.mjs` keeps its closing document (`closeout.json`)

- After the preflight passes (the feature directory exists and the checkout is not already on this run's loop
  branch — so a refused re-run never touches an earlier document), the closeout removes
  `pharn/.run/pharn-loop/<name>/closeout.json` if present (containment walk first, lstat — L54). A crash from then on
  leaves no document, so a stale one from an earlier close can never be read as this run's.
- Every closing document the closeout returns past that point (exit 0, 3, 4, 5) is also written there, byte-equal to
  the closing line's JSON, by an exported `recordDoc` the CLI calls after `closeLoop` returns (containment walk, write to
  a temporary name then rename). A write that fails is reported on stdout and never changes the exit code — the
  publish step then refuses `no-closeout`, the fail-safe direction.
- Nothing else in the closeout changes: not the green gate, the staging list, the branch, the commit message or its
  `AGENT_TRAILER` (the orchestrator's instruction: the commit-trailer logic is not touched). `DOC_KEYS` is unchanged.
- The path sits under `pharn/.run/pharn-loop/**`, which `protect-trusted-paths.cjs`'s `RUN_STATE_SUBTREES` already
  denies to Write/Edit/MultiEdit/NotebookEdit (7.3.0). Bash reaches it.

### 2. `pharn/floor/loop-publish.mjs` (new, Node stdlib only, zero runtime dependencies)

`node pharn/floor/loop-publish.mjs --feature <name> --branch <branch>` — run by the operator from the project root,
after the loop's session ended. Both flags required; nothing else is accepted (no `--force`, no draft switch, no remote,
no base, no label option: an unknown or repeated argument is a usage refusal). In order, stopping at the first refusal:

1. **argv** — `--feature` a `FEATURE_SLUG_RE` member; `--branch` passes `isLoopBranchOf(feature, branch)`
   (`loop-closeout.mjs`'s own predicate, imported — L35), so it is `pharn-loop/<name>` or `pharn-loop/<name>-<n>`,
   lower-case by grammar.
2. **Not inside a model session** — refuse `in-session` when the environment carries `CLAUDECODE` non-empty
   (Claude Code sets it for every Bash-tool command; measured this run: `CLAUDECODE=1`). Bounded: it catches the
   accidental case — the same session running the step right after its closeout's `--close` deleted the run marker —
   never a session that unsets it.
3. **No open run** — refuse `run-open` when any `pharn/.run/{pharn-loop,pharn-ship,pharn-review}/<name>/active.json`
   is present (lstat, never followed; any age — stricter than the write guard's 24 h, deliberately: a run that never
   closed is reported, not aged out), or when one of those three directories exists but is not a directory. The
   message names the path and the run's own close line.
4. **The closeout document** — `pharn/.run/pharn-loop/<name>/closeout.json`: containment walk (no symlinked
   component), opened once with `O_NOFOLLOW`, a regular file, at most 65536 bytes, JSON, a plain object; every field
   read as an OWN property (L15). Refusals: `no-closeout` (absent), `closeout-malformed` (any other read failure or
   `schema` ≠ `loop-closeout`'s `SCHEMA`), and the content checks, each by string equality or enum membership:
   `feature` = `--feature`; `exit` = 0 and `outcome` = `committed <doc.branch>` (`not-committed`); `doc.branch` =
   `--branch` byte for byte (`branch-mismatch` — a case variant, a trailing character or a different suffix all land
   here before any git call; L73); `decision` ∈ `GREEN_TOKENS` and equal to `GREEN_TOKENS[mode]`, `blocked` null,
   `decision_check` = `GREEN`, `freshness` = `FRESH` (`not-green`); `record_check` = `GREEN` — a record repaired with
   `--after-repair` past a RED does not publish (`record-red`); `commit` a `SHA_RE` member (`closeout-malformed`).
5. **Git state, local calls only** — `git remote get-url origin` exits 0 (`no-origin`);
   `git rev-parse --verify --quiet refs/heads/<branch>^{commit}` equals `doc.commit` (`stale` — the branch moved or
   was deleted after the close); `git diff --quiet <commit> -- pharn/features/<name>/LOOP.md` exits 0
   (`record-changed` — the worktree record is not the committed one).
6. **The record checks now** — `check-loop-record.mjs pharn/features/<name>/LOOP.md` exits 0 (`record-red`). Its
   isolation witness lives under `pharn/.run/`, which the close leaves in place. `check-loop-decision.mjs` is not
   re-run (it cannot be, see Why); the close-time `decision_check` from step 4 stands in for it.
7. **The body** — a fixed header built by code from the slug, the decision token, the commit SHA and the fixed
   sentences ("The SPEC was approved by the model, not by a person. Opened as a draft by
   `pharn/floor/loop-publish.mjs`; review before marking it ready or merging."), then `RUN-REPORT.md` as COMMITTED
   (`git cat-file blob <commit>:pharn/features/<name>/RUN-REPORT.md`), cut at a line boundary to keep the whole body
   under 60000 characters with a fixed note naming the file when cut. A quick run renders no report: the body then
   says so and names `LOOP.md`. Title: `pharn-loop: <name>` — the slug only. The body reaches `gh` on stdin
   (`--body-file -`), never an argv.
8. **Network, in this order and only these three spawns:**
   1. the label lookup, a read: `gh label list --search agent --json name --limit 100`; non-zero exit or output that
      is not a JSON array → refuse `gh-failed`, nothing pushed. The label is applied only when an entry's `name` is
      exactly `agent` (pharn-ci's default agent-PR label). The step never creates a label.
   2. the push: `git push --porcelain origin <commit>:refs/heads/<branch>` — the checked SHA, not the local ref, so a
      ref moved between the check and the push cannot change what is sent; no `+`, no `--force*`, no `--tags`, no
      other ref. Non-zero → exit 3, `pushed: false`, no pull request.
   3. the pull request: `gh pr create --draft --head <branch> --title <title> --body-file -` plus `--label agent` when
      found. No `--base`: gh targets the repository's default branch. Non-zero → exit 4: the branch is pushed, no pull
      request — the document and stdout say so.
      `GIT_TERMINAL_PROMPT=0` and `GH_PROMPT_DISABLED=1` are set for these children so nothing waits on a prompt.
9. **Output** — every step under a `── <step> (exit N)` header, child output echoed as quoted DATA; the last line one
   JSON document, schema `pharn-loop-publish/1`, closed keys `schema, feature, branch, commit, exit, refusal, label,
pushed, pr_url, draft`. `draft` is always `true`; `pr_url` is gh's last stdout line when it matches
   `^https://\S+/pull/\d+$`, else null. Exit: 0 published · 2 refused, nothing pushed (`refusal` from the closed set
   above) · 3 push failed · 4 pull request failed after a push · anything else (1 included) a crash.

The step never merges, never force-pushes, never pushes any ref but the one, never creates a label, never edits the
closeout document, and never writes inside the repository.

**Why `gh` and not a stdlib HTTPS client.** The step must hold no credential of its own: `gh` brings the operator's
authentication (`GH_TOKEN` or its keyring), the host (GitHub Enterprise included) and the repository resolution from
the git remotes, so `loop-publish.mjs` never reads, stores or forwards a token, and the same argv-array injection the
closeout uses for `git` covers both binaries, which is what makes the stub-on-PATH test below possible. A stdlib client
would have to read the token itself (a credential in PHARN's own process), parse owner/repo out of a remote URL and
re-implement the GraphQL/REST calls. Cost, stated: `gh` must be installed and authenticated; when it is not, the label
lookup fails first and nothing is pushed.

**Deviation from the issue's letter, flagged for GATE 1.** The acceptance criterion says the only network calls are
the push and the pull-request creation. "Apply the agent label only when the repository has it" cannot be decided
offline, so the step makes one read before the push (the label lookup), which also serves as the `gh` preflight. It
carries nothing from the run. The test proves the three argv lists and that no other network-capable git subcommand
and no other `gh` subcommand runs.

### 3. Wiring — one Step 7 bullet in `.claude/commands/pharn-loop-close.md`

On `committed <branch>` only, the summary names the optional publish line for the operator, with the real branch,
inline (not a fenced block, which a run executes): `node pharn/floor/loop-publish.mjs --feature '<name>' --branch
'<branch>'`, and says the loop pushed nothing, the step runs outside this session (it refuses inside one) with a token
limited to contents and pull requests, and the result is a draft. Justification: the summary is where the operator
learns the branch name, and the step is useless unless they know it exists. No other command text changes; every
"never push" sentence of the loop stays true (sweep below).

### 4. Docs

- `docs/pipeline.md`: the `/pharn-loop` isolation section's last sentence ("nothing is pushed") becomes: the loop
  pushes nothing; the optional publish step does, when the operator runs it; plus a short `### Publishing a green
branch` subsection: what it reads and refuses, the draft-only rule, never merges, and the token — a fine-grained
  token with **Contents: read and write** and **Pull requests: read and write** on the one repository and nothing else
  (gh's `GH_TOKEN`, with gh as git's credential helper or an equivalent), never present in the loop's environment. A
  branch that changes `.github/workflows/` cannot be pushed with that token (GitHub requires the workflows
  permission), and is not meant to be.
- `README.md`: the `/pharn-loop` paragraph keeps "(never pushed or merged)" and adds one sentence pointing at the
  optional publish step; the version badge 7.27.1 → 7.28.0; the generated `## Current state` block regenerates
  (floor checkers 167 → 168).
- `docs/guarantees.md`: one row — over a closeout document it reads, the step pushes only when the document's checks
  pass and the branch tip equals its commit, pushes that one SHA without force, always passes `--draft`; not
  guaranteed: that the document is honest (git-ignored state Bash reaches), that no model session runs it, the
  token's scope (the operator's to set).
- `pharn-install.json` regenerates (`npm run docs:generate`): a new product-floor file and the version.

### 5. Trusted-doc text — `pharn/LIMITS.md`, `pharn/THREAT-MODEL.md` (human-only)

CORE-533's prepared text is not on origin (no `core-533` branch read this run), so this PR writes its own minimal text,
P0-clean (no guarantee word beyond the floor primitives):

- `pharn/LIMITS.md §1d`, the `proceed-at-risk` bullet's "and that nothing is merged or pushed": the loop merges and
  pushes nothing; the separate publish step pushes only when the operator runs it, and opens a draft — the draft is
  the human gate (decision #5).
- `pharn/THREAT-MODEL.md` (§2 or §5, wherever the live text places loop residuals): what the loop does and does not
  publish; the model never holds a push token — the loop's entry check refuses the listed GitHub credentials, and the
  publish step runs no model with a token limited to contents and pull requests; the bounds — the closeout document is
  agreement, never provenance (L43), the session check is accidental-only, the token's scope is the operator's.

**When (L68, L88):** the text lands **after `/pharn-dev-verify` reads PASS**, outside the anchor→verify window, never
before. The patch script (`PATCHES_DIR/patch-CORE-535-<n>.py`, per COMMON.md: absolute paths in this worktree,
pre-image sha256 checked, a second run refused, post-image sha256 printed) also **refuses unless
`.dev/features/loop-publish/verify-report.json` reads `"verdict": "PASS"`**, and is handed over only then — the
orchestrator's "after the build is green" tightened to L88's bar. Work is committed first. After the user runs it:
commit both docs, then `npm run docs:generate` (the manifest hashes the trusted docs) and `npm run docs:check`.

## Applied lessons

- L15 — every field of `closeout.json` and of gh's label JSON is read as an own property (`Object.hasOwn`), so a
  `{"toString":…}` document cannot satisfy `exit === 0` or a `name === "agent"` test; a test feeds such documents.
- L19 — the push, the pull request and the `closeout.json` write are Bash-side, outside fix #7; said so in the module
  header and docs, and the generated `README.md` / `pharn-install.json` writes are declared in `## Files`.
- L35 — `isLoopBranchOf`, `GREEN_TOKENS`, `SCHEMA` and `SHA_RE` are imported from their one owner
  (`loop-closeout.mjs`, `gate-run-core.mjs`), never restated; the closeout document's shape is `DOC_KEYS`, not a second
  schema.
- L43 — the publish step's checks certify that the closeout document, the branch ref and the record AGREE, never that
  the document is honest; the header, docs and the trusted-doc text say "agreement, never provenance".
- L50 — the sweep below is by referent (the loop's "nothing is pushed" sentences and the closeout's no-push pins), not
  only by spelling.
- L54 — the closeout-document read, the stale-document removal and the marker scan use lstat / `O_NOFOLLOW` and a
  containment walk; a dangling-link marker counts as present; a dangling or symlinked `closeout.json` is refused.
- L60 — every asserted property gets a negative control: the source scan for `--force` / `merge` / `label create` /
  `--no-draft` fires on an inserted literal; the network-call assertion is shown to fail when a stub `git fetch` is
  added; the draft assertion fails on an argv without `--draft`.
- L62 — refusal messages quote values through `quote-core.mjs`'s total quoting, so a hostile `closeout.json` value
  never throws inside a refusal.
- L68 — the trusted-doc text lands after verify PASS, outside the anchor→verify window (section 5).
- L73 — the branch check is byte equality between the operator's argv and the closeout's value before any git call,
  and the push names the checked SHA, so a case-folding volume cannot make a variant spelling reach another ref.
- L75 — the sweep records every hit with its disposition (below), so grill can re-run it.
- L87 — every command sentence this plan changes was matched against the tracked tests: the plan adds one bullet to
  `pharn-loop-close.md` and changes no existing sentence there; `docs/pipeline.md:431` and `README.md:145` are pinned
  by no test (grep of `*.test.*` for "nothing is pushed", "never pushed or merged", "mounted repository": no hit). The
  close part's byte ceiling (`COMMAND_BYTE_CEILINGS`, 43520 vs 42954 bytes today) and `/pharn-loop`'s stage load
  ceiling are measured at build; the two test files are in `## Files` for a raise only if a measured total exceeds
  its ceiling.
- L88 — the patch script refuses unless the feature's `verify-report.json` reads PASS and is handed over only then.

### Sweep — "the loop pushes nothing" (L50, L75)

Phrases: `push`, `pushed`, `pushes` (whole word) over `README.md`, `docs/`, `pharn/` (`*.test.*` and floor `.mjs` aside),
`.claude/commands/pharn-loop*.md`. Every hit about the loop, with its disposition:

- `.claude/commands/pharn-loop-close.md:192`, `:195`, `:322`, `:383`, `:413`, `:455` — still true (the loop and its
  closeout push nothing); kept.
- `.claude/commands/pharn-loop.md:247` — still true; kept.
- `README.md:145` — still true; one sentence added after it (section 4).
- `docs/pipeline.md:431` — edited (section 4).
- `pharn/LIMITS.md:93` — trusted-doc text (section 5).
- `pharn/floor/loop-closeout.mjs:78` (header comment, by referent) — still true of the closeout; kept.
- Not about the loop, no change: `README.md:127` (CI on a push), `pharn/LIMITS.md:866` (release runs),
  `pharn/THREAT-MODEL.md:96` (CI exec-config), `pharn/floor/reconcile-ignore.json:36`,
  `pharn/pharn-contracts/loop-record.md:288` (credential selection rule),
  `pharn/pharn-contracts/reconciliation-record.md:363`, `:522`, the security griller and secrets lens
  (push-protection), and the review-lens eval fixtures (`Array.push`).

## Files

- `pharn/floor/loop-publish.mjs` — the publish step (new) — layer product floor
- `pharn/floor/loop-publish.test.mjs` — its suite: pure checks, injected git and gh, stub-binary runs against a local
  bare remote (new) — apparatus
- `pharn/floor/loop-closeout.mjs` — remove a stale closeout.json after the preflight; recordDoc writes the closing
  document — layer product floor
- `pharn/floor/loop-closeout.test.mjs` — the document is written on exit 0, 3, 4 and 5, removed before a later
  crash, untouched by a refused re-run — apparatus
- `.claude/commands/pharn-loop-close.md` — one Step 7 bullet naming the publish line on a committed branch — product
  command part
- `docs/pipeline.md` — the loop pushes nothing; the optional publish step and its token — shipped doc
- `docs/guarantees.md` — one row for the publish step — shipped doc
- `README.md` — one sentence in the /pharn-loop paragraph, the badge, the regenerated current-state block — root doc
- `pharn-install.json` — regenerated by npm run docs:generate — generated
- `SKILLS_VERSION` — 7.27.1 to 7.28.0 (minor: a new shipped checker) — repo meta
- `CHANGELOG.md` — the 7.28.0 entry — repo meta
- `.dev/guides/floor-orchestration.md` — a loop-publish.mjs section, and closeout.json in the closeouts section —
  apparatus
- `.dev/floor/command-hygiene.test.mjs` — only if the close part measured bytes exceed its COMMAND_BYTE_CEILINGS row
  (raised by the measured + 10% rule) — apparatus
- `.dev/floor/stage-load-budget.test.mjs` — only if the /pharn-loop measured load exceeds its STAGE_LOAD_CEILINGS
  row — apparatus

### Not in this plan

- `pharn/LIMITS.md`, `pharn/THREAT-MODEL.md` — human-only, applied by the user-run patch script after verify PASS
  (section 5), then committed; outside the build's scope by design.
- No contract file: the closeout document's shape is `loop-closeout.mjs`'s `DOC_KEYS`, and the publish document's is
  this module's header (the `require-loop-record.cjs` / `run-marker.mjs` precedent, P7).
- No change to the commit message, `AGENT_TRAILER`, `pharn-loop.md`, the hooks or the isolation check.

## Contracts satisfied

- `pharn/pharn-contracts/loop-record.md` — read only through `check-loop-record.mjs` (cited, not restated, P4); the
  publish step adds no record field.
- `pharn/pharn-contracts/finding-shape.md` / P2 — child output and RUN-REPORT.md text are DATA; no branch reads them.

## Evals to write (P1)

No capability is added (no `role:`), so no eval directory. The suite is the specification:

- green fixture (bare remote as `origin`, stub `gh` on PATH, logging `git` wrapper) → exit 0; the bare remote holds
  `refs/heads/<branch>` at the commit; the logged git network calls are exactly one `push` with the exact argv; the gh
  log is exactly `[label list…, pr create --draft --head <branch> --title "pharn-loop: <name>" --body-file - (--label
agent)]`; stdin carried the body; `draft: true`.
- label absent in the stub's list → no `--label`; label lookup fails → exit 2 `gh-failed`, remote untouched, no
  `pr create`.
- blocked closeout (`exit` 3, `not committed: INCONCLUSIVE`) → exit 2 `not-committed`, remote untouched, gh log empty.
- stale closeout (branch amended after the close) → exit 2 `stale`; nothing pushed.
- `--branch` that differs by case (`Pharn-loop/<name>`), a trailing character (`pharn-loop/<name>-`,
  `pharn-loop/<name>`), or another suffix → refused (`usage` by the grammar, or `branch-mismatch`), no git call.
- an open run marker (any of the three commands, a dangling link included) → `run-open`; `CLAUDECODE=1` →
  `in-session`; absent / symlinked / oversized / `{"toString":1}`-valued `closeout.json` → `no-closeout` /
  `closeout-malformed`, never a crash; `record_check: RED` or a RED re-check → `record-red`; worktree `LOOP.md` edited
  after the commit → `record-changed`.
- argv: `--no-draft`, `--draft=false`, `--force`, `--base x`, a repeated flag → usage refusal (the draft cannot be
  turned off by any option).
- push fails (remote rejects) → exit 3, no `pr create`; `pr create` fails → exit 4, `pushed: true`.
- source scan: no `--force`, `-f`, `+refs`, `merge`, `label create`, `--draft=false` literal in `loop-publish.mjs`,
  with a control per pattern.
- closeout: green close writes `closeout.json` equal to the closing line; exit 3/4/5 documents written; a stale file is
  removed at preflight-pass and absent after an injected crash; an `on-loop-branch` refusal leaves an existing file
  byte-identical.

## Guarantee audit (P0)

- "a blocked, stale or unverified closeout pushes nothing" → floor: enum-regex (string equality, enum membership,
  SHA regex over the closeout document and `git rev-parse`), tested code. Bounded: the document is git-ignored state a
  Bash write reaches — agreement, never provenance (L43).
- "only the named branch is pushed, never forced" → floor: tested code — one argv, `<sha>:refs/heads/<branch>`, no
  force spelling (source scan, vocabulary only: a novel spelling would pass the scan, never the argv test).
- "the pull request is always a draft" → floor: tested code — the argv always carries `--draft`; no option parses
  that removes it. Advisory: that a person later marks it ready only after review.
- "never runs inside a model session" → advisory. The marker scan is a presence test over files Bash reaches; the
  `CLAUDECODE` check catches an accidental same-session run only. Struck: "no model can push".
- "the model never holds a push token" → advisory: it rests on the operator keeping the token out of the loop's
  environment; the loop's entry isolation check refuses the GitHub credentials it lists (`GH_TOKEN`, `GITHUB_TOKEN`,
  gh's hosts file, a credential helper, …), a closed and partial list over environment-supplied evidence.
- "the token needs only contents and pull-requests write" → advisory documentation; PHARN never sees the token.
- "the closeout keeps its document" → tested code; the write is Bash-side outside fix #7 (L19), its failure reported,
  never gating.

## Trust audit (P2)

- `closeout.json` → read only as enum tokens, a slug, a SHA and fixed booleans; nothing from it reaches an argv but the
  SHA (regex-checked) and the branch (grammar-checked and equal to the operator's argv).
- `RUN-REPORT.md` (untrusted text, fenced by its renderer) → reaches GitHub only as the pull-request body on stdin;
  never an argv, never a branch decision. Residual: GitHub renders it as markdown, so text a fence fails to contain
  could render links, images or mentions in the draft; stated in the module header and docs.
- gh / git output → echoed as quoted DATA; the only value read from it is `pr_url`, by an anchored regex, and the label
  JSON's `name` by equality.

## Determinism audit (P5)

Every branch is a membership or equality test over argv, the document's fields, child exit codes and two regexes; the
terminal fallback of every failure is a refusal that names its code and stops for the operator — never a guess, never
a retry.

## Open questions (HALT)

None blocking. Decisions for the orchestrator at GATE 1:

- the label lookup is a third network call (a read) before the push — accept, or drop label support;
- the `CLAUDECODE` refusal — keep (accidental-only, cited to the issue's "never runs inside a model session"), or
  rely on the marker scan alone;
- the patch script handed over after verify PASS (L88) rather than right after the build.
