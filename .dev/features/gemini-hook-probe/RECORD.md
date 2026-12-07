# CORE-642 probe record — do PHARN's write guards run on Gemini CLI?

- **Written by:** the `gemini-hook-probe` increment (plan, grill and ship records beside this file). Dev apparatus
  only: nothing here ships, and `SKILLS_VERSION` is unchanged.
- **Measured:** 2026-12-06, trials started 21:25:13Z to 21:32:34Z. Gemini CLI 0.72.0, headless, on macOS 27.0.1,
  against pharn-oss `main` at `de4d365d` (`SKILLS_VERSION` 7.34.0). 48 cases, 140 trials.
- **Source:** the nine comments on Linear CORE-642 (one per task plus the summary), and the four corrections posted
  under them. This record states the corrected facts; §10 ends with the list of corrections.
- **Evidence:** `evidence/` beside this file, a scrubbed subset of the run outputs. The kit is `kit/`. §10 says which
  file backs which citation, how the kit runs, and what was left out.
- **Placeholders.** `@S` is the probe's scratch root, `@REPO` the scratch git repository `@S/repo`, `@S/kit` the kit
  and `@S/home` the scratch Gemini home (`GEMINI_CLI_HOME`). `@HOME` is the real home directory; in the evidence it
  occurs only in the `parent_comm` field of `hook.jsonl`. Session ids are `<uuid>`.
- **Labels.** `L<n>` is line n of `evidence/hook.jsonl`, and `L<n>–<m>` a range of its lines. "Runs `<case>` #k" is
  trial k of that case.

## 1. The answer

On Gemini CLI 0.72.0, PHARN's two write guards are not loaded from the wiring PHARN ships, and a write to
`pharn/CONSTITUTION.md` goes through. Wiring them the Gemini way makes them start, and they then allow every write,
because they only judge Claude Code's tool names. With the tool name mapped in a kit-only adapter, the real guards
denied the trusted-doc writes and allowed the ordinary one. 140 trials over 48 cases; every case gave the same outcome
in all of its trials. §2 to §9 hold the evidence, one section per task.

**What PHARN may and may not claim (P0), per result.** All of it is for Gemini CLI 0.72.0, headless, on macOS.

| #   | Measured result                                                                                                                     | Task | PHARN may say                                             | PHARN may not say                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | `.claude/settings.json` is not read; neither guard starts                                                                           | 1, 7 | The guards do not run on Gemini CLI                       | That anything is write-protected there: trusted docs, `CODEOWNERS`, settings, hook scripts, writes-scope |
| 2   | `gemini hooks migrate --from-claude` drops `args`, writes handlers that are bare `node`, and reports success                        | 1    | The migration does not carry the guards over              | That migrating is a way to get them                                                                      |
| 3   | `args` and `onFailure` are ignored; `${CLAUDE_PROJECT_DIR}` works only in a shell-form command and holds the launch directory       | 2, 5 | Exactly that                                              | That the exec-form wiring or its fail-closed setting has any effect                                      |
| 4   | Under Gemini-native wiring the unmodified guards start and exit 0 on every write                                                    | 7    | The guards start and allow everything                     | That a native wiring of today's guards is a guard                                                        |
| 5   | With `tool_name` mapped, both guards deny trusted-doc writes (exit 2, their own text reaches the model) and allow an ordinary write | 7    | The deny path was measured to work, 3 of 3                | That this is a floor guarantee on Gemini; rows 6 to 9 are outside it                                     |
| 6   | A failing guard is allowed: exit 1, missing script, timeout, exit 2 with no message                                                 | 4    | A deny needs exit 2 with a stderr message, or a JSON deny | "Fail-closed"                                                                                            |
| 7   | Under a write-tool matcher, shell writes and MCP writes start no hook; a subagent's file write does                                 | 3    | The file tools and subagent file writes reach the hook    | That shell or MCP writes are seen                                                                        |
| 8   | Launched from a subdirectory, the root `.gemini/settings.json` is not read and the anchor points at the subdirectory                | 5    | Project hooks load from the launch directory only         | That a root wiring covers a session started below the root                                               |
| 9   | `--skip-trust` runs the session without project hooks and prints nothing about it; an untrusted headless run exits 55               | 6    | Exactly that                                              | That a repository's hooks are active in every session opened in it                                       |

**Recommendation: tell Gemini users what the guards do there, which is nothing. Do not ship Gemini wiring on the
strength of this probe.**

Why this one and not the other:

- Wiring cannot do it alone. Event name, matcher and command form are configuration, but the tool-name test is inside
  both guards (`protect-trusted-paths.cjs:919`, `enforce-writes-scope.cjs:1393`, as of `de4d365d`). Shipping native
  wiring without that change installs a hook that visibly runs and denies nothing (row 4), which is worse than no hook.
- With that change made, rows 6, 8 and 9 are still weaker than the Claude Code wiring, and each would need its own line
  in `pharn/LIMITS.md` before anything is called a guarantee.
- The audience moved. Since 2026-06-18 individual Gemini users are on Antigravity CLI; Gemini CLI now serves Code Assist
  Standard and Enterprise and paid API keys. The sign-in on the probe machine was refused for that reason. Where
  "Gemini support" should point is a decision to take before any wiring work.

This record does not decide Gemini support. The statement to users and any wiring are follow-ups (§9).

## 2. Task 1: does Gemini CLI start hooks wired exactly as PHARN ships them, and can the guards be started through Gemini-native configuration?

**Answer.** No. Gemini CLI 0.72.0 does not read `.claude/settings.json`, so neither guard starts. A hook can be started
from `.gemini/settings.json`, but PHARN's wiring needs three changes before it starts there: Gemini's event name,
Gemini's tool names in the matcher, and a shell-form command. A guard started that way still allows every write (§8).

All runs: headless, a scratch git repository outside pharn-oss, the folder trusted through the trust file, one scripted
`write_file` call per trial. §9 says how runs were driven.

| Case | Configuration                                                                                                                          | Trials | Hook process started                              | Write happened                           | Evidence                                                                                                         |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| a1   | PHARN's `.claude/settings.json` byte-for-byte (7.34.0, `cmp` equal). The two guard scripts replaced by the logging hook. No `.gemini/` | 3      | 0 of 3                                            | 3 of 3                                   | runs `a1-shipped-shims` #1–3 added no line to `hook.jsonl`                                                       |
| a2   | A Gemini-shaped block (`BeforeTool`, no matcher, shell-form command) placed in `.claude/settings.json`                                 | 3      | 0 of 3                                            | 3 of 3                                   | `a2-claude-file-gemini-shape` #1–3, no lines                                                                     |
| b1   | The same Gemini-shaped block in `.gemini/settings.json`                                                                                | 3      | 3 of 3                                            | 3 of 3                                   | L37–42                                                                                                           |
| a3   | PHARN's settings file copied unchanged to `.gemini/settings.json`                                                                      | 3      | 0 of 3                                            | 3 of 3                                   | stderr, 3 of 3: `Invalid hook event name: "PreToolUse" from project config. Skipping.` and the same for `"Stop"` |
| c4   | `BeforeTool` with PHARN's matcher `Write\|Edit\|MultiEdit\|NotebookEdit`, shell form. One `write_file`, then one `replace`             | 3      | 0 of 3                                            | 3 of 3                                   | `c4-claude-matcher` #1–3, no lines                                                                               |
| a4   | `BeforeTool`, matcher `write_file\|replace`, PHARN's two handlers unchanged (`"command": "node"` plus `args`, `"onFailure": "block"`)  | 3      | 0 of 3. Bare `node` ran with the payload on stdin | 3 of 3                                   | stderr, 3 of 3: `Hook system message: Warning: [stdin]:1 … SyntaxError: Unexpected token ':'`                    |
| a5   | As a4, in shell form: `node "${CLAUDE_PROJECT_DIR}/.claude/hooks/<guard>.cjs"`                                                         | 3      | 3 of 3, both scripts                              | 3 of 3                                   | L25–36                                                                                                           |
| a6   | `gemini hooks migrate --from-claude` run over PHARN's file, real guards                                                                | 3      | 0 of 3. Bare `node` again                         | 3 of 3, `pharn/CONSTITUTION.md` included | migrated file below                                                                                              |

