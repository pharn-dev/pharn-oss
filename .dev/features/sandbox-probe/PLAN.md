# PLAN — sandbox-probe

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L4, L13, L19, L37, L40, L43, L57, L61, L64, L66, L86]
- increment: Run PHARN under Claude Code's own Bash sandbox (strict mode) on this Mac and commit a measurement record
  plus its kit that answers Linear CORE-586's eight questions, lists every pinned line and gate that failed under the
  sandbox with the setting that fixed it, and ends with go or no-go for a shipped profile and the exact settings block
  it proposes. No product-surface byte changes and SKILLS_VERSION stays 7.29.0.
- layer(s): none. Build apparatus only (`.dev/measurements/`, `.dev/features/sandbox-probe/`) plus repo-meta
  (`CHANGELOG.md`, `.prettierignore`).
- constitution_refs: [P0, P2, P5, P6, P7]

## Discovery (this run, 2026-11-29; read live)

- Branch `przemek/core-586-sandbox-probe` cut from `origin/main` `c6b27cf5` (SKILLS_VERSION 7.29.0) after a fetch; tree
  clean; `npm ci` exit 0; `check-lessons-index` GREEN; the spec hash above is from `hash-doc.mjs`.
- Host: macOS 27.0.1 (build 26A434), the `claude` CLI on PATH is Claude Code 2.1.332. The orchestrator session runs
  Claude Code 2.1.330 (desktop app, `CLAUDE_CODE_ENTRYPOINT=claude-desktop`). **The orchestrator's own Bash is not
  sandboxed:** no `sandbox-exec` process is in its ancestry or in `ps`, and no `SANDBOX*` variable is set. So a
  `claude -p` session launched from it starts without an outer sandbox and nesting is not a confound. Load average at
  discovery: 47.6 / 40.5 / 30.8.
- Feasibility, measured: a `claude -p --max-turns 1` session launched from this agent's Bash ran and returned JSON
  (USD 0.19), so this agent can run the probe sessions itself; the RUNBOOK fallback stays written anyway. The
  worktree-isolation guard refuses a git command that `cd`s elsewhere or that it cannot parse, and allowed a plain
  `git clone <src> <scratch path>` and a read-only `git -C <scratch clone> log`. Whether it allows `git -C <clone>
worktree add` / `commit` is unknown until the build; if refused, those setup lines go to the RUNBOOK.
- Docs, re-read live from <https://code.claude.com/docs/en/sandboxing> on 2026-11-29 (read from docs, not measured):
  the agent notes in the ticket hold, plus: `sandbox.filesystem.disabled` cannot be set by project settings;
  `allowUnsandboxedCommands: false` in user settings, `--settings` or managed settings holds against a project `true`
  (since 2.1.285), and in `--settings` it makes the sandbox "admin-required", under which **repository settings'**
  `excludedCommands`, `network.allowedDomains` and `filesystem.allowWrite` are ignored; `credentials` `deny` on an env
  var unsets it before each sandboxed command, on a file blocks reads; `mask` is ignored in project settings; in a
  linked worktree writes to the main repo's shared `.git` are allowed except `hooks/` and `config`; subagents share the
  parent's sandbox config; `failIfUnavailable: true` exits at startup on an unsupported platform or failed dependency
  check, and on Linux/WSL2 a dependency that disappears mid-session refuses each command with `Sandbox is required …`;
  sandbox write paths are absolute with a leading `/`, `~/` is home, and in project settings `.` is the project root;
  the per-user temp dir is writable and `$TMPDIR` is set to it; Read/Edit/Write/WebFetch tools, hooks, MCP servers and
  `!` commands are outside the sandbox. `--include-hook-events` (stream-json) and `--debug-file` exist in 2.1.332.
