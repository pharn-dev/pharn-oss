# PLAN — guard-exec-wiring

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L26, L36, L37, L40, L45, L50, L67, L68, L88]
- increment: Wire the two `PreToolUse` write guards in exec form (`"command": "node"` plus `"args"`), as the `Stop`
  guard has been since 6.12.0, so no shell sits between Claude Code and either guard. Re-pin and execute the new
  wiring in `hook-wiring.test.cjs`, including from a project whose path holds a space, `$`, a backtick and `"`. Drop
  the path-character bound from `pharn/LIMITS.md` §7 and state the `args` minimum (Claude Code 2.1.139). Linear
  CORE-625.
- layer(s): product .claude surface (`.claude/settings.json`, human-applied), trusted doc (`pharn/LIMITS.md`,
  human-applied), hook TESTS (never ship), README / `pharn/floor/README.md` / CHANGELOG / SKILLS_VERSION /
  `pharn-install.json` (repo-meta and the generated manifest).
- constitution_refs: [P0, P6, P7]

## Trigger (P7)

Not a dogfood failure. It is a maintainer-filed task (CORE-625, created 2026-11-30) that closes two bounds this
repository already states for the shell form. A project path containing `"`, a backtick, `$` or `\` is unsupported
(`pharn/LIMITS.md` §7, `.claude/settings.json:2`). Git Bash and PowerShell are executed by no test
(`.claude/hooks/hook-wiring.test.cjs:13-16`). One file also wires the same kind of hook in two forms. The guards'
decisions do not change.

## Discovery (P6, read this run at `b89bb3b2`, SKILLS_VERSION 7.32.2)

- `.claude/settings.json:10` and `:15` wire the guards as `node "${CLAUDE_PROJECT_DIR}"/.claude/hooks/<guard>.cjs`
  with `"onFailure": "block"`. The `Stop` entry at `:22-31` is exec form with `timeout: 10`.
- **Claude Code added `args` in 2.1.139.** The upstream `CHANGELOG.md`, fetched 2026-11-30, says under `## 2.1.139`:
  "Added hook `args: string[]` field (exec form) that spawns the command directly without a shell, so path
  placeholders never need quoting". `onFailure` for command hooks is under `## 2.1.295`. So every client that honours
  `onFailure` also has `args`. This machine runs 2.1.332.
- **A client that ignored `args` would run bare `node` with the payload on stdin.** Measured with Node 24.13.1: stdin
  is parsed as a script, `SyntaxError: Unexpected token ':'`, exit 1. Every client older than 2.1.139 also predates
  2.1.295, so nothing turns that exit 1 into a block. What a client older than 2.1.139 actually does with the key was
  not measured. Measuring it would need an old `@anthropic-ai/claude-code` downloaded, which needs your permission.
- **The only code reading the guard command strings is `hook-wiring.test.cjs`.** A grep found no reference in any
  other hook test, floor checker or floor test. `pharn-install.json:75` records `.claude/settings.json`'s sha256
  (`policy: if-absent`) and `:79` records `pharn/LIMITS.md`'s, so `npm run docs:generate` must rerun after the patch.
- **CI runs on `ubuntu-latest` only** (`.github/workflows/*.yml`). Removing the guards' `win32` skips means they would
  run on Windows, but no check executes them there.
