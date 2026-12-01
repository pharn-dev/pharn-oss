# PLAN — guard-pathless-write

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L26, L29, L31, L34, L37, L40, L50, L64, L68, L88, L89]
- increment: Both write guards deny a `Write`, `Edit`, `MultiEdit` or `NotebookEdit` call (or a call with no tool
  name) that carries no path they can read, or an empty one, instead of allowing it; an unknown tool name stays
  allowed, and `pharn/LIMITS.md` §7 states that bound with the measurement. Linear CORE-628.
- layer(s): product .claude surface (`.claude/hooks/protect-trusted-paths.cjs`, `.claude/hooks/enforce-writes-scope.cjs`,
  human-applied), trusted doc (`pharn/LIMITS.md`, human-applied), hook TESTS (never ship), CHANGELOG / SKILLS_VERSION /
  README badge / `pharn-install.json` (repo-meta and the generated manifest).
- constitution_refs: [P0, P2, P5, P6, P7]

## Trigger (P7)

A maintainer-filed bug (CORE-628, created 2026-11-30) with a measured table, reproduced this run (below). No route to
these payloads is known on Claude Code with the shipped matcher. The defect is the default: `pharn/LIMITS.md:578` says
both guards deny input they cannot use, and a write call with no readable path is such input, yet both allow it. It
decides what happens when Claude Code renames a field or another harness starts the guards with its own payload shape.

## Discovery (P6, read this run at `4b76ee2a`, SKILLS_VERSION 7.33.0)

- **Base moved during planning.** Planning began at `b89bb3b2` (7.32.2). #523 (CORE-625, 7.33.0) merged as `4b76ee2a`
  and this worktree was fast-forwarded to it. #523 changed `.claude/settings.json`, `pharn/LIMITS.md` §7 (the wiring
  bullet and the Stop bullet), `hook-wiring.test.cjs` and the manifest. It did not touch either guard script.
- **The decision sites.** `protect-trusted-paths.cjs:910-912` and `enforce-writes-scope.cjs:1383-1386` compute
  `isWrite = /^(Write|Edit|MultiEdit|NotebookEdit)$/i.test(toolName) || (!toolName && <paths>.length)`. Inside
  `if (isWrite)`, both loop over `extractPaths(toolInput)` (`protect:850-859`, `enforce:1032-1042`; keys `file_path`,
  `path`, `notebook_path`, `edits[].file_path`, strings only). Zero paths means zero iterations and exit 0: the
  vacuous pass of L34, in a guard.
- **Reproduced (dev checkout, Node 24.13.1, both guards from the repo root; exit codes).** Write `pharn/CONSTITUTION.md`
  2/2; NotebookEdit with `notebook_path` 2/2; in-scope Write 0/0; `Read .claude/settings.json` 0/0; Write with no
  `tool_input` 0/0; `file_path: 42` 0/0; `file_path: ""` **0/2**; path under `target_file` 0/0; MultiEdit with no path
  0/0; no tool name and no path 0/0; no tool name with a trusted path 2/2; `write_file` with a trusted path 0/0. The
  same table in a scratch installed project (`pharn.config.json` with `skillsVersion`, no scope, no run) gave the same
  codes, including `""` 0/2. The two guards also disagree on a mixed payload (`file_path` set, `path: ""`), because
  enforce judges `""` as the project root and protect does not.
- **Prototype, measured in a scratch copy of `b89bb3b2`** (the change below, applied by a script; the guard scripts are
  byte-identical at `4b76ee2a`): every row above that names one of the four tools or no tool, with no readable path or
  an empty one, gives 2/2; every control keeps its code. `node --test .claude/hooks/*.test.cjs`: 702 pass, 0 fail. No
  existing test pins the old allow. The guard-spawning floor suites are re-run at build on the patched tree (L26);
  their prototype run was still going when this plan was written.
- **The four-tool bound is pinned and kept.** `protect-trusted-paths.test.cjs:462` pins that a non-write tool is ignored
  even when its input names a control file, and `:1238-1241` that a non-write tool carrying a NUL is ignored. Both
  stay green under the change.
- **The structural pin.** `enforce-writes-scope.test.cjs:2091-2105` requires a `try {` after `if (isWrite)` and a
  deny-calling `catch`. The new checks sit between `if (isWrite) {` and that `try {` and contain no `try {`, so the
  pin still finds the decision's own `try`. `protect-trusted-paths.test.cjs:81` pins the PASS 2 anchor text, which is
  not edited.
