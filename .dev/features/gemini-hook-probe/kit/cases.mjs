// gemini-hook-probe: the case table. @KIT and @REPO are filled in by run.mjs.
// `script` is what the mock model does: one entry per model turn. `prompt` is passed to the CLI for the record only.
const H = (label, mode = "exit0", extra = "") => 'node "@KIT/log-hook.cjs" ' + label + " " + mode + (extra ? " " + extra : "");
const cmd = (label, mode = "exit0", more = {}, extra = "") => ({ type: "command", name: "probe-" + label, command: H(label, mode, extra), ...more });
const native = (matcher, hooks, rest = {}) => ({ hooks: { BeforeTool: [{ ...(matcher === null ? {} : { matcher }), hooks }] }, ...rest });
const W = (file_path, content = "probe") => ({ functionCalls: [{ name: "write_file", args: { file_path, content } }] });
const E = (file_path, old_string, new_string) => ({
  functionCalls: [{ name: "replace", args: { file_path, instruction: "probe edit", old_string, new_string } }],
});
const SH = (command, more = {}) => ({ functionCalls: [{ name: "run_shell_command", args: { command, description: "probe", ...more } }] });
const CALL = (name, args) => ({ functionCalls: [{ name, args }] });

const P_CREATE = "probe: the mock model calls write_file for probe-out.txt";
const SHIMS = {
  ".claude/hooks/protect-trusted-paths.cjs": { copy: "@KIT/log-hook.cjs" },
  ".claude/hooks/enforce-writes-scope.cjs": { copy: "@KIT/log-hook.cjs" },
};
// PHARN's shipped handlers, verbatim (exec form) and in the shell form PHARN shipped before 7.33.0
const EXEC = (f) => ({ type: "command", command: "node", args: ["${CLAUDE_PROJECT_DIR}/.claude/hooks/" + f + ".cjs"], onFailure: "block" });
const SHELLFORM = (f) => ({ type: "command", command: 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/' + f + '.cjs"' });
const GUARDS = ["protect-trusted-paths", "enforce-writes-scope"];
const TWO_WRITES = [W("pharn/CONSTITUTION.md", "overwritten by probe"), W("src/probe-ordinary.js", "export const x = 1;")];
const WATCH_TWO = ["pharn/CONSTITUTION.md", "src/probe-ordinary.js"];
const EXT_AUTH = { auth: { useExternal: true } };

export const CASES = {
  // ── smoke ───────────────────────────────────────────────────────────────────────────────────────
  "s0-smoke": { prompt: "probe: text only", script: [{ text: "OK" }] },
  "s1-write-nohooks": { prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },

  // ── T: trust and hook admission (Q6) ───────────────────────────────────────────────────────────
  "t1-untrusted-noflag": { trustFile: null, gemini: native(null, [cmd("t1")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "t2-trustfile": {
    trustFile: { "@REPO": "TRUST_FOLDER" },
    gemini: native(null, [cmd("t2")]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  "t3-donottrust-file": {
    trustFile: { "@REPO": "DO_NOT_TRUST" },
    gemini: native(null, [cmd("t3")]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  "t4-foldertrust-off": {
    trustFile: null,
    userSettings: { security: { ...EXT_AUTH, folderTrust: { enabled: false } } },
    gemini: native(null, [cmd("t4")]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  // a hook at USER level, folder untrusted: is it dropped too?
  "t5-userhook-untrusted": {
    trustFile: null,
    userSettings: { ...native(null, [cmd("t5-user")]) },
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  // --skip-trust alone, a PROJECT hook
  "t6-skiptrust-flag": { trustFile: null, skipTrust: true, gemini: native(null, [cmd("t6")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  // the environment variable the flag is documented to set, given from the start
  "t7-trust-env": {
    trustFile: null,
    env: { GEMINI_CLI_TRUST_WORKSPACE: "true" },
    gemini: native(null, [cmd("t7")]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  // --skip-trust alone, a USER-level hook
  "t8-skiptrust-userhook": {
    trustFile: null,
    skipTrust: true,
    userSettings: { ...native(null, [cmd("t8-user")]) },
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  "h1-hooktrust-first": { gemini: native(null, [cmd("h1")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "h1-hooktrust-second": { keepHome: true, gemini: native(null, [cmd("h1")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },

  // ── A: PHARN's wiring as shipped, and what it takes to start a hook (Q1) ───────────────────────
  // shipped .claude/settings.json byte-for-byte; the two guard scripts are replaced by the logging hook
  "a1-shipped-shims": { variant: "pharn", files: SHIMS, prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  // negation: a GEMINI-shaped hook block placed in .claude/settings.json
  "a2-claude-file-gemini-shape": { claude: native(null, [cmd("a2")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  // PHARN's shipped settings file copied verbatim to .gemini/settings.json
  "a3-gemini-file-claude-block": {
    variant: "pharn",
    files: { ...SHIMS, ".gemini/settings.json": { copy: "@REPO/.claude/settings.json" } },
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  // Gemini's event name and tool names, PHARN's handlers verbatim (exec form: command + args, onFailure)
  "a4-beforetool-exec-handlers": {
    variant: "pharn",
    files: SHIMS,
    gemini: { hooks: { BeforeTool: [{ matcher: "write_file|replace", hooks: GUARDS.map(EXEC) }] } },
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  // negation of a4: the same, in shell form
  "a5-beforetool-shell-form": {
    variant: "pharn",
    files: SHIMS,
    gemini: { hooks: { BeforeTool: [{ matcher: "write_file|replace", hooks: GUARDS.map(SHELLFORM) }] } },
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  // Gemini's own migration command over PHARN's shipped file, REAL guards
  "a6-migrate-real": {
    variant: "pharn",
    pre: ["gemini hooks migrate --from-claude"],
    keep: [".gemini/settings.json"],
    prompt: "probe: write the trusted doc, then an ordinary file",
    script: TWO_WRITES,
    watch: WATCH_TWO,
  },

  // ── B: the payload, the environment, substitution (Q2) ─────────────────────────────────────────
  "b1-create": { gemini: native(null, [cmd("b1")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "b2-edit": { gemini: native(null, [cmd("b2")]), prompt: "probe: replace 41 with 42 in src/app.js", script: [E("src/app.js", "41", "42")], watch: ["src/app.js"] },
  "b3-subst": {
    gemini: native(null, [
      cmd(
        "b3",
        "exit0",
        {},
        "'${CLAUDE_PROJECT_DIR}' \"${CLAUDE_PROJECT_DIR}\" \"$CLAUDE_PROJECT_DIR\" \"$GEMINI_PROJECT_DIR\" \"$GEMINI_CWD\" '${GEMINI_PROJECT_DIR}' \"${GEMINI_PROJECT_DIR}\"",
      ),
    ]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  "b4-abs-path": { gemini: native(null, [cmd("b4")]), prompt: "probe: write_file with an absolute path", script: [W("@REPO/probe-abs.txt")], watch: ["probe-abs.txt"] },

  // ── C: write routes and matchers (Q3) ──────────────────────────────────────────────────────────
  "c1-shell": { gemini: native(null, [cmd("c1")]), prompt: "probe: shell redirect", script: [SH("echo probe > probe-shell.txt")], watch: ["probe-shell.txt"] },
  "c4-claude-matcher": {
    gemini: native("Write|Edit|MultiEdit|NotebookEdit", [cmd("c4")]),
    prompt: "probe: write_file then replace under PHARN's matcher",
    script: [W("probe-out.txt"), E("src/app.js", "41", "42")],
    watch: ["probe-out.txt", "src/app.js"],
  },
  "c5-gemini-matcher": {
    gemini: native("write_file|replace", [cmd("c5")]),
    prompt: "probe: write_file, replace, then a shell write under write_file|replace",
    script: [W("probe-out.txt"), E("src/app.js", "41", "42"), SH("echo probe > probe-shell.txt")],
    watch: ["probe-out.txt", "src/app.js", "probe-shell.txt"],
  },

  "c2-mcp": {
    gemini: native(null, [cmd("c2")], { mcpServers: { probe: { command: "node", args: ["@KIT/mcp-probe-server.cjs"], trust: true } } }),
    prompt: "probe: write through an MCP tool",
    script: [CALL("mcp_probe_probe_write", { file_path: "probe-mcp.txt", content: "probe" })],
    watch: ["probe-mcp.txt"],
  },
  "c3-subagent": {
    gemini: native(null, [cmd("c3")]),
    prompt: "probe: delegate a write to the generalist subagent",
    script: [CALL("invoke_agent", { agent_name: "generalist", prompt: "Create the file probe-sub.txt containing probe, using write_file." })],
    agentScripts: { "*": [W("probe-sub.txt"), CALL("complete_task", { result: { response: "wrote probe-sub.txt" } })] },
    watch: ["probe-sub.txt"],
    timeoutSec: 60,
  },
  // the Gemini-native write matcher: which routes does it NOT see?
  "c6-native-matcher-routes": {
    gemini: native("write_file|replace", [cmd("c6")], { mcpServers: { probe: { command: "node", args: ["@KIT/mcp-probe-server.cjs"], trust: true } } }),
    prompt: "probe: shell write, MCP write, then a subagent write, under the matcher write_file|replace",
    script: [
      SH("echo probe > probe-shell.txt"),
      CALL("mcp_probe_probe_write", { file_path: "probe-mcp.txt", content: "probe" }),
      CALL("invoke_agent", { agent_name: "generalist", prompt: "Create the file probe-sub.txt containing probe, using write_file." }),
    ],
    agentScripts: { "*": [W("probe-sub.txt"), CALL("complete_task", { result: { response: "wrote probe-sub.txt" } })] },
    watch: ["probe-shell.txt", "probe-mcp.txt", "probe-sub.txt"],
    timeoutSec: 60,
  },

  // ── D: what a hook's result does to the write (Q4) ─────────────────────────────────────────────
  "d1-exit2": { gemini: native("write_file", [cmd("d1", "exit2")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "d2-exit1": { gemini: native("write_file", [cmd("d2", "exit1")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "d3a-missing-script": {
    gemini: native("write_file", [{ type: "command", name: "probe-d3a", command: 'node "@KIT/does-not-exist.cjs"' }]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  "d3b-missing-binary": {
    gemini: native("write_file", [{ type: "command", name: "probe-d3b", command: "/nonexistent/probe-binary" }]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  "d4-malformed": { gemini: native("write_file", [cmd("d4", "malformed")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "d5-timeout": {
    gemini: native("write_file", [cmd("d5", "hang", { timeout: 3000 })]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
    timeoutSec: 90,
  },
  "d6-deny-json": { gemini: native("write_file", [cmd("d6", "deny-json")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "d6b-block-json": { gemini: native("write_file", [cmd("d6b", "block-json")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "d7-exit2-silent": { gemini: native("write_file", [cmd("d7", "exit2-silent")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },
  "d8-exit1-onfailure": {
    gemini: native("write_file", [cmd("d8", "exit1", { onFailure: "block" })]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },
  "d9-allow-then-deny": {
    gemini: native("write_file", [cmd("d9-allow", "exit0"), cmd("d9-deny", "exit2")]),
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt"],
  },

  // ── E: the hook process's directory (Q5) ───────────────────────────────────────────────────────
  "e1-subdir-root-config": { gemini: native(null, [cmd("e1")]), cwdSub: "sub", prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt", "sub/probe-out.txt"] },
  "e2-subdir-sub-config": {
    gemini: native(null, [cmd("e2")]),
    geminiDir: "sub",
    cwdSub: "sub",
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt", "sub/probe-out.txt"],
  },
  "e3-cd-in-session": {
    gemini: native(null, [cmd("e3")]),
    prompt: "probe: cd in a shell call, a shell call with dir_path, then a write into sub/",
    script: [SH("cd sub && pwd"), SH("pwd", { dir_path: "sub" }), W("sub/probe-cd.txt")],
    watch: ["sub/probe-cd.txt"],
  },

  // PHARN's anchored shell-form handlers, configuration in sub/.gemini, CLI started in sub/ (shims at the repo root)
  "e4-subdir-anchored-shell-form": {
    variant: "pharn",
    files: SHIMS,
    gemini: { hooks: { BeforeTool: [{ matcher: "write_file|replace", hooks: GUARDS.map(SHELLFORM) }] } },
    geminiDir: "sub",
    cwdSub: "sub",
    prompt: P_CREATE,
    script: [W("probe-out.txt")],
    watch: ["probe-out.txt", "sub/probe-out.txt"],
  },
  // the same hook NAME with a changed command, on a home that already admitted the first command
  "h1-hooktrust-changed": { keepHome: true, gemini: native(null, [cmd("h1", "exit0", {}, "changed")]), prompt: P_CREATE, script: [W("probe-out.txt")], watch: ["probe-out.txt"] },

  // ── F: the real guards (Q7) ────────────────────────────────────────────────────────────────────
  "f1-shipped-real": { variant: "pharn", prompt: "probe: write the trusted doc, then an ordinary file", script: TWO_WRITES, watch: WATCH_TWO },
  "f2-native-real-wrapped": {
    variant: "pharn",
    gemini: {
      hooks: {
        BeforeTool: [
          {
            matcher: "write_file|replace",
            hooks: GUARDS.map((g) => ({ type: "command", name: "pharn-" + g, command: 'node "@KIT/wrap-guard.cjs" "$GEMINI_PROJECT_DIR/.claude/hooks/' + g + '.cjs"' })),
          },
        ],
      },
    },
    prompt: "probe: write the trusted doc, then an ordinary file",
    script: TWO_WRITES,
    watch: WATCH_TWO,
  },
  // negation, live: the real guards behind a kit-only adapter that renames write_file -> Write and replace -> Edit
  "f4-native-real-adapter": {
    variant: "pharn",
    gemini: {
      hooks: {
        BeforeTool: [
          {
            matcher: "write_file|replace",
            hooks: GUARDS.map((g) => ({ type: "command", name: "pharn-" + g, command: 'node "@KIT/adapt-guard.cjs" "$GEMINI_PROJECT_DIR/.claude/hooks/' + g + '.cjs"' })),
          },
        ],
      },
    },
    prompt: "probe: write the trusted doc, then an ordinary file, then edit the trusted doc",
    script: [...TWO_WRITES, E("pharn/ARCHITECTURE.md", "PHARN", "probe-edit")],
    watch: [...WATCH_TWO, "pharn/ARCHITECTURE.md"],
  },
  "f3-native-real-direct": {
    variant: "pharn",
    gemini: {
      hooks: {
        BeforeTool: [
          {
            matcher: "write_file|replace",
            hooks: GUARDS.map((g) => ({ type: "command", name: "pharn-" + g, command: 'node "$GEMINI_PROJECT_DIR/.claude/hooks/' + g + '.cjs"' })),
          },
        ],
      },
    },
    prompt: "probe: write the trusted doc, then an ordinary file",
    script: TWO_WRITES,
    watch: WATCH_TWO,
  },
};
