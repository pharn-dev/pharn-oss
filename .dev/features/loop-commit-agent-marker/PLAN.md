# PLAN — loop-commit-agent-marker (Linear CORE-531, epic CORE-491)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L29, L33, L52, L55, L67, L87, L88]
- increment: The commit `/pharn-loop` makes on its green branch ends with a constant `Co-Authored-By: Claude <noreply@anthropic.com>` trailer as its last paragraph, so pharn-ci judges a pull request from that branch as an agent's; the README says which marker each path leaves and that it is a claim, not proof.
- layer(s): product floor (`pharn/floor/loop-closeout.mjs`); its test; root repo-meta (README, CHANGELOG, SKILLS_VERSION, pharn-install.json); apparatus (guide note, feature evidence)
- constitution_refs: [P0, P2, P5, P6, P7]

## Trigger (P7)

Epic CORE-491 (LO1, "what PHARN builds is recorded as an agent's work"). pharn-ci decides "agent PR" from a known
login, a label (`agent`, `ai-generated`) or a `Co-authored-by` trailer whose e-mail it knows
(`/Users/pgalarowicz/Projects/pharn-ci/packages/core/src/agents.ts:17-28`, `KNOWN_AGENTS`; `noreply@anthropic.com` for
`claude-code`). The commit `commitArgs` builds today carries none of those, and sets no author, so a PR opened from a
`pharn-loop/<name>` branch is judged a person's. Measured this run (prototype in the scratchpad, below): pharn-ci's
`check()` over today's message with a human PR author returns `meta.isAgentPr: false`; the same message plus the
trailer returns `true`, `agentHint: "claude-code"`.

## Discovery (read this run, origin/main 072f34ce, SKILLS_VERSION 7.26.1)

- `pharn/floor/loop-closeout.mjs:328-354` `commitArgs`: `-m` subject, `-m COMMIT_BODY` (`:203-204`), `-m
isolationLine(...)` always, then optional `known risk:` (7.9.0), `spec amended once` (7.10.0) and the gate-exclusion
  note (6.65.0) — the exclusion note is the LAST paragraph today. Its one caller is `:848`. No trailer, no `--author`.
- pharn-ci's trailer parser (`agents.ts:98-114` `parseCoAuthorTrailers`) reads EVERY line of the message, any letter
  case of `co-authored-by:`, and matches the e-mail between the last `<` and `>`; the name part is ignored. Detection
  (`agents.ts:262-279`) lower-cases the e-mail and looks it up in `KNOWN_AGENTS`. So pharn-ci itself does not need the
  trailer to be last; git does: `git interpret-trailers --parse` reads only the message's last paragraph, which is the
  form GitHub and every trailer-reading tool use. Hence: last paragraph.
- The trailer form: Claude Code writes `Co-Authored-By: Claude <noreply@anthropic.com>` by default; recent versions put
  the model's name in the name part (this repo's own commits read `Claude Opus 5.5`). A model name is a value from the
  session, which the ticket forbids (P2), and pharn-ci ignores the name part, so the constant is the name-less form.
- `/pharn-loop` runs only under Claude Code (its commands are Claude Code slash commands; no harness detection exists
  in the tree — the ten `pharn/floor/*.mjs` files that say "harness" discuss Claude Code's Agent tool and its
  residuals, and none selects a value by harness). One constant is the whole "per harness"
  table today; CORE-326 (harness facts module) is where a second harness would come from. Recorded, not built (P7).
- `/pharn-ship` makes no commit: `ship-closeout.mjs` holds no git write (source scan pinned in its test; guide
  `.dev/guides/floor-orchestration.md` "THE CLOSEOUTS"). The person commits, so its marker is whatever the person's
  harness and settings leave.
- Tests that pin the message (`grep -rn "commitArgs\|COMMIT_BODY\|GREEN_BODY\|format=%b"` over `pharn/ .dev/floor/
.claude/hooks/`): only `pharn/floor/loop-closeout.test.mjs` — the exact-argv test (`:971`), `GREEN_BODY` (`:66`, two
  byte-equality uses), the LOOP-4 argv test (`:360`, which assumes the exclusion note is last), the accepted-host body
  test (`:1302`), and two length tests (`:1453`, `:1580`, unaffected: they compare lengths).
