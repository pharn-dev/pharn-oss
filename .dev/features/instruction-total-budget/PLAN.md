# PLAN — instruction-total-budget (Linear CORE-595)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L15, L29, L35, L41, L62, L65, L67, L68, L80, L88]
- increment: add an absolute cap on the modelled always-loaded instruction set — `budget.instructionTotalBytes` in
  `pharn.config.json`, read at the base commit — decided by the same `check-instruction-files.mjs --growth` verdict that
  /pharn-verify already runs as the gate `instruction-growth`, beside the existing per-change growth budget; no key means
  no cap.
- layer(s): product floor (`pharn/floor/instruction-files-core.mjs`, `instruction-files.mjs`,
  `check-instruction-files.mjs` — minor bump to 7.30.0, a new capability of a shipped checker); product command prose
  (`.claude/commands/pharn-verify.md`); trusted doc `pharn/LIMITS.md` §3e/§3f (human-applied patch, see "Human-only
  edit"); tests (`*.test.mjs`, not shipped); repo-meta (`CHANGELOG.md`, `SKILLS_VERSION`, README badge,
  `pharn-install.json`, `CONTRIBUTING.md`, this repo's `pharn.config.json`); build apparatus (`.dev/guides/floor-gates.md`,
  this feature's records).
- constitution_refs: [P0, P2, P5, P6, P7]

## Discovery (read this run, origin/main c6b27cf5, SKILLS_VERSION 7.29.0)

- **The gap (P7 evidence).** `instruction-files-core.mjs:59-63` and `pharn/LIMITS.md:223` say it outright: a per-change
  budget "does not bound growth accumulated over many changes that each stay under it; `--report` is the tool for the
  total". Only one threshold exists: `DEFAULT_GROWTH_BYTES = 2048` / `THRESHOLD_KEY = "instructionGrowthBytes"`
  (`instruction-files-core.mjs:79-83`), parsed by `parseThreshold` (`:160`) from the BASE commit's config
  (`instruction-files.mjs` `thresholdAt`, `:271`). The total is computed (`reportBody`, `:584-590`) and printed by
  `--report`; /pharn-loop Step 1a records it (`pharn-loop.md:452`). Nothing compares it with a limit.
- **The accumulation is real in this repository.** `CLAUDE.md` measured 97,252 B at `d8c3771a` (2026-09-23) and
  186,861 B at `fbb84e8b` (2026-10-05), then was cut to ~30 KB by `claude-md-bootstrap` (6.46.0); it is 31,456 B today
  (`node pharn/floor/check-instruction-files.mjs --report`). The ticket's measured user project: 68,781 B (pharn-app,
  the 7.22.0 run). The recorded failure in the core header: 634,379 B.
- **Who runs `--growth` today:** the /pharn-verify gate `instruction-growth` (`gate-run-core.mjs`
  `instructionGrowthEntry`, `:558-563`, argv `--growth --base-rule`); this repo's CI step "Instruction-growth check"
  (`--growth --base HEAD^1`, CONTRIBUTING.md:74, pinned by `.dev/floor/instruction-growth-wiring.test.mjs`); and
  `npm run check:instruction-growth`. The gate runner reads only the exit code; nothing parses the `--growth` document's
  fields except tests.
- **Config validation.** No validator reads `budget.*` except its own readers: `.dev/floor/check-config.mjs` and
  `pharn/floor/check-model-config.mjs` validate `models.stages` only; `entry-context-core.mjs` reads
  `budget.entryContextTokens` with own-property reads and ignores sibling keys (its test feeds it
  `{"budget":{"instructionGrowthBytes":2048}}`). `pharn/pharn-contracts/seam-config.md` does not name `budget`. So the
  new key is an additive, optional config key: no contract or frontmatter shape an existing install reads changes, so
  `MIN_CLI` does not move (`.dev/guides/versioning.md` "MIN_CLI": bump only when an older CLI would install a BROKEN
  tree).
- **Guides read this run:** `.dev/guides/versioning.md`, `.dev/guides/floor-gates.md` § `check-instruction-files.mjs`,
  `.dev/guides/writes-scope.md` (postures), `.claude/commands/pharn-dev-ship.md`, `pharn-dev-plan.md`.
- **Lessons index:** `node .dev/floor/check-lessons-index.mjs .` exit 0 (GREEN). Selected and read in full from canon:
  L15, L29, L35, L41, L62, L65, L67, L68, L80, L88.

## Decisions taken at this gate (the ticket's "decide at the plan gate" items)

1. **Key name:** `budget.instructionTotalBytes` (the ticket's proposal; sits beside `budget.instructionGrowthBytes` and
   `budget.entryContextTokens`). Value: a non-negative safe integer, as the growth threshold. Anything else present is
   `threshold-malformed` (exit 2), fail-closed, exactly as for the growth key.
