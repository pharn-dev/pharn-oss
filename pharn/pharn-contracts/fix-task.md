---
name: fix-task
trust: trusted
layer: pharn-contracts
purpose: "Single source of truth for a fix task as PHARN reads it: the closed schema pharn/pharn-contracts/fix-task.v1.json, the incident id grammar, the run's witnessed copy, the two SPEC fragments the floor renders from a checked task, the SPEC's pinned `incident:` line, and the red run's reason check for AC-1. Schema only, zero behavior (P3, pharn/ARCHITECTURE.md §4). Code half: pharn/floor/fix-task-core.mjs and fix-task.mjs (7.29.0)."
---

# Contract — fix-task

> A `pharn-contracts` schema (zero behavior, no `role:` — it is not a Capability). Enforcers **cite** it and
> **conform** to it; they do not restate its semantics (P4). The principles (P0, P2, P5) live in
> `pharn/CONSTITUTION.md`; the floor primitives in `pharn/ARCHITECTURE.md §2`.

## Status: shipped; `/pharn-loop --fix <task-file>` runs it (7.35.0)

7.29.0 shipped the floor layer of `/pharn-loop --fix <task-file>` (CORE-534a): the schema, the checker, the CLI, the
SPEC pin over `incident:` and the red run's reason check. 7.35.0 wires it (CORE-655, the 534b half):
`/pharn-loop --fix <task-file>` is a `--quick` run that also reads its fix part (`.claude/commands/pharn-loop-fix.md`).
Its entry runs `--intake` before any model reads the task, then `--witness` after the snapshot; its spec stage writes
the fragments `--render` prints and runs `--check-spec`; its closeout runs `--check-spec` again
(`loop-closeout.mjs` `fixIncident`) and commits a green fix with a `Pharn-Incident: <id>` trailer before the agent's
`Co-Authored-By`, or commits nothing with `not committed: incident unverifiable`; its `RUN-REPORT.md` has an
`## Incident` section. A task the intake refuses stops `blocked: fix-task-invalid`, and a red run whose AC-1 failure
does not name the reported class and file stops `blocked: no-red-reproduction`. The readers of an `incident:` line
also run inside the commands that already call them: `check-spec.mjs` (its pin and rule 10) in `/pharn-spec` and every
chain check, the red run's reason check in `/pharn-test`, and the lock's fix rule in `/pharn-test`,
`check-test-stage.mjs` and `/pharn-verify`'s AC gate — so they apply to any SPEC that carries the line, whoever wrote
it. No live, model-driven fix run has happened; how often a model finds an input that reaches the reported frame is
measured by CORE-536.

## Why it exists (the decision record)

A fix task is a structured document from a hosted service (pharn-app CORE-508) whose strings come from a stack trace in
somebody's production. It is one step further from the user than the prose `/pharn-spec` structures. The decisions are
CORE-533's (`.dev/features/fix-entry-decision/DECISION.md`, D0–D6); this contract states what the code holds.

## The task — `fix-task.v1.json`

The schema file is the one owner of the shape: `pharn/floor/fix-task-core.mjs` reads it and interprets only the
keywords it uses (`type`, `const`, `enum`, `pattern`, `maxLength`, `minimum`, `maximum`, `minItems`, `maxItems`,
`uniqueItems`, `items`, `required`, `properties`, `additionalProperties`, plus the annotations `$schema`, `$id`, `title`,
`description`). Any other keyword, an object that is not closed, or an object whose properties are not all required
throws at load. The schema is loaded lazily, on the first task check, so a SPEC check never depends on the file.

Closed at every level: every object is `additionalProperties: false` and requires every property, so a field is `null`,
never absent. The fields (`schema` is the const `fix-task/1`):

| field               | value                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `incident`          | the incident id: `^[A-Za-z0-9_-]{1,64}$`                                                         |
| `repository`        | `owner/name`, each part 1–100 of `[A-Za-z0-9_.-]`                                                |
| `production_commit` | 40 or 64 lowercase hex                                                                           |
| `error`             | `{class, code}`: class an identifier path (≤128); code ≤64 of `[A-Za-z0-9_.:-]`, or null         |
| `frames`            | 1–20 `{path, line, function}`, frame 1 first: see below                                          |
| `introduced_by`     | `{pull_request, merge_commit}` (an integer 1–2^31−1, a commit) when the match found one, or null |
| `line_untested`     | whether that line had no test: true, false, or null (unknown)                                    |
| `fix_must`          | 1–2 unique members of `regression-test-fails-first`, `test-exercises-changed-lines`              |