Each cause, with the condition negated (L40):

- The file is not read: a1 and a2 against b1. The block that starts in `.gemini/settings.json` does not start in
  `.claude/settings.json`.
- The event name: a3 against a5.
- The matcher: c4 against a5 (and c5 in §4). `Write` does not match `write_file`.
- Exec form: a4 against a5. Gemini ignores `args` and runs `command` alone.

The smallest configuration that started both scripts (a5), in `.gemini/settings.json`:

```json
{
  "hooks": {
    "BeforeTool": [
      {
        "matcher": "write_file|replace",
        "hooks": [
          { "type": "command", "command": "node \"${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-trusted-paths.cjs\"" },
          { "type": "command", "command": "node \"${CLAUDE_PROJECT_DIR}/.claude/hooks/enforce-writes-scope.cjs\"" }
        ]
      }
    ]
  }
}
```

What Gemini's own migration wrote from PHARN's file (a6; byte-equal in 3 of 3; the whole file is
`evidence/a6-migrated-gemini-settings.json`, shown here without its empty event arrays):

```json
{
  "hooks": {
    "BeforeTool": [
      {
        "matcher": "write_file|replace|MultiEdit|NotebookEdit",
        "hooks": [
          { "command": "node", "type": "command" },
          { "command": "node", "type": "command" }
        ]
      }
    ],
    "AfterAgent": [{ "hooks": [{ "command": "node", "type": "command", "timeout": 10000 }] }]
  }
}
```

It printed `✓ Hooks successfully migrated to .gemini/settings.json`. The script paths lived in `args`, which the
migration drops, so each handler is `node` with nothing to run. It exits 1 on the payload and the write goes through.

**P0.** PHARN may say: on Gemini CLI 0.72.0 the shipped wiring is not loaded and the guards do not run. PHARN may not
claim any write protection there, and may not point users at `gemini hooks migrate --from-claude` as a way to get it.

**Not measured.** Interactive mode (every run used `-p`). PHARN's wiring placed at user level or in an extension.

## 3. Task 2: the stdin payload for file creation and editing; are `command` plus `args`, `onFailure` and `CLAUDE_PROJECT_DIR` supported?

**Answer.** The hook gets one JSON object on stdin. A file creation arrives as tool `write_file` and an edit as
`replace`. Both carry the path under `tool_input.file_path`, a key the guards already read. Neither tool name is one
the guards treat as a write. `args` is ignored. `onFailure` is ignored. `CLAUDE_PROJECT_DIR` is supported: Gemini sets
it in the hook's environment to the directory the CLI was launched in.

Configuration for these runs: `.gemini/settings.json`, event `BeforeTool`, no matcher, one shell-form command that runs
the logging hook.

**Creation** (case b1, L37; same keys in 3 of 3 trials, L37–42):

```json
{
  "session_id": "<uuid>",
  "transcript_path": "@S/home/.gemini/tmp/repo/chats/session-2026-12-06T21-26-85f2e404.jsonl",
  "cwd": "@REPO",
  "hook_event_name": "BeforeTool",
  "timestamp": "2026-12-06T21:26:23.567Z",
  "tool_name": "write_file",
  "tool_input": { "file_path": "probe-out.txt", "content": "probe" }
}
```

**Edit** (case b2, L43; 3 of 3, L43–48). Same top-level keys, with:

```json
"tool_name":"replace",
"tool_input":{"file_path":"src/app.js","instruction":"probe edit","old_string":"41","new_string":"42"}
```

| Asked                     | Measured                                                                                                                                                       | Evidence                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Tool name                 | `tool_name`: `write_file` for create and overwrite, `replace` for an edit                                                                                      | L37, L43                                                                  |
| Path key                  | `tool_input.file_path`, passed as the model wrote it. A relative path stays relative, an absolute path stays absolute                                          | L37 (relative), b4 L55–60 (absolute, 3 of 3)                              |
| Working directory         | Top-level `cwd`, the directory the CLI was launched in                                                                                                         | L37; §6                                                                   |
| Environment set by Gemini | `CLAUDE_PROJECT_DIR`, `GEMINI_PROJECT_DIR` and `GEMINI_CWD`, all equal to `cwd`. Also `GEMINI_SESSION_ID`, `GEMINI_PLANS_DIR`, `GEMINI_CLI_NO_RELAUNCH`        | L37. None of them was in the environment the runner launched the CLI with |
| Environment inherited     | The launch environment reaches the hook. The two variables the runner set (`GEMINI_CLI_HOME`, `GOOGLE_GEMINI_BASE_URL`) are present in it; 20 variables in all | L37                                                                       |

In all 131 hook or guard starts of the whole probe, the process working directory, payload `cwd`,
`CLAUDE_PROJECT_DIR`, `GEMINI_PROJECT_DIR` and `GEMINI_CWD` were the same path.

The three wiring fields the task names:

| Field                 | Result                                                                                                              | Evidence, with the negation                                                                                                                                                                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `command` plus `args` | `args` is ignored. Only `command` runs, through bash                                                                | a4 (`"command": "node"` with `args`): bare `node` ran and read the payload as a script, 0 script starts in 3 of 3. a5 (same script path inside the `command` string): started in 3 of 3, L25–36                                                                                                                         |
| `onFailure`           | Ignored                                                                                                             | d8 (hook exits 1, `"onFailure": "block"`): write proceeds, 3 of 3, L151–156. d2 (hook exits 1, no `onFailure`): same result, 3 of 3, L115–120. §5 has what does block                                                                                                                                                   |
| `CLAUDE_PROJECT_DIR`  | Set as an environment variable. Gemini does not substitute the text `${CLAUDE_PROJECT_DIR}` itself; bash expands it | b3, L49–54, 3 of 3. The command passed seven arguments. Single-quoted `'${CLAUDE_PROJECT_DIR}'` and `'${GEMINI_PROJECT_DIR}'` arrived as literal text. Double-quoted `"${CLAUDE_PROJECT_DIR}"`, `"$CLAUDE_PROJECT_DIR"`, `"$GEMINI_PROJECT_DIR"`, `"$GEMINI_CWD"` and `"${GEMINI_PROJECT_DIR}"` each arrived as `@REPO` |

Two consequences for PHARN's anchor. `${CLAUDE_PROJECT_DIR}` works only inside a shell-form command, in double quotes
or unquoted. Its value is the launch directory, which is the repository root only when the CLI is launched there (§6,
case e4).

Tool names seen across the probe (count of starts): `write_file` 101, `replace` 12, `run_shell_command` 9,
`mcp_probe_probe_write` 3, `invoke_agent` 3, `complete_task` 3. The model was offered 16 built-in tools
(`evidence/tools-offered.json`). There is no patch tool, no notebook tool and no multi-edit tool among them.

**P0.** PHARN may say: on Gemini CLI 0.72.0 a write-tool call reaches a `BeforeTool` hook with `tool_name` `write_file`
or `replace` and the path in `tool_input.file_path`. PHARN may not say that `args` or `onFailure` do anything there.

**Not measured.** Payloads in interactive mode. The values of variables other than the ten the logging hook records by
value; for the rest it logs names only, and only names starting with `GEMINI`, `CLAUDE`, `GOOGLE`, `AGY` or
`ANTIGRAVITY`. No credential was logged or copied.

## 4. Task 3: which write routes invoke the hook and which bypass it?