2. **Where it runs: inside the existing `--growth` verdict, so at /pharn-verify (gate `instruction-growth`) and in this
   repo's CI step — not at /pharn-loop entry.** Reasons:
   - it is the SAME model and the SAME base: `--growth` already computes the HEAD set and reads `pharn.config.json` at
     the base commit; the cap is one more key from that one read and one more compare over that one set. A separate
     mode would recompute both and duplicate the base rule.
   - every existing caller gets it with no new wiring: no new gate id (no `RESERVED_IDS` / `NON_REUSABLE_IDS` / gate-key
     churn across `stage-verify` / `gate-run` tests), and no `.github/workflows/ci.yml` edit (human-only) for this repo
     to be capped.
   - the document says which budget failed: a new `exceeded` field, a closed list over `["growth", "total"]`.
   - not at /pharn-loop entry: at entry the set is the project's pre-existing state; a run cannot cure it (since 7.3.0
     the setter refuses a plan naming `CLAUDE.md`/`AGENTS.md` in an installed project), so an entry stop only blocks.
     Step 1a already records the total (`--report`). A loop whose base set is over the cap will FAIL verify every
     iteration — stated as a bound, with the remedy (raise the cap or shrink the set in a commit on the base branch).
     Adding an entry stop has no recorded failure behind it (P7); reopen if a run is observed burning iterations on it.
   - the cost: the gate keeps the name `instruction-growth` while also judging the total. The verify prose and the
     document's `exceeded` field name the cause; accepted for zero wiring churn.
3. **Missing key = no cap.** No `pharn.config.json` at the base, no `budget`, or no own `instructionTotalBytes` key →
   `total_cap: null`, `total_cap_source: "unset"`, and the total never fails the verdict. Reasons: a cap is a
   project-size policy and no measurement supports one number across projects (31,456 B here, 68,781 B pharn-app,
   634,379 B the recorded failure); any default below a project's current total would turn every verify red on
   `pharn update` (a breaking change for existing installs), and a default above all of them bounds nothing. So unlike
   the growth threshold there is NO default constant at all (L41: there is no default copy to drift). Stated bound: a key
   `pharn update` drops turns the cap off — the permissive direction (the growth key's drop is the strict one).
4. **This repository sets a cap:** `pharn.config.json` gains `"budget": { "instructionTotalBytes": 40960 }` — 40 KiB
   over today's 31,456 B, about four full 2,048 B growth budgets of headroom. It binds PRs AFTER this one merges (read at
   the base: this PR's own CI run reads main's config, which has no key).
5. **A reached submodule with a cap set:** the set's content inside a submodule is not read (`submodule-not-read`), so
   the total is a lower bound. Measured total over the cap → `over` (sound: the real total is at least that); otherwise
   → exit 2 with a new reason code `submodule-unmeasured` (never `within` over an unread part). No cap → unaffected.
   L67's under-count bound, closed for this verdict.
6. **Equality:** over means `total_bytes > cap` (strict), as for growth (`added_bytes > threshold`).

## Applied lessons

- L15 — the cap is read with `Object.hasOwn` at both levels (`budget`, then `instructionTotalBytes`), the same
  own-property reads `parseThreshold` uses; a test feeds `{"budget":{"__proto__":…}}`-style inherited names and expects
  `unset`, never a prototype member read as a cap.
- L29 — the `exceeded` field is a closed enumeration (`EXCEEDED` = `["growth", "total"]`, frozen in the core); the
  tests iterate every member and the both-exceeded case, not one member.
- L35 — the set's total has one owner: a new pure `setTotal(set)` that `reportBody` (the `--report` total) and the cap
  compare both call, so `--report`'s figure and the verdict's figure cannot diverge.
- L41 — the no-key path has no default constant to drift, and it is reached through the real CLI in a repo with no
  `pharn.config.json` and in one whose config lacks `budget`; the growth default stays reached the same way.
- L62 — a malformed cap is quoted through the existing total `shown()`; a test feeds `{"toString":1}` as the value with
  a control that `String()` of it throws.
- L65 — the cap is read at the BASE commit, never the working tree, because `pharn.config.json` is writable by the
  stage being judged; a ★ ANTI-GAMING test raises the cap in the working tree (still over) with the control of the same
  raise at the base (within), at the CLI and through the real verify script.
- L67 — the new verdict's under-count route (an unread submodule) is decided (decision 5) rather than listed; the
  header keeps the bound list labelled known-so-far.
- L68 — the human-only `pharn/LIMITS.md` edit lands BEFORE `/pharn-dev-build` Step 0 (anchor), committed first, so it
  is outside the anchor→verify window; the timing is stated here at GATE 1 (see "Human-only edit").
