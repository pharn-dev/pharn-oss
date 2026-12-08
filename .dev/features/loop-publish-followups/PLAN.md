# PLAN — loop-publish-followups (#533 items 1, 2, 3)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L1, L15, L35, L41, L60, L67, L77, L81]
- increment: four small follow-ups from pharn-dev/pharn-oss#533 — two stale comments corrected, the publish step's agent-label read made exact (no 100-label cap), and the closeout document's names moved into one dependency-free core
- layer(s): product floor (`pharn/floor/`), shipped doc (`docs/pipeline.md`), root docs and meta, build apparatus (`.dev/guides/`)
- constitution_refs: [P0, P2, P3, P4, P5, P7]

## Why (P7 — the trigger, stated honestly)

Every item is a recorded finding, not a hypothetical:

- **Item 1** — `pharn/floor/check-loop-record.mjs:36` says the blocked ids are "the stuck-point ids S1–S18". Read live:
  `/pharn-loop`'s stuck-point table runs S1–S20 (`.claude/commands/pharn-loop.md:512-537`; S19 `fix-task-invalid` and
  S20 `no-red-reproduction` came with `--fix`, #530), and `loop-record-core.mjs:44` already says "row S1–S20". The
  frozen `BLOCKED_IDS` holds 25 ids (S2 records none; the b/c rows add ids), so the comment names rows, not a count.
- **Item 2** — `pharn/floor/loop-mode-core.mjs:29` says `loopModeOf` "has two readers". Grep, live: three non-test
  readers — `check-loop.mjs:407` (dynamic `import()`), `loop-fresh-core.mjs:165,880` (static), and
  `render-run-report.mjs:130,832,1419` (static, since #530). Recorded at `.dev/features/loop-fix-wiring/REVIEW.md:82`
  and `SHIP.md:95`.
- **Item 3a `publish-label-paging`** — `.dev/features/loop-publish/REVIEW.md` L-floor finding at
  `loop-publish.mjs:307`: `gh label list --search agent --limit 100` reads at most 100 fuzzy matches, so in a repo
  with more than 100 labels matching "agent" the exact `agent` label can fall off the page and the draft opens without
  it (reported `label: absent`, never a wrong label).
- **Item 3b `closeout-names-core`** — same REVIEW.md, L-axis finding at `loop-publish.mjs:85`: importing four names
  from `loop-closeout.mjs` pulls the closeout's whole load graph (supervisor, spec-amend, pre-run-snapshot, …) into
  the publish step and into `fix-workflow.mjs`.

## Design

### Items 1 and 2 — comments only

- `check-loop-record.mjs:36`: "(the stuck-point ids S1–S18)" → "(every id a `/pharn-loop` stuck-point row S1–S20 can
  record)" — the wording `loop-record-core.mjs:44` already uses. No code changes.
- `loop-mode-core.mjs:29-33`: "has two readers" → "has three readers", adding `render-run-report.mjs`, which asks it
  whether a `/pharn-loop` cost ledger's run is quick (a static import; since 7.35.0, #530). The `LOOP_MODES` sentence
  is unchanged (its two readers, `check-loop-record.mjs` and `check-loop-decision.mjs`, re-grepped: still exactly
  those, plus `loop-closeout.mjs`'s `MODE_ENUM` — added to the sentence, since it is a third reader too).

### Item 3a — look the label up by exact name

Replace the fuzzy list read with one exact-name GraphQL read through gh:

```text
gh api graphql --hostname <host>
   --raw-field query=query($owner:String!,$name:String!,$label:String!){repository(owner:$owner,name:$name){label(name:$label){name}}}
   --raw-field owner=<owner> --raw-field name=<repo> --raw-field label=agent
```

- `labelArgs(repo)` splits the checked `host/owner/repo` (`originRepo`'s output, each part already `HOST_RE` /
  `OWNER_RE`-checked) and returns that argv. The query is a frozen module constant `LABEL_QUERY`; only the host,
  owner, repo and `AGENT_LABEL` reach the argv, as before.
- **`--raw-field`, never `-f` / `-F` / `--field`.** gh's typed `--field` reads `@<file>` and coerces `true`/numbers;
  the raw form passes the string as-is. The long form also keeps the module's source scan honest: `"-f"` is already a
  FORBIDDEN literal there (it is git push's force flag), and the scan stays unchanged.
- `hasAgentLabel(stdout)` parses gh's JSON: `true` iff `data.repository.label.name === "agent"` (exact, case-
  sensitive, as today: a repo whose label is `Agent` still reads absent); `false` iff `data.repository.label` is
  `null`; `null` (→ `gh-failed`, nothing pushed) for anything else — not JSON, not a plain object, an `errors` key
  present, `data` / `repository` missing or null, `label` not an object. Every step is an own-property test (L15).
- **Still a READ that never creates a label, still the gh check.** One request instead of a paged list; `gh api
graphql` exits non-zero on a transport, auth or GraphQL error, which stays `gh-failed`. The PR argv is unchanged
  (`--label agent` only when found). The step header in the log becomes `── gh label lookup (exit N)`.
- Why not the REST `repos/{o}/{r}/labels/agent`: an absent label is HTTP 404, which gh reports as exit 1 — the same
  exit as an auth failure, so telling "absent" from "gh failed" would mean reading stderr (P5/P2: no child output may
  decide a branch beyond exit codes, the label JSON by equality and the PR URL by regex). GraphQL answers `null` for
  an absent label at exit 0. Why not raise `--limit`: still a cap.
- Bound (P0, L67): the stub gh in the suite models gh's documented output; that real gh accepts the argv is checked
  once by hand in this build (a read-only `gh api graphql` against this repository, recorded in BUILD.md), never by
  the suite. `label(name:)` matching is GitHub's (case-insensitive by GitHub's label rules); equality on the returned
  name keeps today's exact-name semantics.

