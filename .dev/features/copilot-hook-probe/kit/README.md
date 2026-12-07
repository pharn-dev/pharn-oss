# The CORE-630 probe kit

The scripts that made the 80 `copilot -p` invocations of CORE-630, the two scripts that wrote `../RECORD.md` and
`../evidence/`, and one test. Build apparatus only: nothing here ships, and nothing here is read by a `/pharn-*`
command.

**The committed kit was not run against Copilot CLI.** The runs were made with the as-run files, whose sha256 is listed
below. Before the commit seven of them were changed and every script was reformatted. The changed runner was then
started once with a stub program named `copilot` first on `PATH`; see "The stub check" for what that showed and what
it did not.

## Files

| File                       | What it does                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| `run.mjs`                  | One condition, one trial: a fresh scratch git repository below the runs root, one `copilot -p` run      |
| `batch.mjs`                | Runs `run.mjs` for each `COND:TRIAL` argument, one after another                                        |
| `conditions-10-a.mjs`      | Series A, second part: conditions added after the pilot, two handlers and the matcher `*` among them    |
| `conditions-11-a10.mjs`    | A10: `--available-tools create edit view bash`                                                          |
| `conditions-12-a11.mjs`    | A11: the same on a Claude model                                                                         |
| `conditions-20-bcdf.mjs`   | Series B (failing hook), C (subdirectory launch), D (workspace admission), F (write routes)             |
| `conditions-30-e.mjs`      | Series E: the real guards in a clone of pharn-oss                                                       |
| `conditions-31-e5.mjs`     | E5T: PHARN as shipped at 7.32.2                                                                         |
| `conditions-40-spare.mjs`  | Two spare single-question conditions                                                                    |
| `probe-hook.cjs.tmpl`      | The logger a condition wires as a hook: one JSON line per start, then the exit its `behavior` names     |
| `mcp-write-server.cjs`     | A stdio MCP server with one tool, `write_file`, for the MCP write route                                 |
| `replay-guards.mjs`        | Feeds one recorded payload to PHARN's two guards, N times. No Copilot run                               |
| `control-claude-shape.mjs` | The same guards given a Claude Code-shaped `Write` payload. No Copilot run                              |
| `tally.mjs`                | One line per condition: trials, premium requests, logger starts, tool outcomes                          |
| `summarize.mjs`            | What each run of the named conditions recorded, with `file:line` references                             |
| `aggregate.mjs`            | The counts the comments cite, over every finished run                                                   |
| `events.mjs`               | The hook and tool events of a run's session event log                                                   |
| `paths.mjs`                | New. Where the runs live (`PROBE_ROOT`) and where the PHARN checkout is (`PHARN_SRC`), with the refusal |
| `collect-evidence.mjs`     | New. Writes `../evidence/` from the raw runs, scrubbed                                                  |
| `assemble-record.mjs`      | New. Writes `../RECORD.md` from the saved comment listing                                               |
| `evidence.test.mjs`        | New. The test `npm test` runs over the record, the kit and the evidence                                 |

The first seventeen rows are the as-run kit. `run.mjs` holds conditions A1 to A4 and A6 itself and loads every
`conditions-*.mjs` beside it.

## The as-run files

sha256 of each file as it was when the runs were made. Each run's `meta.json` recorded the first 16 hex digits of
every kit file, which is how a run is tied to these bytes; those `meta.json` files are not in the repository.

| File                       | sha256 as run                                                      | Now             |
| -------------------------- | ------------------------------------------------------------------ | --------------- |
| `aggregate.mjs`            | `a1369db5dc7110035bf3d852509cd60a925d743b732c92de75a5fea8cf21f6fa` | changed         |
| `batch.mjs`                | `62d2345757c520932077c4d00f526729feaca4108343c5c01ea537823a4431d3` | formatting only |
| `conditions-10-a.mjs`      | `e5f15c4dda2c7ee7fcb22502675fabc3d949bef83ee7619832f4f88ab19e8ac7` | formatting only |
| `conditions-11-a10.mjs`    | `bdde97862ca1519f1b8bbca795d6ca9d9d22e06e9aa7dd347e058fcebe9828db` | formatting only |
| `conditions-12-a11.mjs`    | `8f733c5fd89ee8c2298bd6852dd175d08a5c53bff75f43b0a8a681b7b1f6b1ef` | formatting only |
| `conditions-20-bcdf.mjs`   | `9afc736ce6cf66e967c911943cf422a76a49ba0046ae7982abd84b319df89bbd` | formatting only |
| `conditions-30-e.mjs`      | `488a6f2a7d96a77e40f20d6521dd341216972fe921f7730510487b956ec7eb13` | changed         |
| `conditions-31-e5.mjs`     | `0d16d3cc4d235b85c9772b4b1e895a5017d9e929c955d637aadc35d4f54cbf3e` | changed         |
| `conditions-40-spare.mjs`  | `98bdb56a90a5eb23f3c981a23516fb4eb3b908c06b82d990a7e960c560d9efd7` | formatting only |
| `control-claude-shape.mjs` | `976dbdd68fc52430d2400e655afaeb4eacc25ccd618aec0686724abf495b44bd` | formatting only |
| `events.mjs`               | `1150e624f0c79d9446527ad79f5c9679a88b64cd7a0702263b20b9ca1d1ec790` | changed         |
| `mcp-write-server.cjs`     | `8a08d36ffbb223e5a3a1181ebaf293fb41890cd4c83de629d942e0164abd1140` | formatting only |
| `probe-hook.cjs.tmpl`      | `d9025e3e986d869c9da69ca309fb8b25170ff1a7e349e0c8a9127a8fb938b357` | byte-identical  |
| `replay-guards.mjs`        | `e770b5c558af70107c7e97a5ad32bc453119a1804cfc5694c9274824fb0ad1b4` | formatting only |
| `run.mjs`                  | `3bc221b46fbfb4c16b5b346ad40730f0662527390d7d57b3b558b449f8f5a820` | changed         |
| `summarize.mjs`            | `1be1a9648e8ae6854f391677afc0b353c689bd600699941585b2f47009dd4f20` | changed         |
| `tally.mjs`                | `6361d2b3466bf001aa3a32cf3d34684bba0b31d03761f7d0fed3c23f69cf2e37` | changed         |

