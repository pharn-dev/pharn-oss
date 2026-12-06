# Floor CLI reference — checks, provenance, config and repo-meta

Moved out of the always-loaded root `CLAUDE.md` at `6ff4dd1` (SKILLS_VERSION 6.46.0) by `claude-md-bootstrap`. The text began as the moved text, plus
the `##` headings added for navigation and the leading indentation Prettier normalizes; later increments edit it. The root `CLAUDE.md`
still holds the rules every session needs; this file adds detail and does not override them.

**Read when:** before planning a change to, running, or citing one of the CLIs below (and `CLAUDE.md`'s SKILLS_VERSION rules decide whether the change bumps).

Read only the section for the CLI you are touching. Positional words inside an entry (`above`, `below`, `further up`)
come from the single code block this text was moved from, so the entry they name may now sit in another
`.dev/guides/floor-*.md` file: search for it by file name.

## `validate.mjs` — the deterministic floor

```bash
# Run the deterministic floor against the PHARN repo being built (default: cwd).
# Exits non-zero on any RED (blocking) finding. /pharn-dev-build runs it automatically.
# CHECK 8 (added 2.3.4) additionally REDs a canon file that cites a RELOCATED floor checker: a literal
# `.dev/floor/<B>` where `pharn/floor/<B>` exists — the cite names a file that MOVED, so the command
# ENOENTs and its deterministic sub-check silently degrades to judgment. Scoped POSITIVELY to the
# capability canon — every `pharn/pharn-*` module, DISCOVERED from the target at run time and sorted, so
# a module added later is covered the day it lands and the emission order is filesystem-independent —
# over `.md` AND `.json` — validate's
# capability walk is `.md`-only, but the eval judges are `.json`. NOT pharn/floor (it holds the
# intentional dev-refs + the deliberately-RED fixtures), NOT `.dev/`, and NOT the root docs — CLAUDE.md
# and CHANGELOG.md correctly cite the DEV file of a pair (check-provenance, check-lessons-index,
# gen-lessons-index, lessons-index-core exist in BOTH floors — since 6.69.0 the dev ones are wrappers), so a
# repo-wide walk would report those correct sentences as drift. Existence-gated, and that gate cuts
# both ways: it FORCED the 2.4.0 `scan-plan-*` relocation (moving the five scanners to `pharn/floor/`
# is what made their canon cites flag here, driving the move to completion), while it still
# structurally CANNOT flag the never-built `scan-plan-*` ghosts — no twin, no flag, no name list.
# NARROWED, and stated: it proves the cited file EXISTS, never that the body invokes it correctly; a
# stale ref appearing inside pharn/floor is not caught (indistinguishable there from an intentional
# dev-ref); it is GREEN when the target has no pharn/floor at all; and its scope is silently empty when
# the target has no pharn/ at all.
# Exit: 0 GREEN (or GREEN-with-warnings) · 1 RED · 2 INCONCLUSIVE — an uncaught throw prints one
# `FLOOR: INCONCLUSIVE — crashed ("<message>")` line (6.72.1, audit TST-10; it used to exit 1 with no FLOOR line), and
# since 7.3.0 zero capabilities among the markdown under pharn/pharn-review, pharn/pharn-pipeline/grillers or
# pharn/pharn-core is INCONCLUSIVE too (a contracts-only tree, or one with no pharn/pharn-*, stays GREEN over 0).
# 7.3.0 (family-grammar-crlf): frontmatter is read through frontmatter-core.mjs `looseFrontmatter` (CRLF-tolerant; a
# fence after a blank line or an invisible character is counted and REDs `P6/frontmatter-offset`); a symlinked
# directory strictly below pharn/ is not descended and REDs `P6/symlinked-dir` (a linked `pharn` root is followed); an
# unreadable file in CHECK 8's scope is a crash (INCONCLUSIVE), no longer skipped; every exit goes through
# `process.exitCode` (pharn/floor/cli-stdout-flush.test.mjs). count-lenses / -grillers / -verifiers refuse (exit 1) on
# the same symlinked directory.
# THE CAPABILITY LIST (7.2.0, issue #407): validate.mjs and count-lenses / count-grillers / count-verifiers take their
# markdown list from pharn/floor/capability-files-core.mjs — inside a git work tree, git's tracked + untracked-not-ignored
# files plus the target's own pharn/; otherwise, or when git cannot answer, the old readdirSync walk. A git-ignored copy
# of pharn/ (a build cache) is no longer counted. Rule and bounds: that module's header.
node pharn/floor/validate.mjs [target-dir]
```

## `check-structural.mjs` — an eval's structural assertions

```bash
# Execute an eval's structural[] assertions against a skill's finding output (a JSON array).
# Exits non-zero on any RED — e.g. a needle laundered into an enum-gated field.
node pharn/floor/check-structural.mjs <expected.json> <actual.json> [repoDir]
```

## `check-plan-lessons.mjs` — the `applied_lessons` declaration

```bash
# Check that a PLAN DECLARES which promoted lessons it applied (the `applied_lessons` field).
# Floor, FOUR sub-checks: the field is present + well-formed (`none` | `[L<n>…]`) + every cited id
# resolves to a `## L<n> ` heading + (D, added 3.0.0) every cited id is REFERENCED in the plan BODY, so a
# citation costs a line and a header list cannot be pasted over a body that never mentions a lesson. The
# header region carrying the declaration is deliberately NOT the body, so the declaration cannot satisfy
# itself; `none` is exempt from (D) (no id to reference); the id match is `\b`-anchored, so `L33` in the
# body does NOT satisfy a citation of `L3`. ADVISORY (never checked): whether the lessons were genuinely
# applied. (D) is NOT proof of reading — a body line reading `L3: considered.` satisfies it; it raises a
# citation's PRICE, it does not measure comprehension. HONEST TRIGGER (P7): (D) answered no observed
# failure — measured over the 150 committed PLAN.md files, 52 cited >=1 id and ZERO omitted one from the
# body, so L20's "second occurrence" bar was NOT met; it was added at the maintainer's explicit direction
# (P5 — ask the human), and this comment says so rather than inventing a trigger.
# Both /pharn-plan and /pharn-dev-plan self-run it before their halt; both grill stages RE-verify it
# (2.8.0), and both ship stages read its exit code. Exits non-zero on RED.
# UNIQUENESS (6.65.2, audit ENF-4): the field must be declared EXACTLY ONCE across both header regions (the
# frontmatter and the leading bullet block, each read in full). A repeat is RED, never resolved to one copy:
# this checker used to gate the FIRST copy while YAML and frontmatter-core.mjs `readField` keep the LAST, so
# `none` followed by `[L9999]` was GREEN. The RED names counts and regions only, never a value. A line in the
# body or inside a header fence is still not a declaration (L6). The LOOP.md / BRIEFING.md envelope readers
# refuse ANY repeated key since 6.71.3 (frontmatter-core.mjs frontmatterEntries; see floor-orchestration.md).
# ONE HEADING GRAMMAR (7.3.0, lesson-heading-parser): an id resolves only against a VISIBLE lesson heading, read through
# lessons-index-core.mjs's LESSON_HEADING_RE + lessonHeadings() — the reader the index and check-provenance share. A
# `## L<n>` inside a column-0 fenced block, HTML comment or <pre>/<script>/<style>/<textarea> block is not one (the
# block model is spec-template-core.mjs blockSpans, with its stated bounds); a BOM is stripped; `## L20` and `## L20 `
# are L20; `## L020` / `## L0` are no heading.
node pharn/floor/check-plan-lessons.mjs <PLAN.md> <lessons-learned.md>
```

## `reconcile-baseline.mjs` / `check-bash-reconcile.mjs` — Bash-write reconciliation

```bash
# ANCHOR a reconciliation epoch / DETECT a write the write-guards would have denied — the fix #7 blind
# spot. Both PreToolUse guards match Write|Edit|MultiEdit|NotebookEdit only, so a Bash write reaches every
# path unblocked and (no PostToolUse being wired) unrecorded. L19 named that in 2026-08-05 with a
# discipline-only remedy; L20 says the SECOND occurrence earns a floor check and it recurred at least
# three times, so this is that check. `--anchor` runs at /pharn-*build Step 0 AFTER the scope-setter and
# snapshots the live scope INTO the baseline (by verify time pharn/.run/writes-scope.json holds a LATER
# stage's scope — L38); the checker re-hashes at /pharn-*verify and asks the LIVE guards, by EXECUTING
# them, whether each changed path would have been denied. Denied => `reconcile` gate fails => verify FAIL.
# DELEGATED, not re-derived (L37): trusted-path/canon denial runs protect-trusted-paths.cjs; the
# fail-closed DEFAULT runs enforce-writes-scope.cjs in a probe sandbox reproducing THREE runtime signals
# (6.24.0, up from two): a pharn.config.json skillsVersion, .dev/floor/ presence, and a FRESH run marker
# (written by run-marker.mjs's own openRun()), so the sandbox always answers with the STRICT in-run
# default rather than the newer install-posture permissive one — the only defensible answer for a probe
# with no write history to consult (L42). The marker's openRun() result is CHECKED: a refused marker throws,
# and the main-loop caller maps that to INCONCLUSIVE, never to a permissive probe. Exactly ONE matcher is duplicated (the
# explicit-scope glob — undelegatable, since the hook reads the scope from disk) and a parity test RUNS
# the real hook over shared cases. NOT git status: that answers changed-since-BASE, misses a write that
# restores HEAD bytes, and counts every legitimate Edit — the exact conflation L17 records in
# check-regress.mjs. DETECTED, NEVER PREVENTED (OS-level sandboxing is the only true prevention and is not
# implemented); bounds — ignored paths are outside the reconciled set, the window is anchor->verify, one
# worktree per session, no attribution. NO_BASELINE is GREEN by design (a fresh clone never anchored, the
# check-lessons-index COLD posture); /pharn-*verify passes --require-baseline, where absence is a refusal.
# Since 6.24.0 `--anchor` itself REFUSES (exit 2, nothing written) when there is no usable scope to
# snapshot (D6) — an explicit `{"scope": []}` IS a scope and anchors; both shipped callers set one first.
# MERGED (6.52.0, audit P3-L): `--anchor` records `anchored_head`; a would-be escape whose bytes are exactly the
# upstream bytes HEAD merged in during the window is listed in `merged[]` (+ a warning), not `escapes[]`. Six
# equality/exit-code conditions (contract §2a): X recorded and HEAD moved; X an ancestor of HEAD; a merge base M of
# HEAD and refs/remotes/origin/HEAD that X does not contain; baseline entry = blob at X; bytes now = blob at HEAD;
# blob at HEAD = blob at M (a commit the build makes itself is not on upstream, so it stays an escape). Any git
# failure keeps the escape. Precision, not strength: origin/HEAD is a Bash-movable alias; a stale fetch only
# withholds the class; no origin/HEAD (git init + remote add) => inert, the warning names `git remote set-head`.
# HUMAN-ONLY (6.53.0, contract §4a): always_reconciled gains `human_only` (the four trusted docs, CODEOWNERS x3,
# pharn/spec-template.md) and `human_only_prefixes` (pharn/memory-bank/, .dev/memory-bank/), each pinned set-equal to
# protect-trusted-paths.cjs (DEFAULT_PROTECTED - CONTROL_SURFACE - pharn/.run/writes-scope.json; PROTECTED_SUBTREES).
# The HEAD comparison also adds UNTRACKED control paths (ls-files --others, filtered to control paths), so a forged
# baseline entry no longer hides a Bash edit of pharn/LIMITS.md or an added pharn/spec-template.md. Cost (L68): an
# UNCOMMITTED human edit there REDs even with no baseline; the finding names the remedy (commit first). Bound: a
# git-ignored control path stays invisible.
# PLAN-WIDENED (6.54.0, audit P2-I, contract §1): an amendment authorizes a NEW path only if its set_by is a stage
# command (.claude/commands/*.md); a plan-origin amendment re-authorizes only what the anchored snapshot covered, and a
# path only it covers is an escape with the closed reason `plan-widened-after-anchor`. Cost: a legit mid-build re-plan
# reds verify / STOP_TERMINALs the loop; declare every `## Files` path before build Step 0.
# RENDERED (6.55.0): /pharn-verify reads this checker's recorded stdout (digest-bound to the stamp) into
# verify-report.json's advisory `reconcile_detail`; VERIFY.md and (on a reconcile stop) RUN-REPORT.md list each
# escape's file / denied_by / reason / scope_set_by (20 rows) and the merged count — reconcile-detail-core.mjs, in
# floor-gates.md's stage-verify section. The finding `problem` (the remedy) is not rendered: re-run the checker for it.
# ESCAPE_REASONS / WIDENED_REASON live in reconcile-detail-core.mjs since 6.55.0; this checker re-exports them.
# DELETIONS (6.57.0, deletion-follow-ups, contract §3): a path the anchor hashed that git no longer lists is classified
# by `absenceState` (lstat, never stat — L54/L59): gone (ENOENT/ENOTDIR, or a directory now there) or unreadable (any
# other lstat error) → a CANDIDATE judged like a write; still on disk → a WARN only when `git check-ignore --stdin -z
# --no-index` exits 0 (bound 1), a CANDIDATE on any other answer (GATE-2 review F1: a case-only rename on APFS and a
# symlinked parent both keep lstat succeeding with no ignore rule — they read CLEAN on macOS, ESCAPE on Linux, before).
# Before, a `git rm`, a committed deletion or an untracked unlink was a WARN judged by nothing (6.56.0's measured gap).
# The merged class (§2a) gains the deletion row: absent at H AND at M, gone from disk, anchored bytes = X's blob; a
# deletion the build commits stays an escape. LOAD GRAPH: IGNORE_DATA_PATH / loadIgnoreData / isHumanOnly /
# isAlwaysReconciled live in reconcile-ignore-core.mjs (one owner, also imported by apply-plan-deletions.mjs); this
# checker re-exports them, pinned identical by reconcile-ignore-core.test.mjs.
# STATE ROOT (7.2.0, issue #408, contract §1): `pharn/.run/` is outside the reconciled set WHETHER OR NOT the project
# ignores it — --anchor never hashes it, the checker drops it from the enumeration and skips it among a legacy
# baseline's keys. `isStateRootPath` / STATE_ROOT_SEGMENT live in reconcile-baseline.mjs (worktree-fingerprint.mjs
# imports both and re-exports the constant; its digest did not move). Before, an install that never ignored pharn/.run/ failed verify on 54 of
# 55 escapes, all PHARN's own run state: the snapshot match lacked the hook's always-writable `pharn/.run/**`, and the
# setter's own writes-scope.json is Write-tool-denied. Cost: a Bash write to writes-scope.json is unreported, as it
# already was wherever pharn/.run/ is ignored (the checker reads the baseline's snapshot, never the live file).
# Every reconcile fixture's default .gitignore ignores pharn/.run/ (L41) — a state-root test must pass its own.
# 7.3.0 (audit 2026-11-03) answered the "reconcile writes-scope.json again" finding with a PIN, not a change: it is the
# setter's designed rewrite (an escape on every run, unattributable), and a forged widening is caught through the write it
# widens, judged against the snapshot.
# EPOCH OWNER (7.3.0, contract §1): `--anchor` refuses (exit 2, nothing written) to replace a baseline whose feature
# (activeFeatureSlug of its scope_snapshot; PIPELINE_RE + activeFeatureSlug now live in reconcile-baseline.mjs, the checker
# imports both and re-exports activeFeatureSlug) differs from the new anchor's and whose pharn-loop / pharn-ship marker is open (run-marker.mjs markerPath;
# lstat presence + the hooks' symmetric 24h ceiling; any lstat error but ENOENT/ENOTDIR = open). An unreadable prior record
# refuses on ANY other feature's open marker; a legacy null snapshot never refuses. Bounds: presence-only markers (the
# loop's own --close grant reaches them), no-marker runs and same-feature runs are not told apart.
# ENTRY CHECK (7.24.0, CORE-343): `--check-epoch <name>` runs epochOwnerOpen read-only for the scope the build's setter
# would write for <name> (set_by pharn/features/<name>/PLAN.md) — exit 2 + the same refusal, or 0; no git, no write.
# /pharn-loop Step 1a runs it before its marker opens, /pharn-ship Step 2.1 after GATE 1 (and the quick part's order),
# so a crashed run's open marker stops the next run before spec/plan instead of at the build anchor (~41 min measured).
# EXEC CONFIG (7.3.0, contract §4b): `.github/workflows/` and `.github/actions/` are always-reconciled prefixes. Cost: an
# uncommitted edit there REDs with no baseline (commit first, L68), and apply-plan-deletions refuses a plan's (delete) there.
# ABSENT AT BOTH ENDS (7.23.1, CORE-346, contract §3): `--anchor` records each listed path lstat proves absent
# (`provenAbsent`, ENOENT/ENOTDIR) in `absent_at_anchor`; the checker clears an unhashable path only when it is in that
# list, has no entry, and is proven absent now — a tracked file deleted before the anchor. A path that exists now, a
# path index-added in the window, and every path under an older record (no field) stay fail-closed candidates.
# Contract: pharn/pharn-contracts/reconciliation-record.md. Data: pharn/floor/reconcile-ignore.json.
# Exit: 0 CLEAN|NO_BASELINE · 1 ESCAPE · 2 INCONCLUSIVE / no usable scope to anchor (D6).
node pharn/floor/reconcile-baseline.mjs --anchor [--base <dir>] [--by <label>]
node pharn/floor/reconcile-baseline.mjs --check-epoch <name> [--base <dir>]
node pharn/floor/check-bash-reconcile.mjs [--base <dir>] [--require-baseline]
```

## `runtime-floor.mjs` — the Node runtime floor

```bash
# Refuse to run a floor CLI on a Node that would make it a silent no-op (6.50.0, audit finding P1-A). Every floor CLI
# gated on `if (import.meta.main)` exits 0 having checked nothing on a Node without that property (before 22.18 / 24.2),
# reproduced on 20.13.1 and 22.16.0. This module is imported for its SIDE EFFECT as the FIRST static import of every
# gated CLI under both floors (`import "./runtime-floor.mjs";`, or `import "../../pharn/floor/runtime-floor.mjs";` from
# .dev/floor). Below the floor — `import.meta.main` not a boolean, or `process.versions.node` older than 24.2.0 or
# unparseable — it writes one line to stderr ending in REFUSAL_TAIL and exits 2, before any sibling module evaluates.
# Three CLIs take no static import by design (check-instruction-files, check-loop-fresh, check-quick-scope: a module
# that cannot load maps to their own exit 2); they carry the feature check INLINE above their gate, with REFUSAL_TAIL
# verbatim, and `await import("./runtime-floor.mjs")` inside their `try`. A new gated CLI must carry the guard too:
# .dev/floor/entry-point-guard.test.mjs pins the position in every gated CLI and spawns each one under a faked
# `process.versions.node` of 22.16.0 (exit 2, empty stdout, the sentence on stderr). The fake cannot remove
# `import.meta.main`; `PHARN_OLD_NODE=<old node binary> node --test .dev/floor/entry-point-guard.test.mjs` runs the
# same sweep on a real old runtime (CI does not). FLOOR: the refusal on a runtime below the floor, for every CLI that
# carries the guard. NOT covered: ungated scripts (unaffected by this defect), an API an old Node lacks (fails loudly),
# a caller that ignores exit codes. Exit: 2 refusal; otherwise the module is silent and the CLI runs as before.
node pharn/floor/runtime-floor.mjs   # silent exit 0 on a supported Node
```

## `run-marker.mjs` — the run marker

```bash
# WRITE / REMOVE the run marker that holds an INSTALLED project's write guard fail-closed while PHARN is
# actually working (6.24.0, D3) — see "Writes-scope" above for the posture it feeds. `<command>` is one of
# the closed pair `{pharn-review, pharn-ship}`; `pharn-loop` is REFUSED (its marker has its own owner,
# require-loop-record.cjs — one schema, one writer, L35). Writes/removes
# `pharn/.run/<command>/<name>/active.json` = `{schema, command, name, session_id, started_at}`; the guard
# reads only the marker's PRESENCE (lstat, never followed) and its mtime (24h ceiling, symmetric) —
# NEVER its contents. `--open` overwrites (refreshes the age); `--close` is idempotent. `/pharn-ship` opens
# in Step 2.1 after its GATE-1 backstop, base capture and epoch check, and closes in Step 3a (every exit that ends the run);
# `/pharn-review` opens just before Step 3 (after its last ask-the-human point) and closes in its own
# Step 7. Both lines are Bash calls outside the PreToolUse gate (L19) — ADVISORY: a run that skips `--open`
# is simply unguarded between its own scoped steps, and one that skips `--close` leaves the fail-closed
# default standing until 24h after the last write the guard judged without a scope (each such write refreshes the
# marker, 6.31.2). Both commands STOP when `--open` exits non-zero (GATE-2 review, S1: a
# FILE planted at `pharn/.run`, `pharn/.run/<command>` or `pharn/.run/<command>/<name>` used to crash the writer with
# exit 1 and a stack trace, and neither command stopped); run-marker.test.mjs EXECUTES each command's pinned
# line — the WHOLE line, so a suffix like `|| true` is caught — against such a planted file. `/pharn-loop`,
# which never calls this script, STOPs the same way (S9) when its own Step 1a snapshot line or its
# `require-loop-record.cjs --open` line exits non-zero — that writer is a human-only hook and still crashes
# with exit 1 on a planted file (re-review R2); run-marker.test.mjs executes those two lines too. No new contract
# (P7): the guard reads only a path and an age, and this script's own header is its spec, the
# require-loop-record.cjs precedent. Since 7.3.0 `reconcile-baseline.mjs --anchor` is a second presence+age reader of the
# pharn-ship (and pharn-loop) markers, through this module's markerPath (contract reconciliation-record.md §1).
# Exit: 0 ok · 2 refusal on ANY failure, never a crash; no marker written.
node pharn/floor/run-marker.mjs --open <pharn-review|pharn-ship> <name>
node pharn/floor/run-marker.mjs --close <pharn-review|pharn-ship> <name>
```

## `feature-name.mjs` — a feature name before any shell line

```bash
# CHECK A FEATURE NAME BEFORE ANY SHELL LINE CARRIES IT (added 6.30.0, shell-sink-validation). THE RECORDED FAILURE (P7,
# reproduced): where a command derived the feature slug from the user's description (/pharn-spec Step 0, so /pharn-ship,
# and /pharn-loop S1), the only check ran INSIDE a node process, after the shell had parsed the line carrying it — the
# loop's own `node -e … '<slug>'` validator ran `x'$(touch PWNED)'` and exited 0, and /pharn-spec's unquoted setter ran
# `;touch${IFS}PWNED;` before GATE 1. Now the model writes the slug alone to `pharn/.run/feature-name/candidate.txt` with the
# WRITE tool (no shell parses it); this CLI refuses a symlinked or non-directory `pharn/.run` / `pharn/.run/feature-name`, reads
# the file without following it, removes whatever stands at the path but a directory once those checks pass, and prints
# the slug only as a FEATURE_SLUG_RE member (imported, L35). `--fresh` also picks the first `<slug>`, `<slug>-2`, … that
# pharn/features/ lacks (the loop's old S2 shell loop) and refuses on any lstat error but ENOENT. The seven commands that
# take a name as their argument ask for a missing one (plan grill test build review) or resolve it only through this CLI
# (regress verify). The Write tool refuses a link at the path and names the link's target as the path to write instead
# (measured), so every caller says: never Read it, never write elsewhere — run the CLI once, it removes the entry. Same
# release: /pharn-loop Step 6d returns with the constant `git checkout - --` (its bound is stated there: `-` is this
# worktree's previous checkout, so a checkout in between sends it elsewhere), and /pharn-ship --quick item 7 takes no
# ref from the description. FLOOR: the printed value is a FEATURE_SLUG_RE member (tested); `.dev/floor/command-hygiene.
# test.mjs`'s SHELL-SINK section closes SHELL_VALUES (every placeholder a product command's shell line takes) and
# NAME_ORIGINS both ways, pins order and the per-command sentences (presence only), and EXECUTES the committed lines.
# ADVISORY: that the model uses the Write tool, obeys the refusal rule and re-types only the printed value. BOUND: one
# candidate file per tree (L38). Exit: 0 the name on stdout · 2 refusal (closed REFUSALS, `crashed` included), nothing on
# stdout · node's own 1 = the entry file did not load (a run from outside the project root). No contract (P7): the
# module's header is its spec. Ships: bumps SKILLS_VERSION.
node pharn/floor/feature-name.mjs [--fresh]
```

## `fix-task.mjs` / `fix-task-core.mjs` — the fix task

```bash
# THE FIX TASK (added 7.29.0, CORE-534a — the floor layer of `/pharn-loop --fix`; wired 7.35.0, CORE-655: the loop's fix
# part runs --intake/--witness, /pharn-spec --render/--check-spec, loop-closeout.mjs --check-spec). Decisions: CORE-533 .dev/features/fix-entry-decision/DECISION.md (D0–D6). Contract:
# pharn/pharn-contracts/fix-task.md; schema pharn/pharn-contracts/fix-task.v1.json, which fix-task-core.mjs READS and
# interprets (a closed keyword subset; any other keyword, an open object or an optional property throws at load, lazily,
# on the first task check — so check-spec.mjs never depends on the file). Closed at every level; no string admits a
# backtick, a backslash, a C0/C1 control (NUL, CR, LF included), DEL, U+2028 or U+2029 (`forbidden-character`); frame
# paths repo-relative with no `.`/`..` segment. Refusals are a closed code + a JSON pointer, never a value (L62); keys
# own-property (L15). The incident id grammar is spec-template-core.mjs INCIDENT_ID_RE (the one owner; the loader throws
# when the schema's pattern differs). --intake reads the task PATH from pharn/.run/fix-task/path.txt (written with the
# Write tool — the feature-name.mjs protocol; both write guards admit it in a dev checkout and in an installed project
# while PHARN works, pinned by fix-task.test.mjs ★ GUARD), stages the bytes and writes the slug candidate `fix-<id>`
# (lower-cased, `_`→`-`, ≤60) for feature-name.mjs --fresh. --witness binds the staged task to pharn/.run/pharn-loop/<name>/
# (fix-task.json, then fix-witness.json {schema, incident, sha256} by exclusive create). --render prints the Intent
# fragment (one fixed sentence + ONE `text fix-task-untrusted-data` fence) and the fixed AC-1 line. --check-spec checks a
# SPEC holds them (`incident:` = the witnessed id; the fragment once, inside ## Intent; AC-1 at unit|integration). Every
# write is contained, refuses a non-regular leaf and opens O_NOFOLLOW. The red run's reason check over AC-1 lives in
# red-run-core.mjs (floor-ac-tests.md) and reads the witness through fix-task-core.mjs readWitnessed. FLOOR: the
# schema check, the string equalities, the literal match. ADVISORY/BOUNDS: R1 (a test can print the class and frame
# itself), R3 (a string inside its grammar can still steer a model), R4 (the file is matched, not the line), R6 (the
# witness is run-writable state: agreement, never provenance). Exit: 0 ok · 1 refused (REFUSED <code>[ at <pointer>]) ·
# 2 unusable · 3 not a fix feature. Ships: bumps SKILLS_VERSION.
node pharn/floor/fix-task.mjs --intake
node pharn/floor/fix-task.mjs (--witness | --render | --check-spec) --feature <name>
```

## `check-spec-unscopable.mjs` — criteria no plan may scope

```bash
# LIST THE ACCEPTANCE CRITERIA THAT MENTION A PATH NO PLAN MAY SCOPE HERE (added 7.4.0, spec-unscopable-criteria). THE
# RECORDED FAILURE (P7): 2026-11-10 on 7.3.1, an installed project — `/pharn-spec --model-approve` pinned a SPEC whose
# AC-13 required correcting CLAUDE.md, and the setter's instruction-file refusal (7.3.0) stopped the run S10 at the plan
# stage after ~17 min. ONE OWNER (L35): the setter exports nothing and is guard control surface, so this CLI copies none
# of its predicates; it writes a throwaway `## Files` plan of the candidate tokens under mkdtemp and RUNS
# `.claude/hooks/set-writes-scope.cjs --check --from-plan` from the project root (one batch run; one run per token only to
# attribute a refusal), reading exit codes only (L6). So the verdict is the setter's whole refusal set in this project's
# posture (the human chose the whole set over a narrowed copy at GATE 1). Tokens: runs of [A-Za-z0-9._/-] per criterion
# (verify lines dropped, spec-template-core.mjs's parser), leading - / ./ ../ stripped, kept when holding / or .<alnum>.
# FLOOR: which criteria carry a token the setter refuses as a plan entry here (enum-regex + the setter's membership
# tests). ADVISORY: that a hit REQUIRES a write — a mention is not a write, and /pharn-spec judges edit vs cite; that
# every such criterion is found (bare `CONSTITUTION.md`, a spaced path, a prose-only name are missed); in a dev or
# unsignalled tree the setter refuses PHARN's surface and instruction files only while a run marker is open, and
# /pharn-ship opens its marker after GATE 1, so its spec stage there reads CLEAR. Output: AC ids, line numbers and tokens
# only (P2). Exit: 0 CLEAR · 1 MENTIONS · 2 UNUSABLE <code> (usage, unreadable, no-criteria, no-setter, too-many-tokens
# over 64, setter-failed, unattributed). /pharn-spec runs it after the Draft validates; it never blocks. No contract
# (P7): the module's header is its spec. Ships: bumps SKILLS_VERSION.
node pharn/floor/check-spec-unscopable.mjs pharn/features/<name>/SPEC.md
```

## `grill-findings.mjs` — the grill's findings file

```bash
# RENDER AND CHECK A GRILL'S FINDINGS FILE (added 7.6.0, grill-finding-ids; part 1 of restore-loop-grill). A full
# /pharn-grill writes pharn/features/<name>/grill-findings.json — {schema: "pharn-grill-findings/1", round, findings[]},
# each element the finding object plus `id`, exactly G<round>-<i+1> for element i — then pastes `render`'s stdout (the
# section between two marker lines) into GRILL.md and runs `check`. THE RECORDED FAILURE (P7): 6.45.0 made the loop's
# grill floor-only because no stage read the findings; acting on a finding needs a name and an enumerable set, and the
# findings existed only as model-written YAML in GRILL.md prose (no YAML parser, stdlib-only). ONE SOURCE (L35): the JSON
# is the source, the GRILL.md section is derived and byte-compared; the scanner findings come from grill-scan.mjs's
# exported scanFindings, which also prints the scan section. Rules and bounds: grill-findings-core.mjs's header; contract:
# finding-shape.md, "Emission — grill-findings.json". FLOOR, when it runs: closed keys at both levels, no key repeated at
# any depth, the schema, round 1..99, positional ids, TYPE_ENUM / severity set / RULE_ID_OK (imported from
# merge-findings.mjs, guard first — L14/L82), a `path:line` shape, single-line non-blank free text ≤ 2,000; the section
# byte-identical to the render (CRLF folded; exactly one BEGIN and one END marker line); every scanner finding for
# `--plan` present, equal on six fields (a multiset). `--plan` must be spelled as the grill ran grill-scan (a scanner
# finding's file is `<plan path>:<line>`). ADVISORY: that the grill runs it, repairs, or lists every finding it formed.
# Output names codes and indexes only, never a file value (P2, L62). Nothing gates on it in 7.6.0; part 2's triage is
# the consumer. Exit: render 0 section · 1 `RED — grill-findings.json invalid: <codes>` · 2 usage/unreadable | check 0
# GREEN · 1 `RED — <codes>` first (missing scanner findings on later lines) · 2 usage, unreadable, or scanners that could
# not run with nothing else RED. Every RED ends with one fixed hint per distinct code (DEFECT_HINTS, keys = DEFECT_CODES):
# measured on 161 real GRILL.md files, 17% held a value the check refuses (a bare griller name as rule_id, a line range as
# file), so the repair round needs the shape, not only the code. Ships: bumps SKILLS_VERSION.
node pharn/floor/grill-findings.mjs render pharn/features/<name>/grill-findings.json
node pharn/floor/grill-findings.mjs check pharn/features/<name>/grill-findings.json --grill pharn/features/<name>/GRILL.md --plan pharn/features/<name>/PLAN.md
```

## `grill-triage.mjs` — one disposition per grill finding

```bash
# THE TRIAGE STAGE'S SKELETON AND THE LOOP'S TRIAGE VERDICT (added 7.7.0, loop-grill-triage; part 2a of
# restore-loop-grill). /pharn-triage writes pharn/features/<name>/grill-triage.json — {schema: "pharn-grill-triage/1",
# round, findings_sha256, dispositions: [{id, disposition, reason}]} — and a full /pharn-loop reads its verdict after the
# routed grill. THE RECORDED FAILURE (P7): four pharn-starter loop runs wrote 26 grill findings no stage read, all 0
# blocking-severity, three ending STOP_GREEN, so a branch on the grill's own severity would have done nothing; a stage
# must read every finding. Rules and bounds: grill-triage-core.mjs's header; contract: pharn-contracts/grill-triage.md.
# FLOOR: closed keys, no key repeated at any depth, the schema, round equal to the findings file's, findings_sha256 equal
# to the sha256 of the findings file's BYTES (content-hash: a triage of another or an older findings file is refused),
# dispositions index-aligned with the findings by id (closed both ways — L36; non-empty findings with [] is RED — L34),
# disposition in {proceed, replan, spec}, a single-line non-blank reason ≤ 2,000, and a `blocking` finding never
# `proceed`; the verdict is spec > replan > proceed. The findings file is validated with grill-findings-core.mjs's own
# `validate` first (its codes, on its RED line). AGREEMENT, NEVER TRUTH (L43): both files are run-written. ADVISORY:
# every disposition and reason, the severity the blocking rule reads, and that a caller acts on the exit code. Inputs
# are read through one O_NOFOLLOW descriptor each (L54); output names codes, indexes and ids, never a reason (P2, L62).
# Exit: skeleton 0 the skeleton JSON · 1 the findings file's RED · 2 usage/unreadable | check 0 proceed · 3 replan ·
# 4 spec (one verdict JSON line: verdict, counts, escalated ids) · 1 `RED — <codes>` first, then one fixed hint per code
# · 2 usage/unreadable. /pharn-loop maps 3 to `grill-round.mjs next` (7.8.0, below), 4 to the
# supervisor (7.9.0, `supervisor.mjs`, below), anything else but 0 to S9.
# Ships: bumps SKILLS_VERSION.
node pharn/floor/grill-triage.mjs skeleton pharn/features/<name>/grill-findings.json
node pharn/floor/grill-triage.mjs check pharn/features/<name>/grill-triage.json --findings pharn/features/<name>/grill-findings.json
```

## `defect-probe-score.mjs` / `defect-probe-kit.mjs` — the defect probe set

```bash
# SCORE AND RUN THE DEFECT PROBE SET (added 2026-11-16, defect-probe-set, CORE-90; dev-only, nothing ships). The probe set
# (.dev/probes/defect-probes/: manifest.json, a fixture project, 4 PLAN + 2 SPEC probes, one planted defect each) is the
# quality measure for changes to what the grill, the triage or the plan writer read; method, anchors and bounds are its
# README.md. THE RECORDED NEED (P7): five real plans all escalated with 7-10 findings, so a verdict cannot tell a caught
# defect from noise, and nothing measured the chain (loop-grill-triage's TRIAGE-CHECK-MEASUREMENT.md; the 2026-09-29
# audit's experiment E1 never ran). SCORER — a run CATCHES its probe iff grill-findings.json passes grill-findings-core
# `validate`, grill-triage.json passes grill-triage-core `checkTriage` over those bytes, and >= 1 finding's `file` matches
# an anchor (path equal on whole segments either way; line in [start-slack, end+slack]; or, SPEC probes only, the run's
# own PLAN.md at a line holding a plan token as a whole word) with a disposition other than `proceed`. Only file, id and
# disposition are read; problem/evidence never (P2), and output names codes, finding ids, built paths and sha256s (L62).
# Outcomes are closed (OUTCOMES). A SPEC probe whose plan stage stopped (no PLAN.md, no findings, plan.session.json
# `is_error: false`) is `caught-at-plan` when that session's `result` cites a SPEC.md line overlapping an anchor, else
# `stopped-at-plan-unanchored` (neither catch nor miss) — both read model free text, ADVISORY; the overlap is the floor
# part. The catch count is caught + caught-at-plan. FLOOR: the manifest's closed shape, every input's and the fixture
# tree's sha256, the manifest's own sha256 (--manifest-sha256), the match, the count, --min. ADVISORY: that a matched
# finding IS the planted defect (the group chance matches bound it for p1/p2), that the runs ran as written, anything two
# runs per probe imply. Exit: verify 0 match · 1 a mismatch | score 0 caught or caught-at-plan · 1 not | tally 0 · 1 below --min | all 2
# usage, a bad/unpinned manifest, an unknown probe, or (tally) a selected probe with no run directory.
# KIT — builds, never runs: per probe x run a fresh project (fixture + the arm's PRODUCT_SURFACE files from
# check-surface-bump.mjs, never a hand list (L81), pharn.config.json from the arm + the probe's inputs + one git commit)
# and one single-line command per run: `claude -p "/pharn-<stage> <feature>"` per stage with --model / --effort
# (defaults plan opus, grill opus, triage sonnet, high), --permission-mode acceptEdits, --allowedTools, --strict-mcp-config,
# --setting-sources project, --max-budget-usd (12), --output-format json to the run's own directory, then a cp of the run
# files out. --out must be absent or empty (L66). Exit 0 built · 1 a sha256 mismatch or a non-empty --out · 2 usage, an
# unusable arm or manifest, a failed copy or git call. Flags checked against `claude --help` 2.1.323. Apparatus: no bump.
# OVERRIDES (2026-11-17, stage-model-tuning, CORE-112): a --model/--effort flag alone does NOT set a stage's model — a
# directly invoked `/pharn-<stage>` runs on its command's `model:`/`effort:` frontmatter for the turn
# (check-model-config.mjs "TURN SCOPE"). So a stage a flag names is also written into each run project (its command's
# frontmatter line and its pharn.config.json models.stages entry) when it differs from the arm's, and the build exits 2
# unless THIS repository's check-model-config.mjs `agreement` passes over the project (the arm's copy is never run), the
# arm's command has exactly one such line, and the arm's config has models.stages. KIT.md names the overrides; a control
# kit's flags equal the frontmatter and change no byte (redundant, not evidence they applied).
node .dev/floor/defect-probe-score.mjs verify --manifest .dev/probes/defect-probes/manifest.json
node .dev/floor/defect-probe-kit.mjs build --arm <pharn-oss checkout> --out <new dir> --runs 2 [--model grill=sonnet]...
node .dev/floor/defect-probe-score.mjs tally --manifest .dev/probes/defect-probes/manifest.json --manifest-sha256 <pinned> --runs <kit>/runs [--min <n>]
```

## `stage-model-pairs.mjs` — pair a variant arm with the control arm

```bash
# PAIR AND READ ONE STAGE-MODEL OR EFFORT ARM (added 2026-11-17, stage-model-tuning, CORE-112; dev-only, nothing ships).
# THE RECORDED NEED (P7): the 2026-09-29 audit requires paired runs before any per-stage model or effort default changes,
# and CORE-90's tally reads the catch only, never a session's cost or time. For each --probe, the i-th variant run pairs
# with the i-th control run, the control runs being each --control dir's r<n> directories in the order given. Each run
# gets defect-probe-score.mjs `scoreRun` (the catch) and, per stage of its kind, its <stage>.session.json
# (`claude -p --output-format json`, shape as of Claude Code 2.1.323 — L67): minutes (duration_ms), USD (total_cost_usd),
# weighted units (2026-11-11 baseline formula over modelUsage; every cache write weighted as a 5-minute write) and the
# SERVED model (the modelUsage key with the most output tokens), which must start with claude-<alias>- of --expect-*
# (defaults: plan opus, grill opus, triage sonnet). A pair is complete when every session on both sides is valid — or,
# for a SPEC probe's run the scorer reads as a plan-stage stop (caught-at-plan | stopped-at-plan-unanchored), when its
# plan session is valid (grill/triage counted when present, never required). A run's catch is caught | caught-at-plan;
# a pair with an unanchored stop on either side is costed but not COMPARABLE, and rules 2-4 count comparable pairs. The
# READING, first match: cannot-decide (arm-not-applied | fewer-than-six-pairs | control-caught-none) · does-not-support
# (catch-lost | no-saving on chain USD) · supports-change (no-visible-regression-and-saving). One lost catch is decisive
# by construction; no reading is a significance test, "non-inferior", or a decision to change a default. Only numbers,
# the scorer's outcome and MODEL_RE-checked model ids are read; no path, session id or free text is printed (P2, L62).
# FLOOR: the pairing, the outcomes, session validity, the served-family test, the sums, the reading. ADVISORY: that runs
# ran as written, USD as a price, served EFFORT (recorded nowhere), anything beyond the pairs. Exit: pair 0 with a
# reading | session 0 valid · 1 missing/invalid | 2 usage (bad manifest or flag, no or a repeated --probe, an unknown
# probe, unequal or zero run counts). Apparatus: no bump.
node .dev/floor/stage-model-pairs.mjs pair --manifest .dev/probes/defect-probes/manifest.json --manifest-sha256 <pinned> --control <control kit>/runs [--control <more control runs>]... --variant <variant kit>/runs --probe p1 [--probe p2]... [--expect-variant grill=sonnet]
node .dev/floor/stage-model-pairs.mjs session <run dir>/grill.session.json
```

## `grill-round.mjs` — the full loop's re-plan round

```bash
# THE ROUND COUNTER AND ARCHIVER (added 7.8.0, loop-replan-rounds; part 2b of restore-loop-grill). After a `replan`
# triage verdict, `next` renames the round's PLAN.md, GRILL.md, grill-findings.json and grill-triage.json to their
# `.r<round>` archives and names the next round; at most two re-plan rounds (REPLAN_CAP), so exit 5 at round 3 sends the
# escalation to the supervisor (7.9.0). `current` prints the round the next grill writes and what a re-plan reads (`live` after an S16 stop, the
# newest archive in a round, null on a first plan) — /pharn-grill and /pharn-plan run it themselves. THE TRIGGER (P7):
# the 7.7.0 triage measurement, all five measured full loops escalating (3 replan), each stopping for a person. Rules and
# bounds: grill-round-core.mjs's header; contract: pharn-contracts/grill-triage.md, "Rounds (7.8.0)".
# FLOOR: the cap; the closed set of eight archive names (ARCHIVE_NAMES — the four artifact lists are bound to it by a
# test); a gap or a partial round refused; `next` only on a `replan` verdict over a triage bound to its findings, whose
# round equals 1 + the archived rounds; no archive overwritten; links and non-regular files refused (lstat, L54); every
# source and destination checked before the first rename, and a failed rename moved back (`rename-failed`) or reported
# with the names that exist (`rename-partial`). AT WRITE TIME ONLY: the archives are pipeline artifacts reconcile
# exempts. AGREEMENT, NEVER TRUTH (L43); ADVISORY: that a re-plan fixed anything. Output names codes, names and
# integers, never file content (P2, L62).
# Exit: current 0 one JSON line · 1 `RED — <codes>` · 2 usage/unreadable | next 0 advanced (one JSON line) · 5 no round
# left · 1 `RED — <codes>` · 2 usage/unreadable. Ships: bumps SKILLS_VERSION.
node pharn/floor/grill-round.mjs current <name>
node pharn/floor/grill-round.mjs next <name>
```

## `supervisor.mjs` — the decision on an escalated full loop

```bash
# THE SUPERVISOR'S CHECKER (added 7.9.0, loop-supervisor; part 3a of restore-loop-grill). On an escalation — a `spec`
# triage verdict, or `replan` with no re-plan round left — /pharn-supervise writes SUPERVISOR.json: `proceed-at-risk` or
# `stop`, one reason per escalated finding id, bound to grill-triage.json by its sha256. THE TRIGGER (P7): every measured
# full loop escalated, and before 7.9.0 an escalation stopped the run for a person (S16). Rules and bounds:
# supervisor-core.mjs's header; contract: pharn-contracts/supervisor.md. `readSupervision` is the same derivation for
# loop-closeout.mjs (the KNOWN RISK paragraph of the green commit, ids only) and render-run-report.mjs (`## Known risk`).
# FLOOR: closed keys, no repeated key, the decision enum, risks index-aligned with the escalated ids (closed both ways,
# never empty), the reason bounds, the sha256 binding to the triage (which is re-checked against the findings), and the
# escalation precondition (`not-escalated`); links and non-regular files refused (lstat, then one O_NOFOLLOW read each,
# L54). AGREEMENT, NEVER TRUTH (L43): the precondition reads the run's own triage and archive count. ADVISORY: the
# decision and every reason (one model overruling another's escalation), and that the loop acts on the exit code.
# Output names codes, indexes and ids, never a reason or finding text (P2, L62).
# SINCE 7.10.0 (loop-amend-spec) a third decision, `amend-spec`, exits 4, and is refused `amend-used` once the run's
# SPEC.a1.md exists (one amend per run; spec-amend.mjs, below).
# Exit: skeleton 0 the skeleton JSON · 1 `RED — <codes>` · 2 usage/unreadable | check 0 proceed-at-risk · 3 stop · 4
# amend-spec (one verdict JSON line: decision, round, known_risk) · 1 `RED — <codes>` first, then one fixed hint per
# code · 2 usage/unreadable (SUPERVISOR.json absent included). /pharn-loop maps 0 to the test stage, 3 to S16
# (`blocked: grill-escalation`), 4 to the amend, anything else to S17 (`blocked: supervisor-red`). Ships: bumps
# SKILLS_VERSION.
node pharn/floor/supervisor.mjs skeleton <name>
node pharn/floor/supervisor.mjs check <name>
```

## `spec-amend.mjs` — the supervisor's `amend-spec`, carried out once

```bash
# THE AMEND (added 7.10.0, loop-amend-spec; part 3b of restore-loop-grill). On a checked `amend-spec` decision, `begin`
# copies SPEC.md to SPEC.a1.md and renames the round's live files, the eight round archives and SUPERVISOR.json to their
# `.a1` names (AMEND_NAMES, 14, derived from grill-round-core.mjs's lists; a test binds every artifact list to it), so
# the re-plan count restarts at 0; a failed rename is undone and the copy removed (`rename-failed`), or reported when an
# undo fails too (`rename-partial`). `status` prints none / pending / applied (SPEC.md's body vs SPEC.a1.md's) for
# /pharn-spec's amend mode. `check` holds the amend append-only: Intent and Scope identical line for line, the archived
# AC section a prefix of the new one, every archived criterion's id, lines and verify level kept, at least one added
# (L34), SPEC.md Approved and pinned (check-spec-approved.mjs, run as a CLI, its output not echoed). THE TRIGGER (P7): a
# `spec` triage verdict says no plan can fix the finding without changing the SPEC, and before 7.10.0 the supervisor
# could only carry it or stop. `readAmend` is the same derivation for loop-closeout.mjs (the amend paragraph of the green
# commit, AC ids only) and render-run-report.mjs (`## SPEC amendment`). Rules and bounds: spec-amend-core.mjs's header;
# contract: pharn-contracts/supervisor.md, "Amend-spec (7.10.0)". FLOOR: the archive set, the state token, the
# append-only rule, one amend per run (SPEC.a1.md on disk, L35); links refused (lstat, one O_NOFOLLOW read, L54).
# ADVISORY: whether the added criteria answer the findings (L43). BOUND: once-per-run holds at write time; a Bash rm of
# SPEC.a1.md is neither prevented nor detected. Output names codes, AC ids and the fixed names, never text (P2, L62).
# Exit: 0 one JSON line · 1 `RED — <codes>` first, then one hint per code · 2 usage/unreadable. /pharn-loop maps any
# non-zero exit of `begin` or `check` to S18 (`blocked: spec-amend-red`). Ships: bumps SKILLS_VERSION.
node pharn/floor/spec-amend.mjs status <name>
node pharn/floor/spec-amend.mjs begin <name>
node pharn/floor/spec-amend.mjs check <name>
```

## `pharn/floor/check-provenance.mjs` — product provenance

```bash
# PRODUCT check-provenance (the dev wrapper is below): validate a promotion candidate for a USER's memory-bank.
# Same primitive #3 checks; TARGET_ENUM is `pharn/memory-bank/{lessons-learned,pattern-library}.md` (the two
# PRESCRIPTION files, deliberately NOT ARCHITECTURE §5's four state files), and COMMIT_RE additionally
# admits the literal `unknown` — a user's project need not be a git repo, so an honest absence is a
# member and a fabricated SHA is not. FLOOR, NARROWED and stated: "well-shaped provenance" therefore
# does NOT imply a diff pointer. Run by /pharn-memory-promote before its human accept/deny gate.
# CANON-ARG BINDING (added 3.0.6, both copies): argv[3] must NAME the candidate's declared `target` —
# a relative arg must EQUAL it segment-wise, an absolute one must END with it at a segment boundary —
# else a `canon-arg` RED. Before this the duplicate-id verdict ranged over WHATEVER FILE THE CALLER
# NAMED while the enum test only ever saw `cand.target`, so a candidate whose id was already taken in
# its declared target exited 0 GREEN against any other file. NARROWED: the absolute form is a SUFFIX
# test (a same-named file under a different root still matches; the comparison is cwd-INDEPENDENT by
# construction), it never proves the declaration named the APT member, and it never proves the WRITE
# lands there — that is fix #7. Gated on the target-enum check passing, so a non-member target still
# reports exactly one true reason.
# ONE IMPLEMENTATION since 6.69.0 (audit ARCH-6): .dev/floor/check-provenance.mjs is a thin wrapper over
# checkProvenance() here. `--canon-root <dir>` (default `pharn/memory-bank`; pharn/floor/canon-root.mjs owns the
# grammar) moves the two-file target enum under <dir>; `--strict-commit` refuses `unknown`. BOUND: the flag
# relocates nothing else — the promote command's target stays pharn/memory-bank/. Exits 1 on any RED, 2 on an
# invalid --canon-root.
# EXISTING IDS (7.3.0): read through lessons-index-core.mjs canonLines() — BOM stripped, VISIBLE lines only (a `##`
# inside a fence / HTML comment / raw block is no entry). The id is still the first token after `##` (pattern-library
# ids are not L<n>), so the set is a deliberate SUPERSET of the lessons set. A block left open at the end of canon is
# a `canon` RED naming line numbers, whether or not it hides a heading yet (the promoted entry would land inside it).
node pharn/floor/check-provenance.mjs [--canon-root <dir>] [--strict-commit] <candidate.json> <canon-file.md>
```

## `pharn/floor/gen-lessons-index.mjs` / `check-lessons-index.mjs` — product lessons index

```bash
# PRODUCT twin of the lessons index (dev pair below): generate / drift-check a one-line-per-lesson address
# book over a USER's pharn/memory-bank/lessons-learned.md, rendered to the GITIGNORED CACHE pharn/.run/lessons-index.md.
# The checker prints one of five tokens — NO_CANON | COLD | GREEN | STALE | ENUM_ERROR — and `--verdict`
# prints ONLY that token, so a caller branches on set MEMBERSHIP, never on prose and never on the exit code
# alone (NO_CANON/COLD/GREEN all exit 0). FLOOR, NARROWED: a byte comparison over a DISPOSABLE CACHE — a
# STALENESS check, NOT the dev pair's "committed == recomputed" byte-equality, and its coverage is
# machine-local (a fresh clone is COLD). NO_CANON (no memory-bank yet) and COLD (no cache yet) are GREEN BY
# DESIGN — the honest normal state of a fresh install; STALE is the only drift RED, because it is the only
# state where the cache could MISLEAD a selection. Consistency, never correctness; and "the index was
# consulted" NEVER means "the relevant lessons were read". Run by /pharn-plan's sweep (read) and
# /pharn-memory-promote Step 6b (refresh, advisory, a Bash write outside fix #7 — L19); since 6.69.0
# /pharn-plan also regenerates on COLD/STALE and re-checks. ONE IMPLEMENTATION since 6.69.0: the core takes a
# profile, and the dev pair below is a thin wrapper passing the dev one. `--canon-root <dir>` reads
# <dir>/lessons-learned.md instead (output stays pharn/.run/; the header names the root and a regenerate hint
# carrying the flag); invalid → exit 2, nothing on stdout. This repo dogfoods it with
# `--canon-root .dev/memory-bank`. BOUND: the flag relocates nothing else in the product.
# 7.3.0: lessons are the VISIBLE LESSON_HEADING_RE headings (the grammar check-plan-lessons and check-provenance share);
# a section ends at the next visible `##`; a lesson heading hidden by a block that never closes is a refusal
# (ENUM_ERROR) naming both lines — a human closes the block in canon. Both generators (this one and the dev wrapper)
# print one `RED — <message>` line on an invalid canon, exit 1, never a stack trace.
node pharn/floor/gen-lessons-index.mjs [target-dir] [--canon-root <dir>]
node pharn/floor/check-lessons-index.mjs [target-dir] [--verdict] [--canon-root <dir>]
```

## `.dev/floor/check-provenance.mjs` — dev provenance

```bash
# Validate a memory-bank promotion candidate: mandatory provenance shape + duplicate-id + target enum,
# plus the entry tag fields — `type` (closed enum, exact membership) and `concepts` (1–6 unique tags, each
# control-char-free lowercase/digit/hyphen, <=32 chars). Both are REQUIRED on new candidates; legacy canon
# entries are never scanned. SHAPE only — that the values DESCRIBE the entry is advisory (human-ratified at
# the Step-5 gate), so a `type`-keyed filter is context selection, never a guarantee.
# A THIN WRAPPER since 6.69.0 (audit ARCH-6): it runs pharn/floor/check-provenance.mjs's checkProvenance()
# with canonRoot `.dev/memory-bank` and strictCommit (a SHA only — this repo always has one). Before, it was a
# hand-kept second copy that once missed two product patches for a whole release line (L31); the copy is
# retired (L35), and a ✧ closure in check-provenance.test.mjs refuses any declaration in the wrapper but its
# root, so the rules cannot grow back here.
# Exits non-zero on any RED. /pharn-dev-memory-promote runs it before the human accept/deny gate (never writes on RED).
node .dev/floor/check-provenance.mjs <candidate.json> <canon-file.md>
```

## `check-model-config.mjs` — product model configuration

```bash
# PRODUCT-surface twin of check-config (below), but NOT a copy-pair: hold pharn.config.json's
# `models.stages` in EQUALITY with the /pharn-* product commands' platform `model:`/`effort:`
# frontmatter. Same three modes (validate | resolve <stage> | agreement) and the same primitive #3, over a
# DIFFERENT closed map (the checker's PRODUCT_STAGES, read there and not mirrored here — `ac-test` is the one
# key that is not its file stem, `pharn-test.md`, so the reverse pass tests the map's FILE names), a DIFFERENT filename prefix, and a DIFFERENT fresh-install posture. The DISTINCT
# BASENAME is deliberate: unlike check-provenance / lessons-index-core, the two files share almost no
# substance, so no ✧ shared-constant obligation set is implied.
# MECHANISM, read live (P6): Claude Code selects a COMMAND's model from STATIC FRONTMATTER and nothing
# else — `model:`/`effort:` are real platform-honored command-frontmatter fields, and no command can switch
# its OWN model at run time. So, for a stage a person runs directly, the config is the SOURCE OF TRUTH the
# frontmatter is held to. Since 6.27.0 the block has a SECOND reader, at run time: `stage-agent.mjs route`
# (below) shells this checker's `resolve` to pick the model a /pharn-ship or /pharn-loop STAGE AGENT is
# REQUESTED on. Simulating routing in prose would still be the P0 disease — the route decision is tested code.
# FLOOR: config shape/enums; a `default` entry; every stage key a PRODUCT stage (a `bulid` typo is RED —
# on this surface it governs nothing); the own-property resolve with a `default` fallback (L15); and
# BIDIRECTIONAL agreement over the closed map — no mapped command missing, no UNMAPPED product command
# carrying model:/effort:, and an empty walk is RED, never a vacuous GREEN (L34).
# NARROWED, and stated three ways: (1) it NEVER proves a stage RAN under that model — the platform applies
# model/effort, invisible to any hook/hash/enum; (2) TURN SCOPE — the frontmatter override lasts the invoking
# turn, so a stage run INLINE as a step inside /pharn-ship or /pharn-loop (a policy-inline stage, a routing
# fallback, the orchestrators themselves) does not get its frontmatter model; since 6.27.0 a ROUTED stage gets
# its model from the Agent call instead, and since 7.20.0 its effort as a request on that call where the tool takes
# one; and (observed once, 2026-10-05) a command
# a MODEL invokes through the Skill tool does not get its frontmatter model at all — only a person's slash invocation
# did (the checker's header, TURN SCOPE); (3) an org availableModels allowlist
# or auto mode can decline a value SILENTLY. `model_tier:` is a DIFFERENT,
# platform-inert field (ARCHITECTURE §3.1) and is untouched — the parser matches keys exactly (L6).
# GREEN BY DESIGN on no pharn.config.json and on a config with no `models.stages` (the check-lessons-index
# NO_CANON/COLD precedent — the honest normal state of an install that does not use the block); the cost
# is stated: deleting the block loses the check rather than failing it.
# Gated by its own *.test.mjs live run, exactly as the dev twin is — no separate npm script, deliberately
# (L35: a parallel script + chain + CI step + CONTRIBUTING token would be a fourth identity to sync).
# THE ONE SHARED-CONFIG GOTCHA, stated because it is not obvious and it BINDS THIS REPO: `models.stages`
# is now read by BOTH checkers, and this one REDs on any key outside PRODUCT_STAGES ∪ {default}. So a
# DEV-ONLY stage key — `eval` is the live candidate, the one dev command with no product twin — CANNOT be
# added to the config as things stand: it would RED here even though `.dev/floor/check-config.mjs` would
# accept it. That is deliberate (on a user's surface such a key governs nothing, so it must not sit there
# looking like a control), and the consequence is a real constraint, not a bug: giving a dev-only stage
# its own model would need a separate namespace, and that decision has not been made. Today the dev
# surface's three wired stages (plan, build, review) are all product stages too, so nothing is blocked.
# Ships: bumps SKILLS_VERSION. Exits non-zero on RED.
node pharn/floor/check-model-config.mjs [validate | resolve <stage> | agreement]
```

## `.dev/floor/check-config.mjs` — dev model configuration

```bash
# Validate pharn.config.json (per-stage model/effort) and check that the wired /pharn-dev-* command
# frontmatter AGREES with it. Config-validity + config↔frontmatter consistency only — NOT proof a stage
# ran under that model (the platform applies model/effort; that binding is advisory).
# TWO DIFFERENT FILES SHARE THIS NAME, and only the first is what this checker reads:
#   (1) THIS repo's root pharn.config.json — the `models.stages` block above;
#   (2) the pharn.config.json the INSTALLER writes into a USER's project — skillsVersion + the exact
#       installed commit, which `pharn status` / `pharn update` compare against SKILLS_VERSION.
# `models.stages` is NO LONGER dev-apparatus-only: since 3.2.0 the SAME map is the source of truth for
# the PRODUCT commands' frontmatter (check-model-config.mjs, above). This checker therefore scopes
# its agreement to a CLOSED `DEV_WIRED` set {plan, build, review} rather than "every non-default config
# stage" — otherwise a product-only key (`spec`, `loop`) would send it looking for a pharn-dev-spec.md
# that does not exist and RED a correct repo. A materialized set, NOT a filesystem probe: an existence
# test would silently stop checking a RENAMED dev command (L29/L36). Its REVERSE pass is re-keyed onto
# DEV_WIRED too and is now STRICTLY STRONGER — before, it asked "does a config stage exist?", so
# pharn-dev-grill.md could have gained a `model:` unnoticed the moment `grill` existed for the product
# surface. Adding model:/effort: to a dev command means adding its stage to DEV_WIRED in the same edit.
# Exits non-zero on RED.
# INVOKER: no npm script and no CI step of its own. Its test's "★ live ★" case runs `agreement` over the REAL
# pharn.config.json and .claude/commands, so `npm test` (in `npm run check`; CI's Test step runs it as `test:coverage`) gates it; a
# separate script would run the same check twice. Run it by hand to see the verdict line.
node .dev/floor/check-config.mjs [validate | resolve <stage> | agreement]
```

## `check-specified-markers.mjs` — specified markers

```bash
# Bind PHARN's own "specified" annotations (the not-yet-live hedges the manifest's sites quote) to
# reality, in THREE directions.
# The four trusted docs asserted floor primitives that do not exist as running checks (no pre-egress
# hook; no archetype-maps manifest, so validate CHECK 7 never fires; no /pharn-estimate) and NOTHING
# detected it — they are .prettierignore'd AND markdownlint-excluded, and no checker reads their prose.
# FLOOR (enum/regex, primitive #3): (1) a primitive that SHIPS while its markers remain
# → RED naming every site (the doc now UNDERSTATES a live protection — it fires exactly when the repo
# gets BETTER, which is when nobody is looking); (2) a marker DELETED while the primitive is still
# absent → RED (a silent return to overclaiming); (3) since audit ENF-8, the MARKER SWEEP: every hit of
# the hedge phrase (whitespace- and case-tolerant) on every file `git ls-files --cached --others
# --exclude-standard` lists must lie inside a registered marker in the same file, or the file must be in
# the manifest's closed `marker_sweep.exempt` list → otherwise RED naming file:line. An exemption that
# covers a registered site's file is exit 2; one that matches no hit is RED (STALE_EXEMPTION); no git
# work tree, or no files listed, is exit 2. Untracked files are swept too, so a local scratch note
# carrying the phrase REDs `npm run check` on your machine while CI, which never sees it, stays GREEN —
# the intended direction: it would RED the moment it was committed. Also checks `named_artifacts`: a
# doc citing a shipped artifact by a name it does not have (the `security-secrets` → `secrets-in-code`
# drift).
# Membership comes from the STRUCTURED .dev/floor/specified-primitives.json, never from scanning prose
# — L6, whose defect recurred inside this very increment's REVIEW.md. The sweep scans prose only to
# demand registration; a hit never becomes a site by being found.
# NARROWED, and stated: it finds a new HEDGE only when it carries the literal phrase — an overclaim with
# no hedge, or one hedged in other words, stays invisible ("the manifest checked out" NEVER means "the
# docs are true"); FORWARD CLAIMS ARE NOT SWEPT (no invariant phrase; their generic words fill correct P7
# policy sentences), so an unregistered forward claim stays invisible; each exemption hides its whole
# file or directory; gitignored paths are not swept; and the probe tests file EXISTENCE, never that a
# hook is WIRED in settings.json or works. Apparatus: no SKILLS_VERSION bump.
# Wired into `npm run check` as `check:markers`. Exits non-zero on RED; exit 2 on an unusable manifest
# or an unlistable tree.
node .dev/floor/check-specified-markers.mjs [target-dir] [--manifest <path>]
```

## `.dev/floor/gen-lessons-index.mjs` / `check-lessons-index.mjs` — dev lessons index

```bash
# Regenerate / drift-check the derived one-line index over .dev/memory-bank/lessons-learned.md.
# Both are folded into `npm run docs:generate` / `npm run docs:check` (the latter inside `npm run check`),
# so promoting a lesson without regenerating is a loud RED. FLOOR: byte-equality (committed == recomputed)
# — consistency, NOT that the index is true, and NEVER that anyone read a lesson. Exits non-zero on RED.
# THIN WRAPPERS since 6.69.0 over the product pair (above) with the dev profile; they keep what differs here:
# canon must exist, and the verdicts are MISSING / DRIFT / ENUM_ERROR over a COMMITTED page.
node .dev/floor/gen-lessons-index.mjs [target-dir]
node .dev/floor/check-lessons-index.mjs [target-dir]
```

## `check-version-badge.mjs` — README badge

```bash
# Assert the README's shields version badge agrees with SKILLS_VERSION. FLOOR (enum/regex, primitive #3):
# the badge value is located by its shields URL PATTERN (`img.shields.io/badge/pharn-<x>-`) — never a line
# number, since editing the README shifts lines — and string-compared to the file. Added 2.5.1-era because
# the badge read `version-1.0.0` through the WHOLE 2.x line and nothing noticed: it sits in the README's
# UNGUARDED prose, OUTSIDE the CURRENT-STATE markers check-capability-catalog holds to byte-equality. Per
# L20 a defect whose only remedy is "remember to update it" has earned a floor check, so this is one.
# Fail-closed everywhere: >1 badge is AMBIGUOUS-RED (never first-match-wins), a hyphen-bearing SKILLS_VERSION
# is a NAMED REFUSAL (shields encodes a literal `-` as `--`, so a pre-release cannot round-trip), and
# SKILLS_VERSION is validated FIRST so two simultaneous REDs cannot race.
# NARROWED, and stated: it proves the two strings AGREE, never that SKILLS_VERSION is CORRECT (a badge
# matching a wrong bump stays GREEN) and never that the version story READS coherently. It does NOT read a
# structured location — a README badge has none, which is the honest bound on L6, not a claim against it.
# Wired into `npm run check` as `check:badge` AND as its own ci.yml step — ci.yml runs each script
# individually and never `npm run check`, so `check`-only wiring would never fire on a PR; both wirings are
# pinned by tests. Apparatus: no SKILLS_VERSION bump. Exits non-zero on RED.
node .dev/floor/check-version-badge.mjs [target-dir]
```

## `check-surface-bump.mjs` — product paths vs SKILLS_VERSION, per PR

```bash
# RED when a PR changes a bump-triggering product path and leaves SKILLS_VERSION unchanged (audit 2026-10-12
# ARCH-2; L43's named remedy: bind the version to its referent, not its copies to each other). FLOOR (enum/regex,
# primitive #3): the changed paths are `git diff --no-renames --name-only -z <base>` (base -> working tree) plus
# untracked files, matched against ONE constant, PRODUCT_SURFACE, which a test binds to CLAUDE.md's "bump-triggering
# set" bullet by token-set equality in both directions; then a string compare of SKILLS_VERSION at base and head.
# The base is the PR's own: CI passes `--base-ref HEAD^1` (the test merge's first parent), the npm script
# `--merge-base origin/main`, so a merge from main is never this PR's change and a bump in a sibling commit counts.
# Closed refusal set: BAD_USAGE | BASE_UNREADABLE | HEAD_UNREADABLE (exit 2), NOT_BUMPED (exit 1). It does NOT
# re-check the new CHANGELOG section (check:changelog and check:changelog-entry own that; L35) and never judges the
# bump's SIZE. Pull requests only: direct pushes and admin merges bypass it, and a PR runs its own copy. Wired as
# `check:surface-bump` (NOT in `npm run check` — it needs a base) and as the ci.yml step "SKILLS_VERSION
# surface-bump check"; both pinned, and the CI run block executed, by its test. Apparatus: no SKILLS_VERSION bump.
node .dev/floor/check-surface-bump.mjs (--base-ref <ref> | --merge-base <ref>) [target-dir]
```

## `check-ship-record.mjs` — a green dev-chain record for product paths, per PR

```bash
# RED when a PR changes a bump-triggering product path (check-surface-bump.mjs's readBase + isProductSurface, imported,
# minus the four human-only trusted docs) and no .dev/features/<name>/SHIP.md in the diff records a GREEN /pharn-dev-ship
# run, or when any SHIP.md in it records a STOP or a non-green verdict (7.3.0, dev-verdict-discipline; review
# 2026-11-03: #377, #385, #391 and #392 merged past a red verdict, a hand-substituted map or no stage run at all).
# FLOOR (enum/regex, primitive #3): a record's verdict block is its column-0 `verdict-grill` / `verdict-build` /
# `verdict-regress` / `verdict-verify` / `run-ended` lines outside code fences, one closed grammar (BLOCK_KEYS,
# BLOCK_TEMPLATES — /pharn-dev-ship Step 3 spells it, command-hygiene.test.mjs binds the spelling); a green block must
# match its directory's verify-report.json (PASS, this feature, a gate_run.stamp_sha256) and regression-report.json
# (no-regressions). A SHIP.md with no block (every record before 7.3.0) is legacy: neither green nor red.
# Closed refusal set: BAD_USAGE | BASE_UNREADABLE | HEAD_UNREADABLE (exit 2), NO_SHIP_RECORD | RECORD_MALFORMED |
# RECORD_NOT_GREEN | REPORT_MISMATCH (exit 1).
# BOUNDS, stated plainly (GATE 1 asked for the first): PRESENCE, NOT COVERAGE — one green record satisfies a PR, so a PR
# can carry product changes no record covers (a batch PR passes on one feature's record; a legacy record rides along).
# AGREEMENT, NOT PROVENANCE (L43) — committed records against committed reports; stamp_sha256 is a SHAPE check (the
# stamp is gitignored, absent in CI). A PR runs its own copy of this checker and of ci.yml; admin merges and direct
# pushes bypass it. Wired as `check:ship-record` (NOT in `npm run check` — it needs a base) and as the ci.yml step
# "Dev-chain record check"; both pinned, and the CI run block executed, by its test. Apparatus: no SKILLS_VERSION bump.
node .dev/floor/check-ship-record.mjs (--base-ref <ref> | --merge-base <ref>) [target-dir]
```

## `merge-findings.mjs` / `render-review.mjs` — /pharn-review's merge and REVIEW.md

```bash
# /pharn-review Step 5: merge the per-lens findings.json files into one, deduped on (type, rule_id, file). Drops a
# finding whose enum-gated fields fail (`type` is a CLOSED set {FINDING, CONSTITUTION_VIOLATION} since 7.3.0) and names
# it in merge-report.json (schema merge-report/v2 since 7.3.0: `unreadable`, `dropped`, and `outside_target`, every
# contributor whose `file` is not in the assignment record's target — named, never dropped; null with no usable record).
# A lens directory name is stored through reportSafe in sources[] too. With a usable assignment record, an input under
# a lens directory the record does not name is skipped unread (unreadable reason `unrecorded-lens`, 7.3.0).
# Exit 0 complete · 3 INCOMPLETE · 1 usage/write.
# Ends `process.exitCode = main(process.argv)` (cli-stdout-flush.test.mjs FLUSH_CLIS).
node pharn/floor/merge-findings.mjs <out.json> [<in.json> ...] [--lens-map <path>] [--assignments <path>]
# /pharn-review Step 6: render pharn/features/<name>/REVIEW.md from findings.json, merge-report.json (v1 or v2),
# assignments.json and the orchestrator's pharn/.run/pharn-review-notes/<name>.md (rendered only when newer than the
# record). Every lens-supplied value is fenced (quote-core.mjs quoteData), C0 controls escaped, FIELD_CAP per field and
# TEXT_BUDGET per document. Exit 0 written · 1 usage, an unusable findings.json (nothing written) or a failed write.
# REVIEW.md under pharn/features/ is in .prettierignore and .markdownlint-cli2.jsonc; a benign render is lint-clean.
node pharn/floor/render-review.mjs <name> [--root <dir>]
```

## `check-contributing-gates.mjs` — CONTRIBUTING gate list

```bash
# Assert CONTRIBUTING.md names every gate in package.json's `scripts.check`. FLOOR (enum/regex, primitive
# #3): the gate set is PARSED from the `scripts.check` STRING — the checker hardcodes no gate name — and
# each must appear in CONTRIBUTING.md as a BACK-TICKED token. The back-ticks are load-bearing, not
# cosmetic: a bare substring test would make the `test` gate unfalsifiable, since the word appears in
# ordinary prose. Added because CONTRIBUTING read "format:check + lint + lint:md + test" while the chain
# had grown to SEVEN — `docs:check`, `check:markers` and `check:badge` were added and the sentence never
# was, so every contributor editing a capability hit a `docs:check` RED the docs had not warned them
# about. Per L20 a defect whose only remedy is "remember to update it" has earned a floor check; the
# `check-version-badge` precedent fired on the same lesson. Fail-closed on every unusable input
# (MISSING_PACKAGE | NO_CHECK_SCRIPT | EMPTY_CHAIN | MISSING_DOC) — no input state is GREEN by default.
# NARROWED, and stated: it proves each gate is NAMED, never that CONTRIBUTING DESCRIBES it correctly (a
# doc listing every gate and explaining each wrongly stays GREEN), and it does NOT check the REVERSE
# direction — a gate removed from the chain but still documented is GREEN, deliberately, because
# CONTRIBUTING legitimately names non-chain scripts (`docs:generate`, `format`) and the two shapes are
# indistinguishable from these two files alone. Wired into `npm run check` as `check:contributing` AND as
# its own ci.yml step (ci.yml runs each script individually and never `npm run check`); both wirings are
# pinned by tests. Apparatus: no SKILLS_VERSION bump. Exits non-zero on RED.
node .dev/floor/check-contributing-gates.mjs [target-dir]
```

## `check-source-archive.mjs` — the source archive pharn-cli unpacks

```bash
# RED when the archive of a commit holds an entry pharn-cli's extractor refuses (CORE-383; v7.25.3–v7.25.5 were tagged
# with 7 git symlinks under .claude/skills/ and no install could unpack them). It builds `git archive --format=tar
# --prefix=pharn-oss-<full sha>/ <sha>` (codeload's root for tar.gz/<sha>; export-ignore honoured) and walks the tar with
# a hand port of pharn-cli src/lib/tar-extract.ts + the limits in src/lib/repo.ts at pharn-cli main 51a96d29.
# FLOOR (enum/regex, primitive #3): type-flag set membership (only `0`/NUL and `5` accepted, `g` skipped and counted),
# path regexes (strict UTF-8, no control or format character, not absolute, no `\` or `:`, no `..`, one root, no empty
# or `.` segment, nothing at the root but its directory) and integer compares (20,000 entries, 128 MiB tar, 32 MiB gzip).
# A pax `x` header (a path that does not fit ustar) is refused like the CLI refuses it and named by its `path` record.
# One finding per offending entry, each `[RULE] entry — detail`; a framing failure stops the walk. Closed rule set:
# RULES in the checker, every member with a test fixture. Exit 0 GREEN (prints entries and both sizes), 1 RED, 2
# unusable input (not a repo, unresolvable ref, git archive failed).
# BOUNDS: a PORT, not the CLI — it drifts if the CLI changes its rules (CORE-384 runs the real CLI later), and `\p{Cf}`
# follows the running Node's Unicode version. WHOLE ARCHIVE on purpose: pharn-cli CORE-386 narrows the CLI to manifest-
# listed paths, but MIN_CLI 0.14.0 admits CLIs that judge every entry. The gzip size is Node's zlib, not codeload's
# compressor; the tar size and entry count are exact for git archive's bytes. It judges the COMMITTED ref, never the
# working tree (on a PR, CI's HEAD is the test merge). It guards the release channel only (pharn/LIMITS.md §11).
# Wired as `check:archive` in `npm run check` AND as ci.yml's "Source-archive check" step in the `check` job release.yml
# waits for; both pinned by its test. Apparatus: no SKILLS_VERSION bump.
node .dev/floor/check-source-archive.mjs [--ref <rev>] [repo-dir]
```

## Write-guard hook self-test

```bash
# Self-test the write-guard hook:
echo '{"tool_name":"Edit","tool_input":{"file_path":"pharn/CONSTITUTION.md"}}' | node .claude/hooks/protect-trusted-paths.cjs   # → exit 2, denied
echo '{"tool_name":"Write","tool_input":{"file_path":"pharn/pharn-core/rules/x.md"}}' | node .claude/hooks/protect-trusted-paths.cjs  # → exit 0, allowed
```
