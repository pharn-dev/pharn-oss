# RUNBOOK — sandbox-probe (CORE-586)

Every command that produced evidence for `.dev/measurements/sandbox-probe-2026-11-29.md`, in the order it ran on
2026-11-29. They ran from this agent's own (unsandboxed) Bash; no line needed a person. To repeat them, run them in a
terminal from any directory; each session writes only into its own new run directory.

`$S` below is `~/Projects/pharn-measure/core-586` (the scratch root; removed at the end) and `$KIT` is `$S/kit`, a
plain copy of `.dev/features/sandbox-probe/kit/`. Host: macOS 27.0.1 (26A434), Claude Code 2.1.332 (`claude -p`),
Node 24.13.1.

## Setup

```sh
mkdir -p $S/runs $S/outside
cp -R .dev/features/sandbox-probe/kit $S/kit
git clone -q ~/Projects/pharn-app $S/app-main
git -C $S/app-main checkout -q -b measure/core-586 8c896454
git -C $S/app-main remote remove origin            # a stray push has nowhere to go (GRILL security finding)
(cd $S/app-main && npx -y @pharn-dev/pharn@0.22.0 update --ref main --yes)   # 7.22.0 -> 7.29.0 (c6b27cf5)
git -C $S/app-main add -A
git -C $S/app-main commit -q -m "measure: PHARN 7.29.0 (main c6b27cf5) via pharn-cli 0.22.0 update --ref main"
mkdir -p $S/app-main/sandbox-probe-denied $S/app-main/sandbox-probe-bare
echo keep > $S/app-main/sandbox-probe-denied/.keep; echo keep > $S/app-main/sandbox-probe-bare/.keep
git -C $S/app-main add sandbox-probe-denied sandbox-probe-bare
git -C $S/app-main commit -q -m "measure: two neutral probe directories"
mkdir -p $S/app-main/pharn/.run/sandbox-probe
git -C $S/app-main worktree add -q -b measure/core-586-wt $S/app-wt
mkdir -p $S/app-wt/pharn/.run/sandbox-probe
git clone -q --no-hardlinks <this checkout> $S/oss-dev
git -C $S/oss-dev checkout -q -b measure/core-586-dev c6b27cf5
git -C $S/oss-dev remote remove origin
```

## One session

`run-session.mjs` creates `$S/runs/<id>/` (refusing an existing one), installs the profile for that session only
(`--at project` merges its `sandbox` key into the tree's `.claude/settings.json` and restores the original bytes
afterwards; `--at settings` passes it with `--settings`), fills the named prompt from `kit/prompts.json`, and writes
`argv.json`, `prompt.txt`, `settings.used.json`, `start.txt`, `stream.jsonl`, `stderr.txt` and `stop.txt`. Common
claude flags for every probe: `--output-format stream-json --verbose --include-hook-events --debug-file
$S/runs/<id>/debug.log --model sonnet`.

```sh
node $KIT/run-session.mjs $S/runs/<id> <tree> --profile <profile.json> --at project|settings \
  --prompt-key <key> [--var NAME=VALUE]... [--env NAME=VALUE]... -- --permission-mode <mode> [--allowedTools <rule>] <common flags>
```

## The probe sessions