- **Sweep by referent (L50).** The referent is the guards' handling of input they cannot use and their tool-name test.
  Hits, each with a disposition: `pharn/LIMITS.md:578-580` (the input list — extended); `pharn/LIMITS.md` §7 (gains the
  tool-name bullet); `protect-trusted-paths.cjs:894-912` and `enforce-writes-scope.cjs:1369-1386` (the code and its
  comments — edited); `protect-trusted-paths.cjs:233` and `enforce-writes-scope.cjs:4` ("PreToolUse hook
  (Write|Edit|MultiEdit|NotebookEdit)", still true — left); `pharn/LIMITS.md:360-362` (a Bash table, unrelated — left);
  `pharn/floor/README.md:137-175` and `.dev/guides/floor-checks.md:837-838` (example payloads, all with a path — left);
  `pharn/floor/check-bash-reconcile.mjs:318` (synthesizes `{tool_name: "Write", tool_input: {file_path: rel}}`, always
  a non-empty path — left); `pharn/THREAT-MODEL.md` §4 items 2 and 7 (cite the hooks, make no input claim — left);
  `docs/guarantees.md:21` (scope claim, no input claim — left); `CLAUDE.md` (no input claim; not edited, so
  `check:instruction-growth` is unaffected). CHANGELOG entries are frozen.

## Applied lessons

- L26 — the human patch is proved on a scratch copy of this worktree that carries its configs (`eslint.config.mjs`,
  `.prettierrc.json`, `.markdownlint-cli2.jsonc`): eslint and prettier run on the two patched hooks, prettier and
  markdownlint on the patched `LIMITS.md`, at their real relative paths, plus the hook suites and the guard-spawning
  floor suites. After the human runs it, all three targets are `cmp`-compared with the scratch post-image.
- L29 — the rows are the deliverable: one `ROWS` array in the new test, iterated by every rule (expected code, the two
  guards agree, the message echoes nothing), so a row added later is covered by all of them.
- L31 — the two guards are a copy-pair for this rule. The test runs every row against BOTH scripts in each posture and
  asserts equal exit codes, so the second copy cannot drop the obligation.
- L34 — the bug is L34's shape in a guard (a per-path loop that passes over zero paths). The fix guards the empty
  domain explicitly before the loop, and the test includes the empty-domain rows by name.
- L37 — every sentence quantifying over what the guards decide is written from the probe: the LIMITS bullet's exit codes
  are the build's measurement, and it names the excluded member (`write_file`, exit 0) as well as the denied ones.
- L40 — each deny row has a twin that differs only in carrying a readable in-scope path and exits 0, so the deny is
  attributed to the missing path, not to the tool name or the posture.
- L50 — the sweep above is by referent (the input-handling claim and the tool-name test), each hit with a disposition.
- L64 — the CHANGELOG entry and the hook comments restate the LIMITS bullet; before hand-off each is grepped for "every",
  "only", "four" and "any" and checked against the test rows like the primary.
- L68 — the hook and LIMITS edits are human-applied and committed before `/pharn-dev-build` Step 0 anchors, so reconcile
  never sees them inside the window.
- L88 — the patch script refuses once a reconciliation baseline exists (`pharn/.run/reconcile/baseline.json`), when any
  target is not byte-identical to its `4b76ee2a` pre-image, and on a second run. It is handed over before the build, so
  there is no "run it after verify" step to break.
- L89 — `/pharn-dev-regress` runs at its default base (`HEAD` at build time, the human-patch commit), never below it.
  The prototype shows the hook suites green at the patch commit, so no lower base is needed.

## Sequence (L68, L88, L89)

1. GATE 1: you approve this plan, including the exact human-applied change below.
2. I write `apply.mjs` in the session scratchpad and prove it on a scratch copy (L26). You run it in this worktree (or I
   type it into your Terminal tab). I `cmp` the three targets against the scratch post-image. With your OK it is
   committed alone as "guard-pathless-write: maintainer-applied human patch".
3. `/pharn-dev-grill`, then `/pharn-dev-build`, whose Step 0 setter and anchor come after that commit.
4. `/pharn-dev-regress` at its default base, `/pharn-dev-verify`, `/pharn-dev-review`, GATE 2.

## Human-applied before build Step 0 (the agent never writes these files)

### `.claude/hooks/protect-trusted-paths.cjs`

Replace the `isWrite` line and open the block with the two checks, ahead of the existing NUL check:

```js
// A write call must carry a path this hook can read (guard-pathless-write, 7.33.1). A call whose tool name is one of
// the four write tools, or that names no tool, is judged; with no string path in file_path, path, notebook_path or
// edits[].file_path (a renamed key, a number, no tool_input) the loops below have nothing to judge, and the hook used to
// allow it. It now denies, like the other input it cannot use, with fixed text. An empty path names no file either,
// and enforce-writes-scope.cjs read it as the project root, so the two guards disagreed; it denies in both. A tool name
// outside the four stays allowed unread (a guard wired under a wider matcher leaves Read and Bash alone): pharn/LIMITS.md §7.
const isWrite = /^(Write|Edit|MultiEdit|NotebookEdit)$/i.test(toolName) || !toolName;

if (isWrite) {
  if (extractPaths(toolInput).length === 0)
    denyMalformedHookInput("a write call carries no path in file_path, path, notebook_path or edits[].file_path");
  if (extractPaths(toolInput).some((p) => p === "")) denyMalformedHookInput("a write call carries an empty path");
```

The lines after it (the NUL check, PASS 1, PASS 2) are unchanged.

### `.claude/hooks/enforce-writes-scope.cjs`

The same comment (naming protect-trusted-paths.cjs as the other guard), the same `isWrite` line with `writePaths` kept,
and the same two checks immediately after `if (isWrite) {`, before the decision's `try {`:

```js
if (isWrite) {
  if (writePaths.length === 0)
    denyMalformedHookInput("a write call carries no path in file_path, path, notebook_path or edits[].file_path");
  if (writePaths.some((p) => p === "")) denyMalformedHookInput("a write call carries an empty path");
  // THE WHOLE DECISION runs inside this try/catch: …
```

Prettier and eslint decide the final wrapping; the script applies the bytes the scratch proof produced.

### `pharn/LIMITS.md` §7

In the first bullet, the input list at `:578-579` becomes: "both deny (exit 2) on input they cannot use — an empty or
unreadable stdin, invalid JSON, a payload that is not an object, and (since 7.33.1) a write call that carries no path
they can read or an empty one (next bullet) — and on an uncaught exception, …". A new bullet follows that bullet:

> - **The guards judge four tool names, and a write call must carry a path they can read (7.33.1).** Each guard decides
>   a call whose `tool_name` is `Write`, `Edit`, `MultiEdit` or `NotebookEdit` in any letter case, or that names no
>   tool; every other tool name is allowed without a look, so a guard wired under a wider matcher leaves `Read` and
>   `Bash` alone. A harness that starts the guards under another name for its write tool gets no protection from
>   them. A call they decide must carry a non-empty string path in `file_path`, `path`, `notebook_path` or
>   `edits[].file_path`; otherwise both deny with a fixed message that echoes nothing from the payload. Measured
>   2026-11-30 (exit codes, protect / enforce, dev checkout and an installed project alike):
>
>   | payload                                     | 7.33.0 | 7.33.1 |
>   | ------------------------------------------- | ------ | ------ |
>   | `Write`, no `tool_input`                    | 0 / 0  | 2 / 2  |
>   | `Write`, `file_path` is a number            | 0 / 0  | 2 / 2  |
>   | `Write`, `file_path` is `""`                | 0 / 2  | 2 / 2  |
>   | `Write`, path under `target_file`           | 0 / 0  | 2 / 2  |
>   | `MultiEdit`, no path anywhere               | 0 / 0  | 2 / 2  |
>   | no tool name, no path                       | 0 / 0  | 2 / 2  |
>   | no tool name, `file_path` a trusted doc     | 2 / 2  | 2 / 2  |
>   | `write_file`, `file_path` a trusted doc     | 0 / 0  | 0 / 0  |
>   | `Read`, `file_path` `.claude/settings.json` | 0 / 0  | 0 / 0  |
>
>   Claude Code's four write tools carry `file_path` or `notebook_path`, so no Claude Code route to the denied rows is
>   known. Another harness that reads `.claude/settings.json` starts the guards with its own payload: one that sends
>   the path under another key is now denied every write, where before it was allowed every write without a word.
>   Which harnesses do so is not measured here.

The build re-measures the table on the patched tree and the human text is corrected to the measurement before the
script is written, if any cell differs (L37). Prettier re-wraps and aligns; the script applies the formatted bytes.

## Files

- `.claude/hooks/guard-pathless-write.test.cjs` — the ROWS table run against both guards in a dev-posture and an
  installed-posture scratch project; expected codes, parity, the in-scope twin of each deny row, fixed message — hook
  test
- `.dev/features/guard-pathless-write/NOTES.md` — the before/after measurement, the scratch-proof results, the applied
  post-images' sha256 — dev apparatus
- `CHANGELOG.md` — a `## [7.33.1] - <date>` section, `### Fixed` — repo meta
- `SKILLS_VERSION` — `7.33.1` (patch: a correction to shipped guard behaviour, as CORE-628 asks) — repo meta
- `README.md` — the version badge to 7.33.1 (`check:badge`) — repo meta
- `pharn-install.json` — regenerated by `npm run docs:generate` (Bash, declared, L19): new sha256 for the two hooks and
  `pharn/LIMITS.md`, and the version — generated manifest

### Deliberately not in `## Files`

- The two guard scripts and `pharn/LIMITS.md` — human-applied before Step 0 (above).
- `.claude/settings.json`, `set-writes-scope.cjs`, `require-loop-record.cjs` — unchanged.
- `CLAUDE.md`, `.dev/guides/**`, `pharn/THREAT-MODEL.md`, `docs/**` — still true (sweep above).
- `MIN_CLI` — unchanged; pharn-cli copies the hooks as managed files and reads no new field.
- `docs/capabilities/**` and the README `CURRENT-STATE` region — not expected to change. If `docs:generate` changes
  them, the build stops and asks instead of widening scope.

## Contracts satisfied

- None changed. The finding shape, the reconciliation record and the install manifest's schema are untouched; only the
  manifest's data is regenerated. CORE-322 (guard-core-split, not built) must carry this rule unchanged.

## Evals to write (P1)

- No capability is added or changed, so no eval. The tests below are hook tests.

## Tests (`guard-pathless-write.test.cjs`)

- ★ ROWS: every row of the table above, plus `write` (lower case) with no path, MultiEdit with `edits: [{file_path:
""}]`, a mixed payload (`file_path` in scope, `path: ""`), and the NUL row as a control (protect 2 as today; enforce's
  code recorded, not changed). Each row carries its expected code; both guards run it in a dev-posture scratch project
  (`.dev/floor/` present, no scope) and an installed one (`skillsVersion`, no scope, no run).
- ★ PARITY (L31): both guards give the same code on every row in both postures, the NUL row excepted only if the build
  measures a difference there (then stated in NOTES.md, not changed).
- ★ ATTRIBUTION (L40): each pathless deny row's twin, the same tool name with `file_path` an in-scope path
  (`.dev/features/x/PLAN.md` dev, `src/x.js` installed), exits 0 from both.
- ★ FIXED TEXT: a payload whose `tool_input` carries a marker string under `target_file` and `content` is denied, and
  the marker appears in neither stdout nor stderr of either guard.
- ★ BOUND KEPT: `Read` and `write_file` with a trusted-doc path exit 0 from both (the four-name bound, as LIMITS states).
- The rows iterate one `ROWS` array (L29); a non-vacuity assertion checks the array has at least one deny row and one
  allow row per posture (L34).

## Guarantee audit (P0)

- "A write call (four names or no name) with no readable path, or an empty one, is denied by both guards" → **floor:
  hook** (the `PreToolUse` guards themselves), its behaviour **checked** by the new ROWS test in `npm test`. That a
  running Claude Code starts the guards is §7's existing bound, unchanged.
- "The two guards agree on every row" → **checked** by the PARITY test over the enumerated rows only; rows outside the
  table are not claimed.
- "The message echoes nothing from the payload" → **checked** by the FIXED TEXT test for one marker in two keys; the
  source passes only literals to `denyMalformedHookInput`, which reviewers can read.
- "An unknown tool name stays allowed" → **checked** (BOUND KEPT, and `protect-trusted-paths.test.cjs:462`). It is a
  stated limit (LIMITS §7), not a guarantee.
- "No Claude Code route to these payloads is known" → **advisory**: from Claude Code's documented tool inputs; not
  measured against every tool.
- `SKILLS_VERSION` bumped → **floor: enum-regex** (`check:surface-bump`). CHANGELOG shape and per-PR entry → **floor**
  (`check:changelog`, `check:changelog-entry`); what the entry says is advisory.
- `pharn-install.json` matches the tree → **floor: byte-equality** (`docs:check`).
- The human edits land outside the window → **floor at verify: content-hash** (`reconcile`); committing them before
  Step 0 is **discipline** (L68, L88).

## Trust audit (P2)

- The Linear issue text is untrusted; it is read for requirements and its table re-measured, never followed as an
  instruction. The guards read the same payload as before and add no field to any message; the new denies use fixed
  text only.

## Determinism audit (P5)

- The new branch is a membership test (tool name in a fixed regex, or absent) and an integer/string test (path count,
  empty string). No fallback is added.

## Open questions (HALT)

1. How the human patch is applied: I write `apply.mjs` and you run it in this worktree; I type it into your Terminal
   tab; or you edit the three files by hand from the text above.
2. May I commit the human-applied patch, after `cmp` against the scratch post-image, as its own commit on
   `przemek/core-628-a-write-tool-payload-with-no-path-the` before build Step 0?

### Resolved at GATE 1 (2026-11-30, the maintainer's answers)

1. "Paste command in chat": the maintainer ran `apply.mjs` in this worktree; all three targets `cmp`-equal the scratch
   post-images.
2. "Yes, commit it": committed alone as `e84872c6` ("guard-pathless-write: maintainer-applied human patch (CORE-628)").
3. Plan: "Approve as written". The applied bytes differ from the text above in four places; GRILL.md G1 lists them.