- L87 sweep: this increment changes no command sentence (`.claude/commands/**` untouched). The README gains a new
  paragraph and its badge line; no existing README sentence is reworded. `grep -rln "badge/pharn-" .dev/floor` →
  `check-badge` reads the badge from `SKILLS_VERSION`, which is why the badge moves with the bump.
- pharn-ci evidence route, probed: `/Users/pgalarowicz/Projects/pharn-ci/packages/core/dist/index.js` (built
  2026-11-27, pharn-ci HEAD `43d784bd`, clean) exports `check`; importing it needs `globalThis.__PHARN_VERSION__` (the
  esbuild define). `check({..., agentPrFacts, meta})` is the call the Action makes after gathering the PR's facts
  (`packages/action/src/run.ts:455-506`), and its Report carries `meta.isAgentPr`. Read-only: the import writes
  nothing in the pharn-ci checkout.
- Lessons index freshness: `check-lessons-index.mjs` exit 0 (GREEN); two-step sweep run.

## Decision

1. `pharn/floor/loop-closeout.mjs` exports `AGENT_TRAILER = "Co-Authored-By: Claude <noreply@anthropic.com>"` with a
   header comment (what reads it, why the name-less form, P2, claim-not-proof, CORE-326 / pharn-ci CORE-480 as the
   follow-ups), and `commitArgs` appends `"-m", AGENT_TRAILER` AFTER every other paragraph, the exclusion note included.
   No parameter, no environment read: the argv's last element is the literal.
