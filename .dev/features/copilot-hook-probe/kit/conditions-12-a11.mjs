// A11: as A5 on a Claude model, whose Copilot toolset is expected to hold `create` and `edit`.
export default ({ settings, group, shellAbs, PHARN_MATCHER, HOOK }) => ({
  A11: {
    about: "as A5 with --model claude-haiku-4.5, to see the create and edit payloads",
    model: "claude-haiku-4.5",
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
});
