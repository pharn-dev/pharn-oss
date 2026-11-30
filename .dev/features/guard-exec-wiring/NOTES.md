# NOTES — guard-exec-wiring (CORE-625)

Measurements and records behind the plan, the human patch and the CHANGELOG [7.33.0] entry. All from 2026-11-30.

## The human-applied patch

- Prepared as `apply.mjs` in the session scratchpad, outside the repository. It refused when
  `pharn/.run/reconcile/baseline.json` existed, when either target was not byte-identical to its `b89bb3b2`
  pre-image, and on a second run.
- Proven on a scratch copy of the worktree first (L26): it refused with a baseline present, patched on the first run
  and refused the second. The two hook suites passed (`protect-trusted-paths.test.cjs`,
  `enforce-writes-scope.test.cjs`, exit 0). The only red was the old `hook-wiring.test.cjs`'s two guard pins, which
  this increment replaces. Both targets are in `.prettierignore`, and `pharn/LIMITS.md` is in markdownlint's ignores,
  so no formatter owns their bytes.
- The maintainer ran it in the worktree. It printed `patched .claude/settings.json and pharn/LIMITS.md`, then the
  maintainer's own command deleted the script. Both files were then `cmp`-identical to the scratch post-images:

  | file                    | pre-image sha256 (`b89bb3b2`)                                      | post-image sha256                                                  |
  | ----------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
  | `.claude/settings.json` | `aabae5939571282a340ea5757c13ccbc58becae013f0cbf77551d7dce0844dc4` | `8cd9bf2db8cd61f3fac8d0e07bad806653d9072f1c51dbf76b34301a875491cb` |
  | `pharn/LIMITS.md`       | `91db8313334556c823ad5449f783f5e5060fb2385f9fc546edcee28e9bc6f776` | `22d1aa6049d064daf7966d7e576657e2ed26e40a824981f54ef1a3d0ca06fd79` |

- It was committed on its own, with the maintainer's approval at GATE 1, as `3532024a` ("guard-exec-wiring:
  maintainer-applied human patch"). Build Step 0 anchored after it.

## Claude Code versions (upstream changelog)

Read from `https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md`, fetched 2026-11-30:

- `## 2.1.139`: "Added hook `args: string[]` field (exec form) that spawns the command directly without a shell, so
  path placeholders never need quoting".
- `## 2.1.295`: "Added `onFailure: "block"` for command and HTTP hooks: a hook that can't start, times out, or exits
  with an unexpected code blocks the action instead of letting it through".
- `## 2.1.299`: "Windows: Fixed PreToolUse and PermissionRequest hooks that set no shell failing open when Git for
  Windows isn't installed; a guard that fails now blocks the call".

This machine runs Claude Code 2.1.332. No client older than 2.1.139 was run. Measuring one would need an old
`@anthropic-ai/claude-code` downloaded, which was not asked for.

## A client that ignores `args`

The hook payload piped into bare `node`, with Node 24.13.1:

```text
[stdin]:1
{"tool_name":"Edit","tool_input":{"file_path":"/x/pharn/LIMITS.md"}}
            ^
SyntaxError: Unexpected token ':'
bare node exit 1 on v24.13.1
```

Exit 1 is non-blocking without `onFailure`, and every client older than 2.1.139 predates 2.1.295.

## Exec form in a project path with shell metacharacters

`hook-wiring.test.cjs` builds throwaway projects under `os.tmpdir()`, named ``a b $HOME `true` "q"`` (on Windows
without the `"`), `sp ace`, `dol$HOME`, ``back`true`tick`` and `quo"te`. In each, both committed entries, spawned with
`shell: false`, exit 2 on `Edit pharn/LIMITS.md` from `pharn/pharn-core`. In the combined project, the old shell-form
string under `sh -c` exits 1 (`Cannot find module`). In `sp ace` it exits 2: the shell form was quoted, so a space
alone never broke it (GRILL.md's P0 finding on the plan's L67 line). `$HOME` and a backtick around `true` are used
because `sh` expands them. A `$` before a non-name character stays literal and would prove nothing.

That Claude Code itself substitutes the placeholder into `args` and spawns without a shell is its documented
behaviour, not measured here. The live `claude -p` probe was declined at GATE 1. Indirect support: the `Stop` guard
has run in exec form since 6.12.0.

## What `pharn status` prints for an install still in shell form

Measured with pharn-cli's own `diffHookWiring`, `hookWiringLines`, `hookWiringFails` and `hookGuardSettings`
(`/Users/pgalarowicz/Projects/pharn-cli/src/lib/hook-wiring.ts`, the local checkout whose `package.json` reads
`0.23.0`; `npm view @pharn-dev/pharn version` → `0.23.0`). The commit was not read: this worktree-isolated session
refuses git aimed at another repository. The sources were copied to the scratchpad with their `.js` imports rewritten
to `.ts` and run under Node 24's type stripping. Upstream = this branch's `settings.json`.

- Project = the 7.32.2 `settings.json` (shell form with `onFailure`):
  `status=missing missing=2 replace=2 strict-fails=true`, guard-settings lines `null` (no `FAIL-OPEN`). The note:

  ```text
  REPLACE — 2 of them run a script you already wire under the same
  event [matcher], spelled differently. Replace your line with upstream's;
  adding it beside yours would run the script twice:
    yours (.claude/settings.json): PreToolUse [Write|Edit|MultiEdit|NotebookEdit]: {"type":"command","command":"node \"${CLAUDE_PROJECT_DIR}\"/.claude/hooks/protect-trusted-paths.cjs","onFailure":"block"}
    upstream: PreToolUse [Write|Edit|MultiEdit|NotebookEdit]: {"type":"command","command":"node","args":["${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-trusted-paths.cjs"],"onFailure":"block"}
  ```

  and the same pair for `enforce-writes-scope.cjs`.

- Project = the same file with both `onFailure` keys removed (a pre-7.3.0 install): the same
  `status=missing replace=2 strict-fails=true`, no `FAIL-OPEN` line. The upstream line it prints carries
  `"onFailure":"block"`, so pasting it clears both changes.
- Control, upstream against itself: `status=match`.

## Sweep by referent (L50)

Edited: `.claude/settings.json` (human), `pharn/LIMITS.md` §7 (human), `README.md` (the wiring snippet and upgrade
text), `pharn/floor/README.md` ("Wire the write-guard hooks"), `.claude/hooks/hook-wiring.test.cjs`. Checked, still
true, left alone: `CLAUDE.md` hard constraint 1, `.dev/guides/writes-scope.md:118`,
`.dev/guides/floor-orchestration.md:115`, and `pharn/LIMITS.md` §7's "6.1.0 anchors both commands" and "Upgrade the
hooks first, then the two commands". CHANGELOG entries are frozen.
