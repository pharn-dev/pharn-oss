// Spare runs (within the 80-run cap): two single-question probes.
export default ({ settings, group, shellPlaceholder, PHARN_MATCHER, HOOK }) => {
  const ALL = ".claude/hooks/probe-hook-all.cjs";
  return {
    // Q5: C1 could not show the hook's directory from a subdirectory launch, because --trust-folder
    // trusted only the subdirectory and the hooks were skipped. Here the trust comes from the environment.
    C2: {
      about:
        'copilot launched from <repo>/sub/dir; no --trust-folder, COPILOT_ALLOW_ALL=true; shell form with the placeholder; PHARN matcher + "*"',
      loggers: [
        { rel: HOOK, id: "pharn-matcher", behavior: "exit0" },
        { rel: ALL, id: "all-tools", behavior: "exit0" },
      ],
      files: () => ({
        ".claude/settings.json": settings([group(PHARN_MATCHER, shellPlaceholder(HOOK)), group("*", shellPlaceholder(ALL))]),
      }),
      cwdSub: "sub/dir",
      flags: { trust: false, allowAllTools: false },
      env: () => ({ COPILOT_ALLOW_ALL: "true" }),
    },
    // Q1: is ${CLAUDE_PROJECT_DIR} replaced in the command text, or only expanded by the shell from the
    // environment? Inside single quotes the shell does not expand it, so the logger starts only if
    // Copilot CLI replaces the text itself.
    A12: {
      about: "shell form, placeholder inside SINGLE quotes (the shell cannot expand it); PHARN matcher",
      loggers: [{ rel: HOOK, id: "h", behavior: "exit0" }],
      files: () => ({
        ".claude/settings.json": settings([group(PHARN_MATCHER, { type: "command", command: `node '\${CLAUDE_PROJECT_DIR}/${HOOK}'` })]),
      }),
    },
  };
};