A frame's `path` is repo-relative: segments of `[A-Za-z0-9._@+()[\]-]`, no `.` or `..` segment, no leading `/`, at most
512 characters. Its `line` is 1–10,000,000; its `function` at most 128 of `[A-Za-z0-9_$.<>#[\] -]`, or null. **No string
admits a backtick, a backslash, a C0 or C1 control character (NUL, CR and LF included), DEL, U+2028 or U+2029** — a
string holding one is refused `forbidden-character` before its grammar is read — so no value can close the SPEC's
fence or begin a line in it. The one exception is a field with a fixed value set, `schema` (a `const`) and each
`fix_must` item (an `enum`): it is checked against that set first, so a forbidden character there is refused
`bad-value`. Both codes refuse the task. The file is at most 64 KiB, UTF-8 JSON.

`fix_must` is data: no PHARN check enforces `test-exercises-changed-lines` (it is pharn-ci CORE-470's rule at the pull
request). `regression-test-fails-first` is what the red run already requires of every criterion.

**A mismatch with the producer is a new schema version, never a looser reader** (D0). CORE-508's phase-5 allowed-paths
list is not a v1 field: v1 is closed, so it arrives as `fix-task/2` (CORE-533 C7).

**Refusals** are named: each is a code and the JSON pointer of the field, never the value; an unknown key is task text
too, so it is named by its position among the object's keys (`/(unknown key 10)`), never echoed. The codes
(`fix-task-core.mjs` REFUSAL_CODES): `not-utf8`, `not-json`, `too-large`, `bad-type`, `missing-field`, `unknown-field`,
`bad-value`, `forbidden-character`, `over-long`, `bad-grammar`, `bad-path`, `out-of-range`, `bad-count`, `not-unique`.
Keys are compared as own properties, so `__proto__` or `constructor` is an `unknown-field`. A duplicated JSON key is read
the `JSON.parse` way (the last wins), the one reading every PHARN reader uses.

## The incident id

`^[A-Za-z0-9_-]{1,64}$` (CORE-468's recommendation, adopted provisionally — D0). The grammar is owned by
`pharn/floor/spec-template-core.mjs` `INCIDENT_ID_RE`, because every SPEC read needs it; `fix-task-core.mjs` imports it,
and its schema loader throws when the schema's `incident.pattern` is not that source. A fix run's feature directory is
`fix-` + the id lower-cased, `_` as `-`, cut to 60 characters (`slugOf`, C5), so `feature-name.mjs --fresh`'s `-<n>`
suffix still fits.

## The CLI — `pharn/floor/fix-task.mjs`

Exit `0` ok · `1` refused (one `fix-task: REFUSED <code>[ at <pointer>]` line each) · `2` unusable (usage, or PHARN's own
state path is not a safe location) · `3` not a fix feature.

- `--intake` — the task's path is read from `pharn/.run/fix-task/path.txt`, written with the Write tool so no path is
  typed into a shell (the `feature-name.mjs` protocol). Both write guards admit that path in a dev checkout and in an
  installed project while PHARN works (`fix-task.test.mjs`, ★ GUARD). Its one line must be repo-relative (the frame-path
  alphabet, at most 1024 characters); every component is lstat'ed with no symlink and the leaf is a regular file (by
  `lstat`), read with `O_NOFOLLOW` so a link swapped in afterwards is refused, never followed. The path file is consumed whatever it held. A checked task's bytes go to
  `pharn/.run/fix-task/task.json`, and its slug to `pharn/.run/feature-name/candidate.txt`. A stale staged copy is removed
  first. Its own codes: `path-file-missing`, `path-file-unsafe`, `bad-task-path`, `task-missing`, `task-not-regular`,
  `write-refused`.
- `--witness --feature <name>` — `<name>` must be the staged task's slug or that slug plus `-<n>` (`feature-not-derived`).
  It refuses an existing witness (`witness-exists`) and a missing staged copy (`no-staged-task`), except a retry of the
  same task (7.35.0): the witness checks, the staged bytes hash to its sha256 and `pharn/features/<name>/` does not
  exist yet — a run that stopped before its SPEC — so the staged copy is consumed and the run is bound, exit 0. It writes
  the copy to an exclusive temporary sibling, then `pharn/.run/pharn-loop/<name>/fix-witness.json`
  `{schema: "fix-witness/1", incident, sha256}` by exclusive create, then renames the copy to `fix-task.json` and removes
  the staged copy. A witness that an overlapping run created first (`witness-exists`), or that cannot be written (it is
  removed again: `write-refused`), leaves the copy unchanged and the staged copy in place. A crash between the witness
  and the rename leaves a witness that `--render` refuses (`witness-mismatch` or `copy-unreadable`). Every file it writes
  is owner-only (mode 0o600).
