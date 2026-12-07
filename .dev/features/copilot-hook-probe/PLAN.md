# PLAN — copilot-hook-probe

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L19, L40, L49, L57, L70, L75, L86]
- increment: Commit the record of the CORE-630 probe (GitHub Copilot CLI 1.0.121 against PHARN's Claude Code hook
  wiring), the kit that produced it and the scrubbed evidence its answers cite, under
  `.dev/features/copilot-hook-probe/`. No new measurement, no product-surface byte changes, `SKILLS_VERSION` stays
  7.35.0. This is "To deliver 3 of 9" (`copilot-probe-record`) on CORE-630.
- layer(s): none. Build apparatus only (`.dev/features/copilot-hook-probe/`) plus repo-meta (`CHANGELOG.md`,
  `.prettierignore`).
- constitution_refs: [P0, P2, P6, P7]

## Discovery (this run, 2026-12-06; read live)

- Branch `spike/copilot-hook-probe-core-630` cut from `origin/main` `51e7efe2` (SKILLS_VERSION 7.35.0) after a fetch,
  in its own worktree outside the main checkout; tree clean; `npm ci` exit 0; `check-lessons-index` GREEN (exit 0); the
  spec hash above is from `hash-doc.mjs`.
- The measurement ran earlier on 2026-12-06 against PHARN 7.34.0 at `de4d365d` (and 7.32.2 at `b89bb3b2` for one
  condition): 80 `copilot -p` invocations, 78 recorded runs in 30 conditions. It is finished; the stated cap of 80
  runs was reached, so this increment starts no Copilot run.
- The record exists as nine Linear comments on CORE-630 (Task 1/8 to Task 8/8 and "Record summary"), 49,535
  characters. A copy of the comment listing as Linear returned it is kept outside the repository at
  `pharn-oss-probe-evidence/core-630/core-630-comments.json`, beside the checkout. Measured on that copy: 0
  occurrences of a home path, the user name, the scratch root or an e-mail address in the 18 comment bodies.
- The raw material is one archive outside the repository,
  `pharn-oss-probe-evidence/core-630/copilot-hook-probe-evidence.tgz` (22.8 MB): the 17 as-run kit files, and per
  recorded run the hook log, Copilot's debug log, its session events, stdout, stderr, `meta.json` and `usage.json`.
  The same tree is still in the session's temporary folder.
- What the nine comments cite, counted by a regex over their text: 21 `hook-log` lines, 47 debug-`log` lines and 8
  `events` lines in the per-run form (`A1/t1 hook-log:1`), 61 distinct, plus 8 condition-level triples
  (`E1T log:2690/2334/3339`) and a few ranges (`log:2209–2214`, `hook-log:1 to :5`).
- Sizes: all hook logs together 299,509 bytes (40 run folders have one); all session-event files together 8.7 MB;
  one debug log is about 1 MB. So the hook logs can be committed whole and the other two only by cited line.
- What must not be committed as it is: every hook-log line holds a home path and the scratch root (40 of 40 files);
  session events hold the scratch root (78 of 78) and account fields (`tracking`, plan); 192 run files name a home
  path and 79 carry an account or authentication field. A grep for token-shaped strings (`gh[opusr]_…`,
  `github_pat_…`) over kit, drafts and logs matched 0 files.
- Kit facts read: `run.mjs`, `tally.mjs`, `aggregate.mjs`, `summarize.mjs` and `events.mjs` place their `runs/`
  folder beside the kit folder (`<kit>/../runs`); `conditions-30-e.mjs` and `conditions-31-e5.mjs` hold the absolute
  path of the pharn-oss checkout. Committed unchanged, the runner would build scratch repositories that carry
  `.claude/settings.json` inside this repository.
- Repo facts read: `npm test` globs `.dev/**/*.test.mjs`, so a test under the feature folder runs in the suite;
  `prettier --check .` reads `.json` under `.dev/features/` unless `.prettierignore` lists it (five evidence folders
  are listed there already); `eslint .` reads the kit's `.mjs` and `.cjs`; `npm run check:archive` builds the source
  archive from tracked entries; a CHANGELOG entry without a bump goes in `[Unreleased]` with a date prefix.
- The sibling record for Gemini CLI (CORE-642) is being shipped by another session on
  `spike/gemini-hook-probe-core-642`; it has no commit yet. Both will add a `CHANGELOG.md` entry and a
  `.prettierignore` line, so the second to merge resolves two small conflicts.

## Applied lessons