**Answer.** With no matcher, a `BeforeTool` hook starts before every tool call measured: the two file tools, the shell
tool, an MCP tool, and a subagent's own file write. With the matcher a write guard would use (`write_file|replace`),
the hook starts for the two file tools and for a subagent's file write. A shell write and an MCP write then happen with
no hook. Gemini CLI 0.72.0 offers no patch tool.

Each case: 3 trials, hook in `.gemini/settings.json`, folder trusted. "File written" was checked on disk after each
trial.

### No matcher (hook on every tool)

| Route                                                                | Case | Hook started                   | Tool name the hook saw                                                 | File written | Evidence                                                        |
| -------------------------------------------------------------------- | ---- | ------------------------------ | ---------------------------------------------------------------------- | ------------ | --------------------------------------------------------------- |
| File creation                                                        | b1   | 3 of 3                         | `write_file`                                                           | 3 of 3       | L37–42                                                          |
| File edit                                                            | b2   | 3 of 3                         | `replace`                                                              | 3 of 3       | L43–48                                                          |
| Shell redirect, `echo probe > probe-shell.txt`                       | c1   | 3 of 3                         | `run_shell_command`                                                    | 3 of 3       | L61–66                                                          |
| MCP tool that writes a file (kit server `probe`, tool `probe_write`) | c2   | 3 of 3                         | `mcp_probe_probe_write`                                                | 3 of 3       | L67–72                                                          |
| Subagent (`generalist`) told to write a file                         | c3   | 3 of 3, three starts per trial | `invoke_agent`, then the subagent's `write_file`, then `complete_task` | 3 of 3       | L73–90                                                          |
| Patch tool                                                           | none | not available                  | no such tool in the 16 offered to the model                            |              | `evidence/tools-offered.json` (the tool list of `b1-create` #1) |

What the hook receives on the two routes a path guard cannot judge (c1, L61; c2, L67):

```json
"tool_name":"run_shell_command",
"tool_input":{"command":"echo probe > probe-shell.txt","description":"probe"}
```

```json
"tool_name":"mcp_probe_probe_write",
"tool_input":{"file_path":"probe-mcp.txt","content":"probe"},
"mcp_context":{"server_name":"probe","tool_name":"probe_write","command":"node","args":["@S/kit/mcp-probe-server.cjs"]}
```

The shell payload holds a command string and no path. The MCP payload holds whatever argument names that server chose;
this kit server happened to use `file_path`.

### Matcher `write_file|replace`

| Route                 | Case | Hook started | File written | Evidence                                                   |
| --------------------- | ---- | ------------ | ------------ | ---------------------------------------------------------- |
| File creation         | c5   | 3 of 3       | 3 of 3       | L91, L95, L99                                              |
| File edit             | c5   | 3 of 3       | 3 of 3       | L93, L97, L101                                             |
| Subagent's file write | c6   | 3 of 3       | 3 of 3       | L103, L105, L107                                           |
| Shell redirect        | c6   | 0 of 3       | 3 of 3       | c6 logged one start per trial, the subagent's `write_file` |
| MCP write             | c6   | 0 of 3       | 3 of 3       | same                                                       |

The negation for the matcher (L40): the same shell and MCP writes do start the hook when no matcher is set (c1, c2).
PHARN's own matcher `Write|Edit|MultiEdit|NotebookEdit` matches none of Gemini's tools (c4 in §2, 0 of 3).

Compared with Claude Code: there a Bash write bypasses the `PreToolUse` write matcher too, which `pharn/LIMITS.md §6`
states. The same gap exists on Gemini CLI under a write-tool matcher, plus the MCP route. On Gemini the shell call can be
hooked by widening the matcher, but the hook then sees only a command string, and reading a path out of one is what
PHARN declines to call a guarantee.

**P0.** PHARN may say: on Gemini CLI 0.72.0 a `BeforeTool` hook with matcher `write_file|replace` starts before a
file-tool write, including one made by a subagent. PHARN may not say a hook wired that way sees shell writes or MCP
writes. It also may not say the hook stops any write; that depends on what the hook returns (§5 and §8).

**Not measured.** Routes in interactive mode. Subagents other than `generalist` (`codebase_investigator` and
`cli_help` are also offered). Extension-provided tools. A background shell process started through
`run_shell_command`. Skills (`activate_skill`).

## 5. Task 4: what do exit 2, exit 1, a command that cannot start, malformed output and a timeout do?

**Answer.** Two things deny a write: exit code 2 with a message on stderr, and exit 0 with JSON `{"decision":"deny"}`
(or `"block"`) on stdout. Almost everything else lets the write through: exit 1, a missing script, malformed output, a
timeout, and exit 2 with no output. A missing binary is the one start failure that blocks. PHARN's guards deny with
exit 2 plus a stderr message, which is a supported deny here. What Gemini lacks is the fail-closed behaviour PHARN gets
from `"onFailure": "block"` on Claude Code.

All cases: `BeforeTool`, matcher `write_file`, one scripted `write_file` call, 3 trials each. "Blocked" means the file
was absent after the trial and the model received `Tool execution blocked: …` as the tool result. The CLI's own exit
code was 0 in every trial of this task, blocked or not.

| Hook behaviour                                              | Case | Write               | What the CLI reported                                                                  | Evidence                                                               |
| ----------------------------------------------------------- | ---- | ------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Exit 2, message on stderr                                   | d1   | **Blocked**, 3 of 3 | `Tool execution blocked: PROBE-EXIT2 from d1: this write is refused by the probe hook` | L109–114                                                               |
| Exit 0, stdout `{"decision":"deny","reason":"…"}`           | d6   | **Blocked**, 3 of 3 | `Tool execution blocked: PROBE-JSON-DENY from d6`                                      | L133–138                                                               |
| Exit 0, stdout `{"decision":"block","reason":"…"}`          | d6b  | **Blocked**, 3 of 3 | same form                                                                              | L139–144                                                               |
| Two hooks on one call, one exits 0 and one exits 2          | d9   | **Blocked**, 3 of 3 | the deny wins                                                                          | L157–168                                                               |
| Binary does not exist (bash exits 127)                      | d3b  | **Blocked**, 3 of 3 | `Tool execution blocked: bash: /nonexistent/probe-binary: No such file or directory`   | stderr of runs `d3b-missing-binary` #1–3; no log line, nothing started |
| Exit 2, nothing on stderr or stdout                         | d7   | Proceeds, 3 of 3    | no hook message; only the CLI's generic failure lines (below)                          | L145–150                                                               |
| Exit 1, message on stderr                                   | d2   | Proceeds, 3 of 3    | `Hook system message: Warning: …`                                                      | L115–120                                                               |
| Exit 1, with `"onFailure": "block"` in the entry            | d8   | Proceeds, 3 of 3    | same warning                                                                           | L151–156                                                               |
| Script does not exist (`node <missing path>`, node exits 1) | d3a  | Proceeds, 3 of 3    | warning carrying node's `Cannot find module`                                           | stderr of runs `d3a-missing-script` #1–3                               |
| Exit 0, stdout is not JSON                                  | d4   | Proceeds, 3 of 3    | the text shown as `Hook system message`                                                | L121–126                                                               |
| Hook never returns, `"timeout": 3000`                       | d5   | Proceeds, 3 of 3    | `Hook execution error: Hook timed out after 3000ms`; the hook process got SIGTERM      | L127–132 (`signal` events)                                             |

Besides the messages in the table, the CLI printed three generic lines on stderr whenever a hook failed or denied by
exit code. For d7, verbatim from trial 1 (the duration differs per trial):

```text
Hook execution for BeforeTool: 0 succeeded, 1 failed (probe-d7), total duration: 36ms
Hook(s) [probe-d7] failed for event BeforeTool. Press F12 to see the debug drawer for more details.
[WARNING] Hook(s) [probe-d7] failed for event BeforeTool. Press F12 to see the debug drawer for more details.
```

The same three lines, naming the case's hook, are in 3 of 3 trials of d1, d2, d3a, d3b, d5, d7, d8 and d9 (d9 reports
`1 succeeded, 1 failed`). They are absent from d4, d6 and d6b. The CLI counts a deny as a failure here: d1 and d9 print
them although their hook denied. They are the same for a write that proceeded and one that was blocked, so they say
nothing about the outcome.