- **Sweep by referent (L50).** These sites cite the shell-form wiring or its path-character bound:
  `.claude/settings.json:2`, `:10` and `:15`; `pharn/LIMITS.md:600-602` (the bound) and `:718-719` (the Stop bullet,
  "so the quote-character bound above does not apply to it"); `README.md:306-322` (the snippet and upgrade text);
  `pharn/floor/README.md:105` (the command form); `.claude/hooks/hook-wiring.test.cjs:1-16` and `:30-35`. Checked and
  still true after the change, so left alone: `CLAUDE.md` hard constraint 1 ("both commands are anchored on
  `${CLAUDE_PROJECT_DIR}`"), `.dev/guides/writes-scope.md:118`, `.dev/guides/floor-orchestration.md:115`, and
  `pharn/LIMITS.md:561` and `:607-609`. CHANGELOG entries are frozen.
- **What `pharn status` prints for an install still in shell form** is stated in CORE-625 (pharn-cli 0.23.0: both
  guards `status=missing` with REPLACE, and `--strict` exits 1). The build re-measures it with pharn-cli's
  `diffHookWiring` at the published `v0.23.0` (`npm view @pharn-dev/pharn version` → `0.23.0` today) before the
  CHANGELOG states it (L37).
- `npm run check:instruction-growth`: `CLAUDE.md` is not edited.

## Applied lessons

- L26 — the human patch is tried on a scratch copy of this worktree with its configs (`.prettierrc.json`,
  `.markdownlint-cli2.jsonc`), and prettier and markdownlint run on the patched files at their real paths. Only then
  is it handed over, and after it runs the result is `cmp`-compared with that scratch post-image.
- L36 — each guard handler is pinned as a whole object (`type`, `command`, `args`, `onFailure`), so a variant
  spelling, an extra key or the old `command` string fails the pin.
- L37 — the claims are measured, not read: bare `node` on the payload (above), the guard denying in a project with
  special characters in its path (the new test), and `pharn status` at pharn-cli 0.23.0 (at build, in NOTES.md).
- L40 — the negative controls change the attributed condition. A relative path in `args` fails the pin and does not
  start from a subdirectory. The old shell-form string fails the pin, and under `sh -c` in the special-character
  project it does not deny, which shows the new test can tell exec form from shell form.
- L45 — the test executes the committed entries read from `settings.json`, not a constant, in exec form from a
  subdirectory.
- L50 — the sweep is by referent (above). It covers every cite of the shell form and of the bound, not only the
  sentences that use the words "path containing".
- L67 — the path-character fixture uses the characters that broke the documented shell form (space, `"`, a backtick,
  `$`), one fixture each and all together. It leaves out `\`, and the LIMITS text says why (the guards' own path
  folding reads a backslash as a separator, so a root containing one is not claimed).
- L68 — the human-only edits (`settings.json`, `LIMITS.md`) land and are committed before `/pharn-dev-build` Step 0
  anchors, so reconcile never sees them inside the window.
- L88 — the patch script refuses once a reconciliation baseline exists (`pharn/.run/reconcile/baseline.json`), when
  either target is not byte-identical to its `b89bb3b2` pre-image, and on a second run. It is handed over before the
  build, so there is no "run it after verify" step to break.

## Sequence (L68)

1. GATE 1: you approve this plan, including the exact human-applied text below.
2. I write `apply.mjs` in the session scratchpad (outside the repo) and prove it on a scratch copy (L26). You run it in
   this worktree, or I type it into your Terminal tab if you choose that. I `cmp` both targets against the scratch
   post-image. With your OK it is committed alone as "guard-exec-wiring: maintainer-applied human patch". At that
   commit the old `hook-wiring.test.cjs` reads red, because it still pins the shell form. No gate runs there, and CI
   runs only at the PR head.
3. `/pharn-dev-grill`, then `/pharn-dev-build`, whose Step 0 setter and anchor come after that commit.
4. `/pharn-dev-regress` with `--base b89bb3b2` (the merge-base, where `npm test` is green). Its auto-detected base
   would be `HEAD`, the human-patch commit, where the old test is red, which would hide a real `test` flip.
5. `/pharn-dev-verify`, `/pharn-dev-review`, GATE 2.

## Human-applied before build Step 0 (exact text; the agent never writes these files)

### `.claude/settings.json`

Each of the two guard handlers becomes:

```json
{
  "type": "command",
  "command": "node",
  "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-trusted-paths.cjs"],
  "onFailure": "block"
}
```

and the same for `enforce-writes-scope.cjs`, in the same order under the unchanged matcher. Prettier decides whether
`args` wraps. The script applies the bytes prettier produces, which the scratch proof checks.

`_comment`, two edits inside the one string:

- Replace `Both commands are anchored on the CLAUDE_PROJECT_DIR placeholder ON PURPOSE:` with `Both guards are wired
in EXEC form too since 7.33.0 (command node plus args, no shell), so a project path holding a space, a double quote,
a backtick or a dollar sign reaches node as one argument; Claude Code added args in 2.1.139, and an older client
does not start the guards (pharn/LIMITS.md §7). Both script paths are anchored on the CLAUDE_PROJECT_DIR placeholder
ON PURPOSE:`
- Replace `A project path containing a double quote, a backtick, a dollar sign or a backslash is unsupported by this
form (pharn/LIMITS.md §7). Existing installs: run \`pharn update\` first, then change these two commands; roll back
  in the reverse order.`with`Existing installs: run \`pharn update\` first, then change these two handlers; roll back
  in the reverse order.`

