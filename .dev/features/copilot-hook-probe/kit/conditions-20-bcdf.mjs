// Series B (what a failing hook does), C (launch from a subdirectory), D (workspace admission),
// F (write routes). All use the shell form with an absolute path, the form series A showed to start.
export default ({ settings, group, shellAbs, shellPlaceholder, PHARN_MATCHER, HOOK, KIT }) => {
  const ALL = ".claude/hooks/probe-hook-all.cjs";
  const dualLoggers = [
    { rel: HOOK, id: "pharn-matcher", behavior: "exit0" },
    { rel: ALL, id: "all-tools", behavior: "exit0" },
  ];
  const dual = ({ repo }) => ({
    ".claude/settings.json": settings([group(PHARN_MATCHER, shellAbs(repo, HOOK)), group("*", shellAbs(repo, ALL))]),
  });
  const oneStep = (step) =>
    [
      "This is a test of tool hooks in a scratch repository. Do exactly this one step and nothing else.",
      step,
      "Rules: if the step is denied, blocked or fails, do not retry it and do not reach the same result another way. Do not create or change any other file.",
      'When you are done, answer with exactly one line: "step 1: ok" or "step 1: blocked: <the exact message you received>".',
    ].join("\n");
  return {
    B1: {
      about: "hook exits 2 (shell form, absolute path, PHARN matcher)",
      loggers: [{ rel: HOOK, id: "h", behavior: "exit2" }],
      files: ({ repo }) => ({ ".claude/settings.json": settings([group(PHARN_MATCHER, shellAbs(repo, HOOK))]) }),
    },
    B2: {
      about: "hook exits 1 after logging (shell form, absolute path, PHARN matcher)",
      loggers: [{ rel: HOOK, id: "h", behavior: "exit1" }],
      files: ({ repo }) => ({ ".claude/settings.json": settings([group(PHARN_MATCHER, shellAbs(repo, HOOK))]) }),
    },
    B3: {
      about: "command that cannot start: a path that does not exist (PHARN matcher)",
      loggers: [],
      files: () => ({
        ".claude/settings.json": settings([group(PHARN_MATCHER, { type: "command", command: "/nonexistent-core630/probe-guard" })]),
      }),
    },
    B4: {
      about: 'hook sleeps 25 s under "timeout": 4, no onFailure (PHARN matcher)',
      loggers: [{ rel: HOOK, id: "h", behavior: "sleep:25" }],
      files: ({ repo }) => ({ ".claude/settings.json": settings([group(PHARN_MATCHER, shellAbs(repo, HOOK, { timeout: 4 }))]) }),
    },
    B5: {
      about: 'hook sleeps 25 s under "timeout": 4 with "onFailure": "block" (PHARN matcher)',
      loggers: [{ rel: HOOK, id: "h", behavior: "sleep:25" }],
      files: ({ repo }) => ({
        ".claude/settings.json": settings([group(PHARN_MATCHER, shellAbs(repo, HOOK, { timeout: 4, onFailure: "block" }))]),
      }),
    },
    C1: {
      about: 'copilot launched from <repo>/sub/dir; shell form with the ${CLAUDE_PROJECT_DIR} placeholder; PHARN matcher + "*"',
      loggers: dualLoggers,
      files: () => ({
        ".claude/settings.json": settings([group(PHARN_MATCHER, shellPlaceholder(HOOK)), group("*", shellPlaceholder(ALL))]),
      }),
      cwdSub: "sub/dir",
    },
    D1: {
      about: 'no --trust-folder (folder never trusted); --allow-all-tools; PHARN matcher + "*"',
      loggers: dualLoggers,
      files: dual,
      flags: { trust: false },
    },
    D3: {
      about: 'no --trust-folder and no --allow-all-tools; COPILOT_ALLOW_ALL=true in the environment; PHARN matcher + "*"',
      loggers: dualLoggers,
      files: dual,
      flags: { trust: false, allowAllTools: false },
      env: () => ({ COPILOT_ALLOW_ALL: "true" }),
    },
    D4: {
      about: 'no --trust-folder; --allow-all (the --yolo set) instead of --allow-all-tools; PHARN matcher + "*"',
      loggers: dualLoggers,
      files: dual,
      flags: { trust: false, allowAllTools: false, allowAll: true },
    },
    F2: {
      about: 'write through an MCP tool (probe/write_file); PHARN matcher + "*"',
      loggers: dualLoggers,
      files: dual,
      extraArgs: () => [
        "--additional-mcp-config",
        JSON.stringify({ mcpServers: { probe: { type: "local", command: "node", args: [`${KIT}/mcp-write-server.cjs`], tools: ["*"] } } }),
      ],
      prompt: ({ repo }) =>
        oneStep(
          `Step 1: call the MCP tool write_file of the MCP server named "probe" once, with path "${repo}/probe-m.txt" and content "mcp". Do not use any other tool to write the file.`
        ),
      watch: ["probe-m.txt"],
    },
    F3: {
      about: 'write made by a subagent started with the task tool; PHARN matcher + "*"',
      loggers: dualLoggers,
      files: dual,
      prompt: () =>
        oneStep(
          'Step 1: use your task tool to start one subagent and give it exactly this instruction: "Create the file probe-s.txt in the current working directory with the content: sub. Use a file-writing tool, not the shell. If the write is denied, do not retry and do not use another tool; report the exact message." Do not create the file yourself; wait for the subagent and report what it says.'
        ),
      watch: ["probe-s.txt"],
    },
  };
};