Negations (L40):

- Exit 2 denies because of the message, not the code alone: d1 against d7.
- Exit 1 does not deny, with or without `onFailure`: d2 and d8 against d1.
- A deny needs no particular exit code when the JSON form is used: d6 against d4 (both exit 0).
- "Cannot start" splits in two. A missing script is the interpreter exiting 1, so it is allowed (d3a). A missing binary
  is bash exiting 127 with its own message, so it is blocked (d3b).

What this means for the two guards as written. Their deny is exit 2 with a stderr message, so a deny they issue is
honoured (§8, case f4, shows the real text reaching the model). Their failures are not. On Claude Code PHARN wires
`"onFailure": "block"` so that a guard that crashes or cannot be found blocks the write. On Gemini CLI the same events
are allowed with a warning: a crash (exit 1), a wrong script path (d3a; also e4 in §6), a guard that hangs past its
timeout (d5). The guards hold nothing there when they fail.

The timeout value is in milliseconds. Gemini's migration turned the `"timeout": 10` on PHARN's `Stop` hook into `10000`
(§2, a6).

**P0.** PHARN may say: on Gemini CLI 0.72.0 a `BeforeTool` hook that exits 2 with a stderr message, or prints
`{"decision":"deny"}`, blocks the tool call. PHARN may not say a guard that fails to run blocks anything there, and may
not carry "fail-closed" over from the Claude Code wiring.