### `pharn/LIMITS.md` §7

Replace the bullet at `:600-602` (`- **A project path containing ... is unsupported.** ...`) with:

> - **Since 7.33.0 both guards are wired in exec form, which needs Claude Code 2.1.139 or later.** Each handler is
>   `"command": "node"` with the script path in `args`, as the `Stop` guard's has been since 6.12.0. Claude Code
>   substitutes the placeholder into that one argument and starts `node` without a shell. A project path containing a
>   space, `"`, `` ` `` or `$` therefore reaches the guard intact: the wiring test starts each committed entry in a
>   project whose path holds those characters, and the guard denies a trusted-doc write. CI runs on Linux only, so no
>   check executes the wiring on Windows. A project path containing `\` is not claimed: the guards' own path folding
>   reads a backslash as a separator (below). Claude Code's changelog adds `args` in 2.1.139. What an older client does
>   with the field is undocumented and was not measured. If it ignores the field, it starts bare `node`, which reads
>   the hook payload on stdin as a script and exits 1 (measured with Node 24.13.1), so the write proceeds.
>   `"onFailure": "block"` came later (2.1.295) and cannot block it. An install still wired in the shell form
>   (`node "${CLAUDE_PROJECT_DIR}"/…`, 6.1.0 to 7.32.x) keeps that form's bound: the placeholder is substituted into
>   a shell command, so a project path containing `"`, `` ` ``, `$` or `\` can make the command mis-expand (the guard
>   then does not start) or run text taken from the directory name.

and at `:718-719` replace `Its wiring is exec form, so the\n  quote-character bound above does not apply to it.` with
`Its wiring is exec form, as the guards' is since 7.33.0.` Prettier then re-wraps the paragraph, and the script
applies the re-wrapped bytes.

## Files

- `.claude/hooks/hook-wiring.test.cjs` — guards pinned and executed in exec form; win32 skips removed for the guards;
  the special-character project test; header BOUND rewritten — hook test
- `.dev/features/guard-exec-wiring/NOTES.md` — the measurements (changelog lines, bare `node`, `pharn status` at
  pharn-cli 0.23.0, the special-character probe), the applied post-images' sha256 — dev apparatus
- `README.md` — the wiring snippet in exec form; the upgrade text (order, what `pharn status` prints, the 2.1.139
  minimum); the badge 7.33.0 — repo meta
- `pharn/floor/README.md` — "Wire the write-guard hooks": the command form that ships, now exec form — floor doc
- `CHANGELOG.md` — a `## [7.33.0] - <date>` section, `### Changed` — repo meta
- `SKILLS_VERSION` — `7.33.0` (minor, as CORE-625 asks: a changed shipped wiring every install must re-copy) — repo
  meta
- `pharn-install.json` — regenerated by `npm run docs:generate` (Bash, declared, L19): new sha256 for
  `.claude/settings.json` and `pharn/LIMITS.md`, and the version — generated manifest

### Deliberately not in `## Files`

- `.claude/settings.json` and `pharn/LIMITS.md` — human-applied before Step 0 (above).
- The four hook scripts — unchanged. The guards' decisions do not change.
- `CLAUDE.md`, `.dev/guides/**` — still true (sweep above).
- `MIN_CLI` — unchanged. pharn-cli writes `settings.json` only when it is absent, so an older CLI installs this tree
  correctly. An existing install's file is the person's own to edit.
- `docs/capabilities/**` and the README `CURRENT-STATE` region — not expected to change. If `docs:generate` changes
  them, the build stops and asks instead of widening scope.

## Contracts satisfied

- None changed. The finding shape, the reconciliation record and the install manifest's schema
  (`docs/install-manifest.md`) are untouched. Only the manifest's data is regenerated.

## Evals to write (P1)

- No capability is added or changed, so no eval. The tests below are hook tests.

## Tests (`hook-wiring.test.cjs`)