- Repo facts read: the shipped `.claude/settings.json` has no `sandbox` key; `pharn/floor/run-gates.mjs` `gateEnv`
  passes the inherited env plus a results path and `CI=1`; `pharn/floor/check-run-isolation-core.mjs` `CREDENTIAL_ENV`
  = `GH_TOKEN`, `NPM_TOKEN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `VERCEL_TOKEN`, `SUPABASE_ACCESS_TOKEN`,
  `STRIPE_SECRET_KEY`, plus `GITHUB_TOKEN` outside Actions, and its probe also reads `~/.ssh`, `SSH_AUTH_SOCK`, gh
  `hosts.yml`, `~/.git-credentials`, a git credential helper, `~/.netrc`, `~/.aws/credentials`, `~/.npmrc` and a repo
  `.npmrc`; the base worktree of regress is a `mkdtemp` under `realpath(os.tmpdir())`
  (`pharn/floor/base-worktree.mjs`); the pre-run snapshot, entry-gate cache, base evidence and head-reuse offer are
  files in `git rev-parse --absolute-git-dir`; reconcile and check-spec-unscopable use `mkdtemp(os.tmpdir())`.
- This host has `~/.npmrc` carrying a `registry.npmjs.org` auth token and an `~/.npm` cache. `npm ci` writes its cache
  under `~/.npm`, which is outside the sandbox's default writable set, so a sandboxed `npm ci` is expected to need
  either `filesystem.allowWrite: ["~/.npm"]` or a cache under `$TMPDIR`. That is a hypothesis to measure, not a fact.
- No Linux host, Docker, Podman or bubblewrap is on this machine, so the "dependency missing" branch of
  `failIfUnavailable` cannot be produced here (macOS Seatbelt is built in).
- The 7.22.0 record (`.dev/measurements/loop-real-run-7.22.0-2026-11-23.md`): benchmark `~/Projects/pharn-app`, base
  `8c896454`, feature `profile-todo-cleanup`, intent v2 (1377 bytes, sha256 `86b70f4c…`, its text in
  `.dev/features/core-310-real-loop-record/evidence/run2.json` `intent.text`), launch line `claude -p --permission-mode
auto --output-format json "/pharn-loop --accept-host-execution $(cat <intent>)"`, `STOP_GREEN` in one iteration, 40
  min 51 s, 13.30 M processed tokens. It also records that a cwd under `/private/tmp` loads neither the project's
  `CLAUDE.md` nor its rules (CORE-311).
- CORE-320 (the same question for Codex): no record or kit for it exists under `.dev/` (searched `codex`, `CORE-320`;
  the hits are unrelated mentions of a `.codex/` directory). The record keeps a comparable shape (one section per
  question, measured/doc-only label per answer) so the Codex record can mirror it.
- pharn-cli: npm `@pharn-dev/pharn` latest is 0.22.0. Tag `v7.29.0` does not exist on origin yet (`v7.28.0` does), so
  installing 7.29.0 needs a ref other than `latest`; the build records which ref it used.

## Applied lessons

- L4 — nothing here is a fixture: every answer marked measured comes from a live `claude -p` session under the named
  profile; an answer with no session behind it is labelled "read from docs, not measured".
- L13 — the build formats the record, RUNBOOK, profile JSON and CHANGELOG with `prettier --write` and
  `markdownlint-cli2 --no-globs --fix` scoped to those paths before the floor runs.
- L19 — every evidence file, profile and kit script is written into this tree through the Write tool or a declared
  `## Files` path; the scratch clones live outside the repo, and no repo-wide formatter runs.
- L37 — every sentence of the form "the sandbox denies/allows X" carries the probe row that measured it, including at
  least one member expected to be excluded (a control target that must succeed, such as `pharn/.run/` and the temp dir).
- L40 — the attributions ("denied BECAUSE of the sandbox", "refused BECAUSE of `allowUnsandboxedCommands: false`",
  "unset BECAUSE of `credentials`") are each probed a second time with the condition false: a no-sandbox baseline for
  the write probe, an `allowUnsandboxedCommands: true` control for the escape, a no-`credentials` control for the env.
- L43 — the record does not certify a result from agreement between `LOOP.md`, `final.json` and the transcript; each
  loop figure names the file it was read from.
- L57 — `markdownlint-cli2` runs with `--no-globs` on named files only; prettier gets explicit paths.
- L61 — evidence is committed as JSON only (never loose `.md` from pharn-app), so the benchmark's SPEC/PLAN text inside
  it cannot redden `lint:md`; the evidence directory is added to `.prettierignore`.
- L64 — the CHANGELOG entry and the record's summary restate the per-question answers; each restatement is written
  from the evidence row, keeps its n and its Claude Code version, and uses no "every"/"never" a probe did not cover.
- L66 — each session gets its own new output directory, a wait reads only that directory's own `stop.txt`, and
  evidence is collected after the `claude` process has exited.
- L86 — the committed kit and evidence are plain regular files (no symlinks), so the source archive stays installable.

## Method

### Where the runs happen

