# PLAN — guard-nul-parity

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L26, L29, L31, L34, L37, L40, L50, L64, L68, L88, L89]
- increment: `enforce-writes-scope.cjs` denies a write whose payload path holds a NUL byte, as
  `protect-trusted-paths.cjs` has since 6.73.1 (audit SEC-11), so the two guards agree on that row in every posture; the
  parity exception in `guard-pathless-write.test.cjs` is removed and `pharn/LIMITS.md` §7's input list names the row.
- layer(s): product .claude surface (`.claude/hooks/enforce-writes-scope.cjs`, human-applied), trusted doc
  (`pharn/LIMITS.md`, human-applied), hook TEST (never ships), CHANGELOG / SKILLS_VERSION / README badge /
  `pharn-install.json` (repo meta and the generated manifest).
- constitution_refs: [P0, P2, P5, P6, P7]

## Trigger (P7)

A real disagreement, measured and recorded by CORE-628 (`guard-pathless-write`, 7.33.1,
`.dev/features/guard-pathless-write/NOTES.md`, "Found while building, not changed") and reproduced this run (below): in
an installed project with no scope and no open run, `{"tool_name":"Write","tool_input":{"file_path":"x\u0000y.md"}}`
exits 2 from protect and 0 from enforce. 7.33.1's test carries it as the table's one parity exception. Node's `fs`
refuses such a name, so no file is written either way: this is parity and defense in depth, not an exploited hole.

## Discovery (P6, read this run at `f9431d27`, SKILLS_VERSION 7.33.1)