### Item 3b — `pharn/floor/closeout-names-core.mjs` (new, zero imports)

- Holds, moved verbatim from `loop-closeout.mjs`: `SCHEMA` (`"pharn-loop-closeout/1"`), `GREEN_TOKENS`,
  `closeoutDocPath(f)` and `isLoopBranchOf(feature, branch)`, with their doc comments. Header: why it exists (the
  REVIEW finding), one owner (L35), zero imports, NON-LLM.
- `loop-closeout.mjs`, `loop-publish.mjs` and `fix-workflow.mjs` import these from the core. `loop-closeout.mjs` keeps
  **no re-export** (task brief: re-export only if something else needs them): every importer is updated instead —
  `loop-closeout.test.mjs` (`GREEN_TOKENS`, `closeoutDocPath`, `isLoopBranchOf`), `loop-publish.test.mjs` and
  `fix-workflow.test.mjs` (`SCHEMA as CLOSEOUT_SCHEMA`). `loop-publish.mjs`/`fix-workflow.mjs` keep their local alias
  `CLOSEOUT_SCHEMA`, so their bodies do not change. `loop-closeout.mjs`'s header/inline comment "the kept closing
  document (7.28.0) — the one input loop-publish.mjs reads" moves with `closeoutDocPath`.
- After the move, `loop-publish.mjs` no longer loads `loop-closeout.mjs` at all; `fix-workflow.mjs` neither.
- Tests, `closeout-names-core.test.mjs` (new): the four values (`SCHEMA`, `GREEN_TOKENS` frozen and equal to
  `{full, quick}`, `closeoutDocPath("demo")`), `isLoopBranchOf`'s accept/refuse table (the cases moved from
  `loop-closeout.test.mjs:747-751`, kept there too since that test is about the closeout's refusal), `GREEN_TOKENS`'
  keys equal `loop-mode-core.mjs` `LOOP_MODES`, a ✧ **zero-import** source check, and a ✧ **one owner** scan over
  `pharn/floor/*.mjs` (tests excluded): no module but the core defines `isLoopBranchOf`, `closeoutDocPath`,
  `GREEN_TOKENS` or the `pharn-loop-closeout/1` literal, and none of the three consumers imports them from
  `loop-closeout.mjs` — each with an L60 negative control (an inserted definition / import turns it red).

## Applied lessons

- L1 — the meta-docs this changes are named: `docs/pipeline.md` (the publish step's first network call), the floor
  guide's loop-publish and closeouts sections, the README badge and its generated floor count (172 → 173), CHANGELOG.
- L15 — `hasAgentLabel` walks gh's JSON with `Object.hasOwn` at every level, and the suite feeds `toString` /
  `__proto__`-shaped keys.
- L35 — the four names get one owner; `loop-closeout.mjs` keeps no re-export, and every importer moves to the core.
- L41 — the ★ STUB tests run the CLI with its default runners against a stub gh on PATH, so the real `labelArgs`
  argv and the default `toolRunner` reach a binary, not only the injected one.
- L60 — each new assertion gets a negative control: the one-owner and zero-import scans fire on an inserted line; the
  `hasAgentLabel` table includes the inputs a loose reader would accept (`Agent`, an `errors` key beside `data`).
- L67 — gh's documented GraphQL answer kinds are enumerated as fixtures (label object, label null, repository null,
  `errors` present, `data` absent, the old array shape, non-JSON, empty), and the hand check against real gh is
  recorded as such, never claimed as suite coverage.
- L77 — the direction is core ← consumers only: the core imports nothing, so no copy-pair is created.
- L81 — checked live: no test copies a hand list of these modules into a scratch tree (`loop-closeout.test.mjs`'s
  E2E symlinks the whole `pharn/floor/`; `fix-workflow.test.mjs`'s E2E spawns this checkout's `loop-publish.mjs`), so
  the new import breaks no copy list.

## Files

- `pharn/floor/check-loop-record.mjs` — item 1: one comment line (S1–S18 → rows S1–S20) — layer product floor
- `pharn/floor/loop-mode-core.mjs` — item 2: the readers comment (two → three; `render-run-report.mjs` added) — layer
  product floor
- `pharn/floor/closeout-names-core.mjs` — item 3b: new dependency-free core holding SCHEMA, GREEN_TOKENS,
  closeoutDocPath, isLoopBranchOf — layer product floor
