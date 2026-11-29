# PLAN — stop-guard-session-root: the /pharn-loop Stop guard finds the marker a worktree session opened

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L26, L31, L45, L68, L87, L88]
- increment: 7.26.3 (PATCH) — `require-loop-record.cjs` looks for the run marker under the tree that holds the Stop
  payload's `cwd` as well as under the tree it starts in, so the `/pharn-loop` Stop guard acts in a Claude Code
  worktree session (the follow-up the 7.26.2 CHANGELOG entry names).
- layer(s): the Stop guard (control surface — the maintainer's patch), `pharn/LIMITS.md §7` (trusted doc — the
  maintainer's patch), hook tests, dev guide, release files
- constitution_refs: [P0, P2, P5, P6, P7]

## Applied lessons

- L26 — the patched hook and LIMITS text were verified at the real path: a full `git clone` of this branch in the
  scratchpad with `npm ci`, where prettier, eslint and markdownlint resolve the repo's own configs, and the three hook
  suites ran there (299 pass before the new cases); build Step 2 and verify re-run every gate in the worktree.
- L31 — `payloadCwd()` gains a third deliberate copy: the existing ✧ pin in `enforce-writes-scope.test.cjs` grows from
  two copies to three, as the `workTreeRoot()` pin already ranges over all three hooks.
- L45 — the defect is the start directory Claude Code picks, so the new CLI cases spawn the hook the way the measured
  session ran it (process cwd = the main checkout, `CLAUDE_PROJECT_DIR` = the main checkout, the session in the
  payload), with a negative control: the same payload without `cwd` stays inert, the pre-fix behavior.
- L68 — two files are human-only (the Stop guard and `pharn/LIMITS.md`). The maintainer runs one patch script after
  GATE 1 and it is committed BEFORE `/pharn-dev-build` Step 0 anchors, so reconcile never reads it as an escape. The
  patched text carries no version number, so a renumber never needs a second patch.
- L87 — every sentence the patch changes was matched against the tracked `*.test.*` files (the header's TRUST, COST
  and CWD sentences, the "BLOCK iff" line, the LIMITS §7 Stop-guard bullet): none is pinned anywhere, so no test outside
  `## Files` holds them.
- L88 — this is the before-Step-0 route, so the script is handed over at GATE 1 to run at once; its own refusal is the
  pre-image check (both files must hold their 7.26.2 bytes, else it changes nothing and exits 1, so a second or late run
  refuses). It is never handed over after the build anchors.

## The failure (P7, measured)

7.26.2 (worktree-session-root, #506) measured that Claude Code starts hooks in `$CLAUDE_PROJECT_DIR` — the main
checkout — for a desktop-app session working in `<repo>/.claude/worktrees/<name>/`, and passes the session's directory
only as the payload's `cwd`. `/pharn-loop` Step 1a opens the run with `require-loop-record.cjs --open`, a Bash call, so
the marker is written under the WORKTREE's `pharn/.run/pharn-loop/<name>/`. The Stop event then looks only under the
tree the hook process starts in (`rootDir()` from `process.cwd()`), finds no marker, and is inert: an unattended run in
a worktree session can end its turn without `LOOP.md`, the exact §6.3.0 failure the guard exists for. The 7.26.2
CHANGELOG names it as not covered. Reproduced on a fixture (main checkout + `.claude/worktrees/w`, marker and feature
directory in the worktree, hook run from the main checkout with the session in the payload): 7.26.2 hook → no output
(allow); patched → `{"decision":"block"}`. Seven of the eight new cases fail against the 7.26.2 hook.

## Design

- **`payloadCwd(input)`** — a byte-equal third copy of the write guards' function: the realpath of the payload's
  `cwd` when it is a non-empty, NUL-free, absolute path to an existing directory, else null.
- **`stopRoots(stdinText)`** — the Stop event's roots, in order: the session's tree (`workTreeRoot(cwd) ?? cwd`, the
  same construction `--open` applies to its own directory), then the launch tree (`rootDir()`, as before) unless it is
  the same root.
- **`stopGuard()`** — an injected `root` (the suite's in-process cases) still replaces the root set; otherwise the
  first root with a run that owes a record decides. `owingRun()`, the counter, the messages and every bound are
  unchanged and hold per root. A throw under either root fails the whole stop open (the guard's existing catch).
- **`--open` / `--close`** — unchanged: they are Bash calls, whose process directory is the session's.
- **Why no `sessionRoot()`-style exceptions.** The write guard refuses an enclosing tree and an off-tree directory
  because moving its root could WIDEN what a write reaches. Here a second root can only ADD a block, and only for a
  marker carrying this session's id; it adds no inert case. So the union of the two roots is the narrowest rule that
  finds the marker wherever `--open` could have written it from either directory.
- **Bound (stated in the header and LIMITS §7):** after a Bash `cd` into a third tree, the session is looked for only
  under that tree and the launch tree; the guard is inert for it (fail-open).

## Files

- `.claude/hooks/require-loop-record.test.cjs` — eight new cases: the ★ worktree session (two payload directories,
  the negative control without `cwd`, a record ends the turn), another session's marker in the worktree, the launch tree
  still honoured under six payload values, the session tree decides when both owe, seven unusable `cwd` values, the
  stated `cd` bound, the in-process root selection (worktree, bare directory, same root), a fault under the session
  tree fails open — hook tests
- `.claude/hooks/enforce-writes-scope.test.cjs` — the `payloadCwd()` ✧ pin ranges over all three hooks — hook tests
- `.dev/guides/floor-orchestration.md` — the Stop-guard section says where it looks — dev guide
- `README.md` — the version badge — root doc
- `CHANGELOG.md` — `## [7.26.3]` with this entry — repo meta
- `SKILLS_VERSION` — 7.26.2 → 7.26.3 — repo meta
- `pharn-install.json` — regenerated (`npm run docs:generate`): the two patched files' hashes and the version —
  generated

### Not in `## Files` — the maintainer's patch (human-only, fix #2)

`apply_stop_guard_session_root.py <repo>` replaces `.claude/hooks/require-loop-record.cjs` and `pharn/LIMITS.md` with
bytes verified in a scratch clone (sha256 pre → post: `b9efeccb…→f79e104b…`, `cae844cc…→dca6de5b…`). It refuses unless
both hold their 7.26.2 bytes. Run after GATE 1, committed by the orchestrator before build Step 0 (L68).

## Contracts satisfied

- `pharn/pharn-contracts/reconciliation-record.md` — unchanged; the Stop guard is not a write guard and reconcile does
  not ask it.

## Evals to write (P1)

- No capability changes (a hook and tests only); the hook suite is the eval.

## Guarantee audit (P0)

- "the Stop guard refuses a turn end in a worktree session whose open run has no record" → floor: hook (Stop),
  executed by the CLI cases run as Claude Code ran them; bounded by everything the guard already states (it acts only
  when Claude Code starts it, it fails open, any non-empty file satisfies it).
- "a second root adds no inert case" → floor: hook, executed (the launch tree is still honoured under six payload
  values, including a worktree payload).
- "the payload's `cwd` is the harness's" → advisory: the guard checks its shape only (an existing absolute directory).

## Trust audit (P2)

- payload `cwd` → used as a path, realpath'd and stat'd, never rendered: the block reason's only variable is still a
  JSON-quoted relative record path. A forged value can only point the guard at another tree, where a block needs a
  marker carrying this session's id, and the K-per-run budget still bounds how often it refuses.

## Open questions (HALT)

- none — GATE 1 (this plan, and running the maintainer's patch) is the human's.
