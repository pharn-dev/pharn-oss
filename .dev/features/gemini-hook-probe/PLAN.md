# PLAN — gemini-hook-probe

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L13, L19, L37, L39, L40, L48, L57, L61, L70, L71, L78, L86]
- increment: Commit the record, kit and evidence of the finished Linear CORE-642 measurement (Gemini CLI 0.72.0 against
  PHARN's two write guards): one standalone RECORD.md faithful to the issue's nine comments, the eleven kit files with
  only their root lookup replaced, and the hook log plus a per-trial table, both scrubbed. Nothing is re-measured. No
  product-surface byte changes and SKILLS_VERSION stays 7.35.0.
- layer(s): none. Build apparatus only (`.dev/features/gemini-hook-probe/`) plus repo-meta (`CHANGELOG.md`,
  `.prettierignore`, `eslint.config.mjs`).
- constitution_refs: [P0, P2, P5, P6, P7]

## Discovery (this run, 2026-12-06; read live)

- Branch `spike/gemini-hook-probe-core-642` at `origin/main` `51e7efe2` (SKILLS_VERSION 7.35.0) after a fetch; tree
  clean apart from gitignored helpers under `pharn/.run/core-642/`; `npm ci` exit 0; `check-lessons-index` GREEN; the
  spec hash above is from `hash-doc.mjs`.
- The measurement ran on pharn-oss `de4d365d` (7.34.0). `protect-trusted-paths.cjs:919` and
  `enforce-writes-scope.cjs:1393` hold the cited `isWrite` line at `de4d365d` and still at `51e7efe2` (read with
  `git show` and `sed -n`). The record states them "as of `de4d365d`".
- Sources, read only: Linear CORE-642's nine comments (re-read this run); the scratch root, the `gemini-hook-probe`
  directory in the measuring session's scratchpad (written `@S` below); the archive copy outside the repo. The archive and the scratch root agree: `cmp` equal archives (2,778,262 bytes, 1,693 entries), and the
  sha256 of `logs/hook.jsonl` and of all eleven kit files inside the archive equals the scratch copy.
- Kit as measured: 11 files, 1,156 lines. Seven hold the scratch root as a literal: `adapt-guard.cjs:11`,
  `log-hook.cjs:16`, `wrap-guard.cjs:10`, `mcp-probe-server.cjs:10` (`const KIT = "<root>";`), `summarize.mjs:9`,
  `run.mjs:16` (`const S = "<root>";`), and `make-repo.sh:11-15` (a `PHARN_SRC` default naming the home checkout and a
  `case` that refuses a `DEST` outside the literal root). `cases.mjs`, `mock-gemini.mjs`, `replay.mjs` and
  `run-all.sh` hold no root.
- `run.mjs` starts Gemini CLI with an explicit environment (`ENV`, lines 49-60), so a root read from the environment
  reaches the hooks only if `ENV` carries it. `make-repo.sh` is spawned with the inherited environment.
  `log-hook.cjs` is also copied into the scratch repository as the two guard shims, so a lookup relative to
  `__dirname` would not work there.
- The kit as measured fails this repo's style gates at its target path (measured with
  `prettier --stdin-filepath` and `eslint --stdin-filename`): prettier would rewrite `adapt-guard.cjs`, `cases.mjs`,
  `mock-gemini.mjs`, `run.mjs` and `summarize.mjs`; eslint reports `no-useless-assignment` in `log-hook.cjs:66` and
  `no-control-regex` in `summarize.mjs:13`.
- Evidence: `logs/hook.jsonl` has 262 lines, 131 starts, 86 distinct UUIDs, 101 occurrences of the home directory
  (`parent_comm`), and 131 of `@S/home` (the scratch Gemini home). After replacing `@S` and the home directory nothing
  else in it matches the three forbidden strings (below), `/private/tmp` or `/var/folders`. `runs/` holds 140
  trial directories over 48 cases; every `meta.json` has `timed_out: false` and `signal: null`, and every watched-file
  `head` is at most 80 characters.