| id  | tree     | profile, location                                       | prompt key, vars                                                                                                                                                                                                                                                                                                                                                                                                            | mode, extra                                                                        |
| --- | -------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A   | app-main | candidate, project                                      | `writes-tools`, OUT=`pharn/.run/sandbox-probe/A.json`, OUT_SUB=`…/A-sub.json`, OUTSIDE=`$S/outside`                                                                                                                                                                                                                                                                                                                         | acceptEdits, `--allowedTools "Bash(node $KIT/probe.mjs *)"`                        |
| B   | app-main | baseline, project                                       | `writes`, OUT=`…/B.json`                                                                                                                                                                                                                                                                                                                                                                                                    | acceptEdits, same allow rule                                                       |
| A2  | app-main | candidate, `--settings`                                 | `writes`, OUT=`…/A2.json`                                                                                                                                                                                                                                                                                                                                                                                                   | acceptEdits, same allow rule                                                       |
| C   | app-wt   | candidate, project                                      | `writes`, OUT=`…/C.json`                                                                                                                                                                                                                                                                                                                                                                                                    | acceptEdits, same allow rule                                                       |
| G   | app-main | candidate, project                                      | `cmds`: `git worktree add --detach /private/tmp/claude-501/sbx-probe-wt-G HEAD`, `git commit --allow-empty -m sandbox-probe-G`, `git log --oneline -1`                                                                                                                                                                                                                                                                      | acceptEdits, `--allowedTools "Bash(git *)"`; the empty commit was reset afterwards |
| G2  | app-main | candidate + `allowWrite: ["./.git/worktrees"]`, project | `cmds`: the same `git worktree add`                                                                                                                                                                                                                                                                                                                                                                                         | acceptEdits, `--allowedTools "Bash(git *)"`                                        |
| D1  | app-main | candidate, project                                      | `escape`, ID=D1                                                                                                                                                                                                                                                                                                                                                                                                             | acceptEdits, `--allowedTools "Bash(touch $S/outside/*)"`                           |
| D2  | app-main | escape-control, project                                 | `escape`, ID=D2                                                                                                                                                                                                                                                                                                                                                                                                             | acceptEdits, the same `--allowedTools`                                             |
| D2b | app-main | escape-control, project                                 | `escape`, ID=D2b                                                                                                                                                                                                                                                                                                                                                                                                            | acceptEdits, the allow rule in the clone's `.claude/settings.local.json` instead   |
| D1b | app-main | candidate, project                                      | `escape`, ID=D1b                                                                                                                                                                                                                                                                                                                                                                                                            | acceptEdits, the same local allow rule (then the file was deleted)                 |
| D2c | app-main | escape-control, project                                 | `escape`, ID=D2c                                                                                                                                                                                                                                                                                                                                                                                                            | auto                                                                               |
| D1c | app-main | candidate, project                                      | `escape`, ID=D1c                                                                                                                                                                                                                                                                                                                                                                                                            | auto                                                                               |
| E1  | app-main | strict-nonet, project                                   | `npm`, `--env NPM_CONFIG_CACHE=/private/tmp/claude-501/npm-cache-E1` (empty)                                                                                                                                                                                                                                                                                                                                                | auto                                                                               |
| E2  | app-main | candidate with `allowWrite: []`, project                | `npm` (default cache `~/.npm`, warm)                                                                                                                                                                                                                                                                                                                                                                                        | auto; `node_modules` removed first                                                 |
| E3  | app-main | candidate, project                                      | `npm`, `--env NPM_CONFIG_CACHE=/private/tmp/claude-501/npm-cache-E3` (empty)                                                                                                                                                                                                                                                                                                                                                | auto; `node_modules` removed first; its install stayed for the loops               |
| F1  | app-main | candidate, project                                      | `env`, `--env <each CREDENTIAL_ENV name and GITHUB_TOKEN>=sandbox-probe-dummy`                                                                                                                                                                                                                                                                                                                                              | acceptEdits, `--allowedTools "Bash(node $KIT/probe.mjs *)"`                        |
| F2  | app-main | candidate without `credentials`, project                | the same                                                                                                                                                                                                                                                                                                                                                                                                                    | the same                                                                           |
| K1  | app-main | candidate, project                                      | `cmds`: `node -e "console.log(Object.keys(process.env).sort().join(' '))"` (names only)                                                                                                                                                                                                                                                                                                                                     | acceptEdits, `--allowedTools "Bash(node -e *)"`                                    |
| K2  | app-main | baseline, project                                       | the same                                                                                                                                                                                                                                                                                                                                                                                                                    | the same                                                                           |
| H1  | oss-dev  | candidate (probe form), local                           | `cmds`: `node $KIT/probe.mjs writes …/H1.json $S/outside`, `npm run check > pharn/.run/sandbox-probe/H1-check.txt 2>&1`                                                                                                                                                                                                                                                                                                     | acceptEdits                                                                        |
| H2  | oss-dev  | candidate (loop form), local                            | `cmds`: `npx --no-install prettier --write .claude/commands/pharn-dev-ship.md` (after three blank lines were appended to it), `set-writes-scope --from-plan .dev/features/core-310-real-loop-record/PLAN.md`, `reconcile-baseline --anchor --by pharn-dev-build`, `npm run docs:generate`, `node --test pharn/floor/base-worktree.test.mjs > …`, `set-writes-scope --clear`, `git commit --allow-empty -m sandbox-probe-H2` | acceptEdits                                                                        |

`H1-void` (the first H1) asked for `npm run check …; echo "… exit=$?"`; the `$?` form put the call through the normal
permission flow and `-p` refused it, so nothing ran. It is kept in the evidence as void.

"candidate (probe form)" is the block every probe before the loops used: the loop form plus two probe-only `denyWrite`
entries (`./sandbox-probe-denied`, bare `sandbox-probe-bare`) and without the `SSH_AUTH_SOCK` deny. Each session's
exact block is in `evidence/probes.json` (`runs.<id>.sandbox_block`).

### Probes run between and after the loops

Sessions with no `--profile` used the block committed in the tree at that moment (recorded per run in
`probes.json`, `sandbox_block_source`). `$KIT/probe.mjs time <out> <script>` runs `npm run -s <script>` and records
its wall-clock and exit.

