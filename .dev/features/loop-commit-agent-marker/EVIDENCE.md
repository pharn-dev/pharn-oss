# EVIDENCE — loop-commit-agent-marker (CORE-531): pharn-ci reads a loop-shaped PR as an agent's

Acceptance criterion: "Run once by hand and recorded: pharn-ci's report for a PR from a loop-shaped branch has
`meta.isAgentPr: true`." Run on 2026-11-29 in this worktree (branch `przemek/core-531-loop-commit-agent-marker`, the
7.27.0 build).

## The run

```bash
node .dev/features/loop-commit-agent-marker/evidence/pharn-ci-agent-pr.mjs /Users/pgalarowicz/Projects/pharn-ci
```

Exit 0. The script (`evidence/pharn-ci-agent-pr.mjs`, its header says what it does):

1. makes a throwaway repository under the OS temp dir, switches to `pharn-loop/demo`, and commits one file with the
   argv this worktree's `commitArgs` builds, once per green token, plus a control commit whose argv drops the last two
   elements (`-m`, the trailer), which is the 7.26.1 message shape;
2. reads each message back with `git log -1 --format=%B` and runs `git interpret-trailers --parse` on it (global and
   system git config off);
3. imports pharn-ci's built core (`packages/core/dist/index.js`, pharn-ci checkout HEAD
   `43d784bd7cc83baefb0a9b58e16a07fdc3e94edc`, version 0.12.0, built 2026-11-27, clean tree, read only) and calls
   `check()` with that message as the pull request's one commit, a human PR author (`octocat`, `User`), no labels and a
   `pull_request` meta.

## Result (verbatim fields from the script's output)

| case                               | `git interpret-trailers --parse`                                                | `meta.isAgentPr` | `meta.agentHint` | `meta.coAuthors`                          |
| ---------------------------------- | ------------------------------------------------------------------------------- | ---------------- | ---------------- | ----------------------------------------- |
| `STOP_GREEN`                       | `Co-Authored-By: Claude <noreply@anthropic.com>`                                | `true`           | `claude-code`    | `["claude-code <noreply@anthropic.com>"]` |
| `STOP_GREEN_QUICK`                 | `Co-Authored-By: Claude <noreply@anthropic.com>`                                | `true`           | `claude-code`    | `["claude-code <noreply@anthropic.com>"]` |
| control: 7.26.1 shape (no trailer) | `isolation: not recorded (no usable pharn/.run/pharn-loop/demo/isolation.json)` | `false`          | `null`           | `[]`                                      |

`meta.prAuthor` was `{"login": "octocat", "type": "User"}` in all three, so the only evidence that differed was the
trailer. The `STOP_GREEN` message, as committed:

```text
pharn-loop(demo): STOP_GREEN after 1 iteration(s)

The SPEC was approved by the model, not by a person. Nothing was merged or pushed; review this branch before merging.

isolation: not recorded (no usable pharn/.run/pharn-loop/demo/isolation.json)

Co-Authored-By: Claude <noreply@anthropic.com>
```

A side observation from the control row: before 7.27.0, git read the isolation line (`isolation: …`, the message's
last paragraph) as a trailer. With the agent trailer as a paragraph of its own, the isolation line is no longer the
last paragraph, so git no longer reads it as one. pharn-ci reads only `Co-authored-by` lines, so this changes nothing
there, and no `pharn/floor/*.mjs` runs `interpret-trailers` or reads `%(trailers)` (grep, this run).

## What this does and does not show (P0)

- **Shows:** pharn-ci 0.12.0's own detection code (`detectAgentPr` inside `check()`, the same function the Action
  calls) judges a pull request whose commit carries the 7.27.0 message an agent's PR, and the 7.26.1 message a
  person's, with everything else held equal.
- **Does not show:** the pharn-ci **Action** end to end. Its GitHub fact gathering (`packages/action/src/agent-pr.ts`:
  the PR author, labels and the commit list from the GitHub API) was not run. Doing that would mean pushing a branch
  and opening a pull request on GitHub. I left that out because a push is a publish step, not something to do from a
  local evidence run. The message here was read with `git log`, and the GitHub API returns the same commit message
  text. The `meta` (repository, run ids, head SHA) is invented for the call. Detection does not read it.
- **Measured once, against one pharn-ci version.** A later pharn-ci can change its known-agent list or add the
  self-declaration it plans (pharn-ci CORE-480). Nothing in this repository re-runs this check.
- **A claim, not proof.** The trailer is text the tool writes. The run shows pharn-ci reads it, never that an agent
  wrote the code.