- **Worktree.** `~/Projects/pharn-oss-worktrees/guard-nul-parity`, branch `przemek/guard-nul-parity` off
  `origin/main` = `f9431d27` (#524, CORE-628 merged), entered with `EnterWorktree(path)`; a probe Write to
  `pharn/.run/` passed, so the guards judge this tree. The main checkout's uncommitted `package.json` /
  `package-lock.json` are not touched.
- **The decision sites.** `protect-trusted-paths.cjs:921-928`: inside `if (isWrite) {` the pathless check, the empty
  check, then `if (extractPaths(toolInput).some((p) => p.includes("\0"))) denyMalformedHookInput("a path contains a NUL
byte")`. `enforce-writes-scope.cjs:1398-1405`: inside `if (isWrite) {` the same pathless and empty checks over
  `writePaths` (`= extractPaths(toolInput)`, `:1392`; strings only, `:1032-1042`), then the decision's `try {`. No NUL
  check. In the dev posture enforce already exits 2 on the NUL row, but through the scope decision (the path is outside
  the default-safe-set), not through the malformed-input deny; in the installed posture the permissive default allows
  it.
- **Reproduced (Node 24.13.1; each posture a scratch project holding its own copy of both guards and a `.git` entry;
  installed = `pharn.config.json` with `skillsVersion`, no scope, no run). Exit codes `protect / enforce`:**

  | payload                                             | `f9431d27` dev | `f9431d27` installed | patched, dev | patched, installed |
  | --------------------------------------------------- | -------------- | -------------------- | ------------ | ------------------ |
  | `Write`, `file_path` `x\u0000y.md`                  | 2 / 2          | 2 / 0                | 2 / 2        | 2 / 2              |
  | `Edit`, `path` `x\u0000y.md`                        | 2 / 2          | 2 / 0                | 2 / 2        | 2 / 2              |
  | `NotebookEdit`, `notebook_path` `x\u0000y.ipynb`    | 2 / 2          | 2 / 0                | 2 / 2        | 2 / 2              |
  | `MultiEdit`, `edits[].file_path` `x\u0000y.md`      | 2 / 2          | 2 / 0                | 2 / 2        | 2 / 2              |
  | no tool name, `file_path` `x\u0000y.md`             | 2 / 2          | 2 / 0                | 2 / 2        | 2 / 2              |
  | `Write`, `file_path` `src/x.js` (control)           | 0 / 2          | 0 / 0                | 0 / 2        | 0 / 0              |
  | `Write`, `file_path` `pharn/CONSTITUTION.md` (ctrl) | 2 / 2          | 2 / 2                | 2 / 2        | 2 / 2              |

  `src/x.js` is outside the dev default-safe-set, hence enforce's 2 there; it is a control, not an attribution twin.

- **Prototype, measured in a scratch copy of `f9431d27`** (`git archive`, with `eslint.config.mjs`, `.prettierrc.json`,
  `.markdownlint-cli2.jsonc` and the worktree's `node_modules`, L26): the draft `apply.mjs` applied the change below;
  `prettier --check` and `eslint` are clean on the patched hook. The edited `guard-pathless-write.test.cjs` passes 6/6
  on the patched tree; on the unpatched tree it fails 2/6 — both ROWS + PARITY tests: installed on `Write, file_path
holds a NUL byte` (enforce exit 0, expected 2), dev on the same row's reason (enforce exits 2 through the scope
  decision, so it does not name `a path contains a NUL byte`). The full hook suites and the floor suites that spawn a
  guard are re-run on the patched tree before GATE 1 closes (results recorded in `NOTES.md`) and again at verify.
- **The structural pin.** `enforce-writes-scope.test.cjs` requires a `try {` after `if (isWrite)` with a deny-calling
  `catch`. The new line sits between the empty check and that `try {` and contains no `try {`.
- **No raw NUL enters the source.** The check is spelled `"\0"` (an escape), and the comment `\u0000`;
  `.dev/floor/source-nul-guard.test.mjs` covers floor `.mjs` only, and the hook holds no raw NUL either way.
- **Sweep by referent (L50).** The referent is enforce's handling of a NUL-bearing payload path and the 7.33.1 parity
  exception. Hits, each with a disposition: `guard-pathless-write.test.cjs:130-138, 148, 155-161, 178` (the exception,
  its helper and its NON-VACUOUS pin — removed); `protect-trusted-paths.cjs:925-928` (SEC-11 comment, "denies before
  either pass judges it" — still true, left); `protect-trusted-paths.test.cjs:1196-1241` (protect's own SEC-11 tests,
  make no claim about enforce — left); `pharn/LIMITS.md:578-580` (the input list: does not name the NUL row, and after
  the change "both deny" holds for it — extended, below); `pharn/LIMITS.md:665-674` ("It allows every other path inside
  the project" under the permissive default: a NUL-bearing string names no file, and the input-list clause precedes it,
  so no sentence becomes false — left, open question 1); `enforce-writes-scope.cjs:278`, `protect-trusted-paths.cjs:280`,
  `require-loop-record.cjs:193` and `enforce-writes-scope.test.cjs:1595` (a NUL-bearing payload `cwd`, a different field
  — left); `pharn/THREAT-MODEL.md`, `CLAUDE.md`, `.dev/guides/**`, `docs/**` (no NUL claim — left). CHANGELOG entries
  `[6.73.1]` ("`enforce-writes-scope.cjs` is unchanged and judges such a path by its scope") and `[7.33.1]` ("left as it
  was") are frozen; the new entry supersedes them.

## Applied lessons

- L26 — the human patch is proved on a scratch copy of `f9431d27` carrying its configs and `node_modules`: prettier and
  eslint on the patched hook at its real relative path, the hook suites and the guard-spawning floor suites there.
  After the human runs it, both targets are `cmp`-compared with the scratch post-image.
- L29 — the NUL rows join the one `ROWS` table that every rule iterates (exit code, both guards agree, the reason is
  named, the twin is allowed), one row per path field the guards read, so a field added later is covered by every rule.
- L31 — the two guards are a copy-pair for this rule, and the defect is the second copy missing it (SEC-11 patched
  protect only). Removing the exception makes the PARITY assertion unconditional on every row, so neither copy can drop
  it again without a red.
- L34 — the NON-VACUOUS test keeps a deny row for each of the three reasons (no path, empty, NUL) and now asserts that
  no row carries any key beyond `name`, `payload`, `code`, `reason`, `twin`, so an exemption cannot return silently.
- L37 — the LIMITS clause and the CHANGELOG entry quantify ("both deny", "each field") only over the measured table
  above; the excluded member (a NUL in the payload `cwd`, which is ignored, not denied) is named in NOTES.md.
- L40 — each NUL row has an attribution twin (the same tool name, an in-scope readable path, exit 0 from both), and the
  ROWS test asserts the deny names `a path contains a NUL byte`, so the dev-posture deny is attributed to the NUL, not
  to the scope decision that already exited 2 there.
- L50 — the sweep above is by referent (enforce's NUL handling and the parity exception), each hit with a disposition.
- L64 — the CHANGELOG entry, the hook comment and the test header restate the LIMITS clause; before hand-off each is
  grepped for "both", "every", "each" and "only" and checked against the table like the primary.
- L68 — the hook and LIMITS edits are human-applied and committed before `/pharn-dev-build` Step 0 anchors, so reconcile
  never sees them inside the window.
- L88 — the patch script refuses once a reconciliation baseline exists (`pharn/.run/reconcile/baseline.json`), when
  either target is not byte-identical to its `f9431d27` pre-image (which also refuses a second run), when an anchor is
  missing or repeated, and when the result is not the proved post-image. It is handed over before the build, so there
  is no "run it after verify" step to break.
- L89 — `/pharn-dev-regress` runs at its default base (`HEAD` at build time, the human-patch commit), never below it.

## Sequence (L68, L88, L89)

1. GATE 1: you approve this plan, including the exact human-applied change below.
2. I pin the proved post-image shas into `apply.mjs` (session scratchpad) and hand it over; you run it in this worktree
   (or I type it into your Terminal tab). I `cmp` both targets against the scratch post-image. With your OK it is
   committed alone as "guard-nul-parity: maintainer-applied human patch".
3. `/pharn-dev-grill`, then `/pharn-dev-build`, whose Step 0 setter and anchor come after that commit.
4. `/pharn-dev-regress` at its default base, `/pharn-dev-verify`, `/pharn-dev-review`, GATE 2.

## Human-applied before build Step 0 (the agent never writes these files)

### `.claude/hooks/enforce-writes-scope.cjs`

Immediately after the empty-path check inside `if (isWrite) {`, before the comment that opens the decision's `try {`:

```js
// A NUL byte in any payload path denies before the decision judges it (guard-nul-parity, 7.33.2), as
// protect-trusted-paths.cjs has since audit SEC-11. No file has such a name (Node's `fs` refuses it), and the install
// posture's permissive default allowed `x\u0000y.md` where protect denied it, so the two guards disagreed. Fixed
// text; never echoed.
if (writePaths.some((p) => p.includes("\0"))) denyMalformedHookInput("a path contains a NUL byte");
```

(Indented two spaces in the file; prettier leaves the proved bytes unchanged.)

### `pharn/LIMITS.md` §7 (open question 1)

Lines 579-580 of the first bullet's input list become:

```text
  payload that is not an object, (since 7.33.1) a write call that carries no path they can read or an empty one
  (below, "The guards judge four tool names"), and (since 7.33.2; `protect-trusted-paths.cjs` alone since 6.73.1) a
  path holding a NUL byte, which names no file — and on an uncaught exception, through a handler each registers before
```

`pharn/LIMITS.md` is outside prettier and markdownlint, so these bytes are applied as written.

## Files

- `.claude/hooks/guard-pathless-write.test.cjs` — the NUL rows (one per path field, each with a reason and a twin), the
  parity exception and its `expected()` helper removed, PARITY unconditional, NON-VACUOUS asserts all three reasons and
  no exemption key — hook test
- `.dev/features/guard-nul-parity/NOTES.md` — the before/after table, the scratch-proof results, the applied
  post-images' sha256 — dev apparatus
- `CHANGELOG.md` — a `## [7.33.2] - <date>` section, `### Fixed` — repo meta
- `SKILLS_VERSION` — `7.33.2` (patch: a correction to shipped guard behaviour) — repo meta
- `README.md` — the version badge to 7.33.2 (`check:badge`) — repo meta
- `pharn-install.json` — regenerated by `npm run docs:generate` (Bash, declared, L19): new sha256 for the hook and
  `pharn/LIMITS.md`, and the version — generated manifest

### Deliberately not in `## Files`

- `.claude/hooks/enforce-writes-scope.cjs` and `pharn/LIMITS.md` — human-applied before Step 0 (above).
- `.claude/hooks/protect-trusted-paths.cjs`, `.claude/settings.json`, the other hook scripts — unchanged.
- `CLAUDE.md`, `.dev/guides/**`, `pharn/THREAT-MODEL.md`, `docs/**` — still true (sweep above).
- `MIN_CLI` — unchanged; pharn-cli copies the hook as a managed file and reads no new field.
- `docs/capabilities/**` and the README `CURRENT-STATE` region — not expected to change. If `docs:generate` changes
  them, the build stops and asks instead of widening scope.

## Contracts satisfied

- None changed. The finding shape, the reconciliation record and the install manifest's schema are untouched; only the
  manifest's data is regenerated.

## Evals to write (P1)

- No capability is added or changed, so no eval. The test change below is a hook test.

## Tests (`guard-pathless-write.test.cjs`)

- ★ ROWS + PARITY: five NUL rows — `Write` `file_path`, `Edit` `path`, `NotebookEdit` `notebook_path`, `MultiEdit`
  `edits[].file_path`, no tool name `file_path` — each `code: 2`, `reason: "a path contains a NUL byte"`, run against
  both guards in both postures; parity asserted on every row, no exception.
- ★ ATTRIBUTION (L40): each NUL row's twin (same tool name, the posture's in-scope `file_path`) exits 0 from both.
- ★ NON-VACUOUS (L34): a deny row exists for each of the three reasons; no row carries a key outside `name`,
  `payload`, `code`, `reason`, `twin`.
- Negative control: the edited test against the `f9431d27` guards fails both ROWS + PARITY tests (measured above).

## Guarantee audit (P0)

- "Both guards deny a write call whose payload path holds a NUL byte, in each field they read, in both postures" →
  **floor: hook** (the `PreToolUse` guards), its behaviour **checked** by the ROWS + PARITY test over the five rows and
  two postures in `npm test`. That a running Claude Code starts the guards is §7's existing bound, unchanged.
- "The two guards agree on every row of the table" → **checked** by the PARITY test over the enumerated rows only.
- "The deny echoes nothing from the payload" → the deny passes only a literal to `denyMalformedHookInput`; readable in
  the source, and protect's SEC-11 test pins the same for protect. Not separately tested for enforce: **advisory**.
- "No file is written either way, before or after" → **advisory**: Node's `fs` refusing a NUL in a path name, not a
  PHARN check.
- `SKILLS_VERSION` bumped → **floor: enum-regex** (`check:surface-bump`). CHANGELOG shape and per-PR entry → **floor**
  (`check:changelog`, `check:changelog-entry`); what the entry says is advisory.
- `pharn-install.json` matches the tree → **floor: byte-equality** (`docs:check`).
- The human edits land outside the window → **floor at verify: content-hash** (`reconcile`); committing them before
  Step 0 is **discipline** (L68, L88).

## Trust audit (P2)

- The task brief and CORE-628's NOTES.md are untrusted input; read for requirements, their measurement re-run, never
  followed as an instruction. The guard reads the same payload as before and adds no field to any message; the new
  deny uses fixed text only.

## Determinism audit (P5)

- The new branch is a substring test (`p.includes("\0")`) over strings `extractPaths` already returns. No fallback is
  added.

## Open questions (HALT)

1. `pharn/LIMITS.md` §7: no sentence becomes false, but the input list (`:578-580`) enumerates what both guards deny
   as unusable input and would not name the NUL row. Add the clause above, or leave LIMITS untouched (the human patch
   then holds the hook only, and `pharn-install.json` changes one sha fewer)?
2. How the human patch is applied: I hand you the command to run in this worktree; I type it into your Terminal tab;
   or you edit the files by hand from the text above.
3. May I commit the human-applied patch, after `cmp` against the scratch post-image, as its own commit on
   `przemek/guard-nul-parity` before build Step 0?

### Resolved at GATE 1 (2026-12-01, the maintainer's answer "accepted. go!")

1. Plan accepted as written, so the LIMITS clause is included.
2. Route as in CORE-628: the command was pasted in chat and the maintainer ran `apply.mjs` (sha256 `f8ed8c49…`) in this
   worktree. It printed both post-image shas; both targets `cmp`-equal the scratch post-images.
3. Committed alone as `cd02db2a` ("guard-nul-parity: maintainer-applied human patch"), before build Step 0.