- ✧ The matcher wires exactly two handlers, each equal as a whole object to
  `{type: "command", command: "node", args: ["${CLAUDE_PROJECT_DIR}/.claude/hooks/<guard>.cjs"], onFailure: "block"}`,
  in order. This replaces the string pin and the onFailure pin.
- ✧ DISCRIMINATES (L40): each of these planted variants fails the pin: a relative `args` path, the old shell-form
  `command` with no `args`, `onFailure` removed or `"continue"`, an extra key, the guards swapped, and a `shell` key.
  An onFailure on Stop still fails `assertStopWired`.
- ✧ Each committed entry, read from `settings.json` with the placeholder substituted into `args` and spawned without a
  shell (`process.execPath`, `shell: false`), exits 2 from `pharn/pharn-core`: `protect-trusted-paths.cjs` on
  `Edit pharn/LIMITS.md`, and `enforce-writes-scope.cjs` on its scope-independent out-of-tree payload. Both run from
  the repo root too, as a control. No win32 skip.
- ✧ NEGATIVE CONTROL: the same entry with a relative `args` path does not start from that subdirectory
  (`Cannot find module`, exit neither 0 nor 2).
- ✧ Special-character project: a temp project (both guard scripts copied, a `.git` dir, a `pharn/` dir, no
  `pharn.config.json`, so fail-closed) whose path holds a space, `$`, a backtick and, off win32, `"`. Each committed
  entry exits 2 on `Edit pharn/LIMITS.md` from a subdirectory. Also one project per character, so a failure names it.
- ✧ NEGATIVE CONTROL (POSIX): in that project, the old shell-form string under `sh -c` with the placeholder
  substituted as text does not exit 2. The fixture's backtick wraps `true`, so the shell runs nothing harmful.
- The Stop tests are unchanged.

## Guarantee audit (P0)

- "Both guards are wired as exec-form handlers with `onFailure: block`" → **checked over the committed bytes** by
  `hook-wiring.test.cjs` (whole-object equality in `npm test`, an enum-regex-class check). That the running Claude
  Code loaded this `settings.json` is **advisory**, the `hook-wiring-check` residual (L45).
- "A project path holding a space, `"`, a backtick or `$` reaches the guard intact" → **tested** by spawning the
  committed entry the way the hooks reference documents (substitute into `args`, no shell). That Claude Code
  substitutes and spawns that way is **documented, not measured** here, unless you choose the live probe (open
  question 3).
- "`args` needs Claude Code 2.1.139 or later" → **advisory**: it comes from the upstream changelog. Older-client
  behaviour is **not measured** and is stated that way.
- "The guards' decisions do not change" → **floor: content-hash**. Reconcile reads the four hook scripts against
  their committed blob ids. The diff touches none of them.
- "An install still in shell form gets `status=missing` and REPLACE from `pharn status`" → **advisory**: measured on
  pharn-cli 0.23.0 source at build. pharn-cli is another repository.
- `SKILLS_VERSION` bumped → **floor: enum-regex** (`check:surface-bump`). The CHANGELOG shape and per-PR entry →
  **floor** (`check:changelog`, `check:changelog-entry`). What the entry says is advisory.
- `pharn-install.json` matches the tree → **floor: byte-equality** (`docs:check`).
- The human edits land outside the window → **floor at verify: content-hash** (`reconcile`). Committing them
  before Step 0 is **discipline** (L68, L88).

## Trust audit (P2)

- The Linear issue text and the fetched upstream changelog are untrusted. They are read for facts and requirements
  only, and every fact used is quoted with its source. No instruction is taken from them.
- The guards read the same payload as before. The test payloads are fixed literals.

## Determinism audit (P5)

- No runtime branch is added to any shipped file. The test branches only on `process.platform === "win32"`
  (membership) to leave `"` out of a Windows directory name.

## Open questions (HALT)

1. How the human patch is applied: I write `apply.mjs` and you run it in this worktree; I type it into your Terminal
   tab; or you edit the two files by hand from the text above.
2. May I commit the human-applied patch, after `cmp` against the scratch post-image, as its own commit on
   `przemek/core-625-guard-exec-wiring` before build Step 0?
3. Should the build run one live `claude -p` probe in a scratch project whose path holds the special characters, to
   measure that Claude Code itself starts the exec-form guard there? It is one headless session.