- `--render --feature <name>` — over the witnessed copy (shape, sha256 and slug re-checked), prints the two fragments
  below between fixed marker lines. Exit 3 with no witness.
- `--check-spec --feature <name>` — the SPEC's `incident:` is the witnessed id (`incident-missing`, `incident-invalid`,
  `incident-mismatch`), the Intent fragment occurs exactly once and inside `## Intent` (`intent-fragment-count`), and the
  first criterion is the AC-1 line at `unit` or `integration` (`ac1-missing`, `ac1-text`, `ac1-level`). Exit 3 when the
  feature has neither a witness nor an `incident:` line; an `incident:` line with no witness is `no-witness`.

Every write is contained (no symlink component under the project root), refuses an existing leaf that is not a regular
file, and opens with `O_NOFOLLOW`. All of them are Bash-side writes under `pharn/.run/`, outside the write guards (L19);
since 7.3.0 the write tools are denied `pharn/.run/pharn-loop/**`.

## The two SPEC fragments

Rendered by `fix-task-core.mjs` `renderFragments`, never by a model:

- **The Intent fragment:** one fixed sentence naming the checked id, then ONE fenced block, info string
  `text fix-task-untrusted-data`, of `key: value` lines carrying the task's values. No task value appears outside the
  fence except the checked id in the sentence.
- **The AC-1 line** (D1): `- **AC-1** Given an input that reaches frame 1 of the fix-task block When the code at that
frame runs Then the error class the fix-task block names is not raised there`. It names the frame and the class only by
  reference to the block, so no task string is in an AC line, and so none in an `AC-1:` test title.

## The SPEC's `incident:` line

A fix SPEC carries `incident: <id>` in its frontmatter. The line is approved intent: the approval pin covers it
(`spec-template.md`, "`incident`"), and rule 10 refuses two lines or a value outside the grammar.

## The red run's reason check (D6)

For a SPEC carrying `incident:`, AC-1 is the regression test, and the red run also requires it to fail for the reported
reason (`ac-tests.md`, "The fix reason"): the run's witnessed task must check and name the SPEC's id
(`fix-task-unavailable`); AC-1's matched failed entries must carry per-test messages (`fix-messages-unavailable` for
`pharn-json`); and one message must name both the task's error class as a whole token and a frame `<frame-1 path>:<digit>`
after the message start, `/`, `(` or a space (`fix-reason-unmatched`). The match is a literal search over grammar-checked
task strings; nothing is compiled into a RegExp. The lock records `red_run.fix` (`ac-tests-lock/7`).

## Bounds (P0)

- **FLOOR (enum/regex):** a task is accepted only when every field is what the schema says; the SPEC holds the rendered
  fragments and the right `incident:` (string equality); the pin covers the line (content-hash); AC-1's failure text
  names the class and the file (a literal match).
- **R1 — the reason check catches accidents, not an adversary.** The test's own code can print the class and a frame in
  the file, and then the match passes. Reporter text is untrusted, so the check can only add a RED, never grant anything
  (C8). Advisory beyond the match.
- **R3 — task strings are attacker-influenced text of a limited alphabet.** A function name inside its grammar can still
  be worded to steer a model; the fence and the renderer limit where such text appears, never what a model does with it.
- **R4 — the file is matched, not the line.** A run builds on its checkout, not on the production commit; a moved line
  still matches, a renamed or deleted file does not.
- **R6 — the witness and the copy are run-writable state.** Their agreement (the sha256, the id, the slug) is agreement
  between files under `pharn/.run/`, never provenance; a Bash write reaches them.
- **R7 — the trailer names the incident, never the fix.** `Pharn-Incident: <id>` is written only when the closeout's
  `--check-spec` passes and the witnessed id equals the SPEC's (string equality over run-writable state, R6); it says
  which incident the run was for, not that the change fixes the production error. A person decides at merge.
- **Not claimed:** that the facts are true, that the task came from pharn.dev, that a fix is correct, or that a model
  never reads the task file (the fix part tells it not to, which is advisory; the intake runs before any model step).
- **Compatibility cost:** a SPEC that already uses `incident:` as a frontmatter key of its own pins differently from
  7.29.0 on (`spec-template.md`, "`incident`").
