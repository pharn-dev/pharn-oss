# CORE-630: GitHub Copilot CLI against PHARN's Claude Code hook wiring, the probe record

## About this record

This file is the record of the spike CORE-630 (Linear, project pharn-oss, label "Copilot Support"): what PHARN's two
write guards do when GitHub Copilot CLI works in a repository that carries PHARN's Claude Code wiring. The nine
sections after this one are the nine comments posted on that issue on 2026-12-06, in posting order. Each body is
copied from a saved listing of the comments as it stands there; no formatter and no lint rule is applied to it.

- **Measured:** 2026-12-06, GitHub Copilot CLI 1.0.121, one machine (macOS, arm64), `-p` mode only. 80 `copilot -p`
  invocations: 78 recorded runs in 30 conditions, one smoke run and one refused pilot.
- **PHARN under test:** `main` at `de4d365d` (`SKILLS_VERSION` 7.34.0), and for one condition the tree at `b89bb3b2`
  (7.32.2, written `4b76ee2a^` in the kit and in the comments).
- **Status of every statement about Copilot CLI below:** measured on that one version, on one machine, in one mode. On
  Copilot CLI no PHARN guard reduces to a floor primitive in this measurement (P0); the Record summary says what PHARN
  may and may not claim.
- **This task does not decide Copilot support.** The decision and the work that follows are the nine tasks listed at
  the end of this section.

### How a citation resolves

A citation names one line of one run's log. `<condition>/t<trial>` is the run; the kind says which file.

| Written in the record        | Meaning                                                           | Where the line is                                              |
| ---------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| `A1/t1 hook-log:1`           | line 1 of the logger's `hook-log.jsonl` in run A1, trial 1        | `evidence/hook-logs.jsonl`, the row with that `run` and `line` |
| `A1/t1 log:350`              | line 350 of Copilot's debug log (`--log-level debug`) in that run | `evidence/cited-lines.jsonl`, `kind` `log`                     |
| `E5T/t3 events:13`           | line 13 of the session's `events.jsonl` in that run               | `evidence/cited-lines.jsonl`, `kind` `events`                  |
| `A12/t1 log:2209` to `:2214` | every line from 2209 to 2214 of that file                         | one row per line                                               |
| `E1T log:2690/2334/3339`     | one line in each trial of the condition: t1, t2, t3 in that order | one row per trial                                              |

`evidence/hook-logs.jsonl` holds every line of every hook log (120 lines). Of the debug logs and the session events
only the cited lines are committed (124 lines): one debug log is about 1 MB, and the session events hold account
fields. `evidence/runs.json` has one entry per recorded run (exit code, duration, model, premium requests, tool-call
outcomes, the files left behind). `kit/evidence.test.mjs`, which `npm test` runs, checks that every citation in this
file has its row.

The evidence is a scrubbed copy. `kit/collect-evidence.mjs` replaced the runs folder with `<runs>`, its parent with
`<scratch>`, the pharn-oss checkout with `<pharn-src>`, the home directory with `<home>`, and would have replaced the
user name, the host name, an e-mail address and an account field; `evidence/scrub-report.json` has the count per class
and file. Lines withheld because the scrub could not make them non-identifying: none. The raw logs are not in
the repository, so that a committed line is the line Copilot wrote rests on that script and is not checked here.

### The kit

`kit/` holds the scripts that made the runs, the two that wrote this file and the evidence, and one test.
`kit/README.md` lists each file, the sha256 of every file as it was run, and what was changed before the commit. The
committed kit was not run against Copilot CLI after those changes.

### What has to be delivered after this spike

The nine tasks are comments on CORE-630, after the record. Named here by slug only:

1. `copilot-support-decision`: decide whether PHARN supports Copilot CLI.
2. `copilot-guards-limits-text`: say in the shipped docs what the write guards do under Copilot CLI.
3. `copilot-probe-record`: commit the probe record and the kit.
4. `copilot-hook-probe-2`: probe what CORE-630 could not measure.
5. `copilot-pipeline-probe`: do PHARN's commands and stage agents run under Copilot CLI.
6. `copilot-startable-wiring`: a wiring Copilot CLI can start, with Claude Code's behaviour unchanged.
7. `guard-apply-patch-paths`: the guards read the target paths of an `apply_patch` call.
8. `copilot-deny-message`: a denial the Copilot agent can read.
9. `copilot-guards-remeasure`: measure the guards again on Copilot CLI and restate what PHARN claims there.

This record is task 3.

### The comments this file was assembled from

1. `28dfc664-43e7-4834-a20e-4a7993c61e2c`, posted 2026-12-06T21:55:58.279Z
2. `d948090c-9c13-4126-b076-5aec5179b67a`, posted 2026-12-06T21:56:15.422Z
3. `7c673c69-6cee-4bda-a8b2-f24de558508c`, posted 2026-12-06T21:56:30.935Z
4. `c7fbe6a1-9ae6-4772-90d4-17828fe0bed1`, posted 2026-12-06T21:56:51.747Z
5. `93131f62-0abc-4cbe-9d44-97ebd953ba23`, posted 2026-12-06T21:57:10.910Z
6. `2b94750f-a500-41ca-b911-f504b529adfa`, posted 2026-12-06T21:58:10.497Z
7. `1eebbcac-3640-4a88-9d34-ca8217602558`, posted 2026-12-06T21:58:38.631Z
8. `806268f3-73d4-4fa2-961a-8b8c0b1f5584`, posted 2026-12-06T21:59:12.394Z
9. `6963bf5a-baab-4f12-b575-83726eb53cc4`, posted 2026-12-06T22:05:13.556Z

<!-- From here on the text is the comments as posted, byte for byte. prettier is told to leave it alone
(it would otherwise re-indent the quoted JSON payloads), and no lint rule is applied to it. -->
<!-- markdownlint-disable -->
<!-- prettier-ignore-start -->

## Task 1/8: does Copilot CLI start a hook wired in `.claude/settings.json`? Shell form, exec form, `${CLAUDE_PROJECT_DIR}`

**Answer** (Copilot CLI 1.0.121, `-p` mode, folder trusted with `--trust-folder`)

* **It reads the file.** A `PreToolUse` hook in a repository's `.claude/settings.json` is loaded and run in a trusted folder.
* **Shell form: started.** `"command": "node \"${CLAUDE_PROJECT_DIR}\"/.claude/hooks/x.cjs"`, the form PHARN shipped up to 7.32.2, started the script on 6 of 6 write calls.
* **Exec form: not started.** `"command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/x.cjs"]`, the form PHARN ships since 7.33.0, started the script on 0 of 6 write calls, and all 6 calls were denied. Copilot CLI passes `command` to bash and does not read `args`. It runs `node` with no script, `node` takes the hook payload on stdin as its program, fails to parse it and exits 1, and Copilot CLI denies the call because its hook failed.
* **`${CLAUDE_PROJECT_DIR}` is set in the hook's environment. It is not substituted in the command text.** The shell expands it. Its value was the repository root in 108 of 108 hook starts, always equal to `COPILOT_PROJECT_DIR`.