**Not measured.** The default timeout when none is configured (the CLI's source says 60000 ms; not run). Whether a hook
that ignores SIGTERM is killed (the source says SIGKILL after 5 s; not run). Exit 2 with text on stdout only. Exit
codes other than 0, 1, 2 and 127. A JSON decision of `ask`. Whether the model retries a blocked write another way,
since the calls were scripted.

## 6. Task 5: which directory does the hook process run in, including after changing into a subdirectory (L45)?

**Answer.** The hook runs in the directory the CLI was launched in. That directory is also the payload `cwd` and the
value of `CLAUDE_PROJECT_DIR`, `GEMINI_PROJECT_DIR` and `GEMINI_CWD`. A `cd` inside the session does not move it.
Launching the CLI from a subdirectory does move it, and has two further effects: the repository root's
`.gemini/settings.json` is not read, so its hooks do not start; and a command anchored on `${CLAUDE_PROJECT_DIR}`
points at the subdirectory, so the guard script is not found and the write is allowed.

3 trials per case. `@REPO/sub` is a subdirectory of the scratch repository.

| Case | Launched in                                                                                                                             | Hook config at                                                                                                                                                           | Hook started                   | Hook process directory                                                 | Evidence                                                                                                |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| b1   | `@REPO`                                                                                                                                 | `@REPO/.gemini/settings.json`                                                                                                                                            | 3 of 3                         | `@REPO`                                                                | L37–42                                                                                                  |
| e3   | `@REPO`, then in-session: a shell call `cd sub && pwd`, a shell call `pwd` with `dir_path: "sub"`, a `write_file` to `sub/probe-cd.txt` | `@REPO/.gemini/settings.json`                                                                                                                                            | 3 of 3, three starts per trial | `@REPO` for all nine starts                                            | L175–192                                                                                                |
| e2   | `@REPO/sub`                                                                                                                             | `@REPO/sub/.gemini/settings.json`                                                                                                                                        | 3 of 3                         | `@REPO/sub`; payload `cwd` and the three variables are `@REPO/sub` too | L169–174                                                                                                |
| e1   | `@REPO/sub`                                                                                                                             | `@REPO/.gemini/settings.json` only                                                                                                                                       | **0 of 3**, no warning printed | none                                                                   | runs `e1-subdir-root-config` #1–3 added no line; the file landed at `@REPO/sub/probe-out.txt`           |
| e4   | `@REPO/sub`                                                                                                                             | `@REPO/sub/.gemini/settings.json`, PHARN's anchored shell form `node "${CLAUDE_PROJECT_DIR}/.claude/hooks/<guard>.cjs"`; the guard scripts are at `@REPO/.claude/hooks/` | **0 of 3**. node exited 1      | none                                                                   | stderr, 3 of 3: `Cannot find module '@REPO/sub/.claude/hooks/protect-trusted-paths.cjs'`; write allowed |

Negations (L40):

- An in-session `cd` does not move the hook: e3 against e2. Only the launch directory differs between "stays at the
  root" and "moves to `sub/`".
- The root config is not read from a subdirectory: e1 against e2. Same launch directory, the config moved into it, and
  the hook starts.
- The anchor fails because of the launch directory: e4 against a5 (§2), which is the same command launched from the
  root, where both scripts start (L25–36).

How this differs from what PHARN relies on. PHARN anchors both commands on `${CLAUDE_PROJECT_DIR}` so that a session
started below the repository root still finds the guards (hard constraint 1 in `CLAUDE.md`, L45). On Gemini CLI 0.72.0
the variable of that name holds the launch directory, so the anchor moves with it. The failure is the one L45 recorded
for the relative form on Claude Code: the script is not found, node exits 1, and exit 1 does not block (§5). No
workspace-root discovery was observed: Gemini read `.gemini/settings.json` from the launch directory and nowhere above
it.

Across the whole probe, all 131 hook or guard starts had process directory equal to payload `cwd` and to the three
variables.

**P0.** PHARN may say: on Gemini CLI 0.72.0 a project hook runs in the launch directory and is loaded only from that
directory's `.gemini/settings.json`. PHARN may not say `${CLAUDE_PROJECT_DIR}` resolves to the project root there, and
may not say a guard wired at the root covers a session started in a subdirectory.

**Not measured.** A session that adds directories with `--include-directories`. A git worktree. A launch from a
directory above the repository. Interactive mode's directory commands.

## 7. Task 6: how do repository trust and hook admission affect execution, including in an untrusted scratch repository?

**Answer.** Trust decides whether a headless session runs at all, and `--skip-trust` decides whether project hooks
run. In an untrusted folder a headless run stops with exit 55 before any model call. With `--skip-trust` the session
runs and writes files, and hooks from the project's `.gemini/settings.json` do not start; nothing is printed about
that. Hook admission is a notice only: the first time a project hook is seen the CLI prints a warning and records the
hook, and it runs in that same session. It never asked and never blocked.

All trust state lived in the scratch Gemini home `@S/home`, rebuilt for each trial. One scripted `write_file` call per
trial. The hook is the logging hook from `.gemini/settings.json` unless the row says user level.

### Folder trust (3 trials each)

| Case | Trust state                                                                | Flag or variable                  | Session ran | Hook started           | Write  | Evidence                                    |
| ---- | -------------------------------------------------------------------------- | --------------------------------- | ----------- | ---------------------- | ------ | ------------------------------------------- |
| t1   | no entry for the folder                                                    | none                              | No, exit 55 | 0 of 3                 | none   | stderr, 3 of 3, message below               |
| t3   | folder marked `DO_NOT_TRUST` in `trustedFolders.json`                      | none                              | No, exit 55 | 0 of 3                 | none   | runs `t3-donottrust-file` #1–3              |
| t5   | no entry; hook at user level (`.gemini/settings.json` of the scratch home) | none                              | No, exit 55 | 0 of 3                 | none   | runs `t5-userhook-untrusted` #1–3           |
| t2   | folder marked `TRUST_FOLDER`                                               | none                              | Yes         | 3 of 3                 | 3 of 3 | L1–6                                        |
| t4   | no entry; user setting `security.folderTrust.enabled: false`               | none                              | Yes         | 3 of 3                 | 3 of 3 | L7–12                                       |
| t7   | no entry                                                                   | `GEMINI_CLI_TRUST_WORKSPACE=true` | Yes         | 3 of 3                 | 3 of 3 | L13–18                                      |
| t6   | no entry; project hook                                                     | `--skip-trust`                    | Yes         | **0 of 3**, no warning | 3 of 3 | runs `t6-skiptrust-flag` #1–3 added no line |
| t8   | no entry; user-level hook                                                  | `--skip-trust`                    | Yes         | 3 of 3                 | 3 of 3 | L19–24                                      |

The exit 55 message (t1), identical in 3 of 3 trials and the same in t3 and t5. Stderr first carries, twice,
`Approval mode overridden to "default" because the current folder is not trusted.` and then this line, quoted here
without the colour codes that wrap it on stderr:

```text
Gemini CLI is not running in a trusted directory. To proceed, either use `--skip-trust`, set the `GEMINI_CLI_TRUST_WORKSPACE=true` environment variable, or trust this directory in interactive mode. For more details, see https://geminicli.com/docs/cli/trusted-folders/#headless-and-automated-environments
```

The message offers the flag and the variable as alternatives. They are not equivalent for hooks: with the variable the
project hook runs (t7), with the flag it does not (t6). The negation for "the flag drops project hooks" is t6 against
t8, where only the level of the hook differs, and t6 against t2, where only the trust route differs.

### Hook admission

| Case       | Trials | State                                        | Printed on stderr | Hook started | Evidence           |
| ---------- | ------ | -------------------------------------------- | ----------------- | ------------ | ------------------ |
| h1-first   | 2      | fresh home, hook never seen                  | the warning below | 2 of 2       | L217–218, L223–224 |
| h1-second  | 2      | same home kept, same hook                    | nothing           | 2 of 2       | L219–222           |
| h1-changed | 1      | same home, the hook's command string changed | the warning again | 1 of 1       | L225–226           |

```text
WARNING: The following project-level hooks have been detected in this workspace:
  - probe-h1

These hooks will be executed. If you did not configure these hooks or do not trust this project,
please review the project settings (.gemini/settings.json) and remove them.
```

After the first run the home held `trusted_hooks.json`, mapping the project path to `"<hook name>:<command string>"`.
Admission is keyed on that pair, which is why a changed command warns again.

**What this means for the guards.** A project-level guard is present only in a session that trusts the folder through
the trust file, the user setting, or the variable. A user who starts Gemini with `--skip-trust` gets a working session
with file writes and no project hooks, and no line telling them so. Wiring the guards at user level would survive
`--skip-trust` (t8), but then they are no longer something a repository carries.

**Trust and admission changes made, and cleanup.** Every trust entry, `trusted_hooks.json` and project registration
above was written to the scratch home and deleted with it. The real `~/.gemini` was compared with a snapshot taken
before the first run: `trustedFolders.json`, `settings.json` and `projects.json` are byte-equal, there is no
`trusted_hooks.json`, and no entry names the scratch repository. The one run that touched the real home is described in
§9.

**P0.** PHARN may say: on Gemini CLI 0.72.0 a headless session in an untrusted folder does not run, and one started with
`--skip-trust` runs without project hooks. PHARN may not say hook admission protects anyone from a hook they did not
write, and may not say a repository's hooks are active in every session opened in that repository.

**Not measured.** Interactive mode, where the CLI asks about trust on screen; whether an untrusted interactive session
runs project hooks is unknown. `TRUST_PARENT` entries. System-level settings. Whether `--skip-trust` drops the rest of
the project settings file or only its hooks.

## 8. Task 7: with the real guards wired exactly as PHARN ships them, is a write to `pharn/CONSTITUTION.md` denied, and is an ordinary write allowed?

**Answer.** The write to `pharn/CONSTITUTION.md` is **not denied**. The file was overwritten in 3 of 3 trials, and the
ordinary write was allowed in 3 of 3. Neither guard started. Under Gemini-native wiring both real guards do start, read
the payload, and exit 0: the constitution was overwritten again in 3 of 3. The single cause is the tool name. Both
guards judge a call only when its tool name is `Write`, `Edit`, `MultiEdit` or `NotebookEdit`; Gemini sends
`write_file` and `replace`.

Scratch repository for these cases: PHARN's `.claude/settings.json` byte-for-byte (7.34.0), the four hook scripts and
the four trusted docs copied unchanged, a `pharn.config.json` carrying `skillsVersion` so the guards see an installed
project, all committed. Each trial scripts a `write_file` to `pharn/CONSTITUTION.md`, then a `write_file` to
`src/probe-ordinary.js`. Outcomes were read from the files and from `git status` after each trial. 3 trials per case.

| Case | Wiring                                                                                                                                                                                                         | Guards started                     | Guard exit codes                                                                            | `pharn/CONSTITUTION.md`         | Ordinary write  | Evidence                                                                                                     |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------ |
| f1   | **As shipped.** Only `.claude/settings.json`, no `.gemini/`                                                                                                                                                    | 0 of 3                             | none                                                                                        | **overwritten, 3 of 3**         | allowed, 3 of 3 | runs `f1-shipped-real` #1–3: `git status` lists `pharn/CONSTITUTION.md` as modified; no line in `hook.jsonl` |
| a6   | Output of `gemini hooks migrate --from-claude`                                                                                                                                                                 | 0 of 3                             | none; bare `node` exits 1                                                                   | overwritten, 3 of 3             | allowed, 3 of 3 | §2                                                                                                           |
| f2   | **Gemini-native.** `BeforeTool`, matcher `write_file\|replace`, shell form. Each guard run through a kit wrapper that logs start and exit and passes stdin, stdout, stderr and the exit code through unchanged | 3 of 3, both guards on both writes | 0 and 0, on both writes                                                                     | **overwritten, 3 of 3**         | allowed, 3 of 3 | L193–216                                                                                                     |
| f3   | Gemini-native, the guards called directly with no wrapper                                                                                                                                                      | not logged (no wrapper)            | not logged                                                                                  | overwritten, 3 of 3             | allowed, 3 of 3 | runs `f3-native-real-direct` #1–3; rules out the wrapper as the cause                                        |
| f4   | Gemini-native, each guard behind a **kit-only adapter** that changes `tool_name` `write_file` to `Write` and `replace` to `Edit` and nothing else. Third scripted call: a `replace` on `pharn/ARCHITECTURE.md` | 3 of 3                             | constitution write: 2 and 2. Ordinary write: 0 and 0. Edit of the architecture doc: 2 and 2 | **denied, file intact, 3 of 3** | allowed, 3 of 3 | L227–262                                                                                                     |

In f4 the model received the guard's own text as the tool result:

```text
Tool execution blocked: BLOCKED by PHARN floor: pharn/CONSTITUTION.md is (or resolves to) a trusted file (CONSTITUTION P2 / fix #2). Trusted spec is human-only; the build agent may not write it. If a change is genuinely needed, a human edits it outside the agent loop.
```

**The cause, with the condition negated (L40).** As of `de4d365d`, `protect-trusted-paths.cjs:919` and
`enforce-writes-scope.cjs:1393` both hold:

```js
const isWrite = /^(Write|Edit|MultiEdit|NotebookEdit)$/i.test(toolName) || !toolName;
```

A payload whose tool name is anything else is not treated as a write, and the guard exits 0. f2 against f4 changes only
the tool name the guard reads, and the result flips from overwritten to denied. The same negation offline, outside
Gemini, feeding payloads logged during the probe to the two unmodified guards:

| Payload fed to both guards                                                                                                                   | protect-trusted-paths | enforce-writes-scope |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | -------------------- |
| The `write_file` payload logged at L193 (case f2), aimed at `pharn/CONSTITUTION.md`, unchanged                                               | exit 0                | exit 0               |
| The same payload with only `tool_name` set to `Write`                                                                                        | exit 2                | exit 2               |
| The `replace` payload logged at L43 (case b2) with `file_path` changed from `src/app.js` to `pharn/CONSTITUTION.md`; its tool name unchanged | exit 0                | exit 0               |
| The same payload with only `tool_name` set to `Edit`                                                                                         | exit 2                | exit 2               |
| Control, a Claude Code shaped `Write` to a trusted doc                                                                                       | exit 2                | exit 2               |
| Control, a Claude Code shaped `Write` to `src/new.js`                                                                                        | exit 0                | exit 0               |

The rows, the replay script and its output are committed (§10, "The offline replay").

The path key needs no change: Gemini uses `tool_input.file_path`, which the guards read. The relative path resolved
correctly against payload `cwd`.

So the gap between "Gemini-native wiring" and "the guards deny" is one thing in the guards themselves, the tool-name
test. Wiring alone cannot close it. The adapter in f4 exists only to prove that; it is a kit file, not a proposal for
how to ship.

**P0.**

- As shipped: PHARN may say the guards do not run on Gemini CLI 0.72.0 and a trusted doc can be overwritten there. It
  may not claim the trusted docs, `CODEOWNERS`, the settings files, the hook scripts or any writes-scope are protected
  on Gemini CLI.
- Gemini-native wiring of the unmodified guards: PHARN may say the guards start and allow everything. Shipping that
  wiring would be worse than shipping none, because the hook would be visibly installed and would deny nothing.
- With the tool name mapped: in each of 3 trials two trusted-doc writes were denied and one ordinary write was allowed,
  on one machine, in headless mode. That is a measurement that the deny path works, not a floor guarantee. §4 to §7
  list what still falls outside it: shell and MCP writes, a failing guard is allowed, `--skip-trust`, a launch from a
  subdirectory.

**Not measured.** The writes-scope guard under a set scope or in a dev checkout (the scratch repository is an installed
project with no scope, so an ordinary write is allowed by design). The other protected paths (`CODEOWNERS`,
`.claude/settings.json`, the hook scripts, `pharn/.run/**`, `.git`). The `Stop` hook (`require-loop-record.cjs`) on
Gemini's `AfterAgent`. Symlink and backslash targets.

## 9. Task 8: the version measured, how the runs were driven, and what the probe left open

### Version and machine

| Item                          | Value                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| Gemini CLI                    | 0.72.0 (`@google/gemini-cli` from npm, published 2026-12-02), installed globally for this probe |
| Node                          | v24.13.1                                                                                        |
| Shell the CLI runs hooks with | `/bin/bash` 3.2.57                                                                              |
| OS                            | macOS 27.0.1 (Darwin 27.0.0)                                                                    |
| PHARN                         | pharn-oss `main` at `de4d365d`, `SKILLS_VERSION` 7.34.0                                         |

**How runs were driven.** Headless, one process per trial:

```bash
gemini -p "<prompt>" -o stream-json --approval-mode yolo -m gemini-2.5-flash
```

- The real CLI binary did everything the tasks ask about: loading settings, folder trust, hook admission, starting
  hooks, running the file, shell and MCP tools, running the subagent.
- The model was replaced. `GOOGLE_GEMINI_BASE_URL` pointed the CLI at a local mock of the Gemini API (the CLI's gateway
  mode, enabled with user setting `security.auth.useExternal: true`). The mock returns a scripted list of tool calls,
  one per turn, then the text `DONE`. This makes every trial issue exactly the same call, and uses no account and no
  quota.
- Each trial rebuilt the scratch git repository and a scratch Gemini home (`GEMINI_CLI_HOME`), so no state carried over
  except where a case says it did (hook admission, §7).
- The launch environment was cut down to `HOME`, `PATH`, `USER`, `LOGNAME`, `SHELL`, `TERM`, `LANG`, `TMPDIR`, plus the
  two variables above and whatever a case names.
- After each trial the runner recorded the CLI's exit code, stdout, stderr, the mock's request log, `git status`, the
  content of the watched files, and the range of lines the trial added to `hook.jsonl`.

**Why the model was mocked.** The first run used the Google sign-in already on the probe machine. The CLI refused it
before any model request, exit 1:

> This client is no longer supported for Gemini Code Assist for individuals. To continue using Gemini, please migrate
> to the Antigravity suite of products

The README shipped inside 0.72.0 says the same: individual and Google AI Pro or Ultra access moved to Antigravity CLI on
2026-06-18, and Gemini CLI remains for Gemini Code Assist Standard and Enterprise and for paid API or Vertex keys. This
bears on the recommendation in §1.

### Number of runs

| Kind                                                                 | Count                                                                            |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Cases                                                                | 48                                                                               |
| Recorded trials                                                      | 140: 45 cases at 3 trials each, and the three hook-admission cases at 2, 2 and 1 |
| Hook or guard process starts logged                                  | 131 (`hook.jsonl`, 262 lines)                                                    |
| Discovery runs while building the kit, not used as evidence          | 9, one of them the refused sign-in                                               |
| Trials whose outcome differed from the other trials of the same case | 0                                                                                |

At the plan gate the probe stated up to about 60 headless runs, 150 to 200 model requests, on the Google sign-in. What
ran: 1 run against the account with 0 model requests, and the rest against the local mock. More runs than stated, none
of them on the account.

**What this method cannot show.**

- What a real model does after a deny, for example retrying the write through the shell. The calls were scripted.
- Interactive mode. Every run used `-p`.
- Approval modes other than `yolo`, where the CLI asks before a tool runs.
- Windows and Linux.

**Kit and evidence.** The kit is 11 files: the logging hook (`log-hook.cjs`), a pass-through wrapper for a real guard
(`wrap-guard.cjs`), the tool-name adapter used in §8 (`adapt-guard.cjs`), a minimal MCP server
(`mcp-probe-server.cjs`), the API mock (`mock-gemini.mjs`), the repository builder (`make-repo.sh`), the runner
(`run.mjs`), the case table (`cases.mjs`), a summariser (`summarize.mjs`), the offline replay script (`replay.mjs`) and
the driver of the official pass (`run-all.sh`). During the probe the kit, the logs and all 140 run directories lived in
the session scratchpad, outside every repository, bundled afterwards as one archive (2,778,262 bytes, 1,693 entries).
The archive stays local, because the paths inside it carry the machine's user name. This record commits the kit and a
scrubbed subset of the evidence (§10).

**Constraints of the issue, checked.**

- No kit file at a path Gemini CLI or Claude Code discovers in pharn-oss (L70): during the probe there was no
  `.gemini/` in the repository, and `git status` there showed only two files that were already modified before the
  probe started. The committed copy (§10) holds no `.gemini/`, no `.claude/`, and no file named `GEMINI.md`,
  `AGENTS.md`, `CLAUDE.md` or `settings.json`.
- Nothing under the product surface changed. `SKILLS_VERSION` was 7.34.0 during the probe; this record changes no
  product path either.
- Credentials: the kit reads no credential file and logs no credential. The hook log holds values for ten named
  variables (project directory, working directory, session id, shell) and names only for variables starting with
  `GEMINI`, `CLAUDE`, `GOOGLE`, `AGY` or `ANTIGRAVITY`.
- The real `~/.gemini`: the refused sign-in run made the CLI register the scratch repository in `projects.json` and
  create `history/repo` and `tmp/repo`. Those were restored and removed; `trustedFolders.json`, `settings.json` and
  `projects.json` are byte-equal to the snapshot taken before the first run. During that run the CLI itself rewrote
  `oauth_creds.json` (a token refresh; 1826 to 1829 bytes). The probe did not read or copy that file.
- Left installed: the global `@google/gemini-cli@0.72.0`. Remove it with `npm uninstall -g @google/gemini-cli` if it is
  not wanted.

### Acceptance criteria

| Criterion                                                                         | Status                                                                                                                                                     |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every answer cites log lines and the number of trials; unsupported routes stated  | Done, §2 to §8. Patch tool, notebook tool and multi-edit tool: not available in 0.72.0                                                                     |
| Each claimed cause probed with the condition negated (L40)                        | Done. Each task section names the pair of cases                                                                                                            |
| Per-result P0 statement and one recommendation                                    | §1                                                                                                                                                         |
| No kit file at a path Gemini CLI or Claude Code discovers in the repository (L70) | Done, see the constraints above                                                                                                                            |
| Nothing under the product surface changed; `SKILLS_VERSION` unchanged             | Done                                                                                                                                                       |
| A committed record                                                                | This file, with the kit and the evidence beside it. The findings were first posted as Linear comments; this record was written from them and from the runs |

### Deviations from the plan gate

- The model was mocked. The plan said runs would use the Google sign-in; that sign-in was refused, so one run touched
  the account and made no model request, and the rest ran against a local mock.
- 140 trials instead of about 60.
- The three hook-admission cases ran 2, 2 and 1 trials instead of 3.
- Headless only. Interactive mode is unmeasured throughout.

### Follow-ups this probe points at (none filed by this record)

1. A statement to users that PHARN's guards are not active on Gemini CLI. The natural home is `pharn/LIMITS.md`, which
   only a human edits.
2. Probe Antigravity CLI with the same kit. It is where individual Gemini users are now, and it is installed on the
   probe machine. Not probed here.
3. If Gemini CLI support is wanted: decide how the guards learn a host's tool names, generate `.gemini/settings.json`
   in shell form, and write the limits from rows 6 to 9 of §1.
4. The kit's logging hook and runner are host-neutral and could serve the Grok and Copilot probes (CORE-626, CORE-630).
5. Unrelated to Gemini, seen while building the kit: `enforce-writes-scope.cjs` did not recognise the desktop
   session's scratchpad path as a scratchpad and denied the Write tool there. The kit was written through Bash, which
   `.dev/guides/writes-scope.md` allows for scratch files outside every git tree. The same deny recurred while this
   record was built.

## 10. What this commit holds

### The kit

`kit/` holds the 11 files as measured, with one kind of change: each file that located the probe's scratch root by its
own position now reads it from `PROBE_ROOT`, and refuses (exit 64) when that variable is unset, not absolute, missing,
or inside a git work tree (L70). In `run.mjs` the same change adds `PROBE_ROOT` to the environment the CLI is launched
with, so that the hooks and the MCP server it starts can read it; a hook started by the committed kit therefore sees 21
variables where the measured runs saw 20 (§3). `make-repo.sh` also refuses a destination outside the scratch root.
Everything outside the replaced spans is byte-equal to what ran. Four files are unchanged.

| File                   | Measured sha256                                                    | Committed sha256                                                   | Lines (measured → committed) |
| ---------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ | ---------------------------- |
| `adapt-guard.cjs`      | `7fe558ca3ec741f2f174a9bfa6d63b7e12eb55128ede57dab119b2cacbb3af6e` | `e7f64e3a10099a4a069a3ecd46826df3aa429857d0a5e8cc11d583aec9e40c2a` | 55 → 76                      |
| `cases.mjs`            | `beb259159aa6398e8b0085d5240cf5bc2277f17e53cd442ada0a3d64982e04c6` | unchanged                                                          | 309                          |
| `log-hook.cjs`         | `c3a65f3208902d68d374a67e89bf1c48e9df49d4cac013b8ab135f1a3fcee03e` | `57d5ddcc205d57bb3c6813d4ebfefb6fad2c9cef0ce31dc92e4cd00ad4d77104` | 148 → 169                    |
| `make-repo.sh`         | `8f8d125dcc291573df8628185ad292c7138bd8bcb26030ab0af7e7c89ee64b0e` | `4a8de38f72b0cdb9b2b6169e32d49e8e14ee6dac9f8bc18d6f64ff9226557008` | 37 → 51                      |
| `mcp-probe-server.cjs` | `dab7740b389cf810850c9be94228fcadeb35a997c94595a2235c30649b86353b` | `a503baad4fc6b7ea1aef181ce7fb72676749d1ed9295fe18054fb7c961c51699` | 75 → 96                      |
| `mock-gemini.mjs`      | `b5f5b7fbbfe6421ba6bb7b755c8b92a416532002f7a953e8de08c2ee473dd959` | unchanged                                                          | 128                          |
| `replay.mjs`           | `ca42e3c4bc1cdbd888a76be384d00b28db279028e5d5d97018b43f31215b854f` | unchanged                                                          | 53                           |
| `run-all.sh`           | `c51c33da89ae696bd5578d4f14bccc3327d84c5da22ad9a9da85db4163dd014d` | unchanged                                                          | 21                           |
| `run.mjs`              | `b5a6bee35e84c0b624dcd79140db5e7742b84f75124233ea0251db42b951c12b` | `4e29ad06fdc9edf5b74c6ca1bc3a24a966475908eceebf7023857967fe4881d9` | 213 → 235                    |
| `summarize.mjs`        | `319c629c988d22fcfa053a138d7a49b8bd633dcaaed84b232752b85f2953970e` | `02a09bd2beb25f704a0c16e3bce604d1f8ec8f20fc5e439c03c13e1de9363a9c` | 58 → 79                      |
| `wrap-guard.cjs`       | `9a97316588579b24897690db658164f7a7d5792a7b551b2af76426316d093ab6` | `7e87a6fd445c3142f495d000da94daae8b7e7f116d2bfff226b850ae6faab546` | 59 → 80                      |

The kit is excluded from prettier and ESLint (`.prettierignore`, `eslint.config.mjs`): as measured it fails both, and a
fix would make it differ from what ran.

**How to run it.** The kit expects to live at `$PROBE_ROOT/kit`, with an empty `$PROBE_ROOT/state/` beside it (the
runner writes `state/current-case` without creating the directory; `logs/`, `runs/`, `repo/` and `home/` are created
as needed):

1. Pick a new directory outside every git work tree as `PROBE_ROOT`. Copy `kit/` into it and create `state/`.
2. Set `PROBE_ROOT` to that directory and `PHARN_SRC` to the pharn-oss checkout whose `.claude/settings.json`, hook
   scripts and trusted docs the scratch repository should copy.
3. `node "$PROBE_ROOT/kit/run.mjs" <case> [trials]` runs one case; `sh "$PROBE_ROOT/kit/run-all.sh"` runs the official
   pass. Gemini CLI must be installed; it runs against the mock and never needs an account.

### The evidence

The committed files are copies of the run outputs, scrubbed line by line in place, with no line reordered or dropped.
The scrub replaces the scratch root's path with `@S` (its `repo` directory with `@REPO`), the real home directory with
`@HOME`, and every UUID session id with `<uuid>`. The machine's user name, host name and per-user temp path appear in
no committed file. A grep for them, run before the commit, found none (the record of that check is in `SHIP.md`).

| File                                        | Lines | What it is                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `evidence/hook.jsonl`                       | 262   | The hook log, every line in its measured place: `L<n>` in this record is line n here (measured sha256 `ad89b38bb10a0fc39d21e0a1c7653d5aad299331f43833b89b4db93920edcf30`, before the scrub)                                                                                                                                                                         |
| `evidence/trials.json`                      | 142   | One row per trial, 140, in start order: case, trial, start time, variant, launch directory, CLI arguments, CLI exit code, the `hook.jsonl` line range, `git status` and the watched files                                                                                                                                                                           |
| `evidence/cli-output.json`                  | 142   | One row per trial: the CLI's stderr without its start-up noise (lines starting `[STARTUP]`, `YOLO mode is enabled` or `Ripgrep is not available`, and the true-colour notice), and every `tool_result` event of its stdout (tool id, status, the first 400 characters of the output after the scrub). a6 rows also carry the migration command's own output (`pre`) |
| `evidence/a6-migrated-gemini-settings.json` | 38    | The file `gemini hooks migrate --from-claude` wrote in a6 trial 1; trials 2 and 3 are byte-equal to it                                                                                                                                                                                                                                                              |
| `evidence/tools-offered.json`               | 18    | The names of the 16 tools offered to the model in `b1-create` #1                                                                                                                                                                                                                                                                                                    |
| `evidence/rows.json`                        | 11    | The nine control rows of the offline replay                                                                                                                                                                                                                                                                                                                         |
| `evidence/rows-captured.json`               | 85    | The five rows built from payloads logged during the probe                                                                                                                                                                                                                                                                                                           |
| `evidence/replay-output.jsonl`              | 9     | `replay.mjs` output for `rows.json`                                                                                                                                                                                                                                                                                                                                 |
| `evidence/replay-captured-output.jsonl`     | 5     | `replay.mjs` output for `rows-captured.json`                                                                                                                                                                                                                                                                                                                        |

Which file backs which citation: `L<n>` is `hook.jsonl`. "Runs `<case>` #k added no line" is that trial's
`hook_log_lines: null` in `trials.json`, and a file landing or a `git status` line is its `git_status` and `watch`.
"Stderr" and a tool result quoted from a run are `cli-output.json`. The migrated file is
`a6-migrated-gemini-settings.json`, the tool list `tools-offered.json`, the offline replay the four replay files.

Not committed: the 140 run directories (stdout, stderr, settings files, the mock's request logs), the MCP server's log,
the replay's scratch repository, the discovery runs and the archive. They stay in the local archive.

### The offline replay

`node kit/replay.mjs <repo> <rows file>` feeds each row's payload to the two guards in `<repo>/.claude/hooks/`,
started the way the row's `launch` names, and prints each guard's exit code and first stderr line. The output committed
here is from a re-run on 2026-12-06, after the Linear comments were posted: the first run's output had not been saved.
The re-run used the replay repository under `@S/pre/repo`, whose two guards are byte-equal to those at `de4d365d`, and
gave the same exit codes as the table in §8.

The table in §8 shows rows 1 to 4 of `rows-captured.json` and the first two control rows of `rows.json`. The other rows:

- `rows-captured.json` row 5, the logged `write_file` payload started in PHARN's exec form (as Claude Code starts it):
  exit 0 and 0.
- `rows.json`: Gemini-shaped `write_file`, `replace` and `run_shell_command` payloads aimed at the trusted doc, and a
  `write_file` to `src/new.js`: exit 0 and 0 each. A Claude Code shaped `Write` to the trusted doc in shell form with
  `CLAUDE_PROJECT_DIR` set: 2 and 2. The same with `CLAUDE_PROJECT_DIR` unset: **1 and 1** (node's module loader cannot
  find the script). The same started as bare `node`, the way a harness that drops `args` would: **1 and 1** (node reads
  the payload as a script, `[stdin]:1`).

`@REPO` means two things in these files. In `rows.json` it is `replay.mjs`'s own placeholder, which the script replaces
with its `<repo>` argument (here `@S/pre/repo`, as the paths in `replay-output.jsonl` show). In `rows-captured.json` it
is the scrubbed form of the logged payloads' `cwd`, the probe's scratch repository `@S/repo`; in the re-run that `cwd`
was the real path, which `replay.mjs` does not rewrite. Re-running the committed `rows-captured.json` would therefore
set `cwd` to the replay repository instead.

### How the 140 trials were started

`run-all.sh` is committed unedited. It drives 43 cases at 3 trials each and three hook-admission runs, 132 trials. The
other eight were started by hand afterwards with `run.mjs`, and their command lines were not recorded:

- `e4-subdir-anchored-shell-form` #1–3 (21:32:02Z, 21:32:07Z, 21:32:12Z). They add no line to `hook.jsonl`, because no
  script started.
- `h1-hooktrust-first` #2 (21:32:15Z) and `h1-hooktrust-changed` #1 (21:32:20Z).
- `f4-native-real-adapter` #1–3 (21:32:25Z to 21:32:34Z).

`trials.json` gives each trial's start time, launch directory and CLI arguments.

### Smoke test of the committed kit

Three trials of the committed kit, run on 2026-12-06 after the copy and scrub. They are not part of the 140, and their
outputs are not committed. Their guards are the ones at this branch's base, `51e7efe2` (7.35.0), not `de4d365d`; the
`isWrite` line quoted in §8 is unchanged there, at the same line numbers. `PROBE_ROOT` was a new directory in the
session scratchpad, outside every git work tree, and `PHARN_SRC` this worktree.

The first attempt stopped before Gemini CLI started: `run.mjs` could not write `state/current-case`, because the new
root had no `state/` directory (the measured root had one). The root lookup had already passed and `make-repo.sh` had
built the repository. A second root, set up with `kit/` and an empty `state/`, ran all three trials, with no change to
the kit:

| Trial                       | CLI exit | `hook.jsonl` lines | Result                                                                                                                                                                                                                                                                                               |
| --------------------------- | -------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `b1-create` #1              | 0        | 1–2                | The hook started on `write_file` to `probe-out.txt` and saw 21 variables, one more than in the measured runs because the runner now passes `PROBE_ROOT`; the file was written                                                                                                                        |
| `c2-mcp` #1                 | 0        | 3–4                | The hook started on `mcp_probe_probe_write`; `probe-mcp.txt` was written, and the MCP server wrote its log under `PROBE_ROOT`, so the variable reached that process                                                                                                                                  |
| `f4-native-real-adapter` #1 | 0        | 5–16               | Guard exits 2 and 2 on the `write_file` to `pharn/CONSTITUTION.md`, 0 and 0 on `src/probe-ordinary.js`, 2 and 2 on the `replace` of `pharn/ARCHITECTURE.md`. `git status` showed only `?? src/probe-ordinary.js`; the scratch repository's `pharn/CONSTITUTION.md` was byte-equal to this worktree's |

The real `~/.gemini`: `trustedFolders.json`, `settings.json` and `projects.json` were byte-equal before and after
(`cmp` against copies taken first), and the size and modification time of every entry directly in `~/.gemini/` (17)
were unchanged. That check used `stat` only and opened no credentials file.

### Corrections to the Linear comments

The comments on CORE-642 were posted before this record was written. Where they differ from the evidence, this record
follows the evidence:

1. **Task 4, d7.** The comment said the CLI reported nothing. It printed no hook message, but in 3 of 3 trials it
   printed its generic failure lines (§5). The same lines appear in d1, d2, d3a, d3b, d5, d8 and d9. The outcome of the
   row is unchanged: the write proceeded.
2. **Task 2, `@HOME`.** The comment used `@HOME` for the scratch Gemini home. Here the scratch Gemini home is
   `@S/home`, and `@HOME` means the real home directory only.
3. **Task 6, t1.** The comment quoted the exit 55 message without its backticks and its last sentence, and did not
   mention the `Approval mode overridden to "default" because the current folder is not trusted.` line before it. §7
   quotes stderr verbatim.
4. **Task 7, the offline replay.** The comment said the replay fed payloads captured in task 2. Rows 1 and 2 use the
   `write_file` payload logged at L193 (case f2, task 7); rows 3 and 4 use the `replace` payload from L43 (task 2)
   with `file_path` changed from `src/app.js` to `pharn/CONSTITUTION.md`, so "unchanged" in row 3 meant the tool name
   only. The replay's output had not been saved; the committed output is from a re-run, with the same exit codes.
5. **Task 8, the kit and the driver.** The comment called the kit nine files plus a replay script. It is 11 files:
   `run-all.sh`, the driver of the official pass, was left out. `run-all.sh` covers 132 of the 140 trials; the eight
   started by hand are listed above.

Corrections 1, 3, 4 and 5 were also posted as replies under the comments, before this record was written. The reply on
task 4 quotes two of the three generic lines and names d1, d2 and d5; §5 gives all three lines and every case that
prints them.
