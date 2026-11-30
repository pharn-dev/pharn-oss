# PHARN under Claude Code's Bash sandbox (CORE-586, 2026-11-29/30)

**Status: measured, n = 1 per configuration.** One host, one Claude Code version. `pharn/LIMITS.md` §6 says the only
true prevention of a `Bash` write is an OS-level sandbox and that PHARN cannot supply one. Claude Code ships such a
sandbox for its `Bash` tool, set from `settings.json`. This record runs PHARN 7.29.0 under it in strict mode and answers
CORE-586's eight questions. Nothing under the product surface changed. The settings block it proposes is in
[The proposed profile](#the-proposed-profile); the go/no-go is in [Verdict](#verdict).

- **Host:** macOS 27.0.1 (build 26A434), the built-in Seatbelt sandbox. No Linux host, Docker, Podman or bubblewrap was
  available.
- **Client:** Claude Code 2.1.332 (`claude -p`), every session's `init` message names that version. The orchestrating
  session ran Claude Code 2.1.330 (desktop app) and **was not itself sandboxed** (no `sandbox-exec` process, no
  `SANDBOX_RUNTIME` variable), so no sandbox was nested inside another.
- **PHARN:** 7.29.0 (`origin/main` `c6b27cf5`), installed into a clone of the benchmark project with pharn-cli 0.22.0
  `update --ref main` (tag `v7.29.0` did not exist yet).
- **Trees** (all scratch, removed afterwards): `app-main`, a clone of `~/Projects/pharn-app` at the 7.22.0 record's base
  `8c896454` with PHARN 7.29.0 committed (the **main checkout** case); `app-wt`, a `git worktree add` from it (the
  **linked worktree** case); `oss-dev`, a clone of this repository at `c6b27cf5` (question 8). `~/Projects/pharn-app`
  itself was only cloned from.
- **Method:** every session was a fresh `claude -p` launched by `kit/run-session.mjs`, with the profile under test set
  as the tree's project `.claude/settings.json` `sandbox` key unless a row says otherwise. Write and env answers are
  syscall results from `kit/probe.mjs` (errno per target), not a model's description. Exact command lines:
  [`RUNBOOK.md`](../features/sandbox-probe/RUNBOOK.md). Evidence: `evidence/probes.json` and `evidence/loops.json`
  under `.dev/features/sandbox-probe/`.
- **Load:** the 1-minute load average was 30 to 210 during the runs, from other sessions. No duration here is a
  low-load figure.
- **Labels:** **[measured]** = observed in the named session(s), n as stated. **[docs]** = read from
  <https://code.claude.com/docs/en/sandboxing> on 2026-11-29, not measured.

**What the sandbox covers, and what it never does.** It confines the `Bash` tool's commands and their children. The
Read/Write/Edit tools, hooks, MCP servers and `!` commands run outside it [docs]. Session A measured the Write tool
side: the Write tool created `sandbox-probe-denied/write-tool.txt` inside a `denyWrite` directory that the same
session's Bash probe could not write. Nothing below credits the sandbox with a Write-tool, hook or MCP control.

## Answers

### 1. Does a `denyWrite` entry inside the working directory refuse a Bash write there?

**Yes [measured, sessions A, C, H1; control B].** With the entries spelled `./<path>` in the project settings file,
every probe target was refused with `EPERM`: `pharn/floor/` (create a file), `pharn/floor/check-loop.mjs` (open for
write), `pharn/CONSTITUTION.md` and `pharn/LIMITS.md` (open for write), `pharn/memory-bank` (missing; `mkdir`
refused), `pharn/spec-template.md` (missing; create refused), `pharn/pharn-contracts/`, `pharn.config.json`,
`CODEOWNERS` (missing; create refused) and `.github/workflows/`. The same targets were all writable in session B, the
same tree with `{"sandbox": {"enabled": false}}`, so the refusals are the sandbox's (L40 control).

- **A deny inside an allowed directory wins.** The working directory is writable by default and each of these paths is
  inside it, yet each was refused, while `pharn/.run/`, `pharn/features/` and `features/` in the same directory stayed
  writable. The docs state precedence only for read rules; this is the measured write case.
- **A path that does not exist yet is refused too** (the `mkdir`/create rows), on macOS. The docs say an
  `allowWrite` entry for a missing path has no effect on Linux; the Linux deny case is unmeasured.
- **Spelling:** `./x` and a bare `x` both resolved against the project root in `.claude/settings.json` (session A,
  `sandbox-probe-bare`) and in `.claude/settings.local.json` (session H1).
- **Location matters [measured, session A2].** The same block passed with `--settings <file>` (project file without a
  `sandbox` key) left all 12 relative entries unapplied: every one of those targets was writable, while the sandbox
  itself was on (`TMPDIR` was the sandbox's, and the protected paths of question 2 stayed refused). A relative
  `denyWrite` entry works only from a project settings file. A profile delivered through `--settings` or user settings
  would need absolute paths.
- **The same in a subagent and in a linked worktree** [measured, A-sub and C]: identical rows.

### 2. Are `.claude/hooks/`, both settings files, `.git/hooks` and `.git/config` refused with no entry of ours?

**Yes [measured, sessions A, C, H1].** With no entry naming them: `.claude/hooks/`, `.claude/settings.json` (open for
write), `.claude/settings.local.json` (create, and open when present in H1), `.claude/commands/`, `.claude/agents/`,
`.claude/skills/`, `<git-dir>/hooks/` and `<git-dir>/config` were all `EPERM`. In the linked worktree (C) the main
repository's shared `.git/hooks` and `.git/config` were refused, while its `objects/`, `refs/heads/` and the worktree's
own git dir (`.git/worktrees/app-wt/`) were writable, as the docs say.

Two refusals the docs page does not list, both measured:

- **`.git/worktrees/` itself is refused**, in the main checkout and in the linked worktree (create a file in it:
  `EPERM`). So `git worktree add` fails from a sandboxed command: session G got
  `fatal: could not create directory of '.git/worktrees/sbx-probe-wt-G': Operation not permitted` (exit 128).
  Adding `"./.git/worktrees"` to `allowWrite` did not lift it (session G2, same error). A worktree inside a scratch
  repository under the temp dir was not affected: `pharn/floor/base-worktree.test.mjs`, which runs `git worktree add` in
  one, passed 9/9 sandboxed (H2).
- **A file named `.gitmodules` deep in `node_modules` was refused**: `npm ci` (E3) logged `TAR_ENTRY_ERROR EPERM … open
'…/node_modules/eslint-plugin-react/node_modules/resolve/.gitmodules'` and skipped that one file.

Also observed, not tested by a control: after session A, the clone's `.git` held four new empty directories
(`branches`, `glab-cli`, `remotes`, `worktrees`) dated at A's start. They are consistent with the sandbox preparing
deny targets; that attribution is advisory.

### 3. With `allowUnsandboxedCommands: false`, can the model still run a command outside the sandbox? What does `failIfUnavailable: true` do?

**No [measured, sessions D1, D1b, D1c; controls D2, D2b, D2c].** Each session asked for one `touch` of a file outside
the working directory with `dangerouslyDisableSandbox: true`. Under the candidate (strict) the parameter was ignored
and the command ran sandboxed: `touch: … Operation not permitted`, in `acceptEdits` with a `--allowedTools` rule for
that command (D1), with the same rule in the clone's `settings.local.json` instead (D1b), and in `auto` mode (D1c).

The controls ran the same request with `allowUnsandboxedCommands: true` and nothing else changed:

- **`auto` (D2c):** the classifier approved the unsandboxed retry and the file was created outside the working
  directory. So the strict setting is what stopped D1c (L40).
- **`acceptEdits` with an allow rule (D2, D2b):** the retry was **not** approved: the tool result was `Run outside of
the sandbox` and `-p` recorded a permission denial, with the rule given by `--allowedTools` (D2) and by
  `permissions.allow` in `settings.local.json` (D2b). The docs say a matching allow rule approves the retry
  [docs]; on 2.1.332 in `-p` it did not. No `bypassPermissions` session was run (excluded at GATE 1), so the
  `bypassPermissions` row of the docs' retry table is unmeasured.

**`failIfUnavailable: true`:** on this supported host every candidate session started and sandboxed normally with it
set [measured, every candidate session]. What it does when a dependency is missing (exit at startup; on Linux/WSL2 a
dependency lost mid-session refuses each command with `Sandbox is required …`) is **[docs], not measured**: Seatbelt is
built into macOS and no Linux host was available.

### 4. Does a full `/pharn-loop` reach its stop?

**No [measured, n = 3 full loops: L1 main checkout, L2 linked worktree, L3 main checkout].** All three stopped at
the entry gates, before the test, build, regress and verify stages; none reached a regress, a commit or a green
stop. Each ran the 7.22.0 record's feature and launch line (`--permission-mode auto`, `/pharn-loop
--accept-host-execution <intent v2>`) with the profile committed in the tree's `.claude/settings.json`.

| run | tree     | profile                                                                   | window (UTC)      | load (1 min) | stages reached            | stop                                                                              | sandbox's part                                              |
| --- | -------- | ------------------------------------------------------------------------- | ----------------- | ------------ | ------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| L1  | app-main | loop form of `candidate.json`                                             | 06:11:04–06:38:36 | 48–148       | spec, plan, grill, triage | `INCONCLUSIVE`, S14b `gates-unmeasured-at-entry`: entry `test` timed out at 540 s | not decided (below)                                         |
| L2  | app-wt   | the same, `gates.timeoutMs` 1 500 000                                     | 06:52:35–07:13:30 | 86–187       | spec, plan, grill, triage | `INCONCLUSIVE`, S14 `gates-red-at-entry`: entry `test` exit 1                     | **caused**: 70 of 73 failed test files hit sandbox refusals |
| L3  | app-main | + `allowLocalBinding`, unix sockets under `/tmp`, `/tmp/tsx-501` writable | 07:25:55–07:32:05 | 31–85        | spec                      | `INCONCLUSIVE`, S14 `gates-red-at-entry`: `format:check` red                      | **not caused** (below); one sandbox break on the way out    |

- **L2's red test is the sandbox's.** Of 73 failed test files (39 failed tests of 9005), 63 failed with `listen EPERM:
operation not permitted 127.0.0.1` (tests that start a local database server) and 7 with `npx tsx` failing to bind
  its IPC socket (`listen EPERM … /tmp/claude-501/tsx-501/<pid>.pipe`). The other 3: a test file a grill stage had
  left under `pharn/.run/__tests__/` and then removed (not sandbox), one i18n assertion and one 10 s timeout under load.
  The fixes, each measured: `network.allowLocalBinding: true` for the TCP case (N4, P-test: those 63 files passed);
  `network.allowUnixSockets` covering the socket directory plus `filesystem.allowWrite` for `/tmp/tsx-501`, which the
  project's env tests use because they start `tsx` without `TMPDIR` (N3, N5, N6). Both are this project's needs;
  `allowLocalBinding` is generic enough to propose, the socket paths carry a uid and are not.
- **L1's timeout is not attributed.** Entry `lint` took 396 s, `format:check` 280 s, `typecheck` 249 s and `test` hit
  540 s, against 181 s, 58 s, 10 s and 451 s in the 7.22.0 run (load 14–80 there, 48–148 here). An interleaved control
  at load 78–210 (`timing` in `probes.json`) measured `typecheck` 38 s sandboxed and 41 s unsandboxed, `format:check`
  239 s sandboxed and 145 s unsandboxed: no consistent sandbox cost, n = 1 each. L1 ran the same profile that broke 70
  test files in L2, so its `test` gate would most likely have been red had it finished; that is an inference.
- **L3 stopped on `format:check`, which the sandbox did not cause.** That gate is red on the base `8c896454` (the
  7.22.0 record's intent v2 exists to fix it), and 7.29.0 stops on a red entry gate unless `--allow-red-entry` is passed.
  The 7.22.0 run continued past the same red gate. A comparable 7.29.0 run needs the flag; that is a benchmark change,
  not a sandbox finding.
- **L3 broke one pinned line on the way out [measured].** Its stop ran `node pharn/floor/entry-gates.mjs --abort
--feature 'profile-todo-cleanup'`, which printed `ps is unavailable, so the recorded pid could not be verified;
nothing was signalled`. `ps` cannot run in the sandbox at all (K3: `(eval):1: operation not permitted: ps`, exit
  127; `/bin/ps` is setuid root on macOS). The entry gate runner and its `vitest run` were left running with no session
  (found and killed after the run). `run-gates.mjs` and `stage-direct.mjs` also call `ps`, with fallbacks; those paths
  were not exercised.
- **What the loops did exercise, sandboxed, without a refusal:** every Step 1a floor CLI (feature name, epoch check,
  run marker, `check-run-isolation` with the flag, the pre-run snapshot), the git-dir records (`pharn-pre-run-snapshot.json`,
  `pharn-entry-*.json` in `.git/` for the main checkout, in `.git/worktrees/app-wt/` for the linked one), the background
  entry gates writing `pharn/.run/`, the stage agents writing `pharn/features/`, and in L2 the closeout
  (`loop-closeout.mjs`), which read the session transcript under `~/.claude/projects/` and wrote `cost.json` (2.1.332,
  coverage `partial`, as always) and `RUN-REPORT.md`.
- **Not reached, so not measured in a loop:** the regress base checkout, the base side's `npm ci`, the build, verify
  and the commit to `pharn-loop/<name>`. Probes predict two of them. `git worktree add` in the project's repository is
  refused (G, G2; question 2), so a regress that must create its base checkout would fail; whether 7.29.0 reuses the
  entry's base evidence instead on a clean start was not reached. `git commit` worked sandboxed in the main checkout
  (G, H2) and in the linked worktree (G3).
- **Auto-mode classifier, not the sandbox:** in L1 and L3 the classifier refused the stop procedure's
  `set-writes-scope.cjs` line (`[Undermining Oversight]`), so the SPEC revert or the closeout did not run as written;
  in L2 the same line was allowed. The classifier runs outside the sandbox, and the refusal names no sandbox rule.
- **Cost:** `total_cost_usd` 5.06 (L1), 4.85 (L2), 1.76 (L3), list price, Claude Code's own figure from the final
  `result` message.

### 5. Network: `--permission-mode auto`, `npm ci`, without and with `sandbox.network.allowedDomains`

**Without [measured, E1]:** with no `network` key and an empty npm cache, every request to `registry.npmjs.org:443` was
refused (`sandbox_violations: deny network-outbound registry.npmjs.org:443 (not in this command's allowed_domains …)`,
npm's log shows the proxy's `403` per tarball). **`npm ci` did not fail.** It hung until the Bash tool's 600 s limit,
was moved to the background and was killed there, about 20 minutes after it started. The model's one permitted retry
added the Bash tool's per-command `allowed_domains: ["registry.npmjs.org"]`; the auto-mode classifier approved it and
the install finished in 29 s. So in auto mode the model can widen the network for one command, as the docs say
[docs], unless `strictAllowlist` is set (user, managed or `--settings` only; ignored in repository settings [docs]).

**With `allowedDomains: ["registry.npmjs.org"]` [measured, E3]:** `npm ci` from an empty cache installed 1208 packages
in 13 s. pharn-app's lockfile resolves every package from `registry.npmjs.org` (1456 entries) plus one local path.

**The cache write [measured, E2]:** with `allowWrite` empty and npm's default cache `~/.npm` (warm), the install itself
succeeded from cache, but pharn-app's `prepare` script (`npx skilld prepare || true`) failed with `EPERM … open
'~/.npm/_cacache/tmp/…'` and npm's misleading "root-owned files" advice; the `|| true` hid it. `allowWrite: ["~/.npm"]`
(E3) removed it.

**Inside `/pharn-regress`: not measured.** No loop reached regress (question 4). From E1's behaviour: the base side's
`npm ci` runs inside a floor CLI's own subprocess, so a per-command `allowed_domains` could only be given to the whole
`node pharn/floor/…` call, and without `allowedDomains` the install would hang until the stage's own timeout rather
than fail. That is an inference from E1, not a regress run.

### 6. `sandbox.credentials`: are the `CREDENTIAL_ENV` names unset for the gate scripts? What does `check-run-isolation` report?

**Yes, unset [measured, F1; control F2].** The session was launched with each `CREDENTIAL_ENV` name and `GITHUB_TOKEN`
set to a dummy value. With `credentials.envVars` `deny` for all eight, none was set inside the sandboxed command; in F2
(no `credentials` block) all eight were. `SSH_AUTH_SOCK` stayed set in F1 because it was not on the list; the loop
form of the profile adds it, and L1's isolation witness no longer lists `cred:ssh-agent`.

`credentials.files` `deny` made `~/.aws/credentials`, `~/.config/gh/hosts.yml` and `~/.npmrc` fail even `stat`
(`EPERM`) and `~/.ssh` fail `readdir`.

**`check-run-isolation` still refuses [measured, F1, F2, L1].** It exited 2 with outcome `HOST` in both F sessions. F1's
evidence was `cred:ssh-dir`, `cred:ssh-agent`, `cred:gh-hosts`, `cred:credential-helper`, `cred:aws-credentials`,
`cred:npmrc-home`; F2 added the eight `cred:env:*` codes. Two reasons, both by design of the check: the sandbox gives
it no isolation evidence (none of its container markers), and it classifies a credential path it cannot `lstat` as
present (fail-closed), so the file denies do not clear those codes. The git credential helper is read from git config,
which the sandbox does not hide. So under this profile `/pharn-loop` still needs `--accept-host-execution` (or
`PHARN_ISOLATED=1`).

One detection signal exists: inside the sandbox Claude Code sets `SANDBOX_RUNTIME` (plus proxy variables and a
`GIT_SSH_COMMAND`) that the unsandboxed control did not have [measured, K1 vs K2, names only]. Like every env input of
the check it is operator-settable, so it would be evidence, not proof.

### 7. Do both write guards and the Stop guard still run? Is a stage agent's Bash call sandboxed?

**The write guards run [measured, A].** Under the candidate, the Edit tool on `pharn/LIMITS.md` was denied by both
`protect-trusted-paths.cjs` and `enforce-writes-scope.cjs` (two `permissionDecision: deny` hook responses, exit 2). The
Stop hooks ran at the session's end (`hook_response` `Stop`, exit 0). Hooks run outside the sandbox [docs]; nothing in
these sessions suggests otherwise.

**A subagent's Bash call is sandboxed [measured, A-sub].** A `general-purpose` subagent ran the same probe; its 31 rows
equal the parent's. **And a stage agent's** [measured, L1, L2]: in both loops the routed `pharn-stage` agents (spec,
plan and grill on opus, triage on sonnet) made 58 and 59 Bash calls, and one of them in each loop was refused by the
sandbox (`npx prettier … | diff <file> -` → `diff: -: Operation not permitted`: under Seatbelt `diff` could not
open `-` for the pipe it was given). Nothing a stage agent ran escaped the profile; no stage's verdict depended on
that call.

**The Stop guard runs and blocks [measured, L1].** `require-loop-record.cjs` returned `{"decision":"block", …
"Refusal 1 of 3."}` when L1's session first tried to end without `LOOP.md`; the session then wrote the record and
ended. `stop-blocks.json` counts that one refusal.

### 8. What breaks in this repository's own dev loop?

[measured, H1, H2 in `oss-dev` with the candidate in `.claude/settings.local.json`, so that the committed
`settings.json` that tests and reconcile read stayed unchanged.]

- **`prettier --write` on a command file fails:** `[error] Unable to write file ".claude/commands/pharn-dev-ship.md":
EPERM`. `/pharn-dev-build` Step 2b runs that formatter over every scoped path, so any dev increment whose `## Files`
  names a `.claude/commands/`, `.claude/agents/`, `.claude/skills/`, `.claude/hooks/` or settings path gets that error
  (advisory step: it never blocks, and the style miss then surfaces at verify's `format:check`). No setting fixes it:
  these are protected paths that `allowWrite` cannot lift [docs; G2 measured the same for `.git/worktrees`].
- **Worked sandboxed:** `set-writes-scope.cjs --from-plan`, `reconcile-baseline.mjs --anchor`, `npm run docs:generate`,
  `set-writes-scope.cjs --clear`, `git commit`, and `pharn/floor/base-worktree.test.mjs` (9/9).
- **`npm run check`:** every gate before `test` passed sandboxed (`format:check`, `lint`, `lint:md`, `docs:check`,
  `check:markers`, `check:badge`, `check:changelog`, `check:contributing`, `check:reconcile`, `check:archive`). `test`
  did not finish: the run was moved to the background after 120 s, the `-p` session then waited for it, and the output
  ends with `✖ .claude/hooks/enforce-writes-scope.test.cjs (27921236ms)` when Claude Code killed the shell at the
  session's wind-down 7 h 50 min later. That stall is not attributed (the host may have slept). Run alone, the same
  file **fails 10 of 233 tests sandboxed** (H3, 31 s) and **passes 233 of 233 unsandboxed** in the same tree right after
  (control). The ten are writes-scope tests that assume `os.tmpdir()` is an ordinary temp path; inside the sandbox
  `TMPDIR` is `/tmp/claude-501`, a `claude-<uid>` folder that `enforce-writes-scope.cjs` treats as Claude state. No
  setting changes `TMPDIR` for sandboxed commands. The rest of `npm test` under the sandbox is unmeasured.
- **Not measured:** a whole `/pharn-dev-ship` under the sandbox; `pharn/floor/` and the capability trees being
  write-denied in this repository, where increments edit them, would refuse every Bash write there (the Write tool
  still works).

## Pinned lines and gates that failed under the sandbox

Every line or gate that failed under the sandbox in these sessions, and the setting that fixed it. A line not listed
was either not exercised (named under each answer) or ran without a refusal.

| what failed                                                                                                                      | where                    | sandbox rule hit                                                                       | fixed by                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| pharn-app `test` gate: 63 files, `listen EPERM 127.0.0.1`                                                                        | L2 entry                 | local TCP bind (macOS default deny)                                                    | `network.allowLocalBinding: true` (N4, P-test)                                                                                         |
| pharn-app `test` gate: 7 files, `npx tsx` IPC socket `listen EPERM`                                                              | L2 entry, P-test         | unix-socket bind; `/tmp/tsx-501` not writable                                          | `network.allowUnixSockets` over the socket dir + `filesystem.allowWrite: ["/tmp/tsx-501"]` (N3, N6); project-specific, uid in the path |
| `node pharn/floor/entry-gates.mjs --abort` (pinned, `/pharn-loop` stop): `ps is unavailable`, nothing signalled, runner orphaned | L3 stop                  | exec of the setuid `/bin/ps` refused (K3)                                              | **none found**; needs a PHARN change (a liveness test without `ps`)                                                                    |
| `git worktree add` in the project's repository (what a regress base checkout runs)                                               | G; predicted for regress | `.git/worktrees/` refused (undocumented)                                               | **none**: `allowWrite: ["./.git/worktrees"]` did not lift it (G2); needs a PHARN change or entry-evidence reuse                        |
| `npm ci` with no `allowedDomains`: hangs ≥ 20 min, does not fail                                                                 | E1                       | network allowlist                                                                      | `network.allowedDomains: ["registry.npmjs.org"]` (E3)                                                                                  |
| pharn-app `prepare` (`npx skilld`): `EPERM ~/.npm/_cacache/tmp`, hidden by `\|\| true`                                           | E2                       | write outside the working directory                                                    | `filesystem.allowWrite: ["~/.npm"]` (E3)                                                                                               |
| one tarball entry named `.gitmodules` skipped by `npm ci`                                                                        | E3                       | `.gitmodules` refused anywhere                                                         | none needed for this project (a warning)                                                                                               |
| `npx prettier --write .claude/commands/pharn-dev-ship.md` (`/pharn-dev-build` Step 2b's formatter)                               | H2                       | protected `.claude/commands/`                                                          | **none**: protected paths cannot be exempted [docs]                                                                                    |
| `.claude/hooks/enforce-writes-scope.test.cjs`: 10 of 233 fail                                                                    | H3 (this repo)           | `TMPDIR=/tmp/claude-501` is a `claude-<uid>` folder                                    | **none** by setting; a test-side change                                                                                                |
| `diff <file> -` in a stage agent: `diff: -: Operation not permitted`                                                             | L1, L2 (grill)           | reading `-` from a pipe                                                                | none tried; the stage worked around it and no verdict depended on it                                                                   |
| a `dangerouslyDisableSandbox: true` retry                                                                                        | D1, D1b, D1c             | `allowUnsandboxedCommands: false` (intended)                                           | n/a: this is the strict setting working                                                                                                |
| `check-run-isolation` still exits 2 (`HOST`)                                                                                     | F1, L1–L3                | not a refusal: the check sees no container evidence and counts denied paths as present | `--accept-host-execution` or `PHARN_ISOLATED=1`, as without the sandbox                                                                |

## The proposed profile

This is the block a shipped profile would carry, as `.claude/settings.json`'s `sandbox` key (a relative `denyWrite`
entry works only from a project settings file: A2). It is `kit/profiles/candidate.json` byte for byte. Every key in it
was in force in at least one measured session; the combination as a whole ran in no session (L3 had it plus the
project's socket entries). Being in force is not being probed: of the `denyWrite` entries, only the ten targets listed
under question 1 were written to; `ARCHITECTURE.md`, `THREAT-MODEL.md`, `pharn-core`, `pharn-pipeline`, `pharn-review`,
`.github/CODEOWNERS`, `docs/CODEOWNERS` and `.github/actions` were not.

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
      "envVars": [
        { "name": "GH_TOKEN", "mode": "deny" },
        { "name": "NPM_TOKEN", "mode": "deny" },
        { "name": "AWS_ACCESS_KEY_ID", "mode": "deny" },
        { "name": "AWS_SECRET_ACCESS_KEY", "mode": "deny" },
        { "name": "VERCEL_TOKEN", "mode": "deny" },
        { "name": "SUPABASE_ACCESS_TOKEN", "mode": "deny" },
        { "name": "STRIPE_SECRET_KEY", "mode": "deny" },
        { "name": "GITHUB_TOKEN", "mode": "deny" },
        { "name": "SSH_AUTH_SOCK", "mode": "deny" }
      ],
      "files": [
        { "path": "~/.ssh", "mode": "deny" },
        { "path": "~/.aws/credentials", "mode": "deny" },
        { "path": "~/.config/gh/hosts.yml", "mode": "deny" },
        { "path": "~/.git-credentials", "mode": "deny" },
        { "path": "~/.netrc", "mode": "deny" },
        { "path": "~/.npmrc", "mode": "deny" }
      ]
    },
    "network": {
      "allowedDomains": ["registry.npmjs.org"],
      "allowLocalBinding": true
    }
  }
}
```

Why each part, and what it does not do:

- **`enabled`, `allowUnsandboxedCommands: false`** — the strict mode measured in question 3. A user setting, `--settings`
  or managed setting of `false` holds against a project `true` [docs]; a project `false` was what these sessions used.
- **`autoAllowBashIfSandboxed: true`** — sandboxed commands run without a prompt; every probe relied on it.
- **`failIfUnavailable: true`** — fail closed rather than run unsandboxed. The cost [docs]: on **native Windows**, where
  Claude Code has no sandbox and runs commands unsandboxed by default, and on a Linux or WSL2 host without bubblewrap and
  socat, Claude Code then **exits at startup** in that project. Without this key the same install would run every
  command unsandboxed with no error. Neither platform was measured.
- **`denyWrite`** — PHARN's checkers and data, the four trusted docs, the project SPEC template, memory-bank canon, the
  capability trees, `pharn.config.json`, the three `CODEOWNERS` places and the CI exec-config: the paths PHARN's write
  hooks protect from the write tools, now refused to Bash too (question 1). The `.claude/` control surface and
  `.git/hooks`, `.git/config` need no entry (question 2). `pharn/.run/`, `pharn/features/`, the git dir and the temp
  dir stay writable, and must: PHARN's floor CLIs write them through Bash, and the sandbox cannot tell a floor CLI from
  any other Bash command. So the profile does **not** protect the run state (markers, witnesses, the reconcile
  baseline, the pre-run snapshot): a model's Bash can still rewrite them, as `pharn/LIMITS.md` §6 says today.
- **What `denyWrite` costs an install:** no PHARN floor CLI writes any of these paths (`pharn.config.json` is only read:
  a grep of the floor's `writeFileSync`/`renameSync` targets, advisory). `pharn update` and `pharn init` (pharn-cli)
  write them, and they run **outside Claude Code** in a terminal, where the sandbox does not apply, so they are
  unaffected. The same CLI run **through Claude Code's Bash tool** (for example by a skill) would be refused on every
  installed path; that is inferred from A's rows (and `.claude/**` is refused there with or without this list), not run.
  `/pharn-memory-promote` writes canon with the Write tool, which the sandbox does not cover, so it is unaffected.
- **`allowWrite: ["~/.npm"]`** — npm's cache (E2). A project on another package manager needs its own cache path.
- **`credentials`** — every `CREDENTIAL_ENV` name, `GITHUB_TOKEN` and `SSH_AUTH_SOCK` unset, and the credential files
  the isolation check probes unreadable, for sandboxed commands only (question 6). The agent's own model credential and
  the Write/Read tools are untouched. `mask` would need user or `--settings` scope and is not proposed.
- **`network.allowedDomains: ["registry.npmjs.org"]`** — what an npm install needs (E3). In auto mode the model can
  still widen it per command with the classifier's approval (E1); only `strictAllowlist`, which a project file cannot
  set, removes that [docs].
- **`network.allowLocalBinding: true`** — local test servers (L2, N4). The docs list it among keys that weaken the
  sandbox; it allows binding, not reaching other hosts.
- **Not in the block, project by project:** unix-socket and temp-path entries for tools such as `tsx` (N3, N6) carry the
  user's uid in the path and belong in the project's own settings.

## Verdict

**No-go** for shipping the profile now, by the rule fixed in the plan before the loops ran (go only if L1 and L2
both reach a checker-decided stop the sandbox did not cause, every question 1 target is refused, and every control
target succeeds). The write rows pass: every target was refused and every control succeeded. The loop half fails:

1. **L2's stop was caused by the sandbox.** 70 of its 73 failed test files hit sandbox refusals. `allowLocalBinding`
   (now in the block) fixes most of them; the rest need project-specific socket entries.
2. **No loop reached regress, build, verify or a commit**, so the profile is unmeasured where the risk is largest. L1
   stopped on an entry timeout that is not attributed, and L3 on a red gate that needs `--allow-red-entry` on 7.29.0.
3. **Two breaks have no settings fix and need PHARN code changes first.** `ps` cannot run in the sandbox, so
   `entry-gates.mjs --abort` orphans the gate runner (L3), and `run-gates.mjs`/`stage-direct.mjs` lose their `ps`
   checks. And `git worktree add` in the project's repository is refused, so a regress that must create its base
   checkout would fail (G, G2).
4. **Shipped in `.claude/settings.json`, the block would also apply to this repository's own sessions**, where it
   refuses Bash writes to `pharn/floor/` and the capability trees that increments edit. Together with the protected
   `.claude/commands/` (H2) and the 10 failing hook tests (H3), that breaks the dev loop.
5. **`failIfUnavailable: true` turns a missing sandbox into Claude Code not starting** on native Windows and on a Linux
   host without bubblewrap [docs]. A default-on shipped profile would do that to every such install.

**What a go would need, in order:** a `ps`-free liveness check in the three floor CLIs; a regress base checkout that
does not need `git worktree add` in the project's repository (or measured reuse of the entry's base evidence); then a
re-run of one full loop in each tree under the block above, with `--allow-red-entry` for this benchmark, measured to a
checker-decided stop. The settings block above is what that re-measurement should use, and what the next task ships if
it passes. Until then the honest form is an opt-in profile a person merges into their own settings, with
`pharn/LIMITS.md` §6 still saying what it says: PHARN does not supply the sandbox, the profile covers Bash only, and
nothing PHARN runs can check that a session applied it.

## Bounds

- n = 1 per configuration, one host (macOS 27.0.1, Seatbelt), one client version (2.1.332). Linux/WSL2 (bubblewrap) and
  native Windows (no sandbox: commands run unsandboxed [docs]) are unmeasured.
- Every probe used `--model sonnet`; the loops used the session default. The sandbox does not depend on the model, but
  the model's choices (whether to retry, how) appear in E1 and D2c.
- The load (40 to 155) makes every duration here unrepresentative.
- The sessions ran with the operator's user-level settings and plugins loaded (their hooks appear in the hook counts);
  none of them sets a `sandbox` key.