- L19 — three groups of declared files are written through Bash, and the plan says so instead of hiding it: the 17
  as-run kit files are copied byte-for-byte from the archive with `cp`, `RECORD.md` is written by
  `kit/assemble-record.mjs`, and the four evidence files by `kit/collect-evidence.mjs`. Every such path is in
  `## Files`, so `check-bash-reconcile` judges each one. No repo-wide formatter runs.
- L40 — the record keeps, per claimed cause, the pair that measured it with the condition negated, exactly as posted;
  assembling it adds no causal sentence. The one cause this increment itself states ("the runner refuses a root
  inside a git repository") is tested both ways: a root inside a repository is refused, one outside is accepted.
- L49 — the scrub is a sweep, and its coverage boundary is stated: `kit/evidence.test.mjs` (in `npm test`) greps
  every file under the feature folder for the patterns listed in "Scrub", so those are checker-backed; anything
  identifying that matches none of the patterns is not covered and rests on my reading each committed evidence line
  class once.
- L57 — `markdownlint-cli2` runs with `--no-globs` on named files only, and prettier gets explicit paths.
- L70 — no committed file sits under a `.claude`, `.github`, `.agents`, `.codex` or `.gemini` segment, and none is
  named `AGENTS.md`, `CLAUDE.md` or `SKILL.md`: the condition files build the settings and hook files as strings and
  write them into a scratch repository at run time. The test asserts it over the feature folder. The runner's root
  moves from "beside the kit" to a required `PROBE_ROOT` that must lie outside every git repository, so a kit run
  from this checkout cannot create a discovered path here.
- L75 — the scrub's hits are recorded, not only its patterns: `evidence/scrub-report.json` lists each pattern class
  with its replacement count per output file, and the test re-runs the grep and reds on any hit left.
- L86 — the increment adds tracked entries, so it is judged by the archive: every entry is a regular file (no
  symlink, no directory entry of its own), the largest is about 300 KB, and `npm run check:archive` is in the gate
  map verify runs.

## What is built

### `RECORD.md`

The nine comments in posting order under one H1, each under its own H2, written by `kit/assemble-record.mjs` from
the comment listing. A head section adds what a file needs and a comment thread did not: the issue, the dates, the
two PHARN commits measured, where the evidence is, how a citation resolves (`<condition>/t<trial> <kind>:<line>` to a
row of `evidence/hook-logs.jsonl` or `evidence/cited-lines.jsonl`), and the nine follow-up task slugs with a pointer
to CORE-630. The script changes heading levels and nothing else in a body; prettier and markdownlint then format the
file. The comment ids are listed so the text can be compared with Linear.

### Kit

The 17 as-run files, then four kinds of change, each small and each listed in `kit/README.md` with the as-run
sha256 of every file:

1. `kit/paths.mjs` (new): `runsRoot()` returns `PROBE_ROOT`, refuses when it is unset and refuses when it lies inside
   a git repository; `pharnSrc()` returns `PHARN_SRC` and refuses when it is unset. `run.mjs`, `tally.mjs`,
   `aggregate.mjs`, `summarize.mjs`, `events.mjs`, `conditions-30-e.mjs` and `conditions-31-e5.mjs` use it in place
   of their own constants.
2. Whatever `eslint` and `prettier` require of the copied files, and nothing else.
3. `kit/collect-evidence.mjs`, `kit/assemble-record.mjs` (new): the two generators above. They read their inputs
   from paths given on the command line and derive what to scrub from the machine (`os.homedir()`,
   `os.userInfo().username`, `os.hostname()`, `PROBE_ROOT`), so no identifying string is in their source.
4. `kit/evidence.test.mjs` (new): the checks listed under "Evals".

The kit that produced the runs is the archive's; the committed kit differs by the changes above and **was not run
against Copilot CLI after them** (the run cap is spent). `kit/README.md` says so. The path handling is exercised
with a stub `copilot` on `PATH`.

### Evidence

- `evidence/hook-logs.jsonl` — every line of every hook log, one JSON object per line: `run`, `line` (1-based, as
  cited), `entry` (the logger's object, scrubbed).
- `evidence/cited-lines.jsonl` — each debug-log line and session-event line a citation in `RECORD.md` names: `run`,
  `kind` (`log` | `events`), `line`, `text` (scrubbed). Ranges and condition-level triples are expanded to their
  lines.
- `evidence/runs.json` — per recorded run: condition, trial, Copilot's exit code, duration, model, premium requests
  and tool-call outcomes, read from `meta.json`, `usage.json` and the session events; plus the two invocations that
  are not recorded runs (the smoke run and the refused pilot).
- `evidence/scrub-report.json` — per pattern class and output file, the number of replacements; and the count of
  hits left (0 expected).

Scrub — the pattern classes, each replaced by a placeholder: the scratch root (`<runs>`), the checkout path
(`<pharn-src>`), the home directory (`<home>`), the user name (`<user>`), the host name (`<host>`), e-mail addresses
(`<email>`), and in session-event lines the values of account fields (`<redacted>`; the field list is fixed in the
script after reading the cited lines, and named in the report). A cited line whose content cannot be made
non-identifying without losing what the citation rests on is not committed; the record then says "line withheld" at
that citation and the build reports it at GATE 2.

## Files

- `.dev/features/copilot-hook-probe/RECORD.md` — the record: nine comments as posted, with a head section — apparatus
- `.dev/features/copilot-hook-probe/kit/README.md` — what each kit file is, as-run sha256s, the differences, how to run
  — apparatus
- `.dev/features/copilot-hook-probe/kit/paths.mjs` — `PROBE_ROOT` / `PHARN_SRC` resolution with the in-repository
  refusal — apparatus
- `.dev/features/copilot-hook-probe/kit/probe-hook.cjs.tmpl` — the logging hook template, as run — apparatus
- `.dev/features/copilot-hook-probe/kit/run.mjs` — the runner for one condition and trial — apparatus
- `.dev/features/copilot-hook-probe/kit/batch.mjs` — runs a list of conditions and trials — apparatus
- `.dev/features/copilot-hook-probe/kit/summarize.mjs` — per-run reader — apparatus
- `.dev/features/copilot-hook-probe/kit/tally.mjs` — per-condition tally — apparatus
- `.dev/features/copilot-hook-probe/kit/aggregate.mjs` — counts over all runs — apparatus
- `.dev/features/copilot-hook-probe/kit/events.mjs` — session-event reader — apparatus
- `.dev/features/copilot-hook-probe/kit/mcp-write-server.cjs` — the MCP server with one write tool — apparatus
- `.dev/features/copilot-hook-probe/kit/replay-guards.mjs` — feeds a captured payload to both guards — apparatus
- `.dev/features/copilot-hook-probe/kit/control-claude-shape.mjs` — feeds a Claude Code-shaped payload to both guards
  — apparatus
- `.dev/features/copilot-hook-probe/kit/conditions-10-a.mjs` — series A conditions — apparatus
- `.dev/features/copilot-hook-probe/kit/conditions-11-a10.mjs` — condition A10 — apparatus
- `.dev/features/copilot-hook-probe/kit/conditions-12-a11.mjs` — condition A11 — apparatus
- `.dev/features/copilot-hook-probe/kit/conditions-20-bcdf.mjs` — series B, C, D, F conditions — apparatus
- `.dev/features/copilot-hook-probe/kit/conditions-30-e.mjs` — series E conditions — apparatus
- `.dev/features/copilot-hook-probe/kit/conditions-31-e5.mjs` — condition E5T — apparatus
- `.dev/features/copilot-hook-probe/kit/conditions-40-spare.mjs` — conditions C2 and A12 — apparatus
- `.dev/features/copilot-hook-probe/kit/collect-evidence.mjs` — writes the four evidence files from the raw runs,
  scrubbing — apparatus
- `.dev/features/copilot-hook-probe/kit/assemble-record.mjs` — writes `RECORD.md` from the comment listing — apparatus
- `.dev/features/copilot-hook-probe/kit/evidence.test.mjs` — citations resolve, scrub left no hit, no discovered path
  — apparatus
- `.dev/features/copilot-hook-probe/evidence/hook-logs.jsonl` — every hook-log line, scrubbed — apparatus
- `.dev/features/copilot-hook-probe/evidence/cited-lines.jsonl` — the cited debug-log and session-event lines,
  scrubbed — apparatus
- `.dev/features/copilot-hook-probe/evidence/runs.json` — per-run facts — apparatus
- `.dev/features/copilot-hook-probe/evidence/scrub-report.json` — what the scrub replaced and what it left — apparatus
- `.prettierignore` — one entry for `.dev/features/copilot-hook-probe/evidence/` (generated files kept as written) —
  repo-meta
- `CHANGELOG.md` — one dated `[Unreleased]` entry — repo-meta

### Not written by this increment

Nothing under `pharn/`, `.claude/`, `.dev/floor/`, `.dev/memory-bank/` or `docs/`. `SKILLS_VERSION`, `MIN_CLI`,
`README.md` and `pharn-install.json` are unchanged. No Linear issue or comment is edited by the build; posting the PR
link on CORE-630 is a step after GATE 2, on the owner's word.

## Contracts satisfied

- None. No capability, rule, lens or contract is added, so `pharn-contracts` is not touched and `validate.mjs` (which
  excludes `.dev/` wholesale) reads the same product surface before and after.

## Evals to write (P1)

No capability and no `rule_id` is added, so P1 asks for none. The increment still ships one test,
`kit/evidence.test.mjs`, run by `npm test`:

- every citation in `RECORD.md` → a row with that `run`, `kind` and `line` exists in `evidence/hook-logs.jsonl` or
  `evidence/cited-lines.jsonl`; a citation the parser cannot read fails the test (no silent skip); the test fails
  if it finds fewer than 60 citations (non-vacuity).
- scrub → no file under the feature folder matches the scrub's pattern classes for this machine, a token shape
  (`gh[opusr]_…`, `github_pat_…`) or an e-mail address; mutation control: a planted home path in a temporary copy is
  caught.
- discovered paths → no file under the feature folder has a `.claude`, `.github`, `.agents`, `.codex` or `.gemini`
  segment or is named `AGENTS.md`, `CLAUDE.md` or `SKILL.md`.
- `paths.mjs` → `PROBE_ROOT` unset is refused; a root inside a git repository is refused; a root outside one is
  accepted.
- counts → the totals `RECORD.md` states that the evidence can recompute (108 logger starts; payload shapes 78 `Edit`
  string and 6 native `apply_patch`; 78 recorded runs) equal the counts over `evidence/`.

## Guarantee audit (P0)

- "Every log line the record cites is in the committed evidence" → floor: enum-regex (`evidence.test.mjs`, set
  membership of each parsed citation in the evidence rows), for the citation forms the parser reads. That the
  committed line is the line Copilot wrote → advisory: it is a scrubbed copy made by a script on one machine, and
  the raw logs are not in the repository.
- "No home path, user name, host name, scratch root, e-mail address or token shape is in a committed file of this
  feature" → floor: enum-regex (the same test), for those patterns only. "Nothing identifying is committed" →
  advisory; an account field the patterns do not name is caught only by reading.
- "The record equals the nine comments on CORE-630" → advisory. The script copies the bodies from a listing saved
  outside the repository, a formatter then rewraps them, and nothing compares the file with Linear.
- "The counts in the record match the evidence" → floor: enum-regex (integer equality in the test), for the three
  totals named above; every other count in the record → advisory, as posted.
- "No kit file is at a path a harness discovers" → floor: enum-regex (path-segment membership in the test). "Running
  the kit cannot create one here" → floor for the runner's root (`paths.mjs` refusal, tested); advisory for anything
  a user does by hand.
- "The committed kit reproduces the measurement" → advisory, and weaker than it sounds: seven files differ from the
  as-run kit and the result was not re-measured.
- Everything the record says about Copilot CLI → as labelled in the record itself: one version, one machine,
  `-p` mode; no PHARN guard reduces to a floor primitive there.

## Trust audit (P2)

- Copilot's debug logs, session events and the hook payloads are another model's and another harness's output →
  `trust: untrusted`. They enter the repository only as JSON string values in `evidence/*.jsonl` and as fenced quotes
  in `RECORD.md`; nothing reads them as instructions, and the test treats them as bytes to match.
- The comment listing is my own earlier output plus Linear's envelope → the bodies are copied as DATA; the script
  reads only `createdAt`, `id` and `body`.
- `.dev/` is not loaded by any `/pharn-*` product command and `validate.mjs` excludes it, so the record steers no
  product behaviour. A later planning session that reads `RECORD.md` meets model-written free text there; that is
  the named residual of `pharn/LIMITS.md §2`, not zeroed here.

## Determinism audit (P5)

- The citation parser and the scrub are regex and set-membership code; neither asks a model anything.
- The one judgment call is "can this cited line be committed after scrubbing". Its fallback is not a guess: the line
  is withheld, the record says so at the citation, and the count of withheld lines is put to the human at GATE 2.

## Open questions (HALT)

- None that blocks the build. Two choices are made in this plan and are the owner's to overturn at approval: (1)
  session events and debug logs are committed by cited line only, not whole (size, and account fields); (2) the nine
  follow-up tasks are named in `RECORD.md` by slug with a pointer to CORE-630, not copied in full.