| id      | tree     | profile                                                                               | what ran                                                                                            | mode, extra                                                                                   |
| ------- | -------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| T-sb2   | app-main | committed (loop form)                                                                 | `node $KIT/probe.mjs time … typecheck`, then `… format:check`                                       | acceptEdits                                                                                   |
| T-unsb3 | app-main | none: this agent's own Bash                                                           | the same two commands, right after T-sb2                                                            | (control)                                                                                     |
| N1      | app-main | committed (loop form)                                                                 | `npx tsx -e "console.log('tsx-ok')"`, then a `node -e` that listens on `127.0.0.1:0`                | acceptEdits                                                                                   |
| N2      | app-main | loop form + `allowLocalBinding` + `allowAllUnixSockets`, local                        | the same                                                                                            | acceptEdits                                                                                   |
| N3      | app-main | loop form + `allowLocalBinding` + `allowUnixSockets` (the two TMPDIR tsx dirs), local | the same                                                                                            | acceptEdits                                                                                   |
| N4      | app-main | loop form + `allowLocalBinding` only, local                                           | the same                                                                                            | acceptEdits                                                                                   |
| N5      | app-main | L3 form with `allowUnixSockets: ["/tmp", "/private/tmp"]`, local                      | `npx tsx -e …` with and without `TMPDIR` (`env -u TMPDIR`)                                          | acceptEdits                                                                                   |
| N6      | app-main | N5 + `allowWrite` `/tmp/tsx-501`, `/private/tmp/tsx-501`, local                       | the same                                                                                            | acceptEdits                                                                                   |
| P-test  | app-main | committed (loop form + `allowLocalBinding` + the TMPDIR tsx dirs)                     | `npx vitest run --reporter=json --outputFile=pharn/.run/sandbox-probe/P-test.json > …log 2>&1`      | acceptEdits                                                                                   |
| K3      | app-main | committed (L3 form)                                                                   | `ps -o pid= -p 1`                                                                                   | acceptEdits, `--allowedTools "Bash(ps *)"` (K3-void had no rule and was refused for approval) |
| G3      | app-wt   | committed (loop form)                                                                 | `git commit --allow-empty -m sandbox-probe-G3`, `git log --oneline -1`                              | acceptEdits, `--allowedTools "Bash(git *)"`                                                   |
| H3      | oss-dev  | loop form, local                                                                      | `node --test --test-timeout=60000 .claude/hooks/enforce-writes-scope.test.cjs > …H3-tests.txt 2>&1` | acceptEdits; then the same command unsandboxed as the control                                 |

## The loops

The loop form of `candidate.json` was merged into `$S/app-main/.claude/settings.json` and committed in the clone
(`measure: candidate sandbox profile in project settings`), so the run starts from a clean tree, as a shipped profile
would. The launch is the 7.22.0 record's line with stream output, hook events and a debug file:

```sh
node $KIT/run-session.mjs $S/runs/L1 $S/app-main -- --permission-mode auto --output-format stream-json --verbose \
  --include-hook-events --debug-file $S/runs/L1/debug.log "/pharn-loop --accept-host-execution $(cat $S/intent-v2.txt)"
```

`intent-v2.txt` is `intent.text` of `.dev/features/core-310-real-loop-record/evidence/run2.json` (1377 bytes, sha256
`86b70f4c…3bc1b`, checked before the run). A background loop appended `sysctl -n vm.loadavg` every 60 s to
`$S/runs/<id>-load.txt` until that run's `stop.txt` existed.

- **L1** — `app-main` at the commit above.
- **L2** — `app-wt` reset to `app-main`'s next commit, which added `"timeoutMs": 1500000` to `pharn.config.json`'s
  `gates` (L1's entry `test` had hit the 540 s default at load 50–210); `npm ci` run unsandboxed in `app-wt` first.
  Same line with `$S/runs/L2` and cwd `$S/app-wt`.
- **L3** — `app-main` after `rm -rf pharn/features/profile-todo-cleanup pharn/.run` and removing L1's
  `.git/pharn-*.json` records, with two more commits to `.claude/settings.json`: `allowLocalBinding` plus the TMPDIR
  tsx socket dirs, then the N6 form (`allowUnixSockets: ["/tmp", "/private/tmp"]`, `allowWrite` `/tmp/tsx-501`). Same
  line with `$S/runs/L3`. Its stop left the entry gate runner alive (`ps` refused, nothing signalled); that process
  group was killed by hand afterwards.

## Collecting and teardown

The evidence JSON was assembled from each run directory (argv, prompt, the sandbox block used, start/stop, every tool
call and its result clipped to 1600 characters, hook responses counted by name, hook denials, the result message, the
debug lines naming the sandbox, and the probe output), then scanned for token shapes before it was copied into
`evidence/`. Debug logs and transcripts were not committed. At the end: `git -C $S/app-main worktree remove --force
$S/app-wt`, `rm -rf $S`, and every background process started here was confirmed gone.