- `pharn/floor/closeout-names-core.test.mjs` — its suite (values, branch table, LOOP_MODES binding, zero-import and
  one-owner scans with controls) — apparatus
- `pharn/floor/loop-closeout.mjs` — item 3b: the four definitions removed, imported from the core — layer product floor
- `pharn/floor/loop-closeout.test.mjs` — the three names imported from the core instead — apparatus
- `pharn/floor/loop-publish.mjs` — item 3a: labelArgs / hasAgentLabel / LABEL_QUERY and header 8a; item 3b: import from
  the core — layer product floor
- `pharn/floor/loop-publish.test.mjs` — the label argv and JSON table, the stubs answer `gh api graphql`, the import —
  apparatus
- `pharn/floor/fix-workflow.mjs` — item 3b: its import line, and the three comment lines (26, 114, 230) that cite
  `isLoopBranchOf`'s owner (GATE 1 Q1) — layer product floor
- `pharn/floor/fix-workflow.test.mjs` — the CLOSEOUT_SCHEMA import, and the E2E stub gh answering `api` instead of
  `label` — apparatus
- `docs/pipeline.md` — the publish step's first network call: an exact-name label lookup — shipped doc
- `README.md` — the badge, and the regenerated current-state block (floor count) — root doc
- `pharn-install.json` — regenerated by npm run docs:generate — generated
- `SKILLS_VERSION` — 7.37.0 to 7.37.1 (patch: corrections to shipped bytes, no new capability) — repo meta
- `CHANGELOG.md` — the 7.37.1 section — repo meta
- `.dev/guides/floor-orchestration.md` — the loop-publish section's label read, and the core in the closeouts
  section — apparatus
- `.dev/features/loop-publish-followups/BUILD.md` — the build note: the real-gh hand check of the label argv, and the
  fix workflow's publish-job token permissions read live (GATE 1) — apparatus

### Not in this plan

- `pharn/floor/fix-workflow.mjs` beyond its import line and those three comment lines (a parallel branch changes its
  `fetchTask`).
- `fix-workflow.mjs`'s `LOOP_BRANCH_PREFIX` (a second spelling of `pharn-loop/`) — a candidate for the core, but out of
  this scope for the same reason; recorded as a follow-up.
- The four trusted docs: `pharn/THREAT-MODEL.md §2` item 11 still holds ("never creates a label"); nothing there
  changes.
- No contract change, no command change, no new refusal code, no `MIN_CLI` move.

## Contracts satisfied

- None changed. The closeout document's shape stays `loop-closeout.mjs` `DOC_KEYS`; `SCHEMA`'s value is unchanged, so
  every kept `closeout.json` still reads.

## Evals to write (P1)

- No capability (`role:`) is added or changed, so no eval binding applies. Floor tests per "Design" above.

## Guarantee audit (P0)

- "the publish step finds the exact `agent` label however many labels the repository has" → floor: tested code
  (enum/equality over gh's JSON) for the reading; ADVISORY that GitHub's `label(name:)` answers as documented — the
  stub models it, a hand check against real gh is recorded once.
- "it never creates a label" → floor: tested code (the argv list is pinned; the source scan forbids a `label create`
  literal) — unchanged.
- "a gh failure pushes nothing" → floor: tested code (non-zero exit or any non-matching JSON → `gh-failed`, exit 2).
- "the four names have one owner" → floor: the one-owner scan (regex over the floor's source) — lexical, so a
  definition under another name is not seen; stated in the test.
- "the core has no dependencies" → floor: the zero-import scan (regex), lexical.

## Trust audit (P2)

- gh's label JSON is network output: it reaches a branch only through `hasAgentLabel`'s equality test on one field, as
  before; no text from it reaches an argv, the body or the document (which records `applied` / `absent`). The query
  is a constant; owner/repo come from the already-checked origin URL.

## Determinism audit (P5)

- Every branch is a membership/equality test: exit code, own-property presence, `=== null`, `=== "agent"`. Anything
  unrecognised falls to `gh-failed` (refuse, nothing pushed).

## GATE 1 (resolved)

GATE 1 was decided by the orchestrator under the user's delegation (a delegated model decision, not a human
approval), approving plan `f5c7bf0d` for 7.37.1 with these answers:

- Q1 — update the three `fix-workflow.mjs` comment lines (26, 114, 230) to cite `closeout-names-core.mjs`; no other
  `fix-workflow.mjs` edit.
- Q2 — edit both the import line and the E2E stub gh in `fix-workflow.test.mjs`; no re-export from
  `loop-closeout.mjs`. Merge order: this PR first; the parallel `fetchTask` PR merges it in.
- 3a's GraphQL design accepted; do the read-only hand check against real gh and record it, and confirm the publish
  job's token permissions in `pharn/floor/fix-workflow.yml` (a GraphQL label read needs `contents: read` at most) in
  `BUILD.md`.
- `LOOP_BRANCH_PREFIX` stays a named follow-up, not built.

## Open questions (HALT)

- None open.
