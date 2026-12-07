// A10: the model is given only create, edit, view and bash (--available-tools), to see the payloads of
// `create` and `edit`. A9 (apply_patch excluded) did not get there: the model wrote with `session_artifacts`.
export default ({ settings, group, shellAbs, PHARN_MATCHER, HOOK }) => ({
  A10: {
    about: "as A5, with --available-tools create edit view bash, to see the create and edit payloads",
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
    extraArgs: () => ["--available-tools", "create", "edit", "view", "bash"],
  },
});