"Formatting only" was checked once, by hand: the as-run bytes, passed through this repository's prettier, equal the
committed bytes. No test holds it, because the as-run files are not in the repository.

## What was changed before the commit, and why

- **The runs root.** As run, `run.mjs`, `tally.mjs`, `summarize.mjs`, `aggregate.mjs` and `events.mjs` kept the runs in
  a folder beside the kit folder. Every condition writes a `.claude/settings.json` (and some a `.github/hooks/*.json`)
  into a scratch repository below that root. With the kit inside pharn-oss, a run would create those files inside
  pharn-oss, where Claude Code and Copilot CLI discover them (lessons-learned L70). The five scripts now take the root
  from `PROBE_ROOT` through `paths.mjs`, which refuses a root that is unset, relative, or inside a git repository. A
  repository is any folder at or above the root that holds an entry named `.git`, a file or a directory. Not seen: a
  bare repository, and one named only by `GIT_DIR`.
- **The PHARN checkout.** `conditions-30-e.mjs` and `conditions-31-e5.mjs` held the absolute path of the pharn-oss
  checkout they clone, under the home directory. They now read `PHARN_SRC`, when a series-E condition runs and not
  when the file loads, so series A to D need no `PHARN_SRC`. `run.mjs` refuses a series-E condition without it before
  the run is counted.
- **Lint.** Two initial values that were never read (`run.mjs`), one unused function (`aggregate.mjs`), and two empty
  `catch` blocks that now say what they leave uncounted (`tally.mjs`, `summarize.mjs`).
- **Formatting.** All sixteen `.mjs` and `.cjs` files went through this repository's prettier. `probe-hook.cjs.tmpl`
  is not a type prettier formats.

Nothing else was changed: the prompts, the wirings, the launch flags and the run cap of 80 are as run.

## The stub check

Done once, by hand, after the changes; no committed test repeats it. A shell script named `copilot` that prints one
line and exits 0 was put first on `PATH`, and the runs root was a temporary folder outside every repository holding a
`RUNCOUNT.txt` with `0`.

| Call                                                                            | Result                                                                      |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `run.mjs A1 1`, `PROBE_ROOT` unset                                              | exit 2, `refused: PROBE_ROOT is not set`                                    |
| `run.mjs A1 1`, `PROBE_ROOT=runs`                                               | exit 2, `refused: PROBE_ROOT must be an absolute path`                      |
| `run.mjs A1 1`, `PROBE_ROOT` beside the kit                                     | exit 2, `refused: PROBE_ROOT lies inside a git repository`; no folder made  |
| `run.mjs A1 1`, `PROBE_ROOT` outside                                            | exit 0; scratch repository, `.claude/settings.json` and `meta.json` written |
| the same call again                                                             | exit 2, `refused: … exists (a run is never overwritten)`                    |
| `run.mjs E1T 1` without `PHARN_SRC`                                             | exit 2, `refused: PHARN_SRC is not set`; the run is not counted             |
| `batch.mjs A2:1`                                                                | exit 0, run number 2                                                        |
| `tally.mjs`, `summarize.mjs`, `aggregate.mjs`, `events.mjs`, `PROBE_ROOT` unset | exit 2, the same refusal                                                    |
| `tally.mjs` and `summarize.mjs A1`, `PROBE_ROOT` outside                        | exit 0, two runs counted                                                    |