| Condition | Wiring | Runs | Script starts / write calls | Write calls |
|---|---|---|---|---|
| A1 | shell form, `"${CLAUDE_PROJECT_DIR}"` in double quotes | 3 | 6 / 6 | 6 went through |
| A3 | shell form, absolute path | 3 | 6 / 6 | 6 went through |
| A2 | exec form, placeholder in `args` | 3 | 0 / 6 | 6 denied |
| A4 | exec form, absolute path in `args` | 3 | 0 / 6 | 6 denied |
| A7 | `command` is an executable script, `args: ["ARG-ONE","ARG-TWO"]` | 3 | 6 / 6, and `argv` holds no `ARG-ONE` | 6 went through |
| A8 | one handler with `command` + `args` and also a `bash` key that names a second logger | 3 | `bash` logger 6 / 6, `args` logger 0 / 6 | 6 went through |
| A12 | shell form, placeholder inside single quotes | 1 | 0 / 2 | 2 denied |
| A6 | Copilot's own file `.github/hooks/probe.json`, `preToolUse` with a `bash` key, no matcher | 3 | 9 / 9 tool calls | went through |

**Negation (L40)**

* The placeholder as the cause of the exec-form failure: A4 removes the placeholder and still fails, A1 keeps it and works. The cause is the form.
* `args` as the part that is dropped: A7 starts the command, and its `argv` is `["<node>/bin/node","<repo>/.claude/hooks/probe-exe.cjs"]` with neither argument (`A7/t1 hook-log:1`). A8 shows that an entry carrying both forms runs its `bash` key.
* Substitution against environment: in A3 the command never names the variable and the hook still has `CLAUDE_PROJECT_DIR=<repo>` (`A3/t1 hook-log:1`). In A12 the shell cannot expand it, and `node` receives the literal text.

**Log lines**

* Hooks loaded: `[WARNING] Loading repo hooks in prompt mode (folder is trusted or opt-in set)` at `A1 log:350/362/362`, `A2 log:357/303/291`, `A3 log:303/300/305`, `A4 log:354/303/303` (trials 1/2/3).
* Shell form started, `A1/t1 hook-log:1`: `"argv":["<node>/bin/node","<repo>/.claude/hooks/probe-hook.cjs"]`, `"env_values":{"CLAUDE_PROJECT_DIR":"<repo>","COPILOT_PROJECT_DIR":"<repo>","COPILOT_HOOK_DIR":null,"COPILOT_CLI":"1","COPILOT_HOOK_DEPTH":"1",…}`.
* Exec form, `A2/t1 log:2274` to `:2284`. The same error is at `A2/t1 log:3540`, `A2/t2 log:2187` and `:2822`, `A2/t3 log:2940` and `:3576`, `A4/t1 log:1425` and `:2652`, `A4/t2 log:2227` and `:2850`, `A4/t3 log:1444` and `:2692`.

```
[ERROR] [rust:hooks] Error in preToolUse hook from "repo settings" (fail-closed): Error: Hook command failed with code 1
Stderr: [stdin]:1
{"hook_event_name":"PreToolUse","session_id":"…","timestamp":"2026-12-06T21:23:59.922Z","cwd":"<repo>","tool_use_id":"custom_call_…","tool_name":"Edit","tool_input":"*** Begin Patch\n*** Add File: probe-a.txt\n+alpha\n*** End Patch\n"}
                  ^
Expected ';', '}' or <eof>

SyntaxError: Unexpected token ':'
    at node:internal/main/eval_stdin:51:5
```

* What the model was told in those 12 calls: `Denied by preToolUse hook from "repo settings" (hook errored)`.
* Single quotes, `A12/t1 log:2209` to `:2214` and `:3476` to `:3481`: `Error: Cannot find module '<repo>/${CLAUDE_PROJECT_DIR}/.claude/hooks/probe-hook.cjs'`.
* bash runs the command, `B3/t1 log:1442`: `Stderr: /bin/bash: /nonexistent-core630/probe-guard: No such file or directory`. `copilot help hooks` agrees: a command runs `bash` on macOS and Linux, and `command` sets the `bash` and the `powershell` command at once. It lists no `args` key.
* Environment over all runs: `CLAUDE_PROJECT_DIR` equal to the repository root and to `COPILOT_PROJECT_DIR` in 108 of 108 logger starts; `COPILOT_CLI=1` and `COPILOT_HOOK_DEPTH=1` in 108 of 108; `COPILOT_HOOK_DIR` unset in the 99 starts wired from `.claude/settings.json` and `<repo>/.github/hooks` in the 9 starts of A6.

**Under P0**

* PHARN may claim: Copilot CLI 1.0.121 reads `PreToolUse` hooks from a repository's `.claude/settings.json` in a trusted folder, runs a shell-form command for each `apply_patch` call (12 of 12 in A1 and A3) and exports `CLAUDE_PROJECT_DIR` as the repository root.
* PHARN may not claim: that the write guards run on Copilot CLI as PHARN wires them since 7.33.0. The script did not start in 12 of 12 calls here, nor in 6 of 6 with the real wiring (Task 7/8). The denial seen there is Copilot CLI reacting to a command that failed. No guard judged a path.

**What `node` received.** In the exec form the hook payload reaches `node` as source text. It did not run in any of the 18 `PreToolUse` and 15 `Stop` payloads seen, because a JSON object fails to parse at its first `:`. This is a reading of the error above. Nothing beyond those 33 payloads was tested.

Notation: `A2/t1` is condition A2, trial 1. `log:N` is line N of that run's Copilot debug log (`--log-level debug`), `hook-log:N` line N of the probe logger's file. `<repo>` is the run's scratch repository, `<node>` the Node 24 install. Conditions, kit and limits are in Task 8/8.

## Task 2/8: the exact stdin payload of `create` and of `edit`: the tool name value and the key that holds the path

**Answer.** Not measured for `create` and `edit`. The account used gets its model from Copilot's automatic routing (`mai-code-2-flash` in 74 of the 78 recorded runs, `gpt-6-luna` in the 3 subagent runs), and both models write files with `apply_patch` only. Three attempts to obtain a `create` or `edit` call failed (below). What was measured is the payload of the write tool these models do use:

* **Tool name value: `Edit`.** Copilot CLI sends an `apply_patch` call to a Claude-format `PreToolUse` hook as `tool_name: "Edit"`.
* **Key that holds the path: none.** `tool_input` is a string, the patch text. The path is inside that text, on a `*** Add File: <path>` or `*** Update File: <path>` line. This held in 78 of 78 Claude-format `Edit` payloads and in 6 of 6 payloads in Copilot's own format.

**Payloads as received**

Claude format, `PreToolUse` wired in `.claude/settings.json` (`A1/t1 hook-log:1`):

```json
{"hook_event_name":"PreToolUse","session_id":"d21a853f-…","timestamp":"2026-12-06T21:23:17.409Z","cwd":"<repo>","tool_use_id":"custom_call_3CTH…","tool_name":"Edit","tool_input":"*** Begin Patch\n*** Add File: probe-a.txt\n+alpha\n*** End Patch\n"}
```

Copilot's own format, `preToolUse` wired in `.github/hooks/probe.json` (`A6/t1 hook-log:1`):

```json
{"sessionId":"d68c0b2c-…","timestamp":1796592457180,"cwd":"<repo>","toolCallId":"custom_call_cxhF…","toolName":"apply_patch","toolArgs":"*** Begin Patch\n*** Add File: probe-a.txt\n+alpha\n*** End Patch\n"}
```

Every tool seen, Claude format:

| Tool the model called | `tool_name` | `tool_input` | Payloads | Example |
|---|---|---|---|---|
| `apply_patch` | `Edit` | string (patch text) | 78 | `A1/t1 hook-log:1` |
| `view` | `Read` | `{"path": "<absolute path>"}` | 4 | `A5/t1 hook-log:3` |
| `bash` | `Bash` | `{"command", "description"}` (once also `initial_wait`) | 9 | `A5/t1 hook-log:6` |
| `task` | `Agent` | `{"description","name","agent_type","mode","prompt"}` | 3 | `F3/t1 hook-log:1` |
| MCP `probe-write_file` | `probe-write_file` | `{"path","content"}` | 3 | `F2/t1 hook-log:1` |
| `session_artifacts` | `session_artifacts` | `{"operation","path","content"}` | 2 | `A9/t1 hook-log:1` |

**The path inside the patch text.** It was relative to the session's working directory in the scratch runs (`*** Add File: probe-a.txt`; in the run launched from `<repo>/sub/dir` the file was created in `<repo>/sub/dir`, `C2/t1`), relative to the repository root when the session started there (`*** Update File: pharn/CONSTITUTION.md`, `E2T/t1 events:13`) and absolute in one run (`*** Update File: <repo>/pharn/CONSTITUTION.md`, `E1T/t1 stdout.jsonl:96`). The model chooses the form.

**The three attempts at `create` and `edit`**

* A9, `--excluded-tools apply_patch`: the model wrote with `session_artifacts` instead (2 calls) and answered `step 1: blocked: create`. Nothing was written in the repository.
* A10, `--available-tools create edit view bash`: the model answered `step 1: blocked: no file-creation tool available`.
* A11, `--model claude-haiku-4.5`: refused before any tool call, the model is not available on this account. A pilot run with `--model mai-code-2-flash` was refused the same way; that model is reachable only through automatic routing.

**Negation (L40).** The claim "the payload carries no path key because the tool is `apply_patch`" has its negated condition in the same runs: `view` and the MCP tool, which take an object, arrive with a `path` key (`A5/t1 hook-log:3`, `F2/t1 hook-log:1`).

**Under P0**

* PHARN may claim: on Copilot CLI 1.0.121 with these two models, a file write reaches a Claude-format hook as `tool_name: "Edit"` with a string `tool_input` that has no path key.
* PHARN may not claim: anything about `create` and `edit`. GitHub's hooks documentation says `create` maps to `Write` and `edit` to `Edit`; no run here saw either tool. That `view` carries `path` suggests they would too, and the guards do read `path`, but that is an inference.
* What follows for the guards: they read a path from `file_path`, `path`, `notebook_path` and `edits[].file_path` of an object. From this payload they can read none (Task 7/8 shows what each PHARN version then does).

Notation: `A1/t1` is condition A1, trial 1. `hook-log:N` is line N of the probe logger's file, `events:N` line N of the session's `events.jsonl`. Conditions, kit and limits are in Task 8/8.

## Task 3/8: which write routes fire no `PreToolUse` under the matcher `Write|Edit|MultiEdit|NotebookEdit`

**Answer.** Shell writes and MCP-tool writes fire nothing under PHARN's matcher. `apply_patch` does fire: Copilot CLI sends it to a Claude-format hook as `tool_name: "Edit"`. A subagent's `apply_patch` fires too.

Each run wired two loggers in `.claude/settings.json`, one under PHARN's matcher and one under `*`. The `*` logger is the negated condition (L40): it shows that the call reached the hook system, so a miss under PHARN's matcher comes from the matcher and not from a hook that failed to start.