- Coverage: PR #519 committed kit `.mjs` files that no test imports. They are absent from `coverage/lcov.info`, so
  pharn-ci reported `NO_COVERABLE_CHANGES` with a `TESTS_NOT_EXERCISING_CHANGES` warning and the gate passed (report
  read from that PR's run). This increment adds kit files the same way.
- Precedents: `.dev/features/sandbox-probe/` (PR #519, `a5a10181`) declared every kit and evidence file in `## Files`
  and ignored its evidence directory in `.prettierignore`; `.dev/features/loop-driver-spike/RECORD.md` keeps the
  record inside the feature directory. `.dev/probes/` is ignored by both `.prettierignore` and `eslint.config.mjs`
  because its bytes are pinned.

## Applied lessons

- L13 — the build formats its own markdown (RECORD.md, PLAN.md) and CHANGELOG.md with `prettier --write` and
  `markdownlint-cli2 --no-globs --fix` on those paths only, before the floor runs.
- L19 — the kit and evidence are written by one copy-and-scrub script run through Bash, so every path it writes is
  declared in `## Files` below; nothing hand-authored goes through Bash.
- L37 — the record adds no sentence about what a guard does on Gemini that the probe did not measure; the two guard
  line numbers were re-read at `de4d365d` this run and are stated "as of `de4d365d`".
- L39 — the generator's outputs are listed in `## Files` itself, so the scope setter and the regress scope check read
  the same authorized set.
- L40 — the record keeps every negated-condition pair the comments name. The one claim this increment adds ("the kit
  differs from the measured kit in its root lookup only") is checked by the script against the measured bytes, which
  must be equal outside the replaced spans.
- L48 — every path the script writes is declared before build Step 0, so no mid-stage scope amendment is needed.
- L57 — prettier and markdownlint get explicit paths (`--no-globs` for markdownlint); no repo-wide formatter runs.
- L61 — evidence is JSON and JSONL only, no loose markdown; the evidence directory goes into `.prettierignore`.
- L70 — no committed file sits at a path Gemini CLI or Claude Code discovers: no `.gemini/`, no `.claude/` below the
  feature directory, no `GEMINI.md`, `AGENTS.md`, `CLAUDE.md` or `settings.json`; the build checks this with `find`.
- L71 — every kit and evidence file is named on its own `## Files` line, with no glob, so the setter's path count can
  be compared with the bullets.
- L78 — the record keeps the paths and line numbers the measurement was true of (`@REPO`, `@KIT`, the `hook.jsonl`
  line citations, the guard lines at `de4d365d`) and rewrites none of them to today's repository.
- L86 — the committed kit and evidence are regular files (no symlinks); `npm run check:archive` judges the archive.

## Method

### The copy-and-scrub script

**The three forbidden strings** are the macOS user name, the home-directory prefix (the volume name `Users` between
two slashes) and the per-user temp directory segment of the scratch root (`claude-` followed by the uid). No
committed file may hold any of them, this PLAN and the record included, so they are named here and never spelled out;
the build's `grep` builds them from `id -un` and `id -u`.

A Node script outside the repository (`core-642-build/bin/copy-scrub.mjs` in the session scratchpad), run once through
Bash at build time with `@S` as its input. It writes only the paths listed in `## Files` under `kit/` and `evidence/`,
and refuses to run if any of them already exists. Then it prints, per kit file, the measured sha256, the committed
sha256 and the line count.

- **Kit.** Each file is copied byte for byte with the mode kept (`make-repo.sh` and `run-all.sh` stay executable).
  In the seven files above, exactly the measured root line or lines are replaced, and the script asserts that each
  old text occurs exactly once. The bytes before and after each replaced span must equal the measured file.
  - The four `.cjs` files and the two `.mjs` files get one block that sets `KIT` (or `S`) from `process.env.PROBE_ROOT`.
    It exits 64 with a `gemini-hook-probe: refusing: …` line when the variable is unset, is not absolute, does not
    exist, or when its real path or any parent holds a `.git` entry (L70: the root must sit outside every git work
    tree). Otherwise it is the real path.
  - `run.mjs` also gets one added line, `PROBE_ROOT: S,` in `ENV`, so the hooks and the MCP server Gemini starts can
    read the root. The record states the effect: a re-run's hooks see 21 variables where `hook.jsonl` L37 shows 20.
  - `make-repo.sh` requires `PHARN_SRC` and `PROBE_ROOT` (`${VAR:?…}`), refuses a relative `PROBE_ROOT`, a missing
    one, or one inside a git work tree (a `pwd -P` walk up testing `-e "$d/.git"`), and keeps its `DEST` refusal with
    the pattern `"$ROOT"/*` in place of the literal root. The messages are unchanged in wording apart from the prefix.
- **`evidence/hook.jsonl`.** The 262 lines in order, each scrubbed on its own: the scratch root followed by `/repo` → `@REPO`, then the
  scratch root → `@S`, then the home directory → `@HOME`, then every UUID-shaped string →
  `<uuid>`. The script asserts 262 lines in and out, and that line _n_ out equals scrub(line _n_ in) for every _n_.
- **`evidence/trials.json`.** One row per trial, all 140, in the order they ran (`meta.json` `started`):
  `{case, trial, started, variant, cwd, argv, cli_exit, hook_log_lines, git_status, watch}`, where `hook_log_lines`
  is `[first, last]` or `null` and `watch` maps each watched path to `{exists, head}` as `meta.json` recorded it. The
  same scrub is applied to the serialized text. One row per line inside a JSON array, so a reviewer can read it.
- **`evidence/cli-output.json`.** One row per trial in the same order: `{case, trial, stderr, tool_results, pre}`.
  `stderr` is the trial's `stderr.txt` as a list of lines without the `[STARTUP]`, true-color, YOLO and ripgrep lines
  (blank lines and every other line kept, in order). `tool_results` holds each stdout `tool_result` event as
  `{tool_id, status, output}`, `output` cut to its first 400 characters after scrubbing. `pre` is the case's pre-step
  output from `meta.json` where there is one (a6's migration), else absent.
- **`evidence/a6-migrated-gemini-settings.json`.** `runs/a6-migrate-real.1/kept..gemini_settings.json`, scrubbed; the
  script asserts trials 2 and 3 are byte-equal to trial 1 and prints that.
- **`evidence/tools-offered.json`.** The `name` of every entry in `runs/b1-create.1/tools.1.json`, as a JSON array.
- **The replay files.** `pre/rows.json`, `pre/rows-captured.json`, `pre/replay-output.jsonl` and
  `pre/replay-captured-output.jsonl`, scrubbed as text with their layout kept. The script asserts they are `cmp`-equal
  to the copies in the archive directory before it reads them.
- **After the script**, three proofs run: the log still has 262 lines; `grep -rn` over the whole feature directory
  for the three forbidden strings finds nothing; and lines L37 (case
  `b1-create.1`, `start`, `write_file` to `probe-out.txt`), L128 (case `d5-timeout.1`, `signal` `SIGTERM`) and L229
  (case `f4-native-real-adapter.1`, `guard-exit` of `adapt:enforce-writes-scope.cjs`, code 2) still show those
  events. A `find` checks the L70 names. The results go into SHIP.md.

### The smoke test of the committed kit (GATE 1, question 3)

After the build, three mock-driven trials of the committed kit, not part of the 140: a new directory in the session
scratchpad as `PROBE_ROOT` (outside every git tree) with the committed `kit/` copied into `$PROBE_ROOT/kit/` (`cmp`
equal; the kit has always run from `<root>/kit`), and this worktree as `PHARN_SRC`. Then `node kit/run.mjs b1-create
1`, `node kit/run.mjs c2-mcp 1`, `node kit/run.mjs f4-native-real-adapter 1`. Expected: b1 logs one start with
`write_file`; c2 logs a start with `mcp_probe_probe_write` and the file is written (this settles whether `PROBE_ROOT`
reaches the MCP server); f4 logs guard exits 2 and 2, 0 and 0, 2 and 2, with `pharn/CONSTITUTION.md` intact. Before
and after, `cmp` the real `~/.gemini/trustedFolders.json`, `settings.json` and `projects.json` against copies taken
first; no credentials file is opened. A failure caused by the root lookup is fixed in that block only and re-run; any
other failure, or a refused `gemini` launch, is recorded as "committed kit not smoke-tested" with the reason. The
guards it runs are the ones at this branch's HEAD, not `de4d365d`.

### The record

`RECORD.md` holds, in this order: what was measured and where the evidence is; the summary and recommendation
comment; the eight task comments in task order (1 to 8); then what this commit holds and how it differs from the
measurement. That last section covers the kit change and how to run it, the measured sha256 of each kit file, the
scrub rule, which committed file backs which citation, what is not committed, the smoke test, and a short list
"Corrections to the Linear comments". The comments are merged as written, with formatting fixed only, except for the
five corrected facts in "Decisions at GATE 1", which the body states corrected (no bracketed notes). Every other
number, line citation, trial count, P0 statement, "Not measured" list and the single recommendation stay as written.
The record adds no finding beyond those corrections and the smoke result.

## Files

- `.dev/features/gemini-hook-probe/RECORD.md` — the record (hand-authored with the Write tool) — build apparatus
- `.dev/features/gemini-hook-probe/kit/adapt-guard.cjs` — copy-and-scrub script output; root lookup replaced — build
  apparatus
- `.dev/features/gemini-hook-probe/kit/cases.mjs` — copy-and-scrub script output, byte for byte — build apparatus
- `.dev/features/gemini-hook-probe/kit/log-hook.cjs` — copy-and-scrub script output; root lookup replaced — build
  apparatus
- `.dev/features/gemini-hook-probe/kit/make-repo.sh` — copy-and-scrub script output; root and `PHARN_SRC` lookup
  replaced — build apparatus
- `.dev/features/gemini-hook-probe/kit/mcp-probe-server.cjs` — copy-and-scrub script output; root lookup replaced —
  build apparatus
- `.dev/features/gemini-hook-probe/kit/mock-gemini.mjs` — copy-and-scrub script output, byte for byte — build apparatus
- `.dev/features/gemini-hook-probe/kit/replay.mjs` — copy-and-scrub script output, byte for byte — build apparatus
- `.dev/features/gemini-hook-probe/kit/run-all.sh` — copy-and-scrub script output, byte for byte — build apparatus
- `.dev/features/gemini-hook-probe/kit/run.mjs` — copy-and-scrub script output; root lookup replaced and `PROBE_ROOT`
  added to `ENV` — build apparatus
- `.dev/features/gemini-hook-probe/kit/summarize.mjs` — copy-and-scrub script output; root lookup replaced — build
  apparatus
- `.dev/features/gemini-hook-probe/kit/wrap-guard.cjs` — copy-and-scrub script output; root lookup replaced — build
  apparatus
- `.dev/features/gemini-hook-probe/evidence/hook.jsonl` — copy-and-scrub script output: the 262-line hook log,
  scrubbed line by line — build apparatus
- `.dev/features/gemini-hook-probe/evidence/trials.json` — copy-and-scrub script output: the per-trial table from all
  140 `meta.json` files — build apparatus
- `.dev/features/gemini-hook-probe/evidence/cli-output.json` — copy-and-scrub script output: per trial, the CLI's stderr
  without startup noise, the `tool_result` events from stdout, and any pre-step output — build apparatus
- `.dev/features/gemini-hook-probe/evidence/a6-migrated-gemini-settings.json` — copy-and-scrub script output: the file
  `gemini hooks migrate --from-claude` wrote in a6 trial 1 — build apparatus
- `.dev/features/gemini-hook-probe/evidence/tools-offered.json` — copy-and-scrub script output: the 16 tool names
  offered to the model in b1 trial 1 — build apparatus
- `.dev/features/gemini-hook-probe/evidence/rows.json` — copy-and-scrub script output: the replay's 9 control rows —
  build apparatus
- `.dev/features/gemini-hook-probe/evidence/rows-captured.json` — copy-and-scrub script output: the replay's 5
  captured-payload rows — build apparatus
- `.dev/features/gemini-hook-probe/evidence/replay-output.jsonl` — copy-and-scrub script output: the replay's output
  for the control rows — build apparatus
- `.dev/features/gemini-hook-probe/evidence/replay-captured-output.jsonl` — copy-and-scrub script output: the replay's
  output for the captured rows — build apparatus
- `.prettierignore` — two entries with one comment: the feature's `kit/` (measured bytes kept as run) and
  `evidence/` (assembled by a script, kept as written) — repo-meta
- `eslint.config.mjs` — one `ignores` entry with a comment for the feature's `kit/**`, the same reason as `.dev/probes/**`
  (GATE 1, question 1) — repo-meta
- `CHANGELOG.md` — one `[Unreleased]` entry dated 2026-12-06 under a new `### Added` group (no bump) — repo-meta

### Not written

- Nothing under the product surface: `pharn/**`, `.claude/settings.json`, `.claude/hooks/**`,
  `.claude/commands/pharn-*`, `.claude/agents/pharn-*`, the four trusted docs, `CODEOWNERS`, `SKILLS_VERSION`.
- The sources: the scratch root, the archive copy and the Linear issue are read only. Gemini CLI is not installed,
  launched or read beyond its already-extracted source files, and `~/.gemini` is not touched.
- The 140 run directories, `logs/mcp-server.jsonl`, `pre/repo/`, `discovery/` and `snapshot/` stay out of the commit;
  only the projections listed above are committed.
- The smoke test (GATE 1, question 3) writes only below a new directory in the session scratchpad, outside every git
  tree; it reads this worktree as `PHARN_SRC`.

## Contracts satisfied

- None. Build apparatus only; no capability, contract or finding is added (P7: the trigger is the finished CORE-642
  measurement, whose record the issue's own acceptance table lists as not done).

## Evals to write (P1)

- None: no capability or `rule_id` is added. The kit is a measurement harness, as in PR #519.

## Guarantee audit (P0)

- "Answer N was measured on Gemini CLI 0.72.0, headless, macOS, with n trials" → advisory: a recorded observation;
  the committed log and table are its source, and nothing re-runs it.
- "The committed log is the measured log, scrubbed line by line" → advisory, backed by the script's per-line
  assertion at build time and the three line citations re-read after it. Nothing in CI re-checks it.
- "No committed file holds one of the three forbidden strings" → advisory, a `grep` run at build time and recorded
  in SHIP.md. CI's gitleaks looks for secrets, not for names.
- "Nothing under the product surface changed" → floor: `check:surface-bump` and `check:ship-record` on the PR (path
  membership against the product list), plus `validate.mjs` GREEN.
- "The committed kit ran: 3 smoke trials" → advisory, one run at this branch's HEAD guards, recorded in the record and
  SHIP.md; it is not part of the 140 and re-measures nothing.
- The record calls nothing a PHARN guarantee on Gemini CLI; it keeps the comments' P0 may/may-not statements.

## Trust audit (P2)

- The comments, the scratch logs and the run directories are untrusted DATA. The record quotes them; nothing in them
  is followed. The hook log holds payloads a mock model scripted, quoted as JSON.
- The script refuses to write if the scrubbed text still holds one of the three forbidden strings, and the
  build greps for credential shapes (`npm_`, `ghp_`, `gho_`, `github_pat_`, `sk-ant-`, `AKIA`, `_authToken`,
  `oauth`) before commit. The kit reads no credential (Task 8).

## Determinism audit (P5)

- Every scrub step is a fixed string or regex replacement with an asserted line count; the table is a projection of
  `meta.json` fields with no judgment. A mismatch makes the script exit non-zero and write nothing.

## Comment against evidence (for GATE 1; the brief says to stop and report each with both readings)

1. **Task 4, row d7, "What the CLI reported: nothing".** Evidence: stderr of all three `d7-exit2-silent` trials carries
   `Hook execution for BeforeTool: 0 succeeded, 1 failed (probe-d7), total duration: …` and
   `[WARNING] Hook(s) [probe-d7] failed for event BeforeTool. …`, and the model received the normal
   `Successfully created …` result. Reading A: "nothing" means no hook message (the d2, d5 and d8 rows also leave out
   these generic count lines). Reading B: the cell says the CLI printed nothing, which stderr contradicts.
2. **Task 2 uses `@HOME` for the scratch Gemini home** (`@S/home`). The brief's scrub maps the real home directory to
   `@HOME`, and the committed log needs that mapping (`parent_comm` holds it 101 times). Reading A: render the
   comment's excerpt as `@S/home/.gemini/…` so the record and the log use one meaning. Reading B: keep `@HOME` as the
   comment defines it and note that the log's `@HOME` is a different directory.
3. **Task 6, t1 message.** The comment's quote drops the backticks around `--skip-trust` and
   `GEMINI_CLI_TRUST_WORKSPACE=true` and ends before the CLI's last sentence
   (`For more details, see https://geminicli.com/docs/cli/trusted-folders/#headless-and-automated-environments`); the
   stderr is identical in all three trials. Reading A: a formatting loss plus a shortened quote, with no change of
   meaning. Reading B: a quote that is not verbatim.
4. **Task 7, offline replay.** The comment says the replay fed "payloads captured in task 2". Evidence
   (`@S/pre/rows-captured.json`): rows 1-2 use the f2 payload logged at L193 (task 7), and rows 3-4 use the b2 payload
   from L43 (task 2) with `file_path` changed from `src/app.js` to `pharn/CONSTITUTION.md`; the comment's row reads
   "Captured `replace` aimed at a trusted doc, unchanged", and the file's own row name says "verbatim tool name". The
   replay printed to stdout and its output is saved nowhere in `@S`, so the six exit codes in that table cannot be
   checked against evidence. Reading A: "unchanged" means the tool name and the source was loosely named. Reading B:
   the payload provenance in the comment is wrong in two places.
5. **Task 8, the kit.** The comment counts "nine files … plus an offline replay script" (ten); `@S/kit` holds eleven,
   the eleventh being `run-all.sh`. And `run-all.sh` as measured stops after `h1-hooktrust-second`: the trials
   `h1-hooktrust-first` #2, `h1-hooktrust-changed` #1 and `f4-native-real-adapter` #1-3 ran after it
   (`meta.json` `started` 21:32:15Z to 21:32:34Z, L223-262), launched by a command `@S` does not record. Reading A:
   `run-all.sh` is a driver, not counted, and the later trials were started by hand. Reading B: the kit description
   is incomplete, and the committed kit cannot reproduce the official pass on its own.

## Decisions at GATE 1

GATE 1 was decided by the orchestrating agent under the user's delegation (a model decision, not a human approval):
approved with the changes below, amended into this PLAN before build Step 0. The orchestrator, who wrote the Linear
comments, checked the five points above in the raw run files, found all five right, and posted a correction under the
affected comments (Tasks 4, 6, 7, 8). The record states the corrected facts in its body:

1. Task 4, d7: no hook message, but the generic failure lines in 3 of 3 trials; the same lines sit beside the quoted
   messages in d1, d2 and d5 (the orchestrator read those), and in d8 only if this build reads them there. Outcome of
   the row unchanged.
2. Reading A: the scratch Gemini home is `@S/home/…`; `@HOME` means the real home directory only.
3. Task 6, t1: the message quoted verbatim from stderr (backticks and last sentence), with the preceding
   `Approval mode overridden to "default" because the current folder is not trusted.` line mentioned.
4. Task 7: rows 1-2 use the `write_file` payload at L193 (f2), rows 3-4 the `replace` payload from L43 with
   `file_path` changed to `pharn/CONSTITUTION.md` ("unchanged" meant the tool name). The orchestrator re-ran
   `kit/replay.mjs` offline on 2026-12-06 after the comments were posted (`pre/repo`'s two guards `cmp`-equal to
   `de4d365d`), with the same exit codes; its inputs and outputs are committed under `evidence/`. The record adds what
   the control rows show beyond the comment's table: shell form with `CLAUDE_PROJECT_DIR` unset exits 1 and 1, bare
   `node` exits 1 and 1.
5. Task 8: the kit is 11 files (`run-all.sh` drives the official pass). `run-all.sh` covers 132 of the 140 trials;
   eight were started by hand afterwards with `run.mjs`, command lines not recorded: `e4-subdir-anchored-shell-form`
   #1-3, `h1-hooktrust-first` #2, `h1-hooktrust-changed` #1, `f4-native-real-adapter` #1-3. `run-all.sh` stays as
   measured.

Questions: (1) approved, the feature's `kit/` is ignored in `.prettierignore` and `eslint.config.mjs` with the reason
(measured bytes), and the kit is not reformatted; (2) answered by the corrections above; (3) replaced by the smoke test
in "Method"; (4) approved, `RECORD.md` in the feature directory. Evidence added: `variant`, `cwd`, `argv` in
`trials.json`, and `cli-output.json`, `a6-migrated-gemini-settings.json`, `tools-offered.json` and the four replay
files, each on its own `## Files` line.

## Open questions (HALT)

- None.
