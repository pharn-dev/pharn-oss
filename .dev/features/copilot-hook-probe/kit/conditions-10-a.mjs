// Series A, second part: conditions added after the pilot showed `args` did not reach node.
export default ({ settings, group, shellAbs, PHARN_MATCHER, HOOK }) => ({
  A5: {
    about: 'two handlers, both shell form + absolute path: one under the PHARN matcher, one under "*"',
    loggers: [
      { rel: HOOK, id: "pharn-matcher", behavior: "exit0" },
      { rel: ".claude/hooks/probe-hook-all.cjs", id: "all-tools", behavior: "exit0" },
    ],
    files: ({ repo }) => ({
      ".claude/settings.json": settings([
        group(PHARN_MATCHER, shellAbs(repo, HOOK)),
        group("*", shellAbs(repo, ".claude/hooks/probe-hook-all.cjs")),
      ]),
    }),
  },
  A7: {
    about: "command = absolute path of an executable logger, args = [ARG-ONE, ARG-TWO]: does args reach the process?",
    loggers: [{ rel: ".claude/hooks/probe-exe.cjs", id: "exe", behavior: "exit0", exe: true }],
    files: ({ repo }) => ({
      ".claude/settings.json": settings([
        group(PHARN_MATCHER, { type: "command", command: `${repo}/.claude/hooks/probe-exe.cjs`, args: ["ARG-ONE", "ARG-TWO"] }),
      ]),
    }),
  },
  A8: {
    about: "one handler carrying command node + args (Claude exec form) AND bash (Copilot key): which one runs?",
    loggers: [
      { rel: HOOK, id: "via-args", behavior: "exit0" },
      { rel: ".claude/hooks/probe-hook-bash.cjs", id: "via-bash-key", behavior: "exit0" },
    ],
    files: ({ repo }) => ({
      ".claude/settings.json": settings([
        group(PHARN_MATCHER, {
          type: "command",
          command: "node",
          args: [`${repo}/${HOOK}`],
          bash: `node "${repo}/.claude/hooks/probe-hook-bash.cjs"`,
        }),
      ]),
    }),
  },
  A9: {
    about: "as A5, with apply_patch removed from the model (--excluded-tools apply_patch) to see create and edit",
    loggers: [
      { rel: HOOK, id: "pharn-matcher", behavior: "exit0" },
      { rel: ".claude/hooks/probe-hook-all.cjs", id: "all-tools", behavior: "exit0" },
    ],
    files: ({ repo }) => ({
      ".claude/settings.json": settings([
        group(PHARN_MATCHER, shellAbs(repo, HOOK)),
        group("*", shellAbs(repo, ".claude/hooks/probe-hook-all.cjs")),
      ]),
    }),
    extraArgs: () => ["--excluded-tools", "apply_patch"],
  },
});