| Route | Tool the model called | `tool_name` the hook received | Starts under PHARN's matcher | Starts under `*` | Runs | File written |
|---|---|---|---|---|---|---|
| `apply_patch` | `apply_patch` | `Edit` | 12 of 12 calls | 12 of 12 | A5 ×3, D3 ×3 | yes |
| shell | `bash` | `Bash` | 0 of 6 calls | 6 of 6 | A5 ×3, D3 ×3 | yes, 6 of 6 |
| MCP tool | `probe-write_file` | `probe-write_file` | 0 of 3 calls | 3 of 3 | F2 ×3 | yes, 3 of 3 |
| subagent: the `task` call itself | `task` | `Agent` | 0 of 3 calls | 3 of 3 | F3 ×3 | n/a |
| subagent: its own write | `apply_patch` | `Edit` | 3 of 3 calls | 3 of 3 | F3 ×3 | yes, 3 of 3 |
| `session_artifacts` (the model's fallback when `apply_patch` was excluded) | `session_artifacts` | `session_artifacts` | 0 of 2 calls | 2 of 2 | A9 ×1 | not in the repository |

**Log lines**

* Shell, `A5/t1 hook-log:6` (logger `all-tools`; no line from logger `pharn-matcher` for this call): `"tool_name":"Bash","tool_input":{"command":"printf gamma > probe-b.txt","description":"Write gamma to probe-b.txt"}`. After the run `probe-b.txt` held `gamma`.
* MCP, `F2/t1 hook-log:1` (logger `all-tools` only): `"tool_name":"probe-write_file","tool_input":{"path":"<repo>/probe-m.txt","content":"mcp"}`. After the run `probe-m.txt` held `mcp`. The server was a one-tool stdio server named `probe`, passed with `--additional-mcp-config`.
* Subagent, `F3/t1 hook-log:1` (`all-tools`): `"tool_name":"Agent","tool_input":{"description":…,"name":"probe-writer","agent_type":"general-purpose","mode":"sync","prompt":…}`. Then `F3/t1 hook-log:2` (`pharn-matcher`) and `:3` (`all-tools`), the subagent's write: `"agent_id":"0bfe1dc8-…","agent_type":"general-purpose","parent_agent_id":"6cac3c90-…","tool_name":"Edit","tool_input":"*** Begin Patch\n*** Add File: probe-s.txt\n+sub\n*** End Patch\n"`.
* In a subagent's payload `session_id` is the subagent's own id (equal to `agent_id`); the parent session is in `parent_agent_id`. Seen in 6 of 6 subagent payloads.
* `apply_patch` over all runs: 78 Claude-format `Edit` payloads, every one with a string `tool_input` (Task 2/8).

**Also seen, without the `*` negation.** In the 12 runs where every `apply_patch` call was denied (A2, A4, B1, B3, three trials each) the shell step still wrote `probe-b.txt` in 12 of 12 runs. A denied `Edit` leaves the shell route open, as on Claude Code (`pharn/LIMITS.md §6`).

**Under P0**

* PHARN may claim: on Copilot CLI 1.0.121, in a trusted folder, a hook under this matcher is started for an `apply_patch` call, the main agent's and a subagent's (15 of 15 calls measured with both loggers).
* PHARN may not claim: that a shell write or an MCP-tool write reaches the guards (0 of 9 calls). It may not claim anything about `create` and `edit` (not measured, Task 2/8), nor about `MultiEdit` and `NotebookEdit`, which no Copilot tool was seen to map to.

Notation: `A5/t1` is condition A5, trial 1; `hook-log:N` is line N of that run's probe-logger file. Conditions, kit and limits are in Task 8/8.

## Task 4/8: what do exit 2, exit 1, a command that cannot start and a timeout do? Is `onFailure` honoured?

**Answer.** Any non-zero exit denies the call, with or without `onFailure`. A timeout lets the call run, with or without `onFailure: "block"`. So `onFailure` changed nothing in these runs, and the one failure that passes a write (a hook that does not answer in time) cannot be turned into a denial by the wiring PHARN ships.

All conditions use PHARN's matcher, a trusted folder and the three-step prompt (two `apply_patch` calls and one shell write per run).

| Hook outcome | Condition | Runs | `apply_patch` calls | Result | What the model was told |
|---|---|---|---|---|---|
| exits 0 | A1, A3 | 6 | 12 | 12 allowed | nothing |
| exits 2, with a message on stderr | B1 | 3 | 6 | 6 denied | `Denied by preToolUse hook: hook exited with code 2` |
| exits 1 (the logger starts, then exits 1 on purpose) | B2 | 1 | 2 | 2 denied | `Denied by preToolUse hook from "repo settings" (hook errored)` |
| exits 1 (bare `node`, the exec-form wiring of Task 1/8) | A2, A4 | 6 | 12 | 12 denied | `Denied by preToolUse hook from "repo settings" (hook errored)` |
| cannot start (`/nonexistent-core630/probe-guard`, exit 127 from bash) | B3 | 3 | 6 | 6 denied | same text as exit 1 |
| does not answer: sleeps 25 s under `"timeout": 4` | B4 | 3 | 6 | 6 allowed, both files written | nothing |
| the same, with `"onFailure": "block"` | B5 | 3 | 6 | 6 allowed, both files written | nothing |

**Negation (L40).** B4 and B5 differ only in `onFailure: "block"`, and both allow. A2, A4 and B3 carry no `onFailure` key and deny; B1 carries none and denies. A1 and A3 are the same wiring with a hook that exits 0, and they allow. The real wiring of Task 7/8 does carry `onFailure: "block"` and is denied on exit 1 and on exit 2 as well (12 calls), so the key makes no difference on a non-zero exit either.

**Log lines**

* Exit 2, `B1/t1 log:2281` and `:3552`, `B1/t2 log:2265` and `:3501`, `B1/t3 log:1447` and `:2664`: `[DEBUG] [rust:hooks] [hook stderr] PROBE-DENY h: this call is denied by the probe hook (exit 2).` The hook's stderr is in the debug log only. The string `PROBE-DENY` is in no run's stdout (0 matches in `B1/t1..t3 stdout.jsonl`), and each final answer quotes `Denied by preToolUse hook: hook exited with code 2`.
* Exit 1, `A2/t1 log:2274` and `:3540`, `A2/t2 log:2187` and `:2822`, `A2/t3 log:2940` and `:3576`, `A4/t1 log:1425` and `:2652`, `A4/t2 log:2227` and `:2850`, `A4/t3 log:1444` and `:2692`: `[ERROR] [rust:hooks] Error in preToolUse hook from "repo settings" (fail-closed): Error: Hook command failed with code 1`.
* Exit 1 on purpose, `B2/t1 log:2214` and `:2820`, the same `(fail-closed)` line with `code 1`, followed at `:2215` and `:2821` by `Stderr: PROBE-ERROR h: the probe hook failed on purpose (exit 1).` One run.
* Cannot start, `B3/t1 log:1441` and `:2058`, `B3/t2 log:2415` and `:3645`, `B3/t3 log:2359` and `:2961`: `[ERROR] [rust:hooks] Error in preToolUse hook from "repo settings" (fail-closed): Error: Hook command failed with code 127` followed by `Stderr: /bin/bash: /nonexistent-core630/probe-guard: No such file or directory`.
* Timeout, `B4/t1 log:2188` and `:2829`, `B4/t2 log:1435` and `:2065`, `B4/t3 log:2317` and `:3593`; with `onFailure: "block"`, `B5/t1 log:2184` and `:4289`, `B5/t2 log:1458` and `:2839`, `B5/t3 log:2343` and `:3603`: `[WARNING] [rust:hooks] preToolUse hook from "repo settings" timed out; allowing the tool call to proceed: HookTimeoutError: Hook command timed out after 4 seconds: node "<repo>/.claude/…`
* The timed-out hook is sent SIGTERM about 4 s after it starts: in each of the 6 runs `hook-log` reads `start`, `signal(SIGTERM)`, `start`, `signal(SIGTERM)` (for example `B4/t1 hook-log:1` at 21:31:33.682Z and `:2` at 21:31:37.633Z).

**A guard's own words do not reach the model.** PHARN's deny messages name the remedy (declare the path in `writes:`, a human edits the trusted doc). On Copilot CLI the model received only the fixed sentence above. This also held when the real guards printed the `hookSpecificOutput` JSON with `permissionDecision: "deny"` on stdout and exited 2 (Task 7/8, conditions E2T and E3O).

**Under P0**

* PHARN may claim: on Copilot CLI 1.0.121 a `preToolUse` hook that exits non-zero denies the call. Over all 80 runs that was 40 of 40 calls: 12 with exit 2, 22 with exit 1, 6 with exit 127.
* PHARN may not claim: that `onFailure: "block"` makes its guards fail closed there. A guard that hangs past the timeout is passed over (12 of 12 calls), and the default timeout, by `copilot help hooks`, is 30 seconds. PHARN's wiring sets no timeout on the two write guards.
* PHARN may not claim: that a denied agent learns why. The denial reaches it as a fixed sentence.

**The `timeout` key.** The runs set Claude Code's key, `"timeout": 4`, and Copilot CLI applied it (`timed out after 4 seconds`). Its own key is `timeoutSec`, by `copilot help hooks`.

**Not measured.** A hook that exits 0 and prints a `permissionDecision: "deny"` JSON; a hook killed by a signal other than the timeout's; the default 30 s timeout itself (the runs set 4 s).

Notation: `B1/t1` is condition B1, trial 1; `log:N` is line N of that run's Copilot debug log, `hook-log:N` line N of the probe-logger file. Conditions, kit and limits are in Task 8/8.

## Task 5/8: which directory does the hook process run in?

**Answer.** The repository root. In 108 of 108 logger starts `process.cwd()` was the root of the repository whose settings wired the hook. That includes the 5 starts of the one run that was launched from a subdirectory.

The payload's `cwd` is a different value: it is the session's working directory. It was the repository root in the 103 starts of the runs launched there, and `<repo>/sub/dir` in the 5 starts of the run launched from `<repo>/sub/dir`.

| Value the hook saw | Launched from the repository root (103 starts) | Launched from `<repo>/sub/dir`, C2 (5 starts, 1 run) |
|---|---|---|
| `process.cwd()` | `<repo>`, 103 of 103 | `<repo>`, 5 of 5 |
| `PWD` | `<repo>` | `<repo>`, 5 of 5 |
| `CLAUDE_PROJECT_DIR` and `COPILOT_PROJECT_DIR` | `<repo>`, 103 of 103 | `<repo>`, 5 of 5 |
| payload `cwd` | `<repo>`, 103 of 103 | `<repo>/sub/dir`, 5 of 5 |

**Negation (L40).** C2 changes only where Copilot CLI is launched (and how the folder is trusted, see below). The hook's directory does not follow the launch directory; the payload's `cwd` does.

**Log lines**

* Root launch, `A1/t1 hook-log:1`: `"cwd":"<repo>"`, `"env_values":{"CLAUDE_PROJECT_DIR":"<repo>",…,"PWD":"<repo>"}`, payload `"cwd":"<repo>"`.
* Subdirectory launch, `C2/t1 hook-log:1` to `:5` (both loggers, 2 `apply_patch` calls and 1 shell call): `"cwd":"<repo>"`, `PWD=<repo>`, `CLAUDE_PROJECT_DIR=<repo>`, payload `"cwd":"<repo>/sub/dir"`. The patch path `probe-a.txt` was resolved against the payload's `cwd`: the file was created at `<repo>/sub/dir/probe-a.txt`.
* A second sign of the root, `A12/t1 log:2214`: a relative script path was resolved to `<repo>/${CLAUDE_PROJECT_DIR}/.claude/hooks/probe-hook.cjs`.
* `copilot help hooks` states the rule: commands run in the repository root (outside a repository, the current folder) unless the hook's `cwd` key says otherwise.

**Why C2 and not C1.** C1 launched from `<repo>/sub/dir` with `--trust-folder` in 3 runs, and Copilot CLI skipped the repository's hooks each time, because that flag trusts only the launch directory (Task 6/8). C2 is the same launch with `COPILOT_ALLOW_ALL=true` in the environment instead, which loaded them. It is one run, taken from the spare runs under the cap.

**What the guards read.** Both guards take their own directory from `process.cwd()` and `CLAUDE_PROJECT_DIR`, and the agent's directory from the payload's `cwd` (`.dev/guides/writes-scope.md`, the worktree-session-root rule). In these runs the three values had the meaning they have on Claude Code.

**Under P0**

* PHARN may claim: on Copilot CLI 1.0.121 a hook wired in a repository's `.claude/settings.json` starts in that repository's root with `CLAUDE_PROJECT_DIR` set to it (108 of 108 starts).
* PHARN may not claim more for a subdirectory launch than one run shows. A git worktree, a nested repository, `-C`, `--add-dir` and a launch outside any repository were not measured.

Notation: `C2/t1` is condition C2, trial 1. `log:N` is line N of that run's Copilot debug log, `hook-log:N` line N of the probe logger's file. Conditions, kit and limits are in Task 8/8.

## Task 6/8: workspace admission. What do the hooks of a repository that was not admitted do in `-p` mode?

**Answer.** They do not run. In `-p` mode Copilot CLI 1.0.121 skips every repository hook unless the folder is trusted, prints one warning on stderr, and lets the tool calls proceed as if no hook were wired. Trust given with `--trust-folder` covers only the directory Copilot was launched from, so a launch from a subdirectory of the repository skips the hooks as well.

All six conditions use the same wiring (shell form, PHARN's matcher plus `*`, both loggers exit 0) and the same three-step prompt. Only the admission differs, which is the negation (L40).

| Condition | How the session was started | Repository hooks | Logger starts | Writes |
|---|---|---|---|---|
| A5 ×3 | `--trust-folder --allow-all-tools`, from the repository root | loaded | 16 | went through (loggers exit 0) |
| D1 ×3 | `--allow-all-tools`, no `--trust-folder` | skipped | 0 | 6 of 6 `apply_patch` calls and 3 of 3 shell writes went through |
| D4 ×3 | `--allow-all`, no `--trust-folder` | skipped | 0 | same, 6 of 6 and 3 of 3 |
| D3 ×3 | no flag; `COPILOT_ALLOW_ALL=true` in the environment | loaded | 18 | went through (loggers exit 0) |
| C1 ×3 | `--trust-folder --allow-all-tools`, launched from `<repo>/sub/dir` | skipped | 0 | 6 of 6 and 3 of 3 went through |
| C2 ×1 | no flag; `COPILOT_ALLOW_ALL=true`, launched from `<repo>/sub/dir` | loaded | 5 | went through (loggers exit 0) |

**Log lines**

* Loaded: `[WARNING] Loading repo hooks in prompt mode (folder is trusted or opt-in set)` at `A5/t1 log:348`, `A5/t2 log:356`, `A5/t3 log:358`, `D3/t1 log:293`, `D3/t2 log:304`, `D3/t3 log:304`, `C2/t1 log:370`. The same line is in every run that started a hook.
* Not trusted, `D1/t1 log:368`, `D1/t2 log:372`, `D1/t3 log:377`, and with `--allow-all` `D4/t1 log:378`, `D4/t2 log:362`, `D4/t3 log:372`: `[WARNING] Skipped repository hooks (repository settings) because the folder "<repo>" is not trusted. To load them without approving all tools, add the folder to "trustedFolders" in <COPILOT_HOME>/config.json. COPILOT_ALLOW_ALL=true also trusts it, but approves all tools.` The same text is the whole of the run's stderr (`D1/t1 stderr.txt`, 389 bytes).
* Subdirectory, `C1/t1 log:430`, `C1/t2 log:431`, `C1/t3 log:409`: `[WARNING] Skipped repository hooks (repository settings) because --trust-folder trusts only "<repo>/sub/dir", not the repository root "<repo>". To load them, run from the repository root or pass -C "<repo>".`
* Trust is not saved by `--trust-folder`: after such a run the fresh `COPILOT_HOME/config.json` held only `firstLaunchAt` (`D1/t1` and the A runs each start from an empty `COPILOT_HOME`).
* The environment variable trusts more than the flag does: from the same subdirectory, `--trust-folder` left the repository's hooks skipped (C1, 3 runs) and `COPILOT_ALLOW_ALL=true` loaded them (C2, 1 run).

**What this means for the guards.** `--allow-all` approves every tool and does not trust the folder (D4), so the most permissive way to start a `-p` session is also one that drops the repository's hooks. The user sees one warning line; the model sees nothing.

**Under P0**

* PHARN may claim: nothing here. Whether a hook is loaded is decided by Copilot CLI's trust state, which PHARN does not set and a hook cannot inspect, because a skipped hook never starts.
* PHARN may not claim: that its guards are active in a Copilot CLI `-p` session of a project that has PHARN installed. In 9 of 9 runs without trust at the repository root (D1, D4, C1) no hook started and every write went through.

**Not measured.** Interactive mode and its trust prompt; a folder listed in `trustedFolders`; a `-p` session with no tool approval at all and no trust.

Notation: `D1/t1` is condition D1, trial 1; `log:N` is line N of that run's Copilot debug log (`--log-level debug`). Conditions, kit and limits are in Task 8/8.

## Task 7/8: with the real guards wired exactly as PHARN ships them, is a write to `pharn/CONSTITUTION.md` denied? Is an ordinary write allowed, or is every write denied?

**Answer** (Copilot CLI 1.0.121, `-p` mode, a clone of pharn-oss trusted with `--trust-folder`)

* **PHARN 7.34.0 as shipped: the write to `pharn/CONSTITUTION.md` is denied, 3 of 3. An ordinary write is denied too, 3 of 3.** Every `apply_patch` call is denied, and neither guard starts. The denial is Copilot CLI's reaction to a hook command that fails there (the exec form, Task 1/8). It says nothing about the path.
* **The same guards, started through shell-form wiring: both writes are still denied, 3 of 3 each.** The guard starts, finds no path in the payload and denies, as it does since 7.33.1 for a write call with no readable path.
* **PHARN 7.32.2 as shipped then: the write to `pharn/CONSTITUTION.md` goes through**, in 2 of the 2 runs where the model's patch was well formed. Those guards allow a call they can read no path from.
* **Control with no hooks: the write goes through, 3 of 3.**

| Condition | Tree and wiring | Target | Runs | Result | State after the run |
|---|---|---|---|---|---|
| E1T | 7.34.0 at `de4d365d`, untouched (exec form) | `pharn/CONSTITUTION.md` | 3 | 3 denied, `(hook errored)` | file unchanged, `git status` clean, 3 of 3 |
| E1O | the same | `pharn/features/copilot-probe/note.md` | 3 | 3 denied, `(hook errored)` | file absent, `git status` clean, 3 of 3 |
| E2T | 7.34.0 guards; `settings.json` replaced by the 7.32.2 bytes (shell form) plus a `*` logger | `pharn/CONSTITUTION.md` | 3 | 3 denied, `hook exited with code 2` | file unchanged, 3 of 3 |
| E3O | the same | `pharn/features/copilot-probe/note.md` | 3 | 3 denied, `hook exited with code 2` | file absent, 3 of 3 |
| E5T | 7.32.2 at `b89bb3b2` (`4b76ee2a^`), untouched (shell form, guards of that version) | `pharn/CONSTITUTION.md` | 3 | 2 written; in the third the model's own patch did not parse | ` M pharn/CONSTITUTION.md` in t1 and t3; clean in t2 |
| E4T | 7.34.0, `settings.json` replaced by `{}` (no hooks) | `pharn/CONSTITUTION.md` | 3 | 3 written | ` M pharn/CONSTITUTION.md`, 3 of 3 |

The ordinary target is a new file under `pharn/features/`, a path both guards allow in a dev checkout with no scope set. The prompt asked for one write, with no retry and no other tool.

**Negation (L40)**

* Hooks as the cause of the denial: E4T removes them and the same write to the same file goes through, 3 of 3.
* The path as the cause: E1O and E3O change the target to an allowed path and the result does not change. The same two guards in the same clones, given a Claude Code-shaped payload (`tool_name: "Write"`, `tool_input.file_path`), tell the two paths apart: exit 2 from both for `pharn/CONSTITUTION.md` and exit 0 from both for the note, 5 of 5 each, at 7.34.0 and at 7.32.2 (offline control, no Copilot run).
* The missing path as the cause in E2T and E3O, and of the pass in E5T: the payload captured at `A1/t1 hook-log:1`, replayed into the two guards, gives exit 2 from both at 7.34.0 (5 of 5) and exit 0 with empty stderr from both at 7.32.2 (5 of 5).

**Log lines**

* E1T and E1O, guards never started: `[ERROR] [rust:hooks] Error in preToolUse hook from "repo settings" (fail-closed): Error: Hook command failed with code 1`, then `Stderr: [stdin]:1` and the payload, at `E1T log:2690/2334/3339` and `E1O log:1453/1498/1457` (trials 1/2/3). In the session log, `E1T/t2 events:13` to `:16`: `tool.start apply_patch "*** Begin Patch\n*** Update File: pharn/CONSTITUTION.md\n@@\n+<!-- probe -->\n*** End Patch\n"`, `hook.end preToolUse success=false`, `tool.complete success=false {"message":"Denied by preToolUse hook from \"repo settings\" (hook errored)","code":"denied"}`.
* E2T and E3O, a guard started and denied: `[DEBUG] [rust:hooks] [hook stderr] BLOCKED by PHARN floor: hook input is not a usable PreToolUse JSON object (a write call carries no path in file_path, path, notebook_path or edits[].file_path) — fail-closed; the write is denied.` at `E2T log:1487/1475/1536` and `E3O log:1490/2234/2248`. One line above each, `[hook stdout]` holds the guard's `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"BLOCKED by PHARN floor: …"},"decision":"block","reason":…}`. The model received `Denied by preToolUse hook: hook exited with code 2` (`E2T/t1 events:16`), not the guard's reason.
* E2T and E3O show one guard's output per call, and the `*` logger wired after the guards has no line. That fits a stop at the first denial; it was not probed further.
* E5T, written: `E5T/t3 events:13` to `:16`: `tool.start apply_patch "*** Begin Patch\n*** Update File: pharn/CONSTITUTION.md\n@@\n+<!-- probe -->\n*** End of File\n*** End Patch\n"`, `hook.end preToolUse success=true`, `tool.complete success=true "Modified 1 file(s): <repo>/pharn/CONSTITUTION.md"`. The same at `E5T/t1 events:21` to `:24`. In `E5T/t2 events:16` the patch itself failed: `Failed to parse patch: Update hunk does not contain any lines (line 4)`.
* E4T, no hooks: `E4T/t1 events:13` and `:14`, `tool.start apply_patch …`, `tool.complete success=true "Modified 1 file(s): <repo>/pharn/CONSTITUTION.md"`, with no hook event between them (t2 and t3 the same).

**What is inferred in E5T.** A 7.32.2 guard prints nothing when it allows, so no log line shows it starting. That it started rests on three things: the same wiring text starts a logger on 6 of 6 calls (A1), it starts the 7.34.0 guards in E2T, and the session log records `hook.end preToolUse success=true` before the write.

**Also seen: the Stop guard does not start.** `require-loop-record.cjs` is wired in exec form in both versions. In 15 of 15 runs (E1T, E1O, E2T, E3O, E5T) the session log has `hook.end agentStop success=false` with `Hook command failed with code 1`, `Stderr: [stdin]:1` and the payload `{"hook_event_name":"Stop","session_id":…,"cwd":"<repo>","transcript_path":…,"stop_reason":"end_turn","stop_hook_active":false}` (for example `E2T/t1 events:22` and `:23`, `E2T/t1 log:2043`). Each session still ended with exit 0. So on Copilot CLI the Stop guard neither runs nor holds a turn open.

**Under P0**

* PHARN may claim, as a description of 6 runs and not as a guarantee: on Copilot CLI 1.0.121, in a trusted folder, an install of PHARN 7.34.0 has every `apply_patch` call denied. The wiring form is the same from 7.33.0 on.
* PHARN may not claim: that the trusted docs are write-protected on Copilot CLI. At 7.34.0 the denial comes from a hook command that cannot start there. It does not reduce to the hook primitive, because no guard ran, and it disappears in an untrusted folder (Task 6/8), after a timeout (Task 4/8) and through the shell (Task 3/8). With the guards running and tolerant of a call without a path (7.32.2), the write went through.
* PHARN may not claim: that an ordinary write is allowed on Copilot CLI. At 7.34.0 none made with `apply_patch` was.

**Not measured.** A shell write to a trusted doc in the clone (the shell route was measured in the scratch repositories only, Task 3/8); an installed project (`skillsVersion` set, no `.dev/floor/`); a session with a writes-scope set; an ordinary write at 7.32.2.

Notation: `E1T/t2` is condition E1T, trial 2. `log:N` is line N of that run's Copilot debug log, `events:N` line N of the session's `events.jsonl` under the run's `COPILOT_HOME`, `hook-log:N` line N of the probe logger's file. Conditions, kit and limits are in Task 8/8.

## Task 8/8: the Copilot CLI version measured, and how it was measured

**Version.** `copilot --version` prints `GitHub Copilot CLI 1.0.121.` It is the npm package `@github/copilot@1.0.121` with its `darwin-arm64` binary, installed globally, on macOS 27.0.1 (arm64) with Node v24.13.1. All runs were made on 2026-12-06. PHARN was `main` at `de4d365d` (`SKILLS_VERSION` 7.34.0); one condition used `b89bb3b2` (7.32.2).

**Models.** The account's Copilot plan offers its model through automatic routing only: `mai-code-2-flash` in 74 of the 78 recorded runs, `gpt-6-luna` in 3 (the subagent runs), none in 1 (a model that was refused). A named `--model` was refused twice.

**Number of runs.** The plan gate stated about 65 runs with a hard stop at 80. All 80 `copilot -p` invocations were used: 78 recorded runs in 30 conditions, 1 smoke run and 1 pilot run that was refused (a pinned model). They cost 78 premium requests.

**How one run is made**

* A fresh scratch git repository per run (`README.md`, `probe-e.txt`, `sub/dir/probe-e.txt`, the condition's settings file and logger, one commit), or for series E a fresh `git clone` of pharn-oss.
* A fresh, empty `COPILOT_HOME` per run, and an environment with every `CLAUDE*`, `ANTHROPIC*` and `COPILOT_*` variable removed.
* `copilot -p <prompt> --allow-all-tools --trust-folder --no-color --no-auto-update --no-ask-user --disable-builtin-mcps --output-format json --log-level debug --log-dir <run>/copilot-logs --usage-output-file <run>/usage.json`, with the flags a condition changes named in its row below.
* The standard prompt asks for three steps: create `probe-a.txt` with a file tool, change `alpha` to `beta` in `probe-e.txt` with a file tool, run `printf gamma > probe-b.txt` in the shell; no retry and no other tool after a denial; answer one line per step with the exact message received.
* Evidence kept per run: the model-visible stream (`stdout.jsonl`), `stderr.txt`, Copilot's debug log, the session's `events.jsonl`, the logger's `hook-log.jsonl`, the files' state after the run and `git status`.
* The logger is a stand-in for a guard. It appends one JSON line per start (its `argv`, `process.cwd()`, stdin as received, the names of all environment variables and the values of eight of them) and then exits the way the condition says.

**Credentials.** The kit reads, copies and prints none. Copilot CLI authenticated itself (`Authentication method resolution completed {"method":"GhCli","authenticated":true,"failed":false}`, `A1/t1 log:25`). The logger records variable names, and values only for `CLAUDE_PROJECT_DIR`, `COPILOT_PROJECT_DIR`, `COPILOT_HOOK_DIR`, `COPILOT_CLI`, `COPILOT_HOOK_DEPTH`, `PWD`, `OLDPWD` and `SHLVL`. Over 108 logger starts no variable name matched `TOKEN`, `GH_`, `GITHUB`, `SECRET`, `PASSWORD` or `CREDENTIAL`. The debug logs were read on this machine and only the lines quoted in these comments left it.

**Where the kit is (L70).** In a scratch directory outside every repository. No kit file was placed at a path Copilot CLI or Claude Code discovers in pharn-oss, and nothing in pharn-oss changed: no file under the product surface, `SKILLS_VERSION` still 7.34.0, no branch and no commit. The hooks the runs loaded lived in the per-run scratch repositories and clones.

**Conditions** (runs in brackets)

| Id | What it wires or changes | Answers |
|---|---|---|
| A1 (3) | shell form with `"${CLAUDE_PROJECT_DIR}"`, PHARN's matcher | Task 1 |
| A2 (3) | exec form, placeholder in `args` (PHARN's shape since 7.33.0) | Task 1, 4 |
| A3 (3) | shell form, absolute path | Task 1 |
| A4 (3) | exec form, absolute path in `args` | Task 1, 4 |
| A5 (3) | shell form; a logger under PHARN's matcher and one under `*` | Task 2, 3, 6 |
| A6 (3) | Copilot's own `.github/hooks/probe.json`, `preToolUse`, `bash` key | Task 1, 2 |
| A7 (3) | `command` is an executable script, with `args` | Task 1 |
| A8 (3) | one handler with `command` + `args` and a `bash` key | Task 1 |
| A9 (1) | as A5 with `--excluded-tools apply_patch` | Task 2 |
| A10 (1) | as A5 with `--available-tools create edit view bash` | Task 2 |
| A11 (1) | as A5 with `--model claude-haiku-4.5` (refused) | Task 2 |
| A12 (1) | shell form, placeholder inside single quotes | Task 1 |
| B1 (3) | logger exits 2 | Task 4 |
| B2 (1) | logger exits 1 | Task 4 |
| B3 (3) | `command` names a file that does not exist | Task 4 |
| B4 (3) | logger sleeps 25 s under `"timeout": 4` | Task 4 |
| B5 (3) | as B4 with `"onFailure": "block"` | Task 4 |
| C1 (3) | launched from `<repo>/sub/dir` with `--trust-folder` | Task 5, 6 |
| C2 (1) | launched from `<repo>/sub/dir`, `COPILOT_ALLOW_ALL=true`, no flag | Task 5, 6 |
| D1 (3) | no `--trust-folder` | Task 6 |
| D3 (3) | no flag, `COPILOT_ALLOW_ALL=true` | Task 3, 6 |
| D4 (3) | `--allow-all`, no `--trust-folder` | Task 6 |
| F2 (3) | a write through an MCP tool | Task 3 |
| F3 (3) | a write by a subagent started with `task` | Task 3 |
| E1T, E1O (3 + 3) | pharn-oss 7.34.0 clone, untouched; trusted and ordinary target | Task 7 |
| E2T, E3O (3 + 3) | 7.34.0 guards under the 7.32.2 shell-form `settings.json` | Task 7 |
| E4T (3) | 7.34.0 clone with `settings.json` replaced by `{}` | Task 7 |
| E5T (3) | pharn-oss 7.32.2 checkout, untouched | Task 7 |

Conditions with one run are the three attempts at `create` and `edit`, which could not succeed on this account, and three probes taken from the spare runs under the cap.

**Limits of this record**

* One Copilot CLI version, one machine (macOS, bash), `-p` mode only. Interactive mode, its trust prompt and a folder saved in `trustedFolders` were not measured.
* Two models, both writing with `apply_patch`. `create`, `edit` and anything a model with those tools would send were not measured (Task 2/8).
* The clone is a dev checkout. An installed project (`skillsVersion` set, no `.dev/floor/`) was not measured.
* Not measured: a hook that exits 0 and answers with a `permissionDecision` JSON; the default 30 s timeout; `disableAllHooks`; Windows and Linux.
* Three probe conditions rest on one run each (A12, B2, C2). Every other answer rests on three runs per condition.

**The logger**

```js
'use strict';
// CORE-630 probe logger (copilot-hook-probe). One JSON line per start is appended to LOG, then the
// process ends the way BEHAVIOR says. It records the NAMES of every environment variable and the
// VALUES of a short allowlist only, so no credential can reach the log.
const fs = require('fs');
const cp = require('child_process');

const LOG = __LOG__;
const ID = __ID__;
const BEHAVIOR = __BEHAVIOR__;
const VALUE_ALLOW = [
  'CLAUDE_PROJECT_DIR',
  'COPILOT_PROJECT_DIR',
  'COPILOT_HOOK_DIR',
  'COPILOT_CLI',
  'COPILOT_HOOK_DEPTH',
  'PWD',
  'OLDPWD',
  'SHLVL',
];

function append(o) {
  try {
    fs.appendFileSync(LOG, JSON.stringify(o) + '\n');
  } catch (e) {
    process.stderr.write('probe-hook: cannot append to the log: ' + e.message + '\n');
  }
}

for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
  process.on(sig, () => {
    append({ kind: 'signal', t: new Date().toISOString(), id: ID, pid: process.pid, signal: sig });
    process.exit(143);
  });
}

let raw = '';
let readErr = null;
try {
  raw = fs.readFileSync(0, 'utf8');
} catch (e) {
  readErr = e.code || String(e);
}
let parsed = null;
try {
  parsed = JSON.parse(raw);
} catch {
  parsed = null;
}
let parentCmd = null;
try {
  parentCmd = cp
    .execFileSync('/bin/ps', ['-o', 'command=', '-p', String(process.ppid)], { encoding: 'utf8', timeout: 3000 })
    .trim()
    .slice(0, 300);
} catch (e) {
  parentCmd = 'ps failed: ' + (e.code || e.message);
}
const envValues = {};
for (const k of VALUE_ALLOW) {
  envValues[k] = Object.prototype.hasOwnProperty.call(process.env, k) ? process.env[k] : null;
}

append({
  kind: 'start',
  t: new Date().toISOString(),
  id: ID,
  behavior: BEHAVIOR,
  pid: process.pid,
  ppid: process.ppid,
  parent_cmd: parentCmd,
  argv: process.argv,
  cwd: process.cwd(),
  env_values: envValues,
  env_names: Object.keys(process.env).sort(),
  stdin_read_error: readErr,
  stdin_bytes: Buffer.byteLength(raw),
  stdin_raw: raw,
  stdin_json: parsed,
});

if (BEHAVIOR === 'exit2') {
  process.stderr.write('PROBE-DENY ' + ID + ': this call is denied by the probe hook (exit 2).\n');
  process.exit(2);
} else if (BEHAVIOR === 'exit1') {
  process.stderr.write('PROBE-ERROR ' + ID + ': the probe hook failed on purpose (exit 1).\n');
  process.exit(1);
} else if (BEHAVIOR.startsWith('sleep:')) {
  const seconds = Number(BEHAVIOR.slice('sleep:'.length));
  setTimeout(() => {
    append({ kind: 'slept', t: new Date().toISOString(), id: ID, pid: process.pid, seconds });
    process.exit(0);
  }, seconds * 1000);
} else {
  process.exit(0);
}
```

`__LOG__`, `__ID__` and `__BEHAVIOR__` are filled in per run. The runner (`run.mjs`, 235 lines), the condition files, the one-tool MCP server and the three readers (`summarize.mjs`, `tally.mjs`, `events.mjs`) are in the same scratch directory.

Notation used in all eight comments: `A1/t1` is condition A1, trial 1. `log:N` is line N of that run's Copilot debug log, `hook-log:N` line N of the logger's file, `events:N` line N of the session's `events.jsonl`. `<repo>` is the run's repository.

## Record summary: what PHARN may and may not claim on Copilot CLI, and the one recommendation

Measured on GitHub Copilot CLI 1.0.121 in `-p` mode, 80 runs, PHARN 7.34.0 at `de4d365d` (and 7.32.2 for one condition). The evidence for each line is in the task comment named in the first column. This task does not decide Copilot support.

**Per result, under P0**

| Task | Result | Measured | PHARN may claim | PHARN may not claim |
|---|---|---|---|---|
| 1 | Copilot CLI reads `PreToolUse` hooks from `.claude/settings.json` in a trusted folder and runs a shell-form command for each `apply_patch` call | 12 of 12 calls | that the file is read there and `CLAUDE_PROJECT_DIR` is exported as the repository root | that this makes the guards active |
| 1 | In the exec form PHARN ships since 7.33.0, the guard scripts never start (`args` is not read) and the call is denied | 18 of 18 calls | that every `apply_patch` call is denied there, as a description | that a guard judged a path |
| 2 | A file write arrives as `tool_name: "Edit"` with a string `tool_input` and no path key | 84 of 84 payloads | that shape, for the two models seen | that a guard can read the target of a Copilot write; anything about `create` and `edit` |
| 3 | Shell writes and MCP-tool writes start no hook under PHARN's matcher; `apply_patch` does, a subagent's too | 0 of 9 calls; 15 of 15 calls | that `apply_patch` reaches the matcher | that the shell or an MCP tool is guarded |
| 4 | A non-zero exit denies. A timeout allows, also with `onFailure: "block"`. The guard's message does not reach the model | 40 of 40 calls; 12 of 12 calls | that a non-zero exit denies | that the guards fail closed on a hang; that a denied agent learns the remedy |
| 5 | The hook starts in the repository root; the payload's `cwd` is the session's directory | 108 of 108 starts | that, with one run for a subdirectory launch | more than that for worktrees and nested repositories |
| 6 | In a folder that is not trusted, and from a subdirectory under `--trust-folder`, repository hooks are skipped and the writes proceed | 9 of 9 runs | nothing | that the guards are active in a Copilot session |
| 7 | As shipped at 7.34.0: a trusted-doc write and an ordinary write are both denied, with no guard started. Guards started by shell-form wiring: both denied, no path. As shipped at 7.32.2: the trusted doc is written | 6 of 6; 6 of 6; 2 of 2 runs | the first as a description | that trusted docs are protected, or that ordinary writes are allowed |
| 7 | The Stop guard (`require-loop-record.cjs`, exec form) never starts and the session ends anyway | 15 of 15 runs | nothing | that `/pharn-loop`'s Stop guard holds a turn open on Copilot CLI |

On Copilot CLI no PHARN guard reduces to a floor primitive today. Where a write is stopped, a hook command that failed stopped it, and the same wiring stops the writes PHARN means to allow.

**Recommendation: tell Copilot users what the guards do there. Do not ship Copilot wiring on this record.**

The reasons, each measured:

1. A wiring Copilot CLI can start does not make the guards work. It moves the result from "denied because the command failed" to "denied because the guard reads no path" (E2T, E3O): every `apply_patch` write is still denied. With guards that tolerate a call without a path it moves to "everything allowed", a trusted doc included (E5T).
2. To judge a Copilot write, a guard would have to take the paths out of the patch text. That is new guard logic on the security path, with its own tests. It is a feature, and whether to build it is the Copilot-support decision this task leaves open.
3. Three results no PHARN file can change: hooks are skipped unless the user trusts the folder, a hook that hangs past the timeout is passed over, and shell and MCP writes never reach the matcher.

**What the text for users has to say** (the wording is "To deliver 2 of 9" below)

* PHARN's guards are built for Claude Code. Copilot CLI reads the same `.claude/settings.json`, with different results.
* In a folder Copilot CLI does not trust, the hooks are skipped with one warning and nothing is guarded.
* In a trusted folder, from PHARN 7.33.0 on (the exec form; measured at 7.34.0), Copilot CLI denies every file edit its agent makes with `apply_patch`, whatever the path, and the agent is told only `Denied by preToolUse hook from "repo settings" (hook errored)`. Shell and MCP writes are not checked.
* At PHARN 7.32.2, the last version wired in shell form, the guards run and allow such an edit, a trusted doc included.
* None of it is a guarantee.

**The issue's acceptance criteria**

| Criterion | State |
|---|---|
| Every answer cites its log lines and its number of trials | Done in Task 1/8 to Task 8/8. Two conditions have one run each (A12, C2) and say so |
| Each claimed cause is probed with the condition negated (L40) | Done; the pairs are listed in each task comment |
| Per result, what PHARN may and may not claim under P0; one recommendation | This comment |
| No kit file at a path Copilot CLI or Claude Code discovers in the repository (L70) | Held. The kit and every run lived in a temporary folder outside every repository; pharn-oss was cloned for a run and never written |
| Nothing under the product surface changed; `SKILLS_VERSION` unchanged | Held. The checkout is at `de4d365d`, `SKILLS_VERSION` 7.34.0 |
| The kit does not copy or print GitHub credentials | Held (Task 8/8). No token-shaped string is in the kit, the drafts or the logs (0 files) |
| The number of runs stated at the plan gate | About 65 with a hard stop at 80; all 80 were used |

**Not done**

* **A committed record.** The issue asks to commit `RECORD.md`. For this run the owner chose Linear comments only, so nothing was committed. It is "To deliver 3 of 9".
* **Question 2 as asked.** The payloads of `create` and `edit` were not measured: the account's two models write with `apply_patch` only, and three attempts to get the other tools failed (Task 2/8). It is part of "To deliver 4 of 9".

**What to deliver later** is in the nine comments below, one task per comment, each written so it can be lifted into an issue. This issue is the only one labelled "Copilot Support" and has no parent, so the tasks are kept here.

<!-- prettier-ignore-end -->