2. The closeout's other outputs (closing document keys, exit codes, `RUN-REPORT.md`) do not change.
3. README: one paragraph after the `/pharn-ship` intro saying the loop's commit carries the trailer, `/pharn-ship`
   commits nothing (the person's commit carries whatever their harness leaves), and the trailer is a claim the tool
   writes, not proof of who wrote the code.
4. Version: **7.27.0 (minor)** — a newly shipped behaviour of the product floor (the commit now carries a marker), not a
   correction of shipped bytes; no contract or frontmatter shape changes, so not major, and `MIN_CLI` stays.
5. A `commit-msg` hook that REJECTS the message (say, a rule against unknown trailers) is the existing
   `not committed: commit failed` outcome, exit 4, with no new branch (grill, error handling).
6. The interpret-trailers test runs git with `GIT_CONFIG_GLOBAL=/dev/null` and `GIT_CONFIG_NOSYSTEM=1`, so the
   machine's `trailer.*` keys cannot change what it measures (grill, testability).
7. `.claude/commands/pharn-loop-close.md` Step 6c item 4 is left unchanged: it already omits the isolation, known-risk
   and amend paragraphs, the closeout's code owns the message (P4), and an edit would add a byte-budget and L87 pin
   surface for no run-time instruction (grill, documentation).

## GATE 1 (delegated)

Approved 2026-11-29 by the batch orchestrator under the user's delegation — a delegated model decision, not a human
approval. Decisions: the name-less trailer is accepted (a model name would be a session value, P2, and pharn-ci
matches on the e-mail; the CHANGELOG and README say so in one clause); 7.27.0 minor is accepted; the three minor grill
items are folded as items 5–7 above.

## Files

- `pharn/floor/loop-closeout.mjs` — `AGENT_TRAILER` constant + the last `-m` paragraph in `commitArgs` — product floor
- `pharn/floor/loop-closeout.test.mjs` — updated message pins; new CORE-531 tests (STOP_GREEN and STOP_GREEN_QUICK
  commits end with the trailer as the last paragraph; `git interpret-trailers --parse` returns it with every optional
  paragraph present; a negative control where the trailer is not last) — test (never ships)
- `README.md` — the marker paragraph; the version badge — repo-meta
- `SKILLS_VERSION` — 7.26.1 → 7.27.0 — repo-meta
- `CHANGELOG.md` — `## [7.27.0]` section — repo-meta
- `pharn-install.json` — regenerated by `npm run docs:generate` (installed-file hash + version) — generated
- `.dev/guides/floor-orchestration.md` — one 7.27.0 note in the closeouts block — apparatus
- `.dev/features/loop-commit-agent-marker/evidence/pharn-ci-agent-pr.mjs` — the hand-run evidence script (a commit made
  by the new `commitArgs` in a throwaway repo, `git interpret-trailers --parse`, pharn-ci core `check()` on the
  message, with today's message as the control) — apparatus
- `.dev/features/loop-commit-agent-marker/EVIDENCE.md` — the script's command, output and bounds — apparatus

### Not written by the build

- `.dev/features/loop-commit-agent-marker/GRILL.md`, `REGRESSION.md`, `regression-report.json`, `VERIFY.md`,
  `verify-report.json`, `REVIEW.md`, `SHIP.md` — each stage's own artifact, under its own scope.
- No trusted doc. `pharn/LIMITS.md` / `pharn/THREAT-MODEL.md` say nothing about authorship or commit markers today
  (`grep -n -i "co-author\|authorship\|who wrote"` → no hit), and the claim-not-proof bound lives in the README and the
  constant's header. If review finds a trusted-doc sentence is owed, it is prepared as a patch script after verify PASS
  (L88), never in the build window.

## Applied lessons

- L29 — the remedy ranges over the set of green tokens, so the trailer test iterates both `STOP_GREEN` (full record)
  and `STOP_GREEN_QUICK` (quick record) through the real `close()`, and the argv test iterates every optional
  paragraph combination that can sit before the trailer.
- L33 — every pin of the old message shape is enumerated by grep (Discovery) and updated, rather than fixing only the
  test that fails first; the README's new sentence names the version (7.27.0) so it does not read as forward-looking.
- L52 — the "last paragraph" test is written for the member the ticket is about: the real commit's message read back
  with `git log -1 --format=%B`, not only the argv array.
- L55 — "git reads it as a trailer" is probed against git itself (`git interpret-trailers --parse`), not against an
  author-written model of trailer syntax; the same for pharn-ci, whose own built `check()` is called in the evidence.
- L67 — git's trailer rule is an external tool's grammar: the negative control (trailer not last → `--parse` does not
  return it) shows the test can fail on the input kind that matters.
- L87 — no command sentence changes; the sweep of message pins found only `loop-closeout.test.mjs`, which is in
  `## Files`.
- L88 — no trusted-doc edit is planned; if one turns out to be owed, its patch script is produced only after verify
  PASS and refuses unless `verify-report.json` reads `PASS`.

## Contracts satisfied

- `pharn/pharn-contracts/loop-record.md` — unchanged: the record's keys and the closing document's `DOC_KEYS` are not
  touched; the commit message is not a contract field (the contract names the isolation line it prints, which stays).

## Evals to write (P1)

- No capability (no `role:` frontmatter) is added or changed, so no eval pair. The floor change ships with tests
  (CONTRIBUTING "Branches and commits"): the CORE-531 tests above.

## Guarantee audit (P0)

- "the green commit ends with the trailer as its last paragraph" → **floor: tested code** — `commitArgs` builds a
  fixed argv; the test reads the real commit back. Bounded: a project's `commit-msg` hook can rewrite the message, and
  the closeout does not re-read it (the hooks run by design; `--no-verify` is forbidden).
- "git reads it as a trailer" → **floor: tested** against `git interpret-trailers --parse` on the CI's git.
- "a PR from the branch is judged an agent's by pharn-ci" → **advisory / measured once**: one hand run of pharn-ci
  core `check()` (pharn-ci HEAD `43d784bd`) on the commit's message; the Action's GitHub fact-gathering is not run, and
  a later pharn-ci may change its list. Recorded in `EVIDENCE.md`, never called a guarantee.
- "no value from the environment, the session or a file reaches the trailer" → **floor: tested** — the argv's last
  element equals the exported literal for every input combination the test iterates.
- "the trailer proves an agent wrote the code" → **struck.** It is a claim the tool writes; anyone can add or remove
  it, and a person may edit the branch before opening the PR.

## Trust audit (P2)

- No new input is read. The trailer is a literal; the paragraphs before it keep their existing P2 builders (slug and
  enum tokens only).

## Determinism audit (P5)

- No new branch: the trailer is unconditional on the green path (the only path that commits).

## Follow-ups (recorded, not built — P7)

- CORE-326 (harness facts module) may later let the trailer name another harness.
- pharn-ci CORE-480 plans an agent self-declaration; the trailer stays for older pharn-ci.

## Open questions (HALT)

- None. GATE 1 is the orchestrator's (delegated).