What it shows: the changed scripts start, find their root, refuse where they should and write where they should. What
it does not show: anything about Copilot CLI. The stub starts no hook, so no logger ran, and no series-E clone was
made.

## Running the kit again

It makes real Copilot CLI requests on the signed-in account (the 78 recorded runs used premium requests; the count per
run is in `../evidence/runs.json`). The kit reads, copies and prints no credential: Copilot CLI finds its own sign-in,
and the child environment is the caller's without the `CLAUDE*`, `ANTHROPIC*` and `COPILOT_*` names.

1. Make an empty folder outside every git repository and put a file `RUNCOUNT.txt` holding `0` in it. `run.mjs` stops
   at 80 counted runs.
2. `PROBE_ROOT=<that folder> node run.mjs <condition> <trial>`, or `node batch.mjs A1:1 A1:2 A1:3`. For series E add
   `PHARN_SRC=<absolute path of a pharn-oss checkout>`; the checkout is cloned, never written.
3. `node tally.mjs`, `node summarize.mjs [--payload] <condition> …`, `node aggregate.mjs` and
   `node events.mjs <condition>/t<trial> …` read the same root.

A re-run measures the Copilot CLI installed then, and the PHARN commit `PHARN_SRC` is at. The record's numbers are for
Copilot CLI 1.0.121 and PHARN at `de4d365d` (E5T: `b89bb3b2`).

## The two generators

Both need files that are not in the repository: the raw runs folder, and a saved listing of the comments on CORE-630
(`{"comments": [{"id", "body", "createdAt"}]}`). So neither can be re-run from a clone alone. The order matters.

1. `PROBE_ROOT=<runs root> PHARN_SRC=<checkout> node collect-evidence.mjs --comments <listing.json> --out ../evidence
[--redact-file <file>]` reads the citations from the listing and writes the four evidence files. It refuses, and
   writes nothing, on a cited run with no folder, a cited line past the end of its file, a line that is not JSON, or
   a string of this machine still present after the scrub.
2. `node assemble-record.mjs --comments <listing.json> --scrub-report ../evidence/scrub-report.json --out ../RECORD.md`
   writes the record: a head section, then the nine comment bodies byte for byte, marked "(line withheld)" where the
   collector withheld a cited line. None was withheld.

The scrub replaces the runs root (`<runs>`), its parent (`<scratch>`), the checkout (`<pharn-src>`), the home
directory (`<home>`), the user name (`<user>`), the host name (`<host>`), any e-mail address (`<email>`), each string
in `--redact-file` (`<redacted>`; used for the GitHub login, which the machine does not know), and the string values
of account fields in session events (`<redacted>`). `../evidence/scrub-report.json` has the count per class and file.

**Why the hook-log rows keep `env_names` and `parent_cmd`.** The rows are committed whole, every field the logger
wrote. The record says that over 108 logger starts no variable name matched a credential pattern; that statement
rests on `env_names`, so the names stay. `parent_cmd` is the command line of the process that started the logger, with
paths scrubbed. The logger recorded the value of eight variables only (`env_values`), none of them a credential.

## The test and its bounds

`evidence.test.mjs` runs in `npm test`. It holds:

1. every citation in `RECORD.md` has its row in `../evidence/`, and no citation-looking text escapes the parser;
2. no file under this feature folder matches four shapes or holds the home directory of the machine the test runs on,
   with a mutation control. The shapes are a path below `/Users/` or `/home/`, a macOS temp root (a path through
   `private/tmp` or `var/folders`), a GitHub token prefix (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`) and an e-mail
   address outside the reserved `.invalid`. `run.mjs` holds one `.invalid` address, the identity it commits with;
3. no file of this feature sits at a path a coding harness discovers;
4. `paths.mjs` refuses an unset or relative root and one inside a repository (`.git` directory or `.git` file), and
   accepts one outside;
5. three totals the record states equal the counts over the evidence;
6. `collect-evidence.mjs`, run on a small runs folder the test builds in a temp directory, writes the four evidence
   files scrubbed, writes the same bytes on a second run, withholds a cited line it cannot scrub, and refuses each
   input its header says it refuses, writing nothing.

What it does not hold:

- That a committed line is the line Copilot wrote. The raw logs are not in the repository. Check 6 holds how the
  collector behaves on the folder the test builds, and that folder is not the real runs.
- That `RECORD.md` equals the comments on CORE-630. The comment ids are in the record so a reader can compare.
- That the citation parser expands a citation correctly. The collector and the test share one parser, so a wrong
  expansion writes the wrong row and then finds it. The parser's forms are pinned by examples in the test.
- Any identifying string outside the four shapes of check 2: a plain `/tmp/` path and another vendor's token are
  two it does not look for. A GitHub login has no shape; it was removed through `--redact-file` and the test cannot
  look for it.
- Anything about a stage artifact written into this folder later: check 2 sweeps every file here, so a report that
  quotes a home path turns it red.