- L80 — every new fixture builds its own repo and never copies this repository's `pharn.config.json`; the no-key cases
  include the install posture of a project with no config file at all.
- L88 — the patch script refuses while a reconciliation epoch is open (`pharn/.run/reconcile/baseline.json` exists in
  this worktree), so a run after the build anchored fails loudly instead of landing in the window; it is handed over at
  GATE 1 for the pre-build slot, not after build.

## Files

- `pharn/floor/instruction-files-core.mjs` — `TOTAL_CAP_KEY`, `EXCEEDED`, `parseTotalCap`, `setTotal` (reportBody uses
  it), reason code `submodule-unmeasured`, header (the set's total and its cap) — layer product floor
- `pharn/floor/instruction-files.mjs` — `capAt(base)`; `--growth` decides growth AND total, adds `total_bytes`,
  `total_cap`, `total_cap_source`, `exceeded`; header — layer product floor
- `pharn/floor/check-instruction-files.mjs` — header usage text names the cap — layer product floor
- `pharn/floor/instruction-files-core.test.mjs` — `parseTotalCap` / `setTotal` / closed-set unit tests — layer tests
- `pharn/floor/check-instruction-files.test.mjs` — CLI acceptance, anti-gaming, no-key, malformed, submodule, both
  exceeded, equality — layer tests
- `pharn/floor/stage-verify.test.mjs` — acceptance through the real verify script: over the cap fails
  `instruction-growth`; a cap raised in the tree still fails; the control passes — layer tests
- `.claude/commands/pharn-verify.md` — the `instruction-growth` bullet names the total cap — layer product command
- `.dev/guides/floor-gates.md` — `check-instruction-files.mjs` section: the cap — layer build apparatus
- `.dev/features/instruction-total-budget/BUILD.md` — build notes: mutation runs for the anti-gaming controls — layer
  build apparatus
- `CONTRIBUTING.md` — "Growing `CLAUDE.md`": the cap and this repo's value — layer repo-meta
- `pharn.config.json` — `budget.instructionTotalBytes: 40960` for this repository — layer repo-meta
- `CHANGELOG.md` — a new `## [7.30.0]` section — layer repo-meta
- `SKILLS_VERSION` — 7.29.0 → 7.30.0 (minor: a new capability of a shipped checker) — layer repo-meta
- `README.md` — the version badge only — layer repo-meta
- `pharn-install.json` — regenerated by `npm run docs:generate` (skillsVersion + changed product sha256s) — layer
  repo-meta (generated)

### Not in `## Files`, by design

- `pharn/LIMITS.md` — human-only (fix #2); applied by the user-run patch script BEFORE build Step 0 and committed by me
  before the anchor (see "Human-only edit"), so it is part of the committed base the build anchors on.
- `.dev/features/instruction-total-budget/proposed/**` — the patch and APPLY.md, written at the plan stage under the
  default-safe-set and committed with this plan.
- Generated regions (`docs/capabilities/**`, README `CURRENT-STATE`, `docs/lessons-index.md`): no capability
  frontmatter, command description or lesson changes; `npm run docs:check` is re-run at build to confirm. Should it name
  a generated file, that is a plan widening and stops the build for a re-plan (never added after the anchor).
- `.github/workflows/ci.yml` — unchanged; its existing `--growth --base HEAD^1` step carries the cap.

## Human-only edit (`pharn/LIMITS.md` §3e + §3f) — timing (L68, L88)

- Patch: `.dev/features/instruction-total-budget/proposed/LIMITS.md.patch` + `APPLY.md`; apply script
  `patch-CORE-595-1.py` in the orchestrator's scratchpad `patches/` folder (checks pre-image sha256, refuses if already
  applied or if a reconciliation epoch is open, prints post-image sha256 + `patched`).
- **When:** after GATE 1 approval and BEFORE `/pharn-dev-build` Step 0. I then verify the bytes, commit the doc alone,
  and only then run the build (whose Step 0 anchors on that commit). This keeps the doc out of the anchor→verify window,
  so `/pharn-dev-verify`'s reconcile does not read it as an escape — the orchestrator's "after build, before verify"
  slot would make verify FAIL on `reconcile`, which `/pharn-dev-ship` treats as a STOP no delegation can pass.
- The patch states no version number, so a renumber on merging `origin/main` needs no second human patch.

## The changes (exact intent)

1. Core: `export const TOTAL_CAP_KEY = "instructionTotalBytes"`; `export const EXCEEDED = Object.freeze(["growth",
"total"])`; `parseTotalCap(text)` → `{ok:true, value:null, source:"unset"}` (no file / no own `budget` / no own key)
   | `{ok:true, value:n, source:"config"}` | `{ok:false, reason_code:"threshold-malformed", reason}` (not JSON, not an
   object, `budget` not an object, value not a non-negative safe integer — quoted through `shown`); `setTotal(set)`;
   `reportBody` uses `setTotal`; `REASON_CODES` gains `submodule-unmeasured`; header paragraph "THE TOTAL CAP".
2. I/O: `capAt(base)` mirrors `thresholdAt`; in `evaluate` `--growth`, after the threshold and the existing
   `submodule-changed` refusal: read the cap; `total = setTotal(headSet)`; if a cap is set, the total is not over it and
   `headSet.submodules.size > 0` → Refusal `submodule-unmeasured`; `exceeded` = growth over ? "growth" : —, cap set and
   total > cap ? "total" : — (in `EXCEEDED` order); verdict `over` iff `exceeded` is non-empty. The decided document
   adds `total_bytes`, `total_cap`, `total_cap_source`, `exceeded`; schema stays `pharn-instruction-files/1` (additive
   fields; no reader parses them).
3. Entry header and usage line in `check-instruction-files.mjs`; `pharn-verify.md` bullet; `floor-gates.md` section;
   CONTRIBUTING "Growing `CLAUDE.md`" (the cap, this repo's 40,960 B, read at the base); `pharn.config.json` key.
4. Version: `SKILLS_VERSION` 7.30.0, README badge, CHANGELOG `## [7.30.0] - 2026-11-29` `### Added` entry, then
   `npm run docs:generate` for `pharn-install.json`.

## Contracts satisfied

- No contract changes. `pharn.config.json` gains one optional key read only by this checker; no
  `pharn/pharn-contracts/*` file names `budget`. CHANGELOG entry per CONTRIBUTING "CHANGELOG entries"; version per
  `.dev/guides/versioning.md` (minor; `MIN_CLI` unchanged — an older CLI installs a working tree, and an older
  install's config simply has no cap).

## Evals to write (P1)

- No capability (`role:`) is added or changed, so no `evals/` fixture. The checker's behaviour is pinned by tests:
  - CLI ACCEPTANCE: base cap 100, a ~200 B committed CLAUDE.md, a one-line edit (growth within) → exit 1, `over`,
    `exceeded: ["total"]`, `total_bytes`, `total_cap: 100`, `total_cap_source: "config"`; control cap 100000 → exit 0.
  - ★ ANTI-GAMING: cap raised in the working tree → still exit 1; control: the same raise committed at the base → 0.
  - No key: no config file / config without `budget` / `budget` without the key / inherited names → exit 0, `total_cap:
null`, `unset`, over a 50 KB set.
  - Malformed: `"40960"`, `-1`, `1.5`, `null`, `{"toString":1}` (control: `String()` throws) → exit 2
    `threshold-malformed`.
  - Both over → `exceeded: ["growth", "total"]`; equal to the cap → within.
  - Submodule reached + cap, measured total under the cap → exit 2 `submodule-unmeasured`; measured total over → exit 1;
    no cap → exit 0 (control).
  - Through the real verify script: over the cap FAILs naming `instruction-growth`; a cap raised in the tree still
    FAILs; a cap above the total PASSes.
  - Core: `parseTotalCap` branches; `setTotal` equals `reportBody(...).total_bytes`; `EXCEEDED` / `REASON_CODES`
    frozen and duplicate-free.

## Guarantee audit (P0)

- "A modelled set over `budget.instructionTotalBytes` fails the verdict" → floor: enum-regex (an integer compare over
  this checker's MODEL of the loaded set; the harness's real set may differ either way — LIMITS §3e unchanged).
- "A change cannot raise its own cap" → floor: the cap is read from the base commit's git objects with
  `--no-replace-objects`; bounded as the growth threshold is: the base is the dirty-tree HEAD or the merge-base, so a
  cap raised in an earlier commit of the same branch counts as base under a dirty tree (the existing
  `instruction-growth-base-binding` bound).
- "With no key there is no cap" → floor: enum (`total_cap_source: "unset"`), tested through the CLI.
- "`pharn update` keeps the key" → advisory, not verifiable from this repository; a dropped key turns the cap off.
- "A cap set below the current total keeps every verify red until a person acts" → stated behaviour, advisory remedy.
- `--report` stays advisory; nothing about the cap changes it.

## Trust audit (P2)

- `pharn.config.json` at the base and the instruction files are untrusted repository DATA: the cap is admitted only as
  a safe integer, quoted into a reason only through `shown()`; paths and contents are handled exactly as today.

## Determinism audit (P5)

- Every new branch is an own-property test, a safe-integer test, an integer compare, or a set-size test; the
  `submodule-unmeasured` branch ends in exit 2 (a person decides), never a guess.

## Open questions (HALT)

- None open. GATE 1 is decided by the orchestrator under the user's delegation (recorded in SHIP.md, not as a human
  approval).