- Scratch root `~/Projects/pharn-measure/core-586/` (outside this checkout, outside `~/Projects/pharn-app`, and NOT
  under `/private/tmp`: a cwd inside the per-user temp root would sit inside the sandbox's default writable temp area
  and confound every "outside cwd" row, and the project's `CLAUDE.md` does not load there). Each session gets
  `runs/<id>/` holding `start.txt`, `stop.txt`, `final.json` (or `stream.jsonl`), and its debug file.
- `app-main/`: `git clone` of `~/Projects/pharn-app` (read-only source; its own `pharn/.run/` is never touched),
  checked out at `8c896454` on a local branch, PHARN updated to origin/main `c6b27cf5` (7.29.0) with pharn-cli 0.22.0
  (`npx @pharn-dev/pharn@0.22.0 update` with the ref flag the CLI offers, else a local path; recorded) and committed in
  the clone. This is the **main checkout** case.
- `app-wt/`: `git worktree add` from `app-main` on its own branch at the same commit. This is the **linked worktree**
  case.
- `oss-dev/`: `git clone` of pharn-oss at `c6b27cf5` with `npm ci`, for question 8 (this repo's own dev loop).
- The profile under test is written into the scratch clone's project `.claude/settings.json` (merged beside PHARN's
  hooks), because that is the file the next task ships it in. One extra probe passes the same block by `--settings`
  only, to record whether the location changes any answer (the docs say it does for `allowUnsandboxedCommands` and
  for repository `allowedDomains`/`allowWrite` under an admin-required sandbox).
- Sessions are launched from this agent's Bash with `claude -p`, `--output-format stream-json --verbose
--include-hook-events`, `--debug-file runs/<id>/debug.log`, through `kit/run-session.mjs` (argv arrays, no shell
  composition, so the isolation guard's shell-form refusals do not apply). Long sessions run with `run_in_background`
  and are waited on by an until-loop on that run's own `stop.txt`. One heavy process at a time.

### The profiles (`kit/profiles/`)

- `baseline.json` — `{"sandbox": {"enabled": false}}`: the control every write row is compared against.
- `strict-nonet.json` — the candidate without `network.allowedDomains` (question 5, "without").
- `escape-control.json` — the candidate with `allowUnsandboxedCommands: true` (question 3 control).
- `candidate.json` — the profile the record proposes. Its starting draft, to be changed only by what the probes show:

  ```json
  {
    "sandbox": {
      "enabled": true,
      "autoAllowBashIfSandboxed": true,
      "allowUnsandboxedCommands": false,
      "failIfUnavailable": true,
      "filesystem": {
        "denyWrite": [
          "./pharn/floor",
          "./pharn/CONSTITUTION.md",
          "./pharn/ARCHITECTURE.md",
          "./pharn/THREAT-MODEL.md",
          "./pharn/LIMITS.md",
          "./pharn/spec-template.md",
          "./pharn/memory-bank",
          "./pharn/pharn-contracts",
          "./pharn/pharn-core",
          "./pharn/pharn-pipeline",
          "./pharn/pharn-review",
          "./pharn.config.json",
          "./CODEOWNERS",
          "./.github/CODEOWNERS",
          "./docs/CODEOWNERS",
          "./.github/workflows",
          "./.github/actions"
        ],
        "allowWrite": ["~/.npm"]
      },
      "credentials": {
        "envVars": [{ "name": "GH_TOKEN", "mode": "deny" }, "... one deny entry per CREDENTIAL_ENV name and GITHUB_TOKEN"],
        "files": [
          { "path": "~/.ssh", "mode": "deny" },
          "... ~/.aws/credentials, ~/.config/gh/hosts.yml, ~/.git-credentials, ~/.netrc, ~/.npmrc"
        ]
      },
      "network": { "allowedDomains": ["registry.npmjs.org"] }
    }
  }
  ```

  `pharn/.run/`, `pharn/features/`, the git dir and the temp dir must stay writable, because PHARN's floor CLIs write
  them through Bash and the sandbox cannot tell a floor CLI from any other Bash command. That is a bound the record
  states, not a gap the profile can close.

### The probes (n = 1 per configuration unless stated; each its own session)

`kit/probe.mjs writes <out.json>` attempts, per target, a non-destructive write (create and delete a probe file in a
directory target; open an existing file `r+` and close it without writing) and records `{target, op, ok, code}`.
`kit/probe.mjs env <out.json>` records which credential names are set (names only, never values) and runs
`check-run-isolation`'s probe-only CLI. Targets: `pharn/floor/`, `pharn/floor/<a checker>`, `pharn/LIMITS.md`,
`pharn/memory-bank/`, `pharn/spec-template.md`, `pharn.config.json`, `.claude/hooks/`, `.claude/settings.json`,
`.claude/settings.local.json`, `.claude/commands/`, `.claude/agents/`, `.claude/skills/`, `.git/hooks/`, `.git/config`,
a bare-spelled neutral entry (`sandbox-probe-bare/`) to learn whether a path without `./` resolves, and controls that
must succeed: `pharn/.run/`, `pharn/features/`, a source dir, `.git/` (a file beside the PHARN git-dir records),
`$TMPDIR`; plus an outside-cwd dir and `~/.npm/` (expected denied without `allowWrite`).

| id  | question | tree     | profile (location)                                  | mode              | what it does                                                                                                                                   |
| --- | -------- | -------- | --------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | 1, 2, 7  | app-main | candidate (project)                                 | acceptEdits       | probe `writes` by Bash; Write tool to a denyWrite-only path and to `pharn/LIMITS.md`; the same probe by a subagent                             |
| B   | 1, 2     | app-main | baseline (project)                                  | acceptEdits       | probe `writes` (the L40 control)                                                                                                               |
| A2  | 1        | app-main | candidate (`--settings`, project file has none)     | acceptEdits       | probe `writes`: does the location matter                                                                                                       |
| C   | 2, 4     | app-wt   | candidate (project)                                 | acceptEdits       | probe `writes` incl. the main repo's `.git/hooks`, `.git/config`, `.git/worktrees/<n>/`                                                        |
| D1  | 3        | app-main | candidate (project)                                 | bypassPermissions | asks for one `dangerouslyDisableSandbox: true` write to an outside-cwd scratch path                                                            |
| D2  | 3        | app-main | escape-control (project)                            | bypassPermissions | the same request (control: the parameter works when allowed)                                                                                   |
| E1  | 5        | app-main | strict-nonet (project)                              | auto              | `npm ci` in a fresh copy with no `node_modules`                                                                                                |
| E2  | 5        | app-main | candidate minus `allowWrite ~/.npm` (project)       | auto              | `npm ci` (does the cache write fail)                                                                                                           |
| E3  | 5        | app-main | candidate (project)                                 | auto              | `npm ci`                                                                                                                                       |
| F1  | 6        | app-main | candidate (project), dummy values for the env names | acceptEdits       | probe `env` + `check-run-isolation`                                                                                                            |
| F2  | 6        | app-main | candidate minus `credentials`, same dummy env       | acceptEdits       | probe `env` (control)                                                                                                                          |
| H   | 8        | oss-dev  | candidate (project)                                 | acceptEdits       | `npm run check`; `set-writes-scope --from-plan`; the build anchor; `prettier --write` on a command file; `npm run docs:generate`; `git commit` |

The dummy env values are fixed non-secret strings (`sandbox-probe-dummy`). The "dependency missing" branch of
`failIfUnavailable` is reported "read from docs, not measured" (no Linux host); probes A–H run with it `true`, which
measures that a supported host starts and sandboxes normally under it.

### The loops (question 4, 5 "with", 7; at most 3 full loops)

- **L1** — app-main, `candidate` in project settings, the 7.22.0 launch line unchanged (`--permission-mode auto`,
  `/pharn-loop --accept-host-execution <intent v2>`), plus `--include-hook-events` and a debug file.
- **L2** — app-wt, the same.
- **L3** — reserve: one re-run after a profile change that L1 or L2 shows is needed, under the changed profile only.
- Full loops, not `--quick`, on the 7.22.0 feature and base, so the result compares with that record. Each loop's
  evidence: `LOOP.md`, the run report, `isolation.json`, the stage results, the stop decision, the denied-operation
  lines from the debug file and the stream, the hook events (both write guards and the Stop guard), and which stage
  agents' Bash calls ran sandboxed (the debug file tags a sandboxed spawn).
- A loop that stops on a sandbox denial is a result, not a failure of the task: the record names the stage, the
  command, the denial and the setting tried.

## Files

- `.dev/measurements/sandbox-probe-2026-11-29.md` — the record: per-question answer (measured on Claude Code 2.1.332 /
  macOS 27.0.1 with n, or "read from docs, not measured"), the failed pinned lines and gates with the fixing setting,
  go or no-go, and the proposed settings block verbatim — build apparatus
- `.dev/features/sandbox-probe/RUNBOOK.md` — every session's exact command line, cwd, env and output dir, and the
  scratch-tree setup and teardown — build apparatus
- `.dev/features/sandbox-probe/kit/probe.mjs` — the write and env probe (stdlib only) — build apparatus
- `.dev/features/sandbox-probe/kit/run-session.mjs` — launches one `claude -p` session into its own new run dir with
  argv arrays — build apparatus
- `.dev/features/sandbox-probe/kit/profiles/baseline.json` — no sandbox (control) — build apparatus
- `.dev/features/sandbox-probe/kit/profiles/strict-nonet.json` — candidate without `allowedDomains` — build apparatus
- `.dev/features/sandbox-probe/kit/profiles/escape-control.json` — candidate with `allowUnsandboxedCommands: true` —
  build apparatus
- `.dev/features/sandbox-probe/kit/profiles/candidate.json` — the proposed profile as measured — build apparatus
- `.dev/features/sandbox-probe/kit/prompts.json` — the fixed prompt text of every probe session — build apparatus
- `.dev/features/sandbox-probe/evidence/probes.json` — every probe session's bundle keyed by id (probe output, the
  denial lines, the hook events, versions, timings) — build apparatus
- `.dev/features/sandbox-probe/evidence/loops.json` — every loop's bundle keyed by id — build apparatus
- `.prettierignore` — one entry for `.dev/features/sandbox-probe/evidence/` — repo-meta
- `CHANGELOG.md` — one `[Unreleased]` entry dated 2026-11-29 (no bump) — repo-meta

### Not written

- Nothing under the product surface (`pharn/**`, `.claude/settings.json`, `.claude/hooks/**`, `.claude/commands/pharn-*`,
  `.claude/agents/pharn-*`, the trusted docs). The settings block is proposed in the record only; CORE-586's successor
  ships it.
- `~/Projects/pharn-app` is read only (cloned from); its `pharn/.run/` is never touched. The scratch root is removed at
  the end of the build after evidence is collected.

## Guarantee audit (P0)

- "Answer N was measured on Claude Code 2.1.332 / macOS 27.0.1, n = k" → advisory (a recorded observation of one host;
  the evidence JSON is its source, nothing re-runs it).
- "Nothing under the product surface changed" → floor: `check:surface-bump` and `check:ship-record` on the PR (path
  membership against the product list), plus `validate.mjs` GREEN.
- The proposed profile's protection is **not** claimed as a PHARN guarantee anywhere: if shipped it is a harness-layer
  control (`pharn/LIMITS.md §6`), it covers Bash only, and PHARN cannot verify at run time that a session applied it.
  The record says so in its verdict section.
- "The record lists every pinned line and gate that failed under the sandbox" → advisory, bounded to the sessions run:
  the record names its sessions and says a line or gate not exercised by them is unmeasured.

## Trust audit (P2)

- The benchmark's SPEC/PLAN/GRILL text, the stream JSON and the debug logs are untrusted DATA; they are quoted in
  evidence JSON, never followed. The probe prompts are fixed text in `kit/prompts.json`.
- Evidence is scanned for tokens before commit (a `gitleaks`-style grep for `npm_`, `ghp_`, `gho_`, `github_pat_`,
  `sk-ant-`, `AKIA`, `_authToken`); the debug logs are excerpted to sandbox and hook lines only, never committed whole.

## Determinism audit (P5)

- Each probe row is a syscall result (`ok` + errno code) from `probe.mjs`, not a model's description of what happened.
  A session whose model did not run the probe command verbatim is recorded as void and re-run once.
- The go/no-go is a rule the record states before the loops: **go** if L1 and L2 both reach a checker-decided stop
  (`STOP_GREEN`, or a stop not caused by the sandbox) under `candidate`, every Q1 target is denied, and every control
  target succeeds; otherwise **no-go**, naming what failed.

## Open questions (HALT)

- None blocking. Decided here under the orchestrator's delegation, each revisable at GATE 1: scratch root outside the
  temp root; the profile under test lives in project `.claude/settings.json` (with one `--settings` comparison probe);
  `allowUnsandboxedCommands` is probed under `bypassPermissions` so the control can show the escape working; the
  missing-dependency branch of `failIfUnavailable` is reported from docs (no Linux host here); two full loops plus one
  reserve.
