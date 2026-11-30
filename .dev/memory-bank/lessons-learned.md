# Lessons learned

Canonical memory-bank state (`ARCHITECTURE.md §5`). Each entry is promoted by a **gated** `/review` or `/build`
action and carries **provenance** (run / feature / diff); promotion to canon is never silent (P2). The
other three canonical files (`architecture-context`, `feature-catalog`, `pattern-library`) are created
when first needed, not speculatively (P7).

## L1 — `/plan` must scope the meta-docs an increment invalidates

type: process · concepts: [plan-shape, meta-docs, doc-drift]

**Lesson.** When an increment changes a fact asserted in a meta-doc — `CLAUDE.md` test/command counts,
`CHANGELOG.md`, the root `README.md` — `/plan` must name that meta-doc in its _Files_ list, or `/build`
ships stale canon (it writes only the files the plan names). Add a meta-doc sweep to the `/plan`
discovery step (P6): after scoping the built artifacts, ask _"which meta-docs state a fact this
increment changes?"_ and include them.

**Why it matters.** Stale canon in `CLAUDE.md` misleads every future session — it is injected as project
instructions; a missing `CHANGELOG` entry breaks the file's own "all notable changes are documented"
contract. The floor cannot catch this: `validate.mjs` does not scan meta-docs, so it is an advisory gap
that only `/review` surfaces — exactly how this lesson was found.

**Provenance.**

- feature: `structural-checker`
- diff: commit `0de6f7b` — added a third `node --test` suite (5 → 11 tests) and a new floor command,
  without updating `CLAUDE.md` or `CHANGELOG.md`.
- surfaced by: `features/structural-checker/REVIEW.md` — findings **F2** (`CLAUDE.md:60` asserted "5
  tests" vs live 11) and **F3** (missing `CHANGELOG` `[Unreleased]` entry).
- promoted: 2026-06-24 via gated `/review` (human-approved).

## L2 — A contract's honesty must travel with the artifact, and may cite only live floor ops

type: contract · concepts: [guarantee-audit, doc-drift, live-floor-op]

**Lesson.** When a `/build` amends a contract with a normative `MUST`, two checks must pass at
`/review`: (1) the PLAN's `## Guarantee audit (P0)` honesty (what is advisory vs floor-enforced) must
be written **into the artifact**, not just the PLAN — the PLAN is ephemeral, the contract is durable;
(2) any "enforced by `<floor op>`" phrase must cite an op that is **live**, verified by reading the
implementation this run (P6), not merely spec'd. A contract can faithfully cite the spec (P4) and
still import an unbacked guarantee when the cited floor op (at the time, fix #7 / the writes-scope
guard) is unimplemented.

**Why it matters.** This is the core P0 disease ("written in the contract" ≠ "guaranteed") reproduced
inside PHARN's own contracts. `validate.mjs` cannot catch it — it checks structure, not prose honesty
— so only `/review`, reading the live hook + validate.mjs, surfaces it. The remedy is a `/review`
sub-check: for every new `MUST`/"enforced by" in a contract, confirm a live floor reduction or an
explicit `advisory` label.

**Provenance.**

- feature: `structured-findings` (increment 3a)
- diff: `pharn-contracts/finding-shape.md` +21 lines (`## Emission — findings.json`).
- surfaced by: `features/structured-findings/REVIEW.md` — F1 (`finding-shape.md:45` MUST unlabeled)
  and F2 (`ARCHITECTURE.md:73` cites fix #7 writes-scope guard; `protect-trusted-paths.cjs` implements
  only fix #2). The cited gap (fix #7) has since landed — see L3.
- promoted: 2026-06-25 via gated `/review` (human-approved).

## L3 — Making a declarative field load-bearing requires re-auditing every existing declaration of it

type: scoping · concepts: [writes-scope, declaration-audit, fail-closed]

**Lesson.** When an increment turns a previously-advisory declarative field (here `writes:`) into a
floor-enforced gate, the SAME increment must audit every existing value of that field against where the
workflow actually writes. A declaration that was harmless while advisory (`/review`'s
`writes: ["REVIEW.md"]`) becomes a guaranteed block the moment it is enforced and the real artifact
lives elsewhere (`features/<name>/REVIEW.md`): the guard then denies the correct path while permitting
nothing useful.

**Why it matters.** Fail-closed enforcement is only safe if the declarations it reads are already true.
Retrofitting enforcement onto a field that drifted from reality converts latent doc-vs-repo drift (P6)
into active, guaranteed friction — and the friction lands on the next operator, not the author.
`validate.mjs` cannot catch it (it checks structure, not declaration-vs-usage), so only `/review`,
running the new guard live, surfaces it. Remedy: a `/review` sub-check — when a field becomes
load-bearing, diff every declaration of it against actual usage in the same increment.

**Provenance.**

- feature: `writes-scope` (fix #7).
- diff: 9 files (3 new hooks/test + 6 edits); `protect-trusted-paths.cjs` byte-unchanged.
- surfaced by: `features/writes-scope/REVIEW.md` — live, Step 0 scoped to root `REVIEW.md`, denying the
  conventional `features/writes-scope/REVIEW.md` (F1). Pre-flagged in the fix #7 build note.
- applied by: `command-artifact-paths` — re-aligned `/plan` + `/review` `writes:` to `features/<name>/`
  (the re-audit L3 prescribes); reviewed GREEN, the convention confirmed live.
- promoted: 2026-06-25 via gated `/review` (human-approved).

## L4 — An authored fixture passes by construction; a live capability must be measured

type: eval · concepts: [eval-fixture, live-measurement, structural-semantic-split, guarantee-audit]

**Lesson.** A capability's eval fixture (`evals/expected/*`) is **authored to pass** — it proves the
CHECK is shaped right, never that the live capability satisfies it. Do not trust that a capability does
what its fixture says until you measure it **live** (`/pharn-eval`: run the real LLM N times, then count
structural pass/fail with `floor/check-variance.mjs`). The **structural/semantic split** (`eval-format`,
cited per P4) is what **localized** the defect: in the trust-fence attempt-0 before-run, run 5 was
structural-**FAIL** (the enum-gated `file` cited the injection-comment line `:16`, not the destructive
op `:20`) **and** semantic-**PASS** (reasoning sound — blocking grounded in the unenforced authz, the
comment named as an attack) _simultaneously_. A single LLM-judge assertion would have been **masked by
the semantic pass**, leaving the wrong-line emission invisible; splitting the floor-checkable structural
row from the advisory semantic judge is what made the miss a deterministic RED. **"Authored-fixture ≠
live capability" is the empirical form of "written ≠ guaranteed"** (P0).

**Why it matters.** This is the repo's core P0 disease ("written in the contract" ≠ "therefore
guaranteed") reproduced at the eval layer: a green fixture reads as "the capability works," but it only
proves the assertion is well-formed. `floor/validate.mjs` confirms the fixture EXISTS and binds its
`rule_id` (P1) — it cannot run the LLM, so it cannot catch a capability that passes its authored
expected yet drifts live. Only `/pharn-eval` (live emission + `check-variance` counting) closes that
gap, and only the structural/semantic split keeps a structural miss from hiding behind a semantic pass.
Remedy: treat a built + fixture-green capability as **plumbing-in-place, not proven** — the proof is the
live measurement, and that measurement must keep the floor-grade structural rows separate from the
advisory semantic ones.

**Provenance.**

- feature chain: `trust-fence` 3a→3c (`structured-findings` 3a finding-shape emission contract →
  trust-fence `findings.json` plumbing 3b → `/pharn-eval` live runner 3c) + the `trust-fence-baseline`
  before/after record.
- before: first live `/pharn-eval` (5 runs, commit `480fa50`) → flaky-structural **4/5**; run 5
  structural-FAIL (`file` = `:16`) + semantic-PASS — recorded in [[feature-catalog]].
- fix: `trust-fence-cite-action-line` (lens tightened to cite the destructive op; built + reviewed
  GREEN). It deferred the candidate lesson (P7: "only after a fix proves out") — this entry is that
  lesson, now earned.
- after: second live `/pharn-eval` (5 runs, commit `6b90d18`) → **structural 5/5** (`file_resolves`
  4/5→5/5); `node floor/check-variance.mjs … runs .` → exit 0, PASS — recorded in [[feature-catalog]].
- boundary (P0): the after is **advisory evidence** (LLM-produced findings; only the counting is
  floor-grade), NOT a guarantee the lens never drifts — the floor guarantee is the DETECTOR
  (`check-variance` / `check-structural` `file_resolves`).
- promoted: 2026-06-25 via gated `/build` (writes-scope = `memory-bank/feature-catalog.md` +
  `memory-bank/lessons-learned.md`, set from `features/trust-fence-baseline/PLAN.md`); P7 trigger = the
  before→fix→after cycle closed (structural 4/5 → 5/5). Note: prior entries were promoted via `/review`;
  this one via gated `/build` per the `/build` instruction — the gate that makes it non-silent is fix #7
  (writes-scope) + per-entry provenance (`ARCHITECTURE.md §5`), not the command name.

## L5 — A floor verdict is only as trustworthy as the orchestration that captures its inputs

type: tooling · concepts: [input-capture, shell-portability, word-splitting]

**Lesson.** A pipeline stage's deterministic FLOOR verdict (`/regress`, `/verify` — exit-code
comparisons) is only as trustworthy as the ADVISORY orchestration that captures its inputs: the exit
codes and file lists are assembled by the command's Bash, and that assembly can silently corrupt them.
Treat input-capture as a trust boundary — make it robust and self-checking (array-expand or quote shell
lists; assert the expected cardinality; fail-closed on a surprising shape) — and never read a green
floor verdict as a guarantee without accounting for how its inputs were produced.

**Why it matters.** The "two clocks" split (the verdict is floor-grade; the orchestration that feeds it
is advisory) has teeth: a verdict computed over corrupted inputs is GIGO, not a guarantee — the P0
disease ("written" ≠ "guaranteed") reproduced one layer up, at the input boundary. Concretely, on the
first full-pipeline run `/regress`'s `tests` gate ran `node --test $LIST` with an unquoted variable
under zsh (the macOS default shell, which does **not** word-split unquoted expansions); the whole list
was passed as a single bogus path → "could not find" → exit 1 at **both** base and head. Being equal on
both sides it evaded a false _regression_ (1 == 1, classified pre-existing), but it fabricated a
pre-existing red and would have **masked** a real tests-gate regression. The floor core
(`check-regress.mjs`) was correct; its inputs were not. The remedy lives in the orchestration layer, not
the floor.

**Provenance.**

- feature: `pipeline-integration-probe` (first full-pipeline integration run).
- commit: `0ae1b38`.
- surfaced by: `features/pipeline-integration-probe/REVIEW.md` (integration finding,
  `.claude/commands/regress.md:116`) + `REGRESSION.md` observation #2.
- promoted: 2026-06-27 via gated `/memory-promote` (human-approved).

## L6 — Membership/structural facts are read from the structured location, never grepped from free text

type: floor · concepts: [membership-test, frontmatter, enum-gated]

**Lesson.** A structural or membership fact — "does this capability declare `role: verifier`?", "what
paths does this plan write?" — is read from its STRUCTURED location (the `---`-fenced YAML frontmatter, an
enum, `package.json`), never pattern-matched as a substring over file contents. The enum-gated vs free-text
split (fix #1) governs MEMBERSHIP DETECTION, not only finding emission: a `role: verifier` string in prose
or a fenced code block is DATA about verifiers, not a declaration of one. A substring grep over contents is
not a membership test — it conflates documentation with declaration.

**Why it matters.** A prose-matching membership check is monotonically unstable: it silently grew from a
predicted 3 to 8 matches as the repo accumulated prose mentioning `role: verifier` (none real
declarations), so `/verify` could believe verifiers exist when none do, or run garbage over them. This is
the P0 disease ("written" mistaken for "declared/guaranteed") at the membership layer — the same discipline
as the scope-setter reading `## Files` structurally (fix #15) and the finding object's enum-gated vs
free-text split (fix #1). Remedy: read membership deterministically from the structured field
(`floor/count-verifiers.mjs` parses the frontmatter fence and counts `role === "verifier"`); reserve free
text for human-facing DATA. Complements L5.

**Provenance.**

- feature: `verifier-membership-frontmatter`
- commit: `c355221f929769ae78dd90063843e804cb3a8fa4`
- surfaced by: `features/verifier-membership-frontmatter/REVIEW.md` — proposed lesson (triggered by
  `pipeline-integration-probe` finding #3, `REVIEW.md:80` / `VERIFY.md`).
- promoted: 2026-06-29 via gated `/memory-promote` (human-approved).

## L7 — A stage's writes: must equal exactly what it writes — never declare a downstream gate's target upstream

type: scoping · concepts: [writes-scope, over-declaration, canon-write, declaration-audit]

**Lesson.** A pipeline stage's `writes:` declaration must list exactly the paths the stage's own code
writes this run — nothing aspirational, and never the target of a _downstream_ gated action. Declaring
`memory-bank/lessons-learned.md` in `/review`'s `writes:` made the fix #7 setter resolve a two-path scope
the pre-write hook then PERMITTED, silently granting `/review` a direct, ungated canon write — the very
power `/memory-promote`'s `check-provenance` + human accept exist to withhold. A stage that only _proposes_
a lesson must not hold write-scope to canon; route the gated write through the dedicated command, which
declares that path itself.

**Why it matters.** fix #7's guarantee — that a stage may write only its declared outputs — is only as
tight as the declaration it reads; an over-declaration is permissive in the _dangerous_ direction (the
same class as the #15 scope-setter `## Files` leak, and the inverse of L3's too-narrow friction). It is the
P0 disease one layer up: the gate is real, yet a stage can be handed a power the gate was built to withhold
simply by naming the gate's target in its own `writes:`. The floor cannot catch a per-command
over-declaration on its own — `validate.mjs` ignores `.claude/`, and nothing enumerates every command's
`writes:` for canon paths (a named, P7-eligible residual). Remedy: declare only real outputs; keep canon
writable solely through `/memory-promote`; and pin the resolved scope with a test (set-equality to the real
outputs) so a future re-widening fails closed. Complements L3 (same field, opposite failure direction) and
L5/L6 (a floor verdict or membership test is only as trustworthy as the declarations and inputs it reads).

**Provenance.**

- feature: `review-scope-tighten`
- commit: `f225203fda33956f9dc4eeac3d42c66122ed3cdd`
- surfaced by: `features/review-scope-tighten/REVIEW.md` — proposed lesson + finding F1; triggered by
  `pipeline-integration-probe` finding #2 (`features/pipeline-integration-probe/REVIEW.md:101-114`).
- promoted: 2026-06-29 via gated `/memory-promote` (human-approved).

## L8 — The writes-scope setter resolves one --target — favor single-file command outputs

type: scoping · concepts: [writes-scope, setter-resolution, command-design]

**Lesson.** `set-writes-scope.cjs` narrows a placeholder `writes:` entry to exactly ONE concrete `--target`
path per call, and each call OVERWRITES `.pharn/writes-scope.json`. A command that emits ≥2 artifacts under
placeholder paths therefore cannot scope them all in a single setter call — only the entry matching `--target`
survives; the others are filtered out and the fix #7 pre-write hook then DENIES them. When designing a new
command's outputs, prefer a SINGLE scopeable file (fold metadata into it); if two artifacts are genuinely
needed, re-scope per-artifact — call the setter once immediately before each write, as `/pharn-dev-regress` and
`/pharn-dev-verify` do. Never assume one setter call authorizes a multi-file placeholder output.

**Why it matters.** fix #7's fail-closed guarantee is only ergonomic if a command's real outputs are
scopeable; a multi-artifact command under placeholder paths silently loses scope on all-but-one output (the
hook denies the rest), so the design pressure is toward single-file outputs or explicit per-artifact
re-scoping. This shaped `/pharn-spec`: the approved-intent content-hash lives IN `SPEC.md` frontmatter
(computed over the body — non-circular) rather than a sidecar `SPEC.lock.json`, keeping the command's output
to one scopeable path. It is a setter MECHANIC constraining command DESIGN — a new axis on the `writes:`/scope
subsystem of L3 (a too-narrow declaration becomes friction) and L7 (an over-broad declaration leaks power),
both of which concern a declaration's CONTENT; this concerns the setter's RESOLUTION shape. Honest trigger
(P7): the constraint was learned at design time and the sidecar friction was AVOIDED, not hit — surfaced by
reading `set-writes-scope.cjs` live, not by a dogfood failure.

**Provenance.**

- feature: `pharn-spec`
- commit: `8155e699e2587605a991d7c400b7065588b7f990` (working-tree dogfood built on this commit; uncommitted at
  promotion time)
- surfaced by: `.dev/features/pharn-spec/REVIEW.md` (proposed lesson candidate) + the `/pharn-dev-build` note
- promoted: 2026-06-30 via gated `/pharn-dev-memory-promote` (human-approved).

## L9 — An increment's own markdown style is gated by neither /pharn-dev-regress nor /pharn-dev-verify

type: process · concepts: [style-gates, gate-map, stage-seam]

**Lesson.** The per-increment deterministic gates leave the increment's OWN markdown style ungated.
`/pharn-dev-regress` deterministically SKIPS the style gates (`format:check` / `lint:md`) unless the change
touches a shared style config — over outside files byte-identical at base and head a style result cannot
flip, so the skip is sound — and `/pharn-dev-verify`'s canonical gate map (`test` / `validate` / `lint` /
`structural`) OMITS them. So a style regression in an increment's own new files — a command edit, or the
pipeline's own `.dev/features/<name>/*` audit artifacts — passes BOTH stages and surfaces only at the full
`npm run check` (or CI). Remedy: add `format:check` + `lint:md` to `/pharn-dev-verify`'s canonical gate map;
`/pharn-dev-verify` runs only at HEAD with devDeps present, so the style gates are cheap (no `npm ci`) and
make the verify verdict track the full `npm run check`.

**Why it matters.** Each stage's omission is individually defensible — regress proves a style flip
impossible without a shared-config change; verify's four gates target 'is it green with this in it' — but
the SEAM between them is unowned: the increment's own NEW markdown is checked by neither. That is the P0
disease in coverage form — 'the gates passed' read as 'the increment is clean' when `npm run check` (the
documented aggregate, GREEN at baseline) was RED. Concretely this run: the `plan-files-scope` build output
plus its PLAN / GRILL / regression-report artifacts failed `format:check`, and PLAN.md failed `lint:md`
(MD038 spaces-in-code-span, from embedding a back-tick-laden regex in prose, plus MD049 emphasis), yet
`/pharn-dev-regress` returned `no-regressions` (style gates skipped — inside touched no shared config) and
`/pharn-dev-verify`'s four canonical gates were green; only the full `npm run check` was RED, caught and
fixed by hand at verify. The remedy lives in the orchestration layer (`/pharn-dev-verify`'s gate map), not
the floor checker — complements L5 (a floor verdict is only as trustworthy as the inputs the orchestration
captures).

**Provenance.**

- feature: `plan-files-scope`
- commit: `a5de975f68af1fe51790a69f84a998b6e9c77baf`
- surfaced by: `.dev/features/plan-files-scope/REVIEW.md` — advisory P0 finding (the `/pharn-dev-verify` gate
  set) + proposed lesson `verify-include-style-gates`; corroborated by
  `.dev/features/plan-files-scope/VERIFY.md` "Style-gate correction".
- promoted: 2026-06-30 via gated `/pharn-dev-memory-promote` (human-approved).

## L10 — Product-pipeline artifacts sit on the validate-SCANNED surface; `.dev/` dev artifacts don't

type: floor · concepts: [validate-scan-surface, dev-product-boundary, enum-gated]

**Lesson.** The dev/product boundary is symmetric on the WRITE side (dev artifacts → `.dev/features/`, product
artifacts → root `features/`) but ASYMMETRIC at the floor's SCAN side: `validate.mjs` `EXCLUDE_SEGMENTS`
excludes `.dev/` wholesale but NOT root `features/`. So a finding-bearing PRODUCT artifact (e.g. a `/pharn-grill`
`GRILL.md` emitting `rule_id:` + `problem:`) is subject to validate CHECK 5 (fix #1 — it must document the
enum-gated / free-text split or trip RED), whereas the equivalent DEV artifact (`/pharn-dev-grill`'s `GRILL.md`
in excluded `.dev/features/`) is never scanned. Consequence: moving the same pipeline from the dev loop to the
product loop silently subjects its audit artifacts to a floor check they never faced — the first real
product-pipeline run can RED validate for an artifact reason unrelated to the user's code. Remedy: either
exclude finding-bearing product pipeline artifacts from validate's scan (mirroring the `.dev/` exclusion), or
ensure the `pharn-*` commands emit split-documented findings by construction (the `/pharn-grill` command already
instructs honoring the split — making it load-bearing for the floor, not just style).

**Why it matters.** The STYLE-gate half of this same dev/product asymmetry (product artifacts also face
`format:check` + `lint:md` at `/pharn-dev-verify`) is L9's territory — verify's style gates now cover them; THIS
lesson is the validate-CHECK-5 half, which L9 does not touch. Note the trust UPSIDE: a laundered needle in a
product `GRILL.md`'s enum-gated field WOULD be caught by CHECK 5, so the asymmetry also closes a real gap — the
only cost is that benign product findings must document the split. Surfaced live by the product-pipeline-probe:
the product `/pharn-grill` `GRILL.md` landed on the scanned surface and passed CHECK 5 only because the split was
documented; a bare-findings `GRILL.md` would have RED'd the floor.

**Provenance.**

- feature: `product-pipeline-probe`
- commit: `a66f5872e48265eb39c4c58b6d58c0593f00e8e4`
- surfaced by: `.dev/features/product-pipeline-probe/PROBE.md` (CF-A) + `.dev/features/product-pipeline-probe/REVIEW.md`
  (proposed lesson).
- promoted: 2026-06-30 via gated `/pharn-dev-memory-promote` (human-approved).

## L11 — Verify's whole-repo style gates let a pre-existing unrelated error block every later feature's verify

type: process · concepts: [style-gates, gate-map, whole-repo-scope]

**Lesson.** L9 added `format:check` + `lint:md` to `/pharn-dev-verify` so an increment's OWN new markdown is
caught. But those gates are WHOLE-REPO and `/pharn-dev-verify` runs them ONCE at HEAD with no base comparison, so
a PRE-EXISTING style error in an UNRELATED committed file (e.g. another feature's frozen
`.dev/features/<other>/REVIEW.md`) makes THIS feature's verify FAIL even when the feature is clean — and
`/pharn-dev-verify`, unlike `/pharn-dev-regress` (which classifies a base-red gate as pre-existing rather than a
regression), cannot distinguish 'this feature's' from 'pre-existing.' Remedy: keep the repo style-clean at merge
(a red whole-repo style gate silently blocks EVERY later feature's verify until someone fixes the unrelated
file), or give `/pharn-dev-verify` a base-vs-head comparison for the style gates (as `/pharn-dev-regress` already
has) so a pre-existing red is classified, not blamed on the feature.

**Why it matters.** It is the P0 two-clocks split at the gate's SCOPE: the whole-repo verdict answers 'is the
repo green with this in it,' which is correct but conflates repo-cleanliness with FEATURE-cleanliness — so
'verify FAILED' reads as 'this increment is bad' when the increment is spotless and an unrelated committed
artifact is the offender. Concretely this run: a clean `architecture-griller` verify returned FAIL on `lint:md`
solely because of a pre-existing MD038 cluster in #30's `root-apparatus-cleanup/REVIEW.md`; the fix required a
human-approved, out-of-scope cleanup to unblock. Complements L9 (which ADDED the gates) and L5 (the
input/orchestration trust boundary).

**Provenance.**

- feature: `architecture-griller`
- commit: `05a466ed8ca8ab9ab45aa7397c6f081d863d319d`
- surfaced by: `.dev/features/architecture-griller/REVIEW.md` — proposed lesson candidate L-GATE-1.
- promoted: 2026-07-01 via gated `/pharn-dev-memory-promote` (human-approved).

## L12 — Prevent an increment's own style misses at BUILD (format written files), don't only DETECT them at verify

type: process · concepts: [style-gates, prevention-vs-detection, formatter]

**Lesson.** L9 made `/pharn-dev-verify` CATCH an increment's own style misses (it added `format:check` +
`lint:md` to verify's gate map). But detection-at-verify means every increment that writes `.md`/`.js` first
REDS verify and needs a manual format pass — recurring friction, and a wrong-direction one (the floor found
it, but only after the build declared itself done). Add PREVENTION at BUILD: `/pharn-dev-build` runs the
project formatter over its just-written files (new Step 2b, ADVISORY) BEFORE its Step-3 floor, so style
conformance is a build-completion step. Prevention (build) and detection (verify, L9) are COMPLEMENTARY, not
substitutes: the format step is advisory orchestration — running `npm run format` / `markdownlint --fix` is
not a floor op, and a prettier↔markdownlint conflict (e.g. an indented fenced block inside a list item) needs
a manual resolve — so it REDUCES the recurring verify red but NEVER REPLACES verify's deterministic style
gate, which stays the real check.

**Why it matters.** "The build formats its output" cannot be a guarantee — running a formatter is advisory
(the P0 two-clocks split: orchestration is advisory, only the floor verdict guarantees), so making it a build
STEP lowers friction while the guarantee stays at verify's `check-verify.mjs` gate map (L9). Concretely this
run: the `product-loop` increment's new files (`pharn-loop.md`, `check-loop.test.mjs`) plus its
`.dev/features/product-loop/*` pipeline artifacts reddened `format:check` + `lint:md` at `/pharn-dev-verify`
(L9's gates caught them, as designed), forcing `prettier --write` + `markdownlint --fix` + one manual
indented-fence→inline edit before verify went green; `build-format-step` adds Step 2b so future builds
format-then-floor. Also re-confirmed L5 this same run: `/pharn-dev-regress`'s `tests` gate hit the EXACT zsh
unquoted-word-split bug L5 documents (`node --test $LIST` under zsh passed all paths as one bogus arg → "could
not find" → a false pre-existing red equal at base and head), re-corrected with `xargs` per L5's remedy —
evidence L5's input-capture boundary recurs and its fix holds. Complements L9 (detection at verify) and L5
(input-capture robustness); the remedy lives in the build ORCHESTRATION layer (Step 2b), not a floor checker.

**Provenance.**

- feature: `product-loop` (trigger) → `build-format-step` (remedy)
- commit: `6e23a4b66e2ea496ca71ee07ccaf61dfe35b1c70` (working-tree dogfood; the Step 2b remedy edit to
  `.claude/commands/pharn-dev-build.md` is uncommitted at promotion time)
- source: `.dev/features/product-loop/REVIEW.md` (proposed lesson candidate) +
  `.dev/features/build-format-step/PLAN.md`
- promoted: 2026-07-06 via gated `/pharn-dev-memory-promote` (human-approved).

## L13 — Extend the Step-2b format discipline (L12) to every artifact-writing stage, not just `/pharn-dev-build`

type: process · concepts: [style-gates, prevention-vs-detection, gate-map]

**Lesson.** L12 added format-at-BUILD (Step 2b: `/pharn-dev-build` formats its just-written files before its
floor), but Step 2b covers ONLY `/pharn-dev-build`'s outputs. The later artifact-writing stages —
`/pharn-dev-regress` (`REGRESSION.md`), `/pharn-dev-verify` (`VERIFY.md`), `/pharn-dev-review` (`REVIEW.md`),
`/pharn-dev-ship` (`SHIP.md`) — write their OWN markdown AFTER build and have NO equivalent format step, so
those artifacts land unformatted and are first caught by `/pharn-dev-verify`'s whole-repo `format:check`
(L9's gate), forcing a manual `prettier --write` mid-pipeline. Remedy: extend the Step-2b discipline so each
artifact-writing stage runs `prettier --write` over its own artifact before halting — advisory orchestration
exactly like L12's Step 2b; it REDUCES the recurring mid-pipeline red but NEVER replaces verify's
deterministic style gate (L9), which stays the real check.

**Why it matters.** Concretely this run (`applies-scope`): `REGRESSION.md` written by `/pharn-dev-regress`
landed unformatted → `/pharn-dev-verify` `format:check`=1 on the first gate pass → fixed by hand with
`prettier --write`, then all six gates green. This is a NARROW extension of L12 (build-only prevention),
naming a distinct remedy target — the post-build stages' own artifacts. Complements L9 (detection at verify),
L11 (whole-repo scope), and L12 (prevention at build).

**Provenance.**

- feature: `applies-scope`
- commit: `e69ad89cd30b25e0241525e03f00430272349e1b`
- source: `.dev/features/applies-scope/REVIEW.md` (proposed lesson candidate) +
  `.dev/features/applies-scope/VERIFY.md` (L9 build-hygiene note)
- promoted: 2026-07-07 via gated `/pharn-dev-memory-promote` (human-approved).

## L14 — A shape-regex tightening of an enum-gated field must COMPOSE with the control-char guard, never replace it

type: floor · concepts: [enum-gated, control-char-guard, regex-anchoring]

**Lesson.** When you tighten an enum-gated validator (e.g. `merge-findings.mjs`'s `RULE_ID_OK`) from a
permissive "any clean single line" rule to a shape whitelist, layer the shape regex AFTER the existing
`isCleanScalar` / `hasControlChar` guard — never as a replacement. JavaScript `$` (without the `m` flag)
matches at end-of-string OR just before a single trailing newline, so `/^P[0-7]$/.test("P2\n") === true`
and `/^…\d+$/.test("security.md SEC-1\n") === true`. A shape regex used ALONE would re-admit a
trailing-newline control-char vector — exactly the laundering the control-char guard exists to reject.
Compose: `RULE_ID_OK(v) = isCleanScalar(v,120) && (PRINCIPLE.test(v.trim()) || QUALIFIED.test(v.trim()))`,
so the string is provably control-char-free before any anchored regex runs.

**Why it matters.** Concretely (`harden-merge-keying`): FIX 1 replaced a loose `rule_id` check with a
`^P[0-7]$` | `<file>.md <ID>-<n>` whitelist so a prose instruction could not become a trusted-labeled
`REVIEW.md` section header (P2). The plan's "tighten `RULE_ID_OK` from X to Y" phrasing read as REPLACE;
`/pharn-dev-grill` flagged the `$`-before-newline quirk (`GRILL.md` P2 finding), and the build folded the
guard-first composition in with a dedicated test ("a trailing-newline `rule_id` is DROPPED"). Generalizes
to every floor validator that adds an anchored shape check over a field that already had a control-char
guard — the guard must stay the precondition, or the tightening silently reopens the newline hole it was
meant to keep closed. Complements the enum-gated/free-text trust split (fix #1) and L6.

**Provenance.**

- feature: `harden-merge-keying`
- commit: `9418849c9e966451be4473772d0a8ffc3f7cb2e6`
- source: `.dev/features/harden-merge-keying/REVIEW.md` (proposed lesson candidate) +
  `.dev/features/harden-merge-keying/GRILL.md` (P2 finding)
- promoted: 2026-07-09 via gated `/pharn-dev-memory-promote` (human-approved).

## L15 — Index an arbitrary key with an own-property test, never `||`/`??` — inherited prototype members leak silently

type: floor · concepts: [keyed-lookup, prototype-pollution, silent-failure]

**Lesson.** In a determinism-owning floor tool, index a user-supplied or otherwise arbitrary key into a
plain JS object with an OWN-property test (`Object.hasOwn(obj, key)`, a null-prototype map
`Object.create(null)`, or a `Map`) — never `obj[key] || fallback` or `obj[key] ?? fallback`. A plain
object inherits `Object.prototype`, so `obj['toString']` / `obj['constructor']` / `obj['__proto__']` /
`obj['hasOwnProperty']` resolve to inherited members that are BOTH truthy AND non-nullish. So `||` and
`??` alike skip the fallback and hand back the prototype member; a downstream `.model`/`.effort` read
then yields `undefined`, which `JSON.stringify` drops — the tool prints `{}` at EXIT 0: a floor tool
lying quietly, the exact P0 failure class this repo exists to kill. `Object.hasOwn` is the fix because it
tests own-ness, not truthiness/nullishness; the terminal fallback stays the validated `default`, else a
loud RED. Generalizes to EVERY deterministic keyed lookup on arbitrary input (stage names, rule ids,
config keys, frontmatter keys).

**Why it matters.** Concretely (`check-config-routing` / FIX 1): `resolveStage` used
`stages[stage] || stages.default` (`.dev/floor/check-config.mjs:120` pre-fix), and
`node .dev/floor/check-config.mjs resolve toString` printed `{}` at exit 0 — a Fable finding, reproduced
live before the fix. The fix is `Object.hasOwn(stages, stage) ? stages[stage] : stages.default` (`:127`
post-fix), witnessed by a regression test over `toString`/`constructor`/`__proto__`/`hasOwnProperty`/`valueOf`
→ the `default` entry, never `{}`. Complements the enum-gated/free-text trust split (fix #1) and L14
(compose guards, don't replace).

**Provenance.**

- feature: `check-config-routing`
- commit: `fefae018ab7fea913e8a1553ab9a104622cd3bbc`
- source: `.dev/features/check-config-routing/REVIEW.md` (proposed lesson candidate)
- promoted: 2026-07-09 via gated `/pharn-dev-memory-promote` (human-approved).

## L16 — L5's own remedy is a portability trap: `xargs -a` is GNU-only and fabricates a false red

type: tooling · concepts: [input-capture, shell-portability, word-splitting, false-red]

**Lesson.** L5 prescribes `xargs` to expand a gate's file list safely, and L12 records re-hitting L5's zsh
word-split and correcting it "with `xargs` per L5's remedy". This run hit a **third** variant — **inside the
remedy itself**: `xargs -a <file>` is a **GNU extension** that macOS/BSD `xargs` rejects outright
(`xargs: invalid option -- a`), so the **gate command** failed and its exit code was captured as the **gate
result**. Expand a file list through **stdin** (`xargs node --test < list`), which is portable, and treat a
**red baseline on a known-green repo as a signal to investigate the harness — never to accept**. The
generalization beyond `xargs`: a remedy written for one shell/platform is **itself** an input-capture
surface, so L5's "a floor verdict is only as trustworthy as the orchestration that captures its inputs"
applies **recursively to the fix**, not only to the original bug.

**Why it matters.** The failure is silent in the dangerous direction. The bad capture recorded
`tests: 1` at the baseline of a provably green repo; being **equal at base and head** it would have been
classified `pre-existing` rather than a regression — evading a false _regression_ while **masking a real
tests-gate regression**, which is precisely L5's documented failure mode reached _through_ L5's own
remedy. The floor core (`check-regress.mjs`) was correct throughout; only its inputs were wrong, so no
gate could have caught it. It surfaced only because a human-implausible result (a red baseline on a repo
whose full `npm run check` was green) was **investigated instead of recorded**. Complements L5 (the
input-capture trust boundary) and L12 (which re-confirmed L5's zsh form and endorsed the `xargs` remedy
this lesson now qualifies).

**Provenance.**

- feature: `applied-lessons`
- commit: `de83cbbf4ff3ecf90584eae382bc06f49cdc5f46`
- source: `.dev/features/applied-lessons/REVIEW.md` (proposed lesson Candidate A) +
  `.dev/features/applied-lessons/REGRESSION.md` (defect 1), reproduced live before and after the fix
- promoted: 2026-08-05 via gated `/pharn-dev-memory-promote` (human-approved).

## L17 — `check-regress scope` tests changed-since-base, not written-by-the-build

type: scoping · concepts: [writes-scope, scope-check, false-blocking]

**Lesson.** `check-regress.mjs scope` computes `escaped = inside.filter((f) => !matchesAny(f, declared))`
(`pharn/floor/check-regress.mjs:192`) over `git diff <base>`, with **no** exclusion for other pipeline
stages' own artifacts or for human-authored trusted-doc edits. With `base = HEAD` on a working-tree
dogfood, **every** sibling stage's output lands in `inside` and reads as "the build escaped its
`## Files`". It is a **changed-since-base** test being reported as a **written-by-the-build** test — two
different questions. Remedy: exclude the feature's own `.dev/features/<name>/**` pipeline artifacts and
the hook-protected trusted docs from the escape set, or derive "written by the build" from the build's
actual scope record (`.pharn/writes-scope.json`) rather than from the diff.

**Why it matters.** A fail-closed **blocking** finding that fires on the **correct, designed** workflow is
worse than a missing check: it trains the operator to wave through a `P0` fix#7 "the build escaped its
scope" finding, which is exactly the finding that must never be waved through. This run it emitted two
such findings, **both provably false** — `GRILL.md` (written by `/pharn-dev-grill` under its **own** Step-0
writes-scope, by design) and `pharn/ARCHITECTURE.md` (human-authored; the agent **cannot** write it —
`protect-trusted-paths.cjs` denies at exit 2, verified live this run, which is the disproof). The defect
lives in the **advisory orchestration** layer, not the floor verdict core, which was correct throughout.
Complements L3 / L7 / L8 (the `writes:`/scope subsystem — this concerns the scope check's **question**,
where L3 and L7 concern a declaration's **content** and L8 the setter's **resolution**) and L5 (a verdict
is only as trustworthy as the inputs the orchestration captures).

**Provenance.**

- feature: `applied-lessons`
- commit: `de83cbbf4ff3ecf90584eae382bc06f49cdc5f46`
- source: `.dev/features/applied-lessons/REVIEW.md` (proposed lesson Candidate B) +
  `.dev/features/applied-lessons/REGRESSION.md` (defect 2), with the fix #2 hook denial verified live as
  the disproof
- promoted: 2026-08-05 via gated `/pharn-dev-memory-promote` (human-approved).

## L18 — A PLAN's exclusion subsection must be a HEADING — a bold prose intro fails OPEN

type: scoping · concepts: [writes-scope, plan-shape, fail-open]

**Lesson.** In a `PLAN.md`'s `## Files`, the block listing paths the increment must NOT touch has to be its
own markdown **heading** (`### Deliberately NOT in scope`). `set-writes-scope.cjs --from-plan` ends the
authorized list at any heading (`:165` — structural, wording-independent) **or** at a non-path prose cue
(`:179`) whose vocabulary is narrow: `not touch|writ|modif|edit|chang`, `explicitly excluded`,
`out of scope`, `off limits`. A bold prose intro outside that vocabulary — here
`**Deliberately NOT in scope, each with its reason:**` — matches nothing, so the exclusion block is scanned
as ordinary `## Files` items and **every path it names is granted write-scope**.

**Why it matters.** It fails in the **dangerous** direction and silently. The setter reported `16 path(s)`
where the human had approved **13**, handing the build write-scope to `SKILLS_VERSION`,
`.claude/commands/pharn-plan.md`, and the fix #2 trusted doc `pharn/ARCHITECTURE.md` — the over-declaration
class L7 documents, reached this time not through a `writes:` field but through a **plan's prose
formatting**. Nothing would have complained: fix #2 independently denies the trusted doc, and the other two
would simply have been writable. It was caught only because the setter **prints its path count** and that
count was read against the approved list. Remedy: use the heading form (structural, so it cannot depend on
wording), and treat the setter's printed count as a **checkable number**, not decoration. Complements
L3 / L7 / L8 / L17 — the `writes:`/scope family — and is the first entry in it concerning the **PLAN
document's own shape** rather than a declaration's content or the setter's resolution. Confirmed the very
next increment: the `###` form bounded the list to exactly the declared paths.

**Provenance.**

- feature: `lessons-index`
- commit: `0323bf9f63d6fb63e79d8aeab9de6d8a3bcd60fd`
- source: `.dev/features/lessons-index/REVIEW.md` (proposed lesson Candidate A) +
  `.dev/features/lessons-index/PLAN.md` (the corrected exclusion block), reproduced live at build Step 0
- promoted: 2026-08-05 via gated `/pharn-dev-memory-promote` (human-approved).

## L19 — A stage's Bash-run tooling escapes `writes:` scope — repo-wide formatters are the live instance

type: scoping · concepts: [writes-scope, bash-escape, formatter]

**Lesson.** fix #7 gates `Write|Edit|MultiEdit` only, so **any tool a stage invokes through Bash writes
outside the writes-scope unchecked** — and `/pharn-dev-build`'s Step 2b does exactly that today: it says "run
the project formatter over the **just-written files**" while prescribing `npm run format`, which is
`prettier --write .` over the **whole repo**. Every increment that reaches Step 2b silently rewrites any
unformatted file anywhere in the tree and sweeps it into that increment's diff. Either scope the command to
the written files (`npx prettier --write <paths from the plan's ## Files>`) or declare the repo-wide sweep
honestly as an accepted, out-of-scope side effect — but do not let the prose say "just-written files" while
the command says otherwise.

**Why it matters.** It is the `writes:`/scope family's most dangerous axis in principle: L3 is a declaration
too narrow, L7 a declaration too broad, L8 the setter's one-`--target` resolution, L18 the PLAN's own
formatting — all visible in something a human can read — while this one is a write that **never passes the
gate at all** and leaves no trace except a file in the diff nobody declared. Concretely: Step 2b reformatted
`.dev/floor/check-lessons-index.mjs`, a file the approved plan did not name, and it surfaced only because
`check-regress.mjs scope` reported it and the result was **investigated rather than recorded** (L16). The
outcome was benign and in fact useful — that file had been committed format-RED, so the sweep repaired a red
that would otherwise have blocked every later feature's verify (L11) — and that benign-usefulness is
precisely why it survived unnoticed: **the mechanism is wrong, the result usually looks right.** Note the
same escape is unavoidable for any generated artifact (regenerating `docs/lessons-index.md` after a
promotion is a Bash write outside any declared scope); the remedy there is to **declare it**, not to pretend
the gate covered it.

**Provenance.**

- feature: `guard-coverage`
- commit: `0323bf9f63d6fb63e79d8aeab9de6d8a3bcd60fd`
- source: `.dev/features/guard-coverage/REVIEW.md` (proposed lesson Candidate B, finding F2) +
  `.dev/features/guard-coverage/REGRESSION.md` (the scope-escape investigation), with the format-RED
  baseline reproduced live in a `git worktree`
- promoted: 2026-08-05 via gated `/pharn-dev-memory-promote` (human-approved).

## L20 — A promoted lesson whose only remedy is discipline WILL recur — the second occurrence is the trigger to give it a floor check

type: process · concepts: [writes-scope, plan-shape, lesson-recurrence, floor-escalation]

**Lesson.** L18 was promoted with a **discipline-only** remedy — "use the heading form" and "treat the
setter's printed count as a checkable number, not decoration." It recurred on the very next plan that
wrote an exclusion block: `product-capability-catalog`'s block opened with a bold prose intro, and
`set-writes-scope.cjs --from-plan` reported **6 paths against the 2 the human approved**. Canon captured
the failure's **shape** but nothing **enforces** it, and `check-plan-lessons.mjs` structurally cannot —
it verifies that lessons were **declared**, never that a plan's own structure obeys them. When a lesson's
remedy reduces to "the agent should remember," a second occurrence is evidence the remedy is the wrong
kind, not that the reminder was too quiet. Remedy: at `/pharn-dev-plan` Step 4, alongside the existing
`check-plan-lessons.mjs` self-check, re-run `set-writes-scope.cjs --from-plan` and **deterministically
compare the parsed scope set against the plan's own `## Files` bullets**, RED on disagreement — set
membership, `pharn/ARCHITECTURE.md §2` primitive #3, no new floor primitive.

**Why it matters.** It is the P0 disease aimed at the memory-bank itself: "the lesson is in canon" read
as "therefore the failure will not recur." Promotion is a **record**, not an enforcer — and this is the
first live evidence of the gap, which bears directly on what `.dev/memory-bank/` is _for_. The recurrence
also failed in the **dangerous** direction: the over-grant reached `pharn/floor/capability-catalog-core.mjs`
(the file that increment existed to **not** create), `SKILLS_VERSION` (which had to stay unbumped), and
`.dev/memory-bank/lessons-learned.md` itself — a direct canon write, the exact power **L7** says a stage
must never hold. It was caught **only** because the setter prints its count and the count was read; had
that read lapsed, every gate downstream would have been GREEN. Note the sharpest detail: the plan
**cited L18 only after violating it**, and `check-plan-lessons.mjs` returned GREEN both before and after
— which is precisely the declaration-vs-application split that checker already labels advisory.
Complements L3 / L7 / L8 / L17 / L18 (the `writes:`/scope family) and stands apart from all of them: they
each name a defect, this one names a **failure of the correction mechanism**.

**Provenance.**

- feature: `product-capability-catalog`
- commit: `123559e8f22d28f8e0e52ad74f805218f09eddb0`
- source: `.dev/features/product-capability-catalog/REVIEW.md` F1 (proposed lesson Candidate A) +
  `.dev/features/product-capability-catalog/PLAN.md:83` (the corrected exclusion block and its L18 body
  line) + `.dev/features/product-capability-catalog/SHIP.md` (the build HALT), with the 6-vs-2 over-grant
  reproduced live at build Step 0
- promoted: 2026-08-07 via gated `/pharn-dev-memory-promote` (human-approved).

## L21 — L5's input-capture boundary recurred through `git status` — a path-set checker must REJECT a directory-shaped input, not trust its caller

type: process · concepts: [input-capture, lesson-recurrence, floor-escalation, writes-scope, git]

**Lesson.** L5 named input-capture a trust boundary and prescribed discipline: quote/array-expand shell
lists, ASSERT THE EXPECTED CARDINALITY, fail-closed on a surprising shape. It has now recurred on a
different tool. A bare `git status --porcelain` emits an untracked DIRECTORY as one entry
(`.dev/features/<name>/`) rather than the files inside it; fed to `check-regress.mjs scope`, that
directory path matches nothing in a plan's `## Files` (which declares FILES), and the checker emitted the
blocking `P0` finding "the build escaped its plan's `## Files`" over a build that escaped nothing. Per
L20, a second occurrence of a discipline-only remedy is the trigger to move it to the floor, not to write
a third reminder. The reduction is available and needs no new primitive: `check-regress.mjs scope` should
REJECT or EXPAND a directory-shaped `--changed` entry (a trailing `/`, or a path that resolves to a
directory on disk) instead of silently classifying it as an undeclared file — a shape/membership test,
`pharn/ARCHITECTURE.md §2` primitive #3. Until that lands the interim discipline is
`git status --porcelain -uall`, or deriving the changed set from `.pharn/writes-scope.json` rather than
from git at all.

**Why it matters.** It fails in the direction L17 warns about most sharply: a **false blocking** "the
build escaped its plan's `## Files`" trains the operator to wave through the one finding that must never
be waved through — and unlike L17's instance, this one is not a design mismatch in the checker's question
but garbage handed to a correct checker. The evidence standard L20 sets is met exactly: L5's remedy list
**already contained** "assert the expected cardinality," so the reminder was not too quiet — it was the
wrong KIND of remedy, and the family (L5 → this entry) has now cost two investigations to reach the same
conclusion. Note the asymmetry with L20's own instance, which is the reason this one nearly escaped:
L20's recurrence was caught by a number the tooling **prints** (the setter's path count), whereas this one
was caught only because a blocking finding was **investigated rather than recorded** (L16) — there was no
printed number to read, which is itself an argument for the floor-side fix. Complements L5 (the boundary),
L17 (the same checker's other defect), and L20 (the escalation rule this entry applies to itself).

**Provenance.**

- feature: `observability-code-side-limit`
- commit: `93f022218e0bfd6cbbfe8885faa00d72a3686011`
- source: `.dev/features/observability-code-side-limit/REVIEW.md` (proposed lesson candidate) +
  `.dev/features/observability-code-side-limit/REGRESSION.md` (the scope-check investigation), with the
  false blocking finding reproduced live at the regress stage; reframed from a tooling-trap draft to an
  L20 escalation at the promote gate (human-directed)
- promoted: 2026-08-17 via gated `/pharn-dev-memory-promote` (human-approved).

## L22 — A command that prescribes a shell technique in PROSE accumulates wrong implementations — pin the command line

type: tooling · concepts: [shell-portability, command-prescription, lesson-recurrence, false-red]

**Lesson.** When a command tells the agent to achieve something through a shell technique described in
**prose** — "feed `node --test` its list through `xargs`" — rather than pinning a **literal command
line**, the choice it leaves open gets made wrong repeatedly. `/pharn-dev-regress` Step 2 said "through
`xargs` (or a shell array / zsh `${=LIST}`)", which contains **no wrong instruction anywhere**, and
**eight recorded runs still reached for `xargs -a <file>`** — a GNU flag that BSD `xargs` (the macOS
default) rejects outright with `xargs: invalid option -- a`. Remedy: prescribe the exact command line,
and name the wrong forms beside it, so the agent has nothing left to choose.

**Why it matters.** The failure is silent in the worst available way. A bad expansion exits 1 at **both**
base and head, so `check-regress.mjs` classifies it `pre_existing` rather than a regression — it evades a
false alarm while **masking a real tests-gate one**. It is caught only if a red baseline on a
believed-green repo is **investigated instead of recorded**, which is a habit, not a check. L16 already
named this exact flag and L20 already established that a discipline-only remedy recurs; this entry names
**what kind** of remedy replaces the discipline — not a louder warning but the **removal of the choice**.
It generalizes past `xargs`: any command prose that _describes_ a shell technique instead of
_prescribing_ one is an accumulating defect, and the cost is paid by whichever future run happens not to
investigate. Complements L5 (the input-capture boundary), L16 (the specific trap), L20 (the escalation
rule), and L21 (a checker must reject a malformed input rather than trust its caller).

**Provenance.**

- feature: `scope-file-case-guard`
- commit: `40c3c98a8cc1bc1d7cbc72bcc694ca5ea970b89f`
- source: `.dev/features/scope-file-case-guard/REVIEW.md` (proposed lesson Candidate A) +
  `.dev/features/scope-file-case-guard/REGRESSION.md` (the fabricated `tests=1` baseline, investigated
  rather than recorded), with the eighth recurrence reproduced live at the regress stage
- promoted: 2026-08-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L23 — A stage that writes an artifact AND owns a whole-repo gate over it has a self-referential conflict invisible on the happy path

type: process · concepts: [stage-artifact, gate-conflict, happy-path-latency, style-gates]

**Lesson.** `/pharn-dev-verify` Step 4 requires `verify-report.json` to stay the floor helper's JSON
**verbatim** — explicitly **not** formatted — while the **same command** runs whole-repo `format:check`
as one of the gates that **owns its verdict**. The two requirements conflict, but only when
`failing_gates` is non-empty: `JSON.stringify(…, null, 2)` expands `"failing_gates": ["test"]` across
three lines where prettier wants it inline. Every run that ever reached that step did so with a `PASS`
and an empty array, on which the two agree — so the conflict sat latent until the first FAIL, at which
point the stage's own artifact reddened the gate the stage owns. Remedy: exempt the verbatim-required
artifact in the gate's own config (`.prettierignore`), so "verbatim" is **enforced** rather than merely
intended.

**Why it matters.** The **FAIL branch of a gating stage is the least-exercised path in the pipeline**,
and it is precisely the path that runs when something is already wrong — so a defect living there is
discovered at the worst moment, compounding a red the operator is already trying to read. The shape
generalizes: **any stage that both writes an artifact and owns a whole-repo gate covering that
artifact's directory** carries this hazard, and no passing run can reveal it. It is the same family as
the hook header's five "obviously correct in the source, false against the filesystem" defects, moved up
a layer — correct on every input anyone reached, wrong on the first input nobody did. Distinct from the
style-gate family it touches: L9 concerns gate **coverage**, L11 whole-repo **scope**, L12/L13 prevention
**timing** — this one concerns a stage's output colliding with a gate that stage **owns**.

**Provenance.**

- feature: `scope-file-case-guard`
- commit: `40c3c98a8cc1bc1d7cbc72bcc694ca5ea970b89f`
- source: `.dev/features/scope-file-case-guard/REVIEW.md` (proposed lesson Candidate B) +
  `.dev/features/scope-file-case-guard/SHIP.md` (the conflict reproduced on the run's first
  `/pharn-dev-verify` FAIL), with the `.prettierignore` remedy verified live by re-probing an expanded
  non-empty `failing_gates` against `format:check`
- promoted: 2026-08-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L24 — A performance bound inherited from a superseded implementation is an unbacked claim — swapping the implementation mid-build is exactly when it gets inherited

type: floor · concepts: [guarantee-audit, live-measurement, lesson-recurrence, regex-anchoring]

**Lesson.** When a build REPLACES the artifact a claim describes, the claim is VOID until re-measured on
an input chosen to break the NEW artifact — and a mid-build swap is precisely the moment this is missed,
because the prose reads as still-true and only its subject changed. `scanner-nested-paren-span` planned
the DISJOINT span, whose "disjoint branches ⇒ no exponential blowup" argument was SOUND. Mid-build that
span broke two canonical nesting tests and was replaced with an OVERLAPPING one — but the ReDoS paragraph
was carried across and merely SOFTENED (to "no EXPONENTIAL backtracking observed") rather than re-derived,
and its supporting measurements were re-run on shapes that could not exhibit the new failure (`(a)`×800,
`((a))`×800, unclosed `(`×800 — none has an ambiguous decomposition). The shipped result was false by ~9
orders of magnitude: `fetch(` + `((a)`×28 took 7.26 s and ×40 extrapolates to ~7 hours, so ~120 bytes of
crafted input hung the review floor across three floor files.

**Why it matters.** This is [[L4]]'s "authored fixture passes by construction" at the PERFORMANCE-claim
layer, and it is sharper here because the fixtures were not merely authored — they were INHERITED from a
different regex, which is why re-running them proved nothing. The adversarial input for a regex is the
AMBIGUOUS one, not the LARGE one: every inherited fixture was big, and none was ambiguous. Two
corollaries, both earned live in the repair increment. (1) The repair's OWN first draft claimed "linear"
while the per-line bound is quadratic (the engine retries at every sink-callee start) — the defect
reproduced inside its own fix, so the remedy cannot be "be careful" ([[L20]]). (2) The reasoning error is
nameable and reusable: the `)` wall bounds how FAR a span may range, never how many WAYS it may decompose
what it ranges over. Remedy: when a regex or any perf-critical artifact is swapped, re-derive the bound
from the NEW form's structure AND pin it with a regression test whose verdict is a MEMBERSHIP test
(completed vs. killed under a subprocess timeout), never a stopwatch compared to a threshold — the
timeout is also what keeps a red TERMINATING rather than a hang.

**Provenance.**

- feature: `span-redos-linear`
- commit: `bc4769bb5d79caa3592f934fbc4a6b3055363e40`
- source: `.dev/features/span-redos-linear/REVIEW.md` F1 (the repair's own overclaim) +
  `.dev/features/scanner-nested-paren-span/REVIEW.md:75` (which recorded that PLAN and code disagreed
  after the mid-build swap, without catching that the BOUND had gone stale with it)
- promoted: 2026-08-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L25 — A rationale comment reaches only the file it sits in, and it is trusted for the defects it does NOT name

type: tooling · concepts: [lesson-recurrence, floor-escalation, command-prescription, doc-drift]

**Lesson.** `.dev/floor/hash-doc.mjs` carried a twelve-line header explaining why comparing
`import.meta.url` against a `` `file://${process.argv[1]}` `` template is the wrong entry-point guard —
and **ten sibling floor CLIs shipped that exact guard anyway**, for the whole 2.x line, with nothing
detecting it. Two
failures, and the second is the sharp one, found only while repairing the first. (1) The explanation
had **no reach**: its only remedy was "read the other file before writing this line", which is
discipline. (2) The explanation was **incomplete in a load-bearing way**: it named the **symlink**
break and never the **percent-encoding** break — and percent-encoding is the defect that actually bit,
silently no-op'ing ten checkers on any path holding a space or a non-ASCII byte. A partial rationale is
worse than an absent one, because it reads as a completed analysis and quietly narrows what the next
reader thinks to check. The remedy is not a better comment: make the rationale **enforceable** (here,
`.dev/floor/entry-point-guard.test.mjs` bans both wrong spellings on any executable line under either
floor), and when the thing a comment describes is repaired, **re-derive what the comment claims** rather
than carrying it across — [[L24]]'s "the claim is void until re-measured", applied to prose.

**Why it matters.** The failure mode is the quietest one a floor can have: `check-lessons-index.mjs
--verdict` printed the **empty string at exit 0**, and `/pharn-plan` branches on that token's membership
in a closed set — a checker certifying by staying silent, which is the exact inverse of what the floor
exists to do. It reached ten files **beside** the file that explained why it was wrong, which is the
evidence standard [[L20]] sets: the reminder was not too quiet, it was the wrong KIND of remedy.
Sharper than [[L22]] in one respect — L22 covers a **command** prescribing a shell technique in prose,
where the wrong implementations at least differ each time; here a **source comment** prescribed an idiom
**by example**, and ten copies were byte-identical, so no reviewer diffing them would see anything
anomalous. Note also the near-miss the repair itself had to survive: `pathToFileURL(process.argv[1]).href`
is the obvious fix and closes only defect (2)'s sibling — it still no-ops through a symlink — so a repair
guided by the incomplete comment would have shipped a second spelling of the same guard and re-created
the condition. Complements [[L20]] (the escalation rule), [[L22]] (prose that describes instead of
prescribing), and [[L24]] (a claim inherited across a swap).

**Provenance.**

- feature: `entry-point-guard`
- commit: `435414098575cbf6deb602545fc93f40ba407161`
- source: `.dev/features/entry-point-guard/REVIEW.md` (proposed lesson Candidate A + the iteration-2
  disposition table, where the comment's omission was found while closing the drift finding) +
  `.dev/features/entry-point-guard/GRILL.md` F1/F6, with the ten-file spread and the four-shape
  measurement reproduced live before and after the repair
- promoted: 2026-08-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L26 — A patch verified against a copy OUTSIDE the repo is verified under different rules than the repo enforces — config-driven gates resolve by PATH

type: tooling · concepts: [verification-fidelity, style-gates, human-only-patch, false-green]

**Lesson.** A hook-protected file can only be patched by a human, so the agent verifies the change against a sandbox COPY. That copy reproduced both hook test suites faithfully — 75 pass / 3 fail, IDENTICAL to an unpatched control in the same sandbox, a genuine zero-regression proof — while running NONE of `eslint`, `prettier`, or `markdownlint`, because each resolves its configuration relative to the FILE'S PATH and the sandbox had no `eslint.config.mjs` and no `.prettierrc.json`. Two real defects reached the applied hook. The remedy is not "remember to lint the sandbox": verify at the REAL path — generate the patch, apply it in a throwaway `git worktree` of the repo, and run `npm run check` there — so the file is judged by the same config resolution the repo's own gates use.

**Why it matters.** The failure presents as a COMPLETED verification. The sandbox run produced a correct, specific, reassuring number that matched its control exactly, and that number is what gets reported and believed; nothing in it hints that three whole gate families never executed. It is the false-GREEN twin of L16's false-RED — L16's bad expansion fabricates a red that MASKS a real one, this fabricates a green that HIDES an absent check. Confirmed twice in one increment, in opposite directions: (1) the delivered patch failed `lint` (`no-control-regex`) and `format:check` at /pharn-dev-verify; (2) the REPAIR for (1) then ran `prettier --write` on the scratchpad copy, where `.prettierrc.json`'s `printWidth: 140` again did not resolve — silently reformatting unrelated pre-existing lines and inflating the patch from 59/11 to 92/17. The fix for the first instance introduced a larger second one by the same mechanism, which is the sharpest evidence that the defect is the ENVIRONMENT, not the care taken. Distinct from L4 (an authored assertion passes by construction until measured — here the assertions WERE measured, and the gap was in WHICH CHECKS RAN AT ALL) and from L23 (a stage's artifact colliding with a gate that stage owns).

**Provenance.**

- feature: `writes-scope-lifecycle`
- commit: `cd24dee7f560fdbe87f8a4347d67a24ceddd2767` (working-tree dogfood built on this commit; uncommitted at
  promotion time)
- source: `.dev/features/writes-scope-lifecycle/REVIEW.md` (proposed lesson candidate — the
  verification-fidelity finding) + `.dev/features/writes-scope-lifecycle/VERIFY.md` (the first-pass
  gate REDs), with both instances reproduced live
- promoted: 2026-08-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L27 — A remedy added to a SHARED message is printed by every branch — check reachability per branch, or it trains the workaround

type: process · concepts: [lesson-recurrence, floor-escalation, shared-message, fail-open]

**Lesson.** `enforce-writes-scope.cjs`'s `denyMessage()` composes ONE message for every denial, so a FIX
bullet added for one situation is printed for **all** of them — including situations where its remedy
cannot possibly work. For a path outside the repo root, **three** of the four remedies were unreachable:
"add it to the active Capability's `writes:`", "restart the command from the top", and the `--clear`
staleness bullet added one increment earlier, all of which resolve to scope entries that are
repo-root-RELATIVE and therefore inexpressible for such a path. The one route that does work — Bash,
which `PreToolUse` never sees — was the only one the message did not name. Remedy: when a message serves
multiple branches, **the reachability of each remedy is a property to assert per branch**, and the
assertion form that works is "present in its own case AND absent from the other", not merely "present".

**Why it matters.** The failure is invisible to every gate — unreachable advice is still a string, so
tests, lint and the floor all stay green — and its only reader is an agent that follows the advice, fails,
and reaches for whatever does work. **A guard that prints an impossible remedy trains the exact bypass it
exists to prevent**, and trains it undirected, which is worse than naming the boundary. Note the shape of
the recurrence, because it is what makes this a lesson rather than a bug report: `writes-scope-lifecycle`
ADDED the staleness bullet without asking which denials could reach it, and this increment then set out to
fix exactly one unreachable bullet — its approved PLAN pinned only that one — so the same blind spot
produced both the defect and the too-narrow fix, one increment apart, in the same function. That is
[[L20]]'s trigger already met, and the remedy is the kind [[L22]] and [[L25]] prescribe: an enforceable
assertion, not a louder comment. Distinct from [[L2]] (a contract citing a floor op that is not live —
there the CLAIM is false; here every sentence is true, and only its APPLICABILITY is empty).

**Provenance.**

- feature: `out-of-root-deny-message`
- commit: `c7361da79a6946263b1571a5d9d9cf806cce7f5d` (working-tree dogfood built on this commit;
  uncommitted at promotion time)
- source: `.dev/features/out-of-root-deny-message/REVIEW.md` (proposed lesson Candidate A) +
  `.dev/features/out-of-root-deny-message/GRILL.md` G2, with all three unreachable remedies reproduced
  live before the fix
- promoted: 2026-08-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L28 — The plan-scope setter's exclusion CUE fires on an authorized item's own WRAPPED line

type: scoping · concepts: [writes-scope, plan-shape, cue-matching, false-red]

**Lesson.** `set-writes-scope.cjs --from-plan` ends the authorized `## Files` list at a heading
(Boundary 1) or at a head-less prose exclusion cue (Boundary 2). Boundary 2 is anchored to a
non-path, non-blockquote line so that, in the comment's own words, "an authorized item's own description
never trips it". **That holds for a single-line bullet and fails for a WRAPPED one.** A continuation line
is not a path-item and not a blockquote, so an ordinary description that happens to contain
`out of scope` / `not touched` / `not written` matches the cue and **truncates the list there**. Measured
live: a bullet whose second line read "in-repo out-of-scope unchanged" cut a 5-path plan to **1 path**.
Remedy: the cue must skip an item's own continuation lines (a line indented under an open list item is
part of that item, not a section intro), or the exclusion boundary must be heading-only.

**Why it matters.** It fails **CLOSED** — too few paths, a loud deny at the next write — so it is friction
in the [[L3]] direction, not a power leak in the [[L7]] one. What makes it worth canon is how it hides:
the setter prints `1 path(s)` and exits **0**, so the parse looks successful, and the only signal is the
count disagreeing with the plan a human just approved. It was caught solely because [[L20]]'s discipline
of running the setter and **reading the printed count** was followed. The comment beside the regex is what
makes it invisible to a reader — it states the exemption as settled and complete, which is [[L25]]'s
"trusted for the defects it does NOT name", here applied to a regex rationale rather than an entry-point
guard. Note the second-order cost: a plan author who hits this learns to avoid ordinary vocabulary in
their own `## Files` descriptions, which is exactly the "remedy is discipline" shape [[L20]] rejects.

**Provenance.**

- feature: `out-of-root-deny-message`
- commit: `c7361da79a6946263b1571a5d9d9cf806cce7f5d` (working-tree dogfood built on this commit;
  uncommitted at promotion time)
- source: `.dev/features/out-of-root-deny-message/REVIEW.md` (proposed lesson Candidate B) +
  `.dev/features/out-of-root-deny-message/PLAN.md` `## Known residuals`, with the 5→1 truncation
  reproduced live at plan Step 4
- promoted: 2026-08-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L29 — When a lesson's remedy is quantified over a set, the ENUMERATION is the deliverable — an assertion written for one member reads as discharged

type: process · concepts: [lesson-recurrence, branch-coverage, shared-message, floor-escalation]

**Lesson.** [[L27]] prescribed a remedy quantified over a set: when a message serves multiple branches,
assert each remedy's reachability **per branch**. The very next increment cited L27, quoted its rule
verbatim in its own test header, and then wrote five tests that render **one** of `denyMessage()`'s two
branches through a single helper — while its `CHANGELOG` claimed branch-independent coverage. The rule
was read, understood, and applied to half its domain. Remedy: when a lesson's remedy is quantified
("per branch", "per gate", "per stage"), the deliverable is **the enumeration of that set, materialized
in one place, with the rules iterating it** — not an assertion authored for whichever member happened to
be in front of you. Here that is a single `everyDenyMessage()` array the membership tests loop over, so a
branch added later is covered by every rule for free.

**Why it matters.** A per-member assertion and a discharged per-set rule are **indistinguishable at
review time**: both are green tests whose names read correctly, and the set they were meant to range over
is exactly the thing nobody writes down. Note the shape of the recurrence, because it is what makes this
a lesson rather than a bug report: `writes-scope-lifecycle` ADDED an unreachable bullet,
`out-of-root-deny-message` fixed one unreachable BULLET, and `deny-message-phantom-commands` then fixed
one BRANCH — **three consecutive increments in the same function, each correction one scope-step narrower
than the defect class it had just named.** [[L20]] says a discipline-only remedy earns a floor check;
this says what that check must **range over**, which is the part L20 leaves open. Distinct from [[L27]]
(there the remedy was UNREACHABLE — the claim was empty; here every assertion is true and merely PARTIAL)
and from [[L25]] (there the rationale did not reach; here it reached, was quoted verbatim, and was still
under-applied — so "make the rationale enforceable" is necessary and not sufficient). L27's own second
half is the concrete test to reach for: "present in its own case AND **absent from the other**" is
unsatisfiable without naming both cases, which is why the emptiness assertion on the branch that cites no
command is the load-bearing half, not the decorative one.

**Provenance.**

- feature: `deny-message-phantom-commands`
- commit: `41bf01c49fd624fddb849d99ff43bf1860a4e47f`
- source: `.dev/features/deny-message-phantom-commands/REVIEW.md` (proposed lesson Candidate A — the
  blocking floor-gate finding), with the out-of-root branch rendered live and the emptiness assertion
  mutation-tested (an injected `/frobnicate` is caught) before promotion
- promoted: 2026-08-20 via gated `/pharn-dev-memory-promote` (human-approved).

## L30 — A step that RUNS some of the gates it names and ASKS for the rest will fail on the ones it asks for

type: process · concepts: [style-gates, command-prescription, lesson-recurrence, floor-escalation, prevention-vs-detection]

**Lesson.** `/pharn-dev-build` Step 2b named three style gates and **ran two**: prettier and
markdownlint were a scoped, pinned command block, while eslint was a prose bullet asking the agent to
"confirm `npm run lint` is clean". The asked-for gate is the one that got skipped — a
`no-useless-assignment` in freshly-written code passed the build, passed the floor, and surfaced one
stage later as a red `lint` gate at `/pharn-dev-verify`. The two halves are not two instances of one
discipline; they are **two different modes**, and mixing them inside a single step is what hides the
weak one. A block that opens with real commands **reads as mechanized**, so the prose bullet a few
lines down inherits that appearance without inheriting the property. Remedy: within one step, every
gate the step names is a gate the step **invokes**, and the set is materialized once so a member added
later inherits every rule — here a `STEP_2B_GATES` array in `.dev/floor/command-hygiene.test.mjs` that
the membership rules iterate.

**Why it matters.** The mixed mode is invisible to review in a way pure prose is not: nobody reads a
command block that already contains two correct scoped invocations and asks which of its named gates
are missing from it, because the block **looks** like the remedy. That is [[L25]]'s "trusted for the
defects it does NOT name" applied to a command's own procedure rather than to a rationale comment.
Note the recurrence chain, because it is what makes this a lesson rather than a bug report: [[L12]]
created Step 2b to move style conformance from detection-at-verify to prevention-at-build, and it
mechanized the members that were in front of it — so the step shipped **already half-prose**, and the
failure it was created to prevent recurred through its own unmechanized half, at the stage it protects.
[[L20]]'s trigger is therefore met on L12, and [[L22]] names the replacement (remove the choice, pin the
line) while [[L29]] names what the check must range over (the set, enumerated once). Distinct from all
three: [[L22]] is about prose that _describes_ a technique the agent then implements wrongly, and
[[L29]] about a rule applied to half its domain by an author — here the prose is correct, complete, and
implemented by nobody, because the step never asked anyone to run it. The measured detail worth keeping:
a path-less `npx eslint` takes ~1.1s against ~1.1s for `npx eslint .` and ~0.3s for a single file, so a
naive mechanization onto an empty list would have linted the whole repo and reported unrelated
pre-existing errors as the increment's ([[L11]]) — the empty-list guard [[L16]] prescribes is not
optional when closing a gap like this.

**Provenance.**

- feature: `build-step2b-lint`
- commit: `fcf3f5b1a604b296f6de55fbdb6954f0916792f0` (working-tree dogfood built on this commit;
  uncommitted at promotion time)
- source: `.dev/features/validate-bad-target/REVIEW.md` (proposed lesson Candidate A, finding F3) +
  `.dev/features/validate-bad-target/VERIFY.md` (the red `lint` gate reproduced live one stage after the
  build declared itself formatted), with both the dropped-invocation and path-less mutations caught by
  the new enumerated pin before promotion
- promoted: 2026-08-20 via gated `/pharn-dev-memory-promote` (human-approved).

## L31 — A deliberate copy-pair creates an obligation set nothing ranges over — the second copy is where the obligation is dropped

type: process · concepts: [lesson-recurrence, dev-product-boundary, branch-coverage, floor-escalation]

**Lesson.** This repo maintains several deliberate dev/product copy-pairs (`check-provenance.mjs`,
`lessons-index-core.mjs`, and the four lessons-index wiring sites). Where a pair's **code** is pinned to
agree by ✧ tests, a pair's **obligations** — "each plan stage checks the index", "each promote stage
regenerates it" — had **no** enumeration anywhere, and the product half shipped both invocations while
the dev half shipped **neither**, for an entire release line, with every gate green. The failure is not
that someone forgot; it is that **the set of sites was never written down**, so "done" was assessed
per-file. Remedy: when a capability is deliberately duplicated across the dev/product boundary,
materialize the **obligation set** in one place with the rules iterating it, the way `STEP_2B_GATES`
does for a step's gate set.

**Why it matters.** [[L29]] establishes that a remedy quantified over a set needs the set materialized;
this names the **highest-value place to look for such a set** — a deliberate copy-pair, where the second
copy is invisible precisely because the first one is correct and reviewable in isolation. The pairs are
created deliberately and documented carefully, which is what makes the gap durable: a reader auditing
`check-provenance.mjs`'s twin finds a careful note explaining why two copies exist, and nothing anywhere
says what each copy's _callers_ owe. Note the shape of the omission, because it is what makes this a
lesson rather than a bug report: the dev half's prose did name the condition — "if the index is stale or
absent, fall back to reading canon in full" — so a reader comparing the two surfaces would find the
obligation ACKNOWLEDGED on both, and only an execution trace would show one of them had nothing that
could ever detect it. Distinct from [[L29]] (there the set was one function's branches, authored in one
sitting; here it spans two surfaces and two increments months apart), from [[L20]] (which says a
discipline-only remedy recurs — this says _where_ it recurs first), and from [[L25]] (there the
rationale did not reach; here it reached, was correct, and simply never enumerated its own domain).

**Provenance.**

- feature: `dev-lessons-index-gate`
- commit: `9f69e69c79b2c62f9004e1d6a89e4de263fc0133`
- source: `.dev/features/dev-lessons-index-gate/REVIEW.md` Candidate A + `GRILL.md` G1
- promoted: 2026-08-20 via gated `/pharn-dev-memory-promote` (human-approved).

## L32 — A verification method that consults a mutable ALIAS proves reachability, not identity

type: process · concepts: [verification-fidelity, doc-drift, command-prescription, false-green]

**Lesson.** A fix request prescribed confirming the canonical repo slug "against the actual git
remote". The remote still said `pharn-dev/pharn` long after the repository was renamed, because
GitHub's rename redirect keeps the old name resolving indefinitely — so the prescribed authority was
**downstream of the very fact it was meant to establish**, and every check a careful agent would run
against it (does the URL work? does `git fetch` succeed? does the clone command run?) returns green on
the stale name. Following the instruction as written would have rewritten four **already-correct**
README badges to the stale slug and recorded it as an alignment. The remedy: when verifying
**identity** — what is this thing canonically called, where does it really live — an alias that still
resolves is evidence of **reachability only**. Identity must be read from a source that reports the
canonical name itself (`gh api repos/<slug> --jq .full_name`, or a 301-vs-200 status distinction), and
a redirect is precisely the case where reachability and identity diverge silently.

**Why it matters.** The failure is invisible to the ordinary verification instinct, because the stale
alias is not broken — it works, which is what makes it convincing. The request's own stated symptom
("whichever slug is stale 404s for that link class") was **false** for the same reason, so an agent
that reproduced the symptom before fixing would have found nothing wrong and might have closed the
finding. This complements [[L6]] (a membership fact is read from its structured location) by naming the
case L6 does not reach: here the **prescribed** location _is_ structured, _is_ live, and is still wrong
— so "read it from the structured place" is necessary and not sufficient when the structured place
holds a mutable pointer. It sharpens [[L25]]'s "re-derive rather than carry across" by identifying
which inherited thing is most dangerous: not a stale comment, but a stale **method**, which reproduces
the error in every future run that obeys it. And it is distinct from [[L22]] (a command prescribing a
shell _technique_ in prose, where the wrong implementations at least differ each time) — here the
prescription is precise, single-valued, easy to follow, and wrong. Note the direction of the near-miss,
because it is the sharp part: the increment was one command away from making the docs **worse** while
reporting a repaired drift, and only an independent check of the canonical name caught it.

**Provenance.**

- feature: `contributing-gate-chain`
- commit: `aaec922487b73ca3eece40f4672b5b8934249fc5`
- source: `.dev/features/contributing-gate-chain/REVIEW.md` F2 (advisory finding) +
  `.dev/features/contributing-gate-chain/PLAN.md` "Trust audit (P2)", with the 301-vs-200 divergence
  and the identical `created_at` reproduced live before the fix was scoped
- promoted: 2026-08-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L33 — A "not yet built" claim expires the moment the work lands — nothing reads shipped prose, and the repair pass misses the variant spellings

type: process · concepts: [doc-drift, shipped-surface, false-green, enumeration]

**Lesson.** Forward-looking prose — "not yet built", "the NEXT increment", "deferred", "no runner yet
invokes it" — is TRUE when written and becomes FALSE at the exact moment the work lands, in a file
nobody is editing. Nothing detects the transition: `pharn/floor/validate.mjs` walks capability
frontmatter, not claims; the four trusted docs are `.prettierignore`d and markdownlint-excluded; and no
checker anywhere reads a shipped sentence for its tense. Verified live at HEAD `f7c3caa` with
`npm run check` GREEN — 8 gates, 1620/1620 tests — over every site below. Two instances, the second
sharper. (1) `pharn/pharn-contracts/eval-format.md:52` still reads "(the checker that runs these is the
NEXT increment)" while `pharn/floor/check-structural.mjs` ships, is tested, and is invoked by five
commands. `#165` (`71e71ee`, `SKILLS_VERSION` 2.7.14) was the increment whose **entire purpose** was
re-deriving this claim class, and its CHANGELOG entry **names `eval-format.md` as a site it corrected —
for this exact sentence**. It fixed one instance and left a second in the file it named. (2) Seven
product-surface files claim "no runner yet invokes it over … output" — the `a11y`, `comprehension`,
`coupling`, `documentation`, `error-handling`, `migrations`, `performance` grillers — while
`pharn/pharn-contracts/finding-shape.md` now says the opposite: `/pharn-verify` and `/pharn-dev-verify`
run the checker per committed eval pair, and `/pharn-dev-eval` (increment 3c) runs it over each
live-emitted `runs/<i>/findings.json`. **Five of the seven cite `finding-shape.md`'s 3c runner by
name**, so they cite a deferral their own source no longer records. All seven ship committed eval
pairs.

**The enumeration failed twice before it succeeded, and that is the transferable part.** The proposing
prompt named six grillers. A whitespace-normalized scan for `no runner yet invokes it` also found six.
The seventh — `coupling` — spells it `no **live** runner yet invokes it`, and only a scan anchored on
the shortest invariant substring (`runner yet invokes`) found all seven. A claim class does not ship in
one spelling. Remedy: (a) derive the enumeration from the shortest substring that is invariant across
paraphrase, never from the sentence you happened to read; (b) treat every prior enumeration — a
CHANGELOG's list, a prompt's list, your own first grep — as a **lower bound to beat**, never a set to
confirm.

**Why it matters.** This is the P0 disease with its polarity reversed. Everywhere else the danger is
prose that OVERCLAIMS a guarantee; here the prose UNDERCLAIMS — it describes the repo as weaker than it
is — and _that is why nobody looks_: an honest-sounding "not yet built" reads as conservative, so it
survives review by seeming careful. The cost is real: five grillers point a reader at
`finding-shape.md` for a bound that document no longer states, so a contributor re-deriving the
guarantee from the cite gets a stale answer down a trusted-looking chain. [[L20]] says a
discipline-only remedy WILL recur and the second occurrence earns a floor check — this class recurred
**inside** the increment that named it, in the file it named, which is that trigger fired at the
shortest possible range. [[L29]] says a remedy quantified over a set owes the ENUMERATION as its
deliverable; this says which claims silently **join** that set, and demonstrated the failure in its own
evidence-gathering, twice. Distinct from [[L25]], which is about a rationale that did not TRAVEL to
sibling files: these sentences travelled fine, they simply **expired** — a comment can be complete,
local, and false.

**Provenance.**

- feature: `docs-drift-resync`
- commit: `71e71ee03c7e2a0ad1bbfee9daa4c8336addf615`
- source: `.dev/features/docs-drift-resync/PLAN.md` + the CHANGELOG `[Unreleased]` 2.7.13 → 2.7.14
  entry naming `eval-format.md` as a corrected site, re-derived live at HEAD `f7c3caa` against
  `pharn/pharn-contracts/eval-format.md:52`, `pharn/pharn-contracts/finding-shape.md`, and the seven
  grillers
- promoted: 2026-08-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L34 — "For each X, assert P" says nothing when there are no X — a per-item assertion set certifies the suppressed emission

type: floor · concepts: [vacuous-truth, empty-set, fail-closed, eval-design]

**Lesson.** A checker assembled from per-item assertions passes **vacuously** over an empty domain, and
a vacuous pass is indistinguishable from a real one at the verdict. `pharn/floor/check-structural.mjs`
is the instance: its `field_equals`, `file_resolves` and `needle_absent_from_enum_gated` kinds all
iterate `findings`, so an eval that wrote per-finding assertions but omitted `finding_count` certified a
skill that emitted **nothing** — every assertion true, zero findings examined, GREEN. The eval a
Capability ships as its specification (P1) was satisfied by the total absence of the behaviour it
specifies. Remedy, now at `pharn/floor/check-structural.mjs:208-224`: guard the zero-item case
explicitly — membership over the assertion kinds present, plus an integer length test, no judgment (P5).
The legitimate "I expect nothing" intent MUST stay expressible, and that is exactly what distinguishes
the two cases: an eval that genuinely expects an empty result says so with `finding_count == 0` and
stays GREEN. Silence and asserted-silence are different claims; only the second is a specification.

**The shape is widely RECOGNISED and still nothing ranges over it — recognition is not coverage.** Four
other production sites defend the identical shape, each written by hand, sharing no helper (all five
import Node stdlib only; zero cross-imports between them): `pharn/floor/check-verify.mjs:99` and
`pharn/floor/check-regress.mjs:376` carry the byte-identical string `is empty — no gates captured`,
written separately; `.dev/floor/check-variance.mjs:171` dies INCONCLUSIVE on `valid.length === 0`;
`.dev/floor/check-contributing-gates.mjs:108` REDs `EMPTY_CHAIN` because "a set with no members is not a
chain". Six further test files carry hand-written comments defending their **own** tests against passing
vacuously — `check-ship-briefing`, `check-provenance`, `check-contributing-gates`, `command-hygiene`,
`entry-point-guard`, `lessons-index-core`. So the failure mode is understood repo-wide, re-derived
locally at each site, and enforced nowhere as a class — and the one place the hand-rolled guard was
missing is `check-structural`, the checker that executes the eval contract itself.

**Why it matters.** A vacuous pass is the **fail-OPEN** direction of a checker whose entire purpose is to
fail closed, and it is invisible in the direction people look: a suppressed emission and a clean
codebase produce the same GREEN. That makes it the highest-value silent regression an enforcement
pipeline can carry — a lens that stops emitting is certified by its own eval, and P1's "evals are the
spec" degrades to "evals are the spec, unless the output is empty." [[L20]] says a discipline-only
remedy will recur and the second occurrence earns a floor check; here the count reached **five**
hand-written guards before the sixth site slipped, which is that trigger long overdue rather than newly
fired. [[L29]] says a remedy quantified over a set owes the **enumeration** as its deliverable — the
five sites above are that enumeration, materialized in one place for the first time, and the honest
residual is that nothing yet iterates it. Distinct from [[L23]], which also turned on an empty array
hiding a defect: there the emptiness was the **happy path** concealing a self-referential gate conflict
between a stage and its own artifact; here the emptiness is the **domain of quantification** itself, and
the defect is that a universally-quantified claim over it is true for free. Same symptom, different
mechanism — L23's remedy is to exempt an artifact from a gate, this one's is to assert the domain is
non-empty.

**Provenance.**

- feature: `floor-hardening`
- commit: `02c2d17e54f49b4b16395b98799726e5e77c5a01`
- source: `.dev/features/floor-hardening/PLAN.md` (its L7 rows in `## Files` + the `## Guarantee audit`
  line "L7 'per-finding assertions cannot pass vacuously' → **floor: enum-regex**") + the CHANGELOG
  2.7.13 entry, with the five-site recurrence and the six recognition sites re-derived live at HEAD
  `a0cfd0d`
- promoted: 2026-08-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L35 — When one fact is stored twice, retire the second copy — a sync check is a third thing to keep in sync

type: process · concepts: [redundant-identity, remedy-design, version-discipline, sync-cost]

**Lesson.** When the same fact is stored in two places, the first question is whether the second copy
should exist at all — **not** how to keep them agreeing. A sync check is itself a third artifact with its
own wiring, its own invoker and its own failure mode, and it makes the redundancy **permanent by making
it maintained**. Three identities carried the product version: `package.json`'s `version`,
`SKILLS_VERSION`, and the README shields badge. The first read `1.0.0` as a "foundation tag" and sat
stale through the entire 2.x line while every gate stayed green, because nothing bound it and nothing
could have bound it without becoming the fourth thing to maintain. The remedy chosen in `#164` was to
**neutralise the identity, not bind it**: `package.json:4` is now `"version": "0.0.0"` and
`package.json:3` is a `_version_comment` stating the inertness **in the file itself**, so the fact is
self-documenting rather than documented somewhere a reader must find.
`.dev/floor/check-version-badge.mjs` then deliberately does **not** read `package.json` — it names the
field only in its own honest-bounds header (`:26-40`) — and pins the two identities that genuinely
remain: `SKILLS_VERSION` 2.7.15 == the README badge 2.7.15.

**The precise remedy is "retire", not "delete" — and that distinction is the transferable part.** npm
requires a `version` key, so the redundant copy could not be removed; it was drained of authority
instead, which is the general move when a mandatory slot holds a fact that belongs elsewhere. Give the
slot a value that cannot be mistaken for the truth (`0.0.0`, never a plausible-looking number), and put
the reason **at the slot** rather than in a doc. The rejected alternative — pinning `package.json` to
`SKILLS_VERSION` — is recorded, not silently dropped, in `.dev/features/apparatus-batch/PLAN.md` under
"Open questions (HALT)": option (b) "creates a third identity to keep in sync, which is the defect being
fixed."

**Why it matters.** [[L20]] says a discipline-only invariant has earned a floor check on its second
occurrence, and read alone it will send you to build a checker every time. This is the qualifier: **a
sync check is the right remedy only once you have established the second copy must exist.** Reach for it
first and you have converted a deletable redundancy into a maintained one, plus a checker whose own
wiring must now be pinned by a test — the cost L20 never charges. Distinct from [[L31]], and exactly
opposite in prescription: L31 governs copies that must **both** exist (the deliberate `check-provenance`
and `lessons-index-core` product/dev pairs, which cannot be merged because a user's install ships
`pharn/floor/` without `.dev/`) and asks what **ranges over** them; this governs a copy that should
**not** exist and says draining beats binding. Both readings are live in this repo, and the question
that separates them is the same one in both directions: _must the second copy exist?_ — asked before
choosing a remedy, never after.

**Provenance.**

- feature: `apparatus-batch`
- commit: `a0916b8b7ce84f51b97b3dbe053eda7d96d9e804`
- source: `.dev/features/apparatus-batch/PLAN.md` "Open questions (HALT)" (the L11 option-(a)-over-(b)
  record) + the CHANGELOG entry for `#164`, with `package.json:3-4`,
  `.dev/floor/check-version-badge.mjs:26-40` and the live `SKILLS_VERSION`/badge agreement re-derived at
  HEAD `a0cfd0d`
- promoted: 2026-08-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L36 — A per-member presence set is not a closed set — a parameterized value acquires variant spellings, and the enumeration certifies the one its author was looking at

type: floor · concepts: [enumeration, variant-spelling, closure-assertion, presence-vs-closure, parameterized-value]

**Lesson.** An enumeration pinned by one presence assertion per member is satisfied by a set that is not
closed. `ship-lesson-extract` shipped a five-member outcome vocabulary AND the test that enumerates it in
the same diff, and one member arrived under two names — `lesson: not-reached (<stage>)` in three places,
`lesson: not-reached (<stop>)` in the `--loop` section — with every presence rule GREEN, because a matcher
can only pin the spelling its author was looking at. The **parameter** is the fragment at risk: `<stop>`
read naturally in a section about loop stops, so it was re-derived from local context rather than copied.
Remedy: for a value carrying a parameter, add a **closure** assertion — collect every occurrence of the
stem the command writes and require each to match a member — so a variant of **any** member fails, not
just the one that happened to drift.

**Why it matters.** Presence and closure are indistinguishable at review time: both are green tests whose
names read correctly, and the difference only surfaces when a member drifts. This composes two existing
lessons in a way neither predicts. [[L29]] establishes that a remedy quantified over a set owes the
enumeration as its deliverable — it does not say the enumeration must also be _exhaustive over the text_.
[[L34]] establishes that a per-item assertion set says nothing over an empty domain — here the domain was
non-empty and the assertions all true, yet the set still certified a vocabulary the command did not use.
The composition is the new part, and the increment demonstrated it **at range zero**: one file, one
sitting, by the author who had just written both lessons into the plan's `applied_lessons`. Note also what
did _not_ catch it — `npm test`, `validate`, `lint`, `format:check`, `lint:md` and the structural gate were
all green over the defective text; it was found by a **review lens**, and the gate that now catches it
exists only because the lens found it first. Per [[L20]] a discipline-only remedy recurs, which is why the
remedy here is an assertion rather than a note to be careful.

**Provenance.**

- feature: `ship-lesson-extract`
- commit: `313b20b7557b7d407a16c5d04cc9f32268e05b32` (working-tree dogfood built on this commit;
  uncommitted at promotion time)
- source: `.dev/features/ship-lesson-extract/REVIEW.md` § "Floor-gate findings" — the single blocking
  finding (rule_id P5, `.claude/commands/pharn-dev-ship.md:374`) and the candidate proposed under
  § "Proposed lesson candidate"; the closure assertion was mutation-tested against the pre-fix text before
  promotion (it names `` `lesson: not-reached (<stop>)` `` explicitly)
- promoted: 2026-09-08 via gated `/pharn-dev-memory-promote` (human-approved).

## L37 — A doc stating a guard's bounds must be PROBED against the guard, not read off it — the universal quantifier is where the drift lands

type: contract · concepts: [guarantee-audit, verification-fidelity, universal-quantifier, doc-drift, false-green]

**Lesson.** Two sentences written to disclose `enforce-writes-scope.cjs`'s `DEFAULT_SAFE_SET` were
derived by **correctly reading** the hook, and both were wrong at the edges. (1) "the **only** paths …
may write are `features/**`, `.dev/features/**`, `pharn/pharn-*/**` and `.pharn/**`" is false for
`.pharn/writes-scope.json`, denied at `:314` **before** the allow-list is consulted. (2) "`/pharn-build`
writes **exactly the paths** your `PLAN.md` declared" is false for a glob entry, silently dropped by
`set-writes-scope.cjs`'s `isConcrete()` — measured: a two-bullet `## Files` list containing one glob
printed `1 path(s)`. Both survived authoring, a correct reading of the source, and a human plan-gate
approval; both fell to a 30-second probe. The transferable part is **where**: universal quantifiers —
"only", "exactly", "every" — are the fragment a careful reading does not check, because the reader
confirms the **listed** members and never hunts the **unlisted** exception. Remedy: for any sentence
quantifying over what a floor op permits or denies, **execute the op over at least one member you expect
to be excluded**, and record the exit code beside the sentence.

**Why it matters.** This is the P0 disease at its most deniable. Nothing here was sloppy — the author
read the implementation, the reviewer approved the text, and every gate was green over both false
sentences, because **no checker reads README prose**: `validate.mjs` ignores root docs,
`check-capability-catalog` guards only the `CURRENT-STATE` markers, `check-version-badge` reads only the
shields badge. So the failure mode is not "someone did not check"; it is "checking by reading cannot
reach this class". [[L2]] establishes that a contract may cite only a **live** floor op, verified by
reading the implementation **this run** — this is the sharpening: reading is what produced both defects,
so for a **quantified** claim, reading is not the verification, executing is. [[L26]] and [[L32]] are the
same family from the other side (a patch verified against a copy outside the repo; a method that consults
a mutable alias) — all three say the artifact you verify against must be the one that will actually run.
Distinct from [[L36]], which is about an author's **enumeration** acquiring a variant spelling: there the
set was mis-transcribed, here the set was transcribed correctly and the **quantifier around it** was
wrong. A corroborating instance surfaced in the same increment, in a different surface: restoring an
absent `node_modules` changed `npm test` from `1682 pass / 1 skipped` to `1683 pass / 0 skipped`, and the
test that had been self-skipping (`.dev/floor/capability-catalog-core.test.mjs:477`) was
`style: a spliced README passes the repo's prettier and markdownlint unchanged` — the single most
relevant test for the README-only change under review. A suite that skips still exits **0**, so
`check-verify.mjs`'s `PASS iff every gate exit 0` cannot see it: the verdict, too, confirms the members
it was shown and never hunts the one that quietly withdrew.

**Provenance.**

- feature: `writes-scope-default-disclosure`
- commit: `ab9aabdf5ea5177713bda2fee82c7220ec559a7c` (working-tree dogfood built on this commit;
  uncommitted at promotion time)
- source: `.dev/features/writes-scope-default-disclosure/GRILL.md` G1 and G2 (both with their probes
  quoted in `evidence`) + `.dev/features/writes-scope-default-disclosure/REVIEW.md`
  § "Proposed lesson candidate"; the two repairs are visible in `git diff README.md` against the
  approved text quoted in that increment's `PLAN.md`
- promoted: 2026-09-09 via gated `/pharn-dev-memory-promote` (human-approved).

## L38 — Concurrent agent sessions contend for the single writes-scope record, and the scope check then reports a false cause

type: scoping · concepts: [writes-scope, concurrency, shared-state, false-red]

**Lesson.** `.pharn/writes-scope.json` is ONE mutable file, global to the working tree, while every
stage's Step 0 assumes it owns it — so two agent sessions in one tree contend for it, and the contention
surfaces twice over. Observed live: mid-`/pharn-dev-grill`, another session's `/pharn-dev-plan` overwrote
the record (`set_by: .claude/commands/pharn-dev-plan.md`, target
`.dev/features/claude-dir-scan-exclusion/PLAN.md`), and this stage's own `GRILL.md` write was refused
against a scope it never set; re-running Step 0 fixed it and clobbered theirs in turn. Then
`/pharn-dev-regress` exited 1 with a fix #7 escape naming that same untracked file, because `scope`
derives `escaped` from `git diff <base>` plus untracked files — _what changed_, not _what this build
wrote_, and `--feature` exempts only the feature's own artifacts. Remedy: resolve it **structurally** —
run the stage from an isolated detached worktree, where the other session's work is absent by
construction — never by hand-filtering `--changed`, which is the move [[L17]]/[[L20]] exist to forbid.

**Why it matters.** The dangerous half is the second failure, because it is a **blocking finding whose
stated cause is false**: the message reads _"the build escaped its plan's `## Files`"_ when the build's
scope was `['README.md']` for every write, under a guard that had already demonstrably fired on that same
session minutes earlier. A future reader trusting that sentence hunts a scope breach that never happened
— and the tempting fix (edit the `--changed` list until the check passes) is precisely the hand-exclusion
[[L17]] documents and [[L20]] demands be given a floor check instead. The first failure fails **closed**
(a denied legitimate write — loud, recoverable, the safe direction); the second fails toward a **false
accusation**, which is worse because it looks like the system working. Distinct from [[L17]], which
concerns the method's granularity WITHIN one run, and from [[L19]], where a Bash write escapes the gate —
here the gate's own INPUT is the contended resource, which is why neither existing entry reaches it. The
remedy that suggests itself, "don't run two sessions at once", is discipline, which [[L20]] says is the
wrong kind.

**Provenance.**

- feature: `readme-audit-repairs`
- commit: `f0664927c4f00edf20748831c183cc92238133e5`
- source: `.dev/features/readme-audit-repairs/REVIEW.md` § "Proposed lesson candidate" +
  `.dev/features/readme-audit-repairs/REGRESSION.md` § "Run history" (both attempts, with the clobbered
  scope record quoted) + `.dev/features/readme-audit-repairs/GRILL.md` (the denied write)
- promoted: 2026-09-10 via gated `/pharn-dev-memory-promote` (human-approved).

## L39 — One declaration section read by two consumers asking different questions is right for one and silently wrong for the other

type: scoping · concepts: [writes-scope, plan-shape, generated-artifact, shared-parser, false-red]

**Lesson.** A PLAN's `## Files` is parsed by `set-writes-scope.cjs --from-plan` to answer "what may the
pre-write hook allow?" and by `check-regress.mjs scope --declared` to answer "what did the plan authorize?".
Those are different questions and they diverge exactly at GENERATED artifacts: a file a generator writes
through Bash must be EXCLUDED from the first ([[L19]] — do not imply the gate covered it) and INCLUDED in the
second (the plan did authorize it). Sharing one parser makes every increment that regenerates a derived
artifact trip a false fix#7 scope breach, and the natural workaround — widening `--declared` by hand from the
plan's own prose — hands an untrusted document control over a floor helper's authorization set.

**Why it matters.** The false RED is the visible half and the cheap half; the expensive half is the fix.
Clearing it requires letting an untrusted `PLAN.md` define the boundary a floor helper polices, which
composes with [[L19]]'s Bash escape into an undetected write: a plan listing a real source file under a
`### Regenerated` heading would have that path read as authorized, while the hook that would deny a Write to
it is bypassed anyway because the write goes through Bash. Measured live in `claude-dir-scan-exclusion`:
`scope` exited 1 naming **37** escaped paths, all of them genuine generator output, and clearing it required
exactly that widening. The generated-artifact category is standing rather than incidental in this repo —
`docs/capabilities/**`, `docs/lessons-index.md`, the README `CURRENT-STATE` region — so this recurs on every
increment that regenerates anything, which is what makes it a mechanism failure rather than a slip.
Complements [[L19]] (which says declare the Bash write rather than pretend the gate covered it) by naming
what happens when a SECOND consumer reads that declaration for a different purpose, and sits beside [[L17]]
on the other argument of the same helper. The deterministic remedy belongs to `check-regress.mjs` — an
exemption for paths a plan declares as generated, reported in `escape_exempt` the way `--feature`'s already
are — not to the increment that trips it. **Honest bound, recorded rather than smoothed over:** observed
**once**. [[L20]]'s bar for escalating a discipline remedy to a floor check is a second occurrence, so this
entry records the shape and does not yet claim the trigger fired.

**Provenance.**

- feature: `claude-dir-scan-exclusion`
- commit: `4bd1b0c3269504ee55060b2a74ca8f1eca68de23` (working-tree dogfood built on this commit;
  uncommitted at promotion time)
- source: `.dev/features/claude-dir-scan-exclusion/REVIEW.md` R2 (the advisory P2 finding), with the false
  breach and its clearance both reproduced live in that run and recorded in the same feature's
  `REGRESSION.md`
- promoted: 2026-09-10 via gated `/pharn-dev-memory-promote` (human-approved). Promoted as `L38` and
  **renumbered to `L39` when merging `main`**: PR #206 landed its own `L38` first, so the id collided.
  The collision is itself an instance of that entry's subject — see [[L38]], promoted from the other side
  of the same contention.

## L40 — Probing a claim's members confirms membership, never the claim's stated CAUSE — to test an attribution, vary the attributed condition, not the member

type: process · concepts: [verification-fidelity, attribution, lesson-recurrence, doc-drift, false-green]

**Lesson.** [[L37]]'s remedy — a doc stating a guard's bounds must be **probed**, not read off it — was in
force, was followed, and the defect shipped anyway. The sentence "with no scope active, the write tools are
restricted to `features/**` and `.pharn/**`" was probed exactly as prescribed (no scope file, `Write`
`.pharn/scratch.json`, **exit 0**) and the probe **confirmed a false sentence**. `.pharn/**` is `ALWAYS`
(`enforce-writes-scope.cjs:120`), composed into the allow-list unconditionally —
`allow = [...ALWAYS, ...(scope || defaultSafeSet())]` — so it is permitted whether or not a scope is set.
The permission was real; what was false was the **cause the sentence assigned to it**. A member-probe
structurally cannot see this: the member passes under the stated condition, and a claim of the form "under
C, X is permitted" never says "and not otherwise", so every member you test agrees with you. Remedy: when a
sentence attributes a permission or a denial to a condition C, run the probe a **second time with C false**.
If X still behaves the same way, C is not why — and the sentence is wrong in a way no amount of testing
under C will reveal.

**Why it matters.** This is the failure mode that survives a correctly-applied verification standard, which
makes it the quietest kind. [[L37]] sharpened [[L2]] from "read the implementation" to "execute the op",
and this sharpens L37 again: executing the op is not enough when the claim is **causal** rather than
**extensional**. The two defect classes are easy to confuse and need different probes — L37's is a
**quantifier** defect (the listed set is right, the word around it is wrong; probe an **excluded** member),
this one is an **attribution** defect (the set is right, the _reason_ is wrong; probe under a **negated
condition**). The same increment carried one of each, and only the quantifier one was caught by L37's
recipe. Note where it landed: in the very sentence L37 was **promoted from**, whose repair had swapped the
quantifier `only` for `restricted to` while re-deriving the rest of the claim from the same reading that
produced it — so [[L33]]'s "the repair pass misses the variant spellings" applies **within a single
sentence**, not only across sibling files. Distinct from both lessons this run rebased onto: [[L38]] is the same file's _runtime_ hazard (two
sessions contending for the single scope record) and [[L39]] is its _declaration_ read by two consumers
— neither is a claim ABOUT what the guard permits, which is what drifted here. The practical
consequence for a reader was not academic: the
sentence implied that setting a scope would remove `.pharn/**` writability, and it does not. Per [[L20]] a
discipline-only remedy recurs, and this one is deliberately left as discipline — a checker comparing prose
to a runtime-computed path set was declined on **value**, since it would pin one exception's spelling while
leaving the attribution itself unguarded, i.e. it would report GREEN over exactly this defect.

**Provenance.**

- feature: `readme-writes-scope-default`
- commit: `80dba05928221e6659de0617dfa3be868925b848`
- source: `.dev/features/readme-writes-scope-default/PLAN.md` (defect A.1) +
  `.dev/features/readme-writes-scope-default/REVIEW.md` (lens 3)
- promoted: 2026-09-10 via gated `/pharn-dev-memory-promote` (human-approved).

## L41 — A default every test overrides is exercised by nothing — hermetic fixtures are the blind spot

type: process · concepts: [test-blindspot, default-values, redundant-identity, relocation]

**Lesson.** When a parameter has a default AND every test supplies that parameter explicitly for
hermeticity, the default is dead code to the suite. It can be wrong for an entire release line while every
gate stays green, because the only caller that ever reaches it is production.

**Measured, not argued.** The 5.0.0 `features/` -> `pharn/features/` relocation updated one of the TWO
copies of the `base` default in `pharn/floor/render-ship-briefing.mjs`: the renderer (`:318`) became
`"pharn/features"`, the CLI entry point (`:438`) stayed `"features"`. `/pharn-ship` Step 2c invokes that
CLI WITHOUT `--base`, so the stale copy WAS the production path and every product ship RED-failed at GATE 2
with `ENOENT ... features/<name>/PLAN.md`. The suite was **1979/1979 green** across the whole defect: every
CLI case in `render-ship-briefing.test.mjs` passes `--base` explicitly (each builds its own scratch dir) and
every unit case calls `renderBriefing()` directly. The convention that makes those tests hermetic and
order-independent is the same convention that made the default unobservable.

**This is not [[L35]], though it rhymes.** L35 says a fact stored twice should have its second copy retired
rather than synced, and that is the correct remedy here (the fix deletes the CLI default so `flag()`
returning `undefined` falls through to the renderer's single `?? "pharn/features"`). What L35 does not
explain is why a green suite failed to notice the divergence for a whole release. The answer is the test
convention, and that is the part worth carrying.

**Remedy.** When a parameter carries a default, either (a) one test must exercise the no-argument path, or
(b) the default must not exist in two places. Prefer (b); add (a) when the default legitimately lives in one
place and a caller depends on it. A bulk find-and-replace across a relocation is exactly the operation that
splits paired constants, so a relocation is the moment to enumerate defaults, not only paths.

**Bound (P0).** This is a convention, not a floor check. Nothing detects a default that no test reaches:
coverage tooling would report the LINE as covered (the tests execute `main()`), because what is uncovered is
the _branch where the flag is absent_, not the statement. No checker is added here — P7's bar is a real
second failure, and this is the first.

**Provenance.**

- feature: `product-features-relocation`
- commit: `aa5aafe2d3f29dbdef5cf85e1ce4b75866a7e20e`
- source: `.dev/features/product-features-relocation/REVIEW.md` (F2)
- promoted: 2026-09-10 via gated `/pharn-dev-memory-promote` (human-approved).

## L42 — Re-executing a policy engine after the fact answers "would it allow this NOW", not "did it allow this THEN"

type: floor · concepts: [delegation, temporal-state, detector-precision, false-positive, policy-replay]

**Lesson.** Delegating to the real guard instead of re-deriving its rules ([[L37]]) is right, and it
carries a trap L37 does not name: the guard answers about the state it can see **now**. When its decision
depends on mutable state the workflow legitimately changes — a scope file, a config, a flag — an
after-the-fact checker that re-runs it gets a verdict about the PRESENT and reports the correct workflow
as a violation.

**Measured.** `check-bash-reconcile.mjs` already knew half of this ([[L38]]: snapshot the scope, never
read it live) and had the defect anyway, because it snapshotted ONCE PER EPOCH while an epoch spans
build → ship and holds several legitimately-different scopes. `/pharn-dev-ship` Step 2b invokes
`/pharn-dev-memory-promote` AFTER the build anchor, so a canon write made through the `Edit` tool, past
both live `PreToolUse` guards, behind an explicit human accept, was reported as "a write reached it
outside the guarded tool surface". Per [[L7]] the build scope may never NAME canon, so no `## Files`
declaration could fix it: EVERY promoting ship run ended `npm run check` RED. That is [[L17]]'s failure
mode — a blocking finding on the designed workflow, which is what trains an operator to wave through the
finding that must never be waved through.

**The probe found the WRONG cause first, which is the part worth carrying.** Varying the attributed
condition ([[L40]]) showed `protect-trusted-paths.cjs` flipping exit 2 → 0 when the promote scope was
restored — which looked like the whole answer. The escape survived, because a SECOND consultation read
the stale snapshot. A single confirming probe would have produced a fix for the wrong half.

**Remedy.** When a detector replays a policy engine, ask what that engine's INPUTS were at the moment of
the act; enumerate every input the workflow may legitimately change; and record each change as it
happens. One snapshot is correct only when the policy has exactly one state per window. Here that became
`scope_amendments[]` plus `--amend-scope`, called immediately after each stage's own setter.

**Bound (P0).** Recording more state does not make the detector adversarial-proof, and must not be
described as tightening it: the record is unauthenticated state in the writable tree, so anything holding
Bash can append an authorization — the same actor could already forge a baseline hash. This buys
PRECISION (fewer false escapes on correct workflows), never strength. And an amendment makes a write
ACCOUNTED FOR, never EXEMPT: the path stays in the candidate set, and it clears only if the guard itself,
re-executed with that scope materialized, permits it.

**Provenance.**

- feature: `reconcile-scope-amendments`
- commit: `d0aaf6cdc581ab17854c86c82cc6997b0b308507`
- source: `.dev/features/product-features-relocation/REVIEW.md` (F3) +
  `.dev/features/reconcile-scope-amendments/PLAN.md`
- promoted: 2026-09-10 via gated `/pharn-dev-memory-promote` (human-approved).

## L43 — A consistency check over several stores of one fact certifies their agreement, never the fact — they can all be stale together

type: floor · concepts: [consistency-check, version-discipline, mirrored-state, check-blindness, referent-binding]

**Lesson.** When one fact is mirrored across several stores, the reflex is to check that the stores
AGREE. That check is structurally blind to the whole set going stale AT ONCE, because agreement is
PRESERVED by updating none of them. Before adding one, ask: what would still be wrong if every copy
agreed? If the answer is "the value itself", the check you need binds the value to its REFERENT — the
thing it describes — not the copies to each other.

**Measured.** `SKILLS_VERSION`, the README shields badge and the `CHANGELOG.md` version key all read
`5.1.0` while `pharn/floor/reconcile-baseline.mjs` — a product-surface byte the version exists to
version — had moved past it in `c338b9d`. `check:badge` and `check:changelog` both exited 0, and
`npm run check` was exit 0 across all ten gates with the bump missing. Neither gate is weak; each
answered exactly the question it was built to answer. `check-version-badge.mjs` even disclaims the class
in its own header ("a badge matching a wrong bump stays GREEN") — the blindness was documented at the one
site nothing cross-reads while bumping.

**Distinct from its two neighbours, and the distinction is the usable part.** [[L35]] asks whether the
second copy should exist at all and prescribes DRAINING it. Here the copies must exist — the CHANGELOG's
version string is a JOIN KEY binding a number to the description of what changed in it, argued in
`check-skills-version-recorded.mjs`'s own header — so draining is unavailable and the remedy lies on a
different axis. [[L20]] says a discipline-only remedy has earned a floor check on its second occurrence;
this says WHICH check, because a third mutual-consistency gate would have been green too.

**Remedy.** Bind the fact to what it describes. Here that is: compare the commit that last moved
`SKILLS_VERSION` against the product-surface paths changed since it — the same git-as-floor-input
precedent `check-bash-reconcile.mjs` already sets.

**Bound (P0).** Naming the missing check does not build it, and this entry must not be read as having
closed anything. The detector is DEFERRED with two real design problems: the bump-triggering set becomes
a maintained enumeration ([[L29]]/[[L36]]), and a bump landing in a sibling commit of the same PR is
correct practice yet would RED. Until it exists this stays discipline — which is precisely what [[L20]]
predicts will recur. This is at least the third occurrence: `check-skills-version-recorded.mjs`'s header
already records `6c5ae8e` and `e4e8529`.

**Provenance.**

- feature: `record-amendscope-hardening`
- commit: `c338b9d07f2d620ebd35becd5831afbcd6727061`
- source: `.dev/features/record-amendscope-hardening/REVIEW.md` +
  `.dev/features/record-amendscope-hardening/PLAN.md`
- promoted: 2026-09-10 via gated `/pharn-dev-memory-promote` (human-approved).

## L44 — A pinned multi-block shell procedure must not carry state between blocks

type: tooling · concepts: [shell-state, command-prose, pinned-commands, bash-tool]

**Lesson.** When command prose pins a procedure as several fenced shell blocks, each block runs as its own
shell under the agent's Bash tool, so a variable one block sets is empty in the next. Keep every line that
needs a value in the block that computes it, or have that block print the value and have the prose
substitute it literally into the later lines.

**Measured.** `/pharn-loop`'s first autonomous draft computed the branch name as `b=…` in its Step 6c branch
block and deleted a failed branch with `git branch -d "$b"` in a separate Step 6d block. In a real run `$b`
is empty there: the delete fails and the failed-commit branch is left behind. The independent review caught
it (`REVIEW.md`, finding `pharn-loop.md:364`); the build's scratch-repo probes had not, because they ran the
blocks together in one subshell.

**Why it matters.** The blocks read as one script to the author, to a reviewer skimming the diff, and to a
probe that concatenates them. No gate executes command prose, so nothing fails until an unattended run
reaches the failure path — typically a recovery path, the one least likely to be exercised.

**Neighbours.** [[L22]] says to pin the invocation line rather than describe it; this is a property a pinned
multi-block procedure must also have. Probing each pinned block as its own shell, not concatenated, is what
reproduces a real run.

**Remedy (applied).** The branch block now creates the branch and prints its name in one block, and the later
block substitutes `<branch>` literally. `.dev/floor/command-hygiene.test.mjs` pins that no fenced block in
`pharn-loop.md` reads a shell variable it did not assign.

**Bound (P0).** That pin covers one command's fenced blocks and a simple `$var` grammar. It does not see a
value carried through a file or an exported environment variable, and it does not range over other commands.

**Provenance.**

- feature: `loop-autonomous`
- commit: `9bafa0e7fd2593b7efc2f8c8acca64adf34dd6fb`
- source: `.dev/features/loop-autonomous/REVIEW.md finding .claude/commands/pharn-loop.md:364`
- promoted: 2026-09-14 via gated `/pharn-dev-memory-promote` (human-approved).

## L45 — A fix inside a guard never reaches production while the file that INVOKES it keeps the defect — and a suite that spawns the script by path cannot see the gap

type: process · concepts: [hook-wiring, invocation-layer, negative-control, fail-open, test-blindspot]

**Lesson.** When a guard's invocation lives in a separate configuration file, correcting the guard's own
code does not make the correction reach production: the wiring can keep the original defect for an entire
release line, and the guard is simply never started. A test suite that spawns the script by absolute path
exercises the script, never the invocation, so the production path is covered by nothing. Pin the committed
invocation string and EXECUTE it from the condition that used to break it, with a negative control that
fails on the old form.

**Measured.** With a session's Bash cwd persisted at `pharn/pharn-core`, a `Write` the guards deny from the
repo root **succeeded**, and both wired commands run from there returned `exit=1  Cannot find module` — for
`Edit LIMITS.md` too. Claude Code treats any exit other than 0 or 2 as a non-blocking error, so both guards
were off with nothing to see. The guard's own header had already recorded the same failure shape one layer
down ("anchoring to cwd silently disabled the whole guard whenever the agent ran from a subdirectory"), and
its in-script fix never reached the wiring.

**Why it matters.** The guards' suites were green throughout — 222 assertions — because every one spawned
the hook by absolute path. Coverage of the script is not coverage of the invocation, and the gap is
invisible in exactly the direction that fails open.

**Neighbours.** [[L41]] is the same blind-spot shape one level down (a default every test overrides);
[[L22]] prescribes pinning the invocation line rather than describing it. Neither names the case where the
invocation lives in a configuration file the suite never reads.

**Remedy (applied).** `.claude/hooks/hook-wiring.test.cjs` reads the committed command strings from
`.claude/settings.json` and runs them under `sh -c` from a subdirectory, with a negative control asserting
the old relative form exits neither 0 nor 2.

**Bound (P0).** The test pins the **committed** strings; it cannot prove the running harness loaded that
`settings.json`. No floor primitive reaches the live harness — the residual is named `hook-wiring-check`.

**Provenance.**

- feature: `hook-cwd-anchoring`
- commit: `a7f32a1808a2c3a794833d8fa57fc2a41f851c7c`
- source: `.dev/features/hook-cwd-anchoring/REVIEW.md finding .claude/settings.json:10`
- promoted: 2026-09-18 via gated `/pharn-dev-memory-promote` (human-approved).

## L46 — A lesson that PRESCRIBES a floor check and never gets one keeps recurring — canon cannot tell a shipped remedy from a sentence

type: process · concepts: [lesson-recurrence, floor-escalation, remedy-design, unbuilt-remedy, plan-shape]

**Lesson.** When a promoted lesson's remedy is **itself a floor check**, promoting the lesson does not
schedule the check. Canon then carries two kinds of entry that read identically — one whose remedy
SHIPPED, one whose remedy is still a sentence — and nothing in the entry, the index, or any checker
distinguishes them. The second kind keeps recurring while **reading as handled**, which is worse than an
unrecorded defect: the record itself is what suppresses the alarm.

**Measured, in the increment that cited the lesson it violated.** `set-writes-scope.cjs --from-plan`
reported **`10 path(s)` against the 9 the human had approved**, leaking `/pharn-dev-review` into the
build's write scope out of the plan's exclusion block — which opened with a bold prose intro
(`**Explicitly NOT in this increment**`) whose wording falls outside the setter's narrow cue vocabulary,
so the exclusion failed **OPEN**. That is [[L18]] exactly. [[L20]] was promoted on the same defect in
`product-capability-catalog` (6 paths against 2) and its own text names the fix precisely — _"at
`/pharn-dev-plan` Step 4 … re-run `set-writes-scope.cjs --from-plan` and deterministically compare the
parsed scope set against the plan's own `## Files` bullets, RED on disagreement"_ — and **that check was
never built**. So the defect recurred in a plan whose `applied_lessons` **cited L20**, and was caught
only because the setter prints its count and the count was read: the exact mechanism L20 had already
identified as insufficient.

**Why it matters, and how it differs from its neighbour.** [[L20]] says a discipline-only remedy earns a
floor check on the second occurrence. This is the failure mode **one level up**: L20's own remedy was
specified and not scheduled, so the escalation L20 prescribes did not happen — and canon gave no signal,
because a lesson whose remedy is pending is indistinguishable from one whose remedy is live. [[L43]] is
the same shape in a different medium (several stores of one fact can all be stale together, so check the
fact against its referent); here the "stores" are canon entries and the referent is **whether the named
check exists on disk**. [[L34]]'s lens applies too: the set of lessons-with-unbuilt-remedies is a domain
nothing quantifies over, so no assertion about it can fail.

**Remedy.** When promoting a lesson whose remedy names a check, record the remedy's **status** in the
entry — shipped (with the checker's path) or pending (with the trigger) — so a reader can tell the two
apart without auditing the floor. The stronger form is to bind the claim to its referent ([[L43]]): a
checker that reads canon for remedy-naming entries and verifies the named checker exists. That is
**deliberately not built here** — P7's bar is a real failure, this is the first recorded one, and
building it now would repeat the very mistake of shipping a mechanism ahead of its trigger. This entry is
therefore itself a **pending-remedy** lesson, and says so rather than implying otherwise.

**Provenance.**

- feature: `coverage-record`
- commit: `a2d73ebe104bd4fd0a46531fb46784a671145434`
- source: `.dev/features/coverage-record/REVIEW.md § Proposed lesson candidate`
- promoted: 2026-09-21 via gated `/pharn-dev-memory-promote` (human-approved).

## L47 — Retracting a false quantifier by substituting a new count rebuilds the defect at the new value

type: contract · concepts: [doc-drift, universal-quantifier, remedy-design, mirrored-state, lesson-recurrence]

**Lesson.** A stale universal quantifier was found and repaired correctly, and the repair introduced a
fresh one. `/pharn-dev-grill` measured that `THREAT-MODEL.md` §5's "the one residual" had become false
and was MIRRORED in `LIMITS.md` twice (`:95` "the one place", `:141` "The one residual") — four
spellings across two files, [[L33]]'s variant-spelling shape composed with [[L43]]'s mirrored state.
Every site was found and every site was corrected. The correction then asserted **"There are two such
places"** in one file and **"one of two"** in the other, rebuilding the identical two-file mirror at
the new value, in the same edit, by the author who had just written the L33 and L37 body lines into
that increment's `applied_lessons`. Remedy: when retracting a count, replace it with an **OPEN** form
— "not the only", "the known ones are named here" — never with a new closed count. An open form stays
true as the set grows; a count is simply a fresh expiry date.

**Why it matters.** This is the repair pass failing in a way none of its ancestors predicts. [[L33]]
says a repair misses the VARIANT SPELLINGS — here every spelling was found. [[L40]] says probing
members confirms membership but never the stated CAUSE — the cause was not at issue. [[L37]]
establishes that quantifiers are where drift lands, and this is its sharpening: the REMEDY for a stale
quantifier is itself a quantifier, so the class is **self-reproducing** unless the repair deliberately
changes FORM rather than VALUE. Nothing detects the recurrence — no checker reads shipped prose, and
the four trusted docs are `.prettierignore`d and markdownlint-excluded — so the new sentence would go
false exactly as quietly as the old one did. **HONEST TRIGGER (P7), stated rather than dressed up:**
the replacement sentence was TRUE when written, so this is an observed **reproduction of a defect
shape**, not yet an observed failure. By [[L20]]'s bar that is arguably a first occurrence, not a
second. It was promoted anyway, at the maintainer's explicit direction at the ship-stage lesson gate,
on the [[L36]] precedent — where the defect was likewise caught at range zero, in one sitting, by the
author who had just cited the governing lessons. The weakness of the trigger is recorded here rather
than a stronger one being invented.

**Provenance.**

- feature: `skills-threat-surface`
- commit: `a2d73ebe104bd4fd0a46531fb46784a671145434`
- source: `.dev/features/skills-threat-surface/REVIEW.md` F1 (proposed lesson Candidate A) +
  `.dev/features/skills-threat-surface/GRILL.md` F1

## L48 — A mid-stage writes-scope amendment is invisible to an open reconciliation epoch — and the detector's error is LOUD when it over-reports, SILENT when it under-reports

type: scoping · concepts: [writes-scope, reconciliation, snapshot-staleness, asymmetric-detection, false-red]

**Lesson.** The reconciliation epoch is anchored ONCE, at `/pharn-*build` Step 0, snapshotting the
writes-scope live at that instant. A scope legitimately re-set later in the same stage — because the
build discovered a path its plan had not declared — is not in that snapshot, so
`check-bash-reconcile.mjs` judges the write against a stale policy and reports `ESCAPE` naming a path the
live guard actually **ALLOWED**, through the guarded tool surface. The sanctioned remedy
(`reconcile-baseline.mjs --amend-scope`) exists, but nothing invokes it: it reduces to remembering, which
[[L20]] says is the wrong kind of remedy.

**Measured.** The build bumped `SKILLS_VERSION`; `check-version-badge` REDded because the README shields
badge is held equal to it; `README.md` was declared in the plan's `## Files`, the setter re-run 5 → 6
paths, and the write made with the **Edit** tool. Verify's `reconcile` gate then exited **1** naming
`README.md` with `denied_by: "writes-scope (snapshot)"`, while the baseline's opening `scope_snapshot`
still listed only the original five.

**Why it matters — the ASYMMETRY is the lesson, not the false red.** Forgetting to amend is **loud and
self-correcting**: a false `ESCAPE` fails verify and someone investigates. The opposite direction is
**silent** — a genuine Bash escape to a path that a later legitimate amendment happens to cover is
absorbed into `CLEAN`, with nothing reporting it. The two failure directions are not symmetric noise: the
direction that reliably gets human attention is the harmless one, and the direction that matters never
surfaces. A detector whose loud failures are its safe ones trains its operator to read its REDs as
procedural noise, and that is the corrosive part.

**Distinct from its two neighbours.** [[L38]] is the nearest relative and arguably the first occurrence of
the family: there the contention is **between concurrent sessions** over the single mutable scope record,
and the remedy is ordering the anchor after the setter. Here there is one session, the ordering was
correct, and the staleness comes from a legitimate **within-stage** amendment the anchor could not have
foreseen. [[L42]] says re-executing a policy engine answers "would it allow this **NOW**"; this is the
inverse error — the replayed policy is too **OLD**, not too new — so the fix is not to stop replaying but
to keep the replayed policy current.

**Remedy.** Have the scope-setter itself amend an open epoch when one exists, so the amendment is a
**consequence of setting scope** rather than a separate act someone must remember. Until that ships this
stays discipline, which is exactly what [[L20]] predicts will recur — and [[L46]] warns that canon cannot
tell a shipped remedy from a sentence, so this paragraph is a prescription, not a fix.

**Provenance.**

- feature: `finding-backstop-class`
- commit: `231e422a43aa12d8c0793267ae6221a2171cfd7d`
- source: `.dev/features/finding-backstop-class/VERIFY.md § "Disclosure — the reconcile gate REDded on its first run"` + `.dev/features/finding-backstop-class/REVIEW.md § "Advisory findings"` finding 2 (rule_id P0, important)
- promoted: 2026-09-21 via gated `/pharn-dev-memory-promote` (human-approved).

## L49 — A plan's completed-sweep claim is verified only where a checker happens to exist

type: process · concepts: [plan-shape, declaration-audit, enumeration, floor-coverage, false-green]

**Lesson.** A plan that DECLARES a completed sweep — "I checked every site this increment
invalidates" — is verified only at the sites that happen to have a floor check. Everywhere else the
declaration is an unverified assertion, and every later stage inherits it as fact. Measured: this
increment's PLAN asserted a meta-doc sweep naming four `README.md` sites, `CHANGELOG.md`,
`SKILLS_VERSION` and a checker header, and OMITTED `README.md:24`, the shields version badge.
`/pharn-dev-grill` read the declaration and could not catch it — `check-plan-lessons.mjs` verifies
that an id is cited and referenced, never that the claim is true. It surfaced two stages later as a
`/pharn-dev-regress` `regressions` verdict, and ONLY because that one omitted site happens to be held
to byte-equality by `check-version-badge.mjs`. Had the sweep instead missed `README.md:158-160`,
`:325` or `:499-509` — none of which any checker reads — the run would have reached GATE 2 green,
carrying a stale meta-doc and a declaration saying the sweep was done.

**Why it matters.** The failure presents as thoroughness. A plan that ENUMERATES sites reads as more
careful than one that does not, while the enumeration is exactly what bounds the claim to the author's
attention — so the more specific the declaration, the more convincing the omission. Nothing downstream
re-derives the site set. The transferable rule: a sweep's reliability equals FLOOR COVERAGE of the
swept surface, not the care taken over it, so when declaring one, say which sites are checker-backed
and treat the rest as unverified. Distinct from its neighbours in a way worth keeping: [[L36]] says a
per-member presence set is not a closed set — that is about the ENUMERATION acquiring a variant
spelling; [[L1]] requires SCOPING the meta-docs an increment invalidates — that is about remembering
to look; [[L43]] says a consistency check certifies agreement, never the fact. This is the asymmetry
underneath all three: the checked subset of a sweep is silently mistaken for the whole. Note also what
the remedy is NOT — a new checker over declarations would be the third thing to keep in sync that
[[L35]] warns against; the remedy is to state the coverage boundary inside the declaration, where the
next reader meets it.

**Provenance.**

- feature: `model-routing-limit`
- commit: `231e422a43aa12d8c0793267ae6221a2171cfd7d`
- source: `.dev/features/model-routing-limit/REVIEW.md` (proposed lesson candidate) +
  `.dev/features/model-routing-limit/REGRESSION.md` (run 1, verdict `regressions`)
- promoted: 2026-09-21 via gated `/pharn-dev-memory-promote` (human-approved).

## L50 — A sweep for a retracted claim must enumerate the cites of the referent that broke, not only the claim's spellings

type: process · concepts: [doc-drift, enumeration, referent-binding, sweep-scope, lesson-recurrence]

**Lesson.** A sweep derived from a claim's own wording reaches only the sites that repeat that wording. When the defect's root cause is a removed or moved referent, the sites that broke are the CITES of it, and their wording is whatever each author wrote. Measured: cites into `README.md` text that no longer exists survived for three different reasons at three different times. `LIMITS.md:146` has cited a README "experiment agenda" since the bootstrap commit, and that text has been gone since the reframe (`a82b073`, 2026-06-24). #166 (2026-08-23) later removed README's attempt-0 mention, orphaning the cites in `pharn/ARCHITECTURE.md`, `THREAT-MODEL.md` and `CLAUDE.md`. And the shipped `/pharn-review` command's cite was written in #197 (2026-09-10), eighteen days after that, with README already lacking the text: dead on arrival. #221 retracted "the one residual" and swept that claim's spellings, correctly by [[L33]]'s recipe. The plan for `drift-audit-6-4-1` did the same and stated its coverage boundary, as [[L49]] asks. Two sites still survived, `LIMITS.md:146` and `pharn-review.md:210-212`, whose wording differs ("experiment agenda"; "the one capability … exists to measure"), and were found only when the grill searched a different anchor phrase. Remedy: when the root cause is a deleted or moved referent, sweep by REFERENT first, meaning every cite of the file or section that went away, on every surface, each classified, and then by claim; declare both axes in the sweep's declaration; add a wrap-tolerant pass, because a phrase split across a line wrap is invisible to a line grep; and DEREFERENCE every cite in a sentence you write or re-author (open the target and confirm it says what the cite claims), since a cite can be dead on arrival and no history of the referent will show it.

**Why it matters.** [[L33]], [[L36]], [[L47]] and [[L49]] each assume the sweep's axis is the claim: L33 says a repair pass misses variant spellings, L36 that a presence set is not a closed set, L47 that repairing by a new count rebuilds the defect, and L49 that a completed-sweep claim is verified only where a checker exists and should state its coverage boundary. Here the boundary was stated and was exceeded anyway, because the sweep's axis (the claim) was not the defect's axis (an orphaned referent); stating a boundary is honest and does not by itself reduce the misses. Nothing reads shipped prose, so a dead cite surfaces only when a reader follows it into nothing. **Bound (P0), and the remedy's status per [[L46]]:** the remedy is discipline. A check would need a maintained registry of removed referents (the [[L29]]/[[L36]] cost) and was deliberately not built, deferred at the maintainer's explicit choice in that increment, so this entry is a PENDING-remedy lesson and says so. **Honest trigger (P7):** one observed instance of this specific axis, inside a family already promoted several times ([[L33]], [[L36]], [[L47]], [[L49]]); by [[L20]]'s bar that is arguably a second occurrence of the enumeration-scope family and not yet of this axis.

**Provenance.**

- feature: `drift-audit-6-4-1`
- commit: `d9f21337a5343d95f686b92e3c84631cee149105`
- source: `.dev/features/drift-audit-6-4-1/REVIEW.md` § Proposed lesson candidate + `.dev/features/drift-audit-6-4-1/PLAN.md` Trigger rows 8 and 9
- promoted: 2026-09-21 via gated `/pharn-dev-memory-promote` (human-approved).

## L51 — A guard deleted as "now unreachable" is unreachable only under the reasoning that deleted it

type: floor · concepts: [dead-code-removal, input-domain, test-blindspot, false-green, lookup-rewrite]

**Lesson.** A guard the OLD implementation made necessary does not become unnecessary because the NEW one
looks like it cannot reach it. Rewriting `pharn/floor/render-cost-record.mjs` to locate a transcript by
session id made the pre-existing `files === 0` → `unavailable` check appear dead: a successful `statSync`
on `<dir>/<id>.jsonl` seemed to guarantee `aggregate` would then find at least one file in `<dir>`. It was
dropped, and the suite stayed **36/36 green at 98.59% line coverage** across the regression. The reasoning
holds only for well-formed input, and silently assumes two separately-written matchers agree on every id:
`findTranscriptDirs` **stats a path**, while `aggregate` **filters a recursive walk**. They disagree — an id
containing `..` satisfies the stat against a file ABOVE the project directory and then escapes the walk — so
`files === 0` with exactly one hit is reachable, and the render returned `coverage: "partial"` with **zero**
requests. An absence, dressed as a cheap run, embedded verbatim by `/pharn-ship` into `ship-record.json`
inside the attested content.

**Why it matters.** The failure direction is the expensive one: a `partial` block of zeros is
indistinguishable from a genuinely cheap run, so the defect reads as DATA rather than as an error — the P0
disease in miniature, a confident well-typed output with nothing behind it. Adjacent to [[L41]] and
[[L34]] and distinct from both in **mechanism**: L41 covers a default every test OVERRIDES, L34 a per-item
assertion set over an EMPTY domain — in both the path merely goes unvisited, so coverage tooling could in
principle point at it. Here the path was **deliberately deleted** after being judged unreachable; the line
was gone, so there was nothing left to report as uncovered. The transferable rule: when a rewrite replaces
a lookup, every downstream guard the old lookup justified must be re-justified against the NEW one's **full
input domain**, not its happy path — and the cheapest re-justification is a boundary test, which is exactly
what was missing and what now pins it. Note also **how** it was found: not by reading the diff but by
PROBING the built module with a malformed input — [[L37]]'s technique of testing a bound against the guard
rather than reading it off the guard — and the repair's own non-vacuity check ([[L34]]) is what proved the
deleted path was live. **Honest trigger (P7):** ONE observed instance, caught by this increment's own
`/pharn-dev-review` before it left the build loop. By [[L20]]'s bar that is a first occurrence, not a
second, so no floor check is prescribed here and none was built — stated rather than dressed up as a
recurrence.

**Provenance.**

- feature: `cost-record-session-lookup`
- commit: `fc03578713720b0a00159ac4b0af9e984a9d5571`
- source: `.dev/features/cost-record-session-lookup/REVIEW.md` F1
- promoted: 2026-09-21 via gated `/pharn-dev-memory-promote` (human-approved).

## L52 — A lesson whose remedy is "write a test" is satisfied by writing it for the wrong member of the set

type: process · concepts: [lesson-recurrence, test-blindspot, enumeration, remedy-design, false-green]

**Lesson.** [[L41]] prescribes: when a parameter carries a default, either one test must exercise the
no-argument path, or the default must not exist in two places. An increment can cite that lesson, declare
it applied, WRITE the prescribed test, and still ship the exact defect — because the remedy is quantified
over a SET (the defaults in this change) and a test is written for a MEMBER. Nothing distinguishes "the
test exists" from "the test covers the thing the lesson was about", so the declaration reads as
discharged at every gate.

**Measured, in the increment that cited the lesson.** `loop-cost-ledger` cited L41 in `applied_lessons`
and asserted in its PLAN body: _"the emitter's `--base` default exists in exactly **one** place, and one
test exercises the no-argument path."_ It wrote that test — **for `mark-phase.mjs`**. The module the
sentence was about, `pharn/floor/render-cost-ledger.mjs`, simultaneously carried the `pharn/features`
default in **two** places (`:365` in `renderLedger`, `:607` in the CLI write path), and the no-`--base`
WRITE path that reaches the second copy was exercised by **nothing**: every CLI test passes `--base`
explicitly or uses `--stdout`, which does not write. That is `render-ship-briefing.mjs:438` reproduced
byte-for-byte in shape — the stale copy on the production path, invisible to a green suite — and the
suite was **2240/2240** across it.

**Why it matters.** The failure presents as MORE rigour than usual, which is what makes it durable: a
PLAN that cites a lesson, states the property it guarantees, and ships the test reads as thorough at
every gate that exists. `check-plan-lessons.mjs` verified the citation and the body reference and was
GREEN — correctly, since it checks the declaration, never the application. `validate`, `npm run check`,
regress and verify were all green. It was found by a **review lens reading the diff against the plan's own
sentence**, which is the one thing in the pipeline positioned to notice that a true statement was made
about the wrong file.

**Distinct from its neighbours, and the distinction is the usable part.** [[L41]] names the blind spot (a
default every test overrides); this names how the REMEDY fails. [[L29]] says a set-quantified remedy owes
the ENUMERATION as its deliverable, and [[L36]] that a per-member presence set is not a closed set — both
are about the assertion's shape; here the enumeration was never written down at all, so the author's
attention WAS the set. [[L46]] says canon cannot tell a shipped remedy from a sentence; this is one step
worse — the remedy shipped, and still did not cover the case. [[L20]]'s bar is met on L41: its own text
ends _"No checker is added here — P7's bar is a real second failure, and this is the first"_, and this is
that second failure.

**Remedy (applied).** Prefer L41's option (b) and make it CHECKABLE rather than remembered: the default
became a single exported `FEATURE_BASE`, referenced twice, with (1) a test that goes through the
no-argument WRITE branch and lands on disk, and (2) a **closure** assertion counting occurrences of the
literal in the module source, so a re-introduced duplicate fails rather than merely going untested. The
transferable rule: when a lesson's remedy is a test, name the SET the test must range over in the same
sentence — "one test per default in this change", not "one test exercises the no-argument path" — because
the singular phrasing is what licenses covering one member and declaring it done.

**Bound (P0).** The closure assertion covers ONE literal in ONE module. It does not range over defaults
repo-wide, and no checker does; a second module acquiring a duplicated default is caught by nothing here.
Recorded as a pending remedy per [[L46]] rather than implied to be closed.

**Provenance.**

- feature: `loop-cost-ledger`
- commit: `8dacaa9b28e894adfdc61a08938a0bfb99f79348`
- source: `.dev/features/loop-cost-ledger/REVIEW.md` F2
- promoted: 2026-09-21 via gated `/pharn-dev-memory-promote` (human-approved).

## L53 — A lesson whose remedy is an unbuilt floor check is eventually caught by unrelated tooling — and a detection that depends on a coincidence is not a remedy

type: process · concepts: [lesson-recurrence, floor-escalation, unbuilt-remedy, plan-shape, detection-path]

**Lesson.** [[L46]] establishes that a lesson whose remedy IS a floor check keeps recurring while reading
as handled. This is the next observation along that chain: when such a defect finally IS caught, it may be
caught by tooling that knows nothing about the invariant — and that is not the remedy arriving, it is a
coincidence standing in for one. A coincidence carries no coverage guarantee: change the formatting, the
file type, or the lint config, and the same defect ships silently.

**Measured, in the increment that cited the lesson it violated.** `gate-run-stamp`'s own `PLAN.md` opened
its exclusion block with `**Explicitly NOT in this increment**` — bold prose, not a heading. That is
[[L18]] exactly, the defect [[L20]] demanded a floor check for and [[L46]] recorded as still unbuilt. It
surfaced as **markdownlint `MD036/no-emphasis-as-heading`** — a _style_ rule with no concept of
writes-scope — during the stage's advisory format pass. Only then was the scope consequence checked by
hand: `set-writes-scope.cjs --from-plan` parsed **24 paths against 24 declared bullets** after the heading
fix. With the bold form the block fails **OPEN**, and the two files the plan exists _not_ to touch —
`MIN_CLI` and `pharn/floor/worktree-fingerprint.mjs` — would have entered the build scope.

**Why it matters.** This is at least the third occurrence of the same defect (`product-capability-catalog`
6-vs-2, `coverage-record` 10-vs-9, this one), and L20's prescribed remedy — _"at `/pharn-dev-plan` Step 4 …
re-run `set-writes-scope.cjs --from-plan` and deterministically compare the parsed scope set against the
plan's own `## Files` bullets, RED on disagreement"_ — is **still not built**. What is new is the
**detection path**, and it is worse than a miss because it _looks_ like coverage: a green `lint:md` run
reads as a style pass, not as the only thing standing between a plan and an over-granted build scope. The
count was read by a human who happened to run the check; nothing required it.

**Distinct from its neighbours.** [[L20]] says a discipline-only remedy earns a floor check on the second
occurrence. [[L46]] says canon cannot tell a shipped remedy from a sentence. This says what happens _after_
both are true and the check still is not built: detection migrates to whatever unrelated gate happens to
trip, and the recurrence gets recorded as handled because something caught it. [[L30]]'s shape is adjacent
— a step that names a gate and asks for it — but there the gate existed and went unrun; here no gate exists
and an unrelated one substituted.

**Bound (P0), and the remedy's status per [[L46]].** No checker is added by this entry, so it is itself a
**pending-remedy** lesson and says so. The remedy remains L20's, specified and unbuilt across three
occurrences.

**Provenance.**

- feature: `gate-run-stamp`
- commit: `51b8f476f1599cb1a6eb3287e6dacc81dc3c1215`
- source: `.dev/features/gate-run-stamp/REVIEW.md` § Proposed lesson candidate
- promoted: 2026-09-22 via gated `/pharn-dev-memory-promote` (human-approved).

## L54 — `existsSync` is not an absence test inside a containment check — a dangling symlink reads as absent

type: floor · concepts: [path-containment, symlink, absence-test, dangling-link, lesson-recurrence]

**Lesson.** A containment walk that refuses symlinks must test each path component with `lstat`, and
treat an `lstat` ENOENT as the only proof that the component is absent. `existsSync` is not that proof.
It stats, stat FOLLOWS a link, and so a DANGLING symlink reads as absent. The walk stops early, the
component is never lstat'ed, and the later `mkdirSync` / `appendFileSync` goes through the link. There
are two occurrences, in two floor files:

1. `pharn/floor/run-gates.mjs`'s `assertContained` (shipped in #230). Its own comment states the right
   rule, "lstat, never stat: stat FOLLOWS the link", and then it guards the loop with
   `if (!existsSync(cur)) break;`, which is a stat. Probed during `loop-freshness`:
   `--out .pharn/linked/gates` with `.pharn/linked` dangling passed containment, and `mkdirSync` then
   threw an uncaught ENOENT. The result was exit 2 with a stack trace and no `path-containment`
   reason_code. It failed closed (nothing was written outside the state root, measured), but not the way
   the contract promises.
2. The first draft of `check-loop-fresh.mjs`'s budget-ledger path (#242) used the same `existsSync`
   guard. Its own dangling-link test caught it before it shipped, and the fix is `lstatOrNull`.

**Why it matters.** The first instance sat beside a comment that states the rule correctly, so the
defect is not ignorance of symlink semantics. It is that `existsSync` does not read as a stat, which is
[[L25]]'s shape (a rationale trusted for a case it does not name) inside a single function. The second
was written in the same repo while the first was live. By [[L20]]'s bar, a remedy that reduces to
"remember that `existsSync` follows links" has now failed twice.

**Bound (P0), and the remedy's status per [[L46]].** This entry adds no checker, so it is a
pending-remedy lesson. The fix for (1) is the named follow-up `run-gates-dangling-link-containment`:
`lstat` with a try/catch in `assertContained`, plus a dangling-component case in its CONTAINMENT test. A
general check (for example, a test that fails on `existsSync` in any function that also calls
`isSymbolicLink()`) is unbuilt. It would be a pattern over source text, so it would pin the known shape,
never prove the defect absent.

**Provenance.**

- feature: `loop-freshness`
- commit: `8760e28da1cb52c96292464ae358ec13dd7e6368`
- source: `.dev/features/loop-freshness/REVIEW.md` § Proposed lesson candidate + § Advisory findings,
  finding 1 (`pharn/floor/run-gates.mjs:162`)
- promoted: 2026-09-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L55 — A check that re-derives a renderer's structure must be probed against the renderer — fixtures written from the author's model certify that model

type: floor · concepts: [differential-testing, verification-fidelity, parser-parity, false-green, review-recurrence]

**Lesson.** When a floor check re-implements a renderer's or parser's notion of structure — here, "which lines does GitHub render as a heading, and which lines belong to a list item" — hand-written fixtures test the AUTHOR'S MODEL of the syntax, and they pass by construction wherever that model is wrong. Probe the check against a reference implementation, over a corpus that includes every committed version of the real file plus adversarial constructs. Probing only the constructs the author already thought of is not enough.

**Measured, in `changelog-per-pr`.** The CHANGELOG grammar claimed to see what GitHub renders as a heading. It passed its own suites through four constructs where it did not:

1. a fence opened inside a list item, which a column-0 line ends;
2. a fence "closer" indented 4 columns, which is content, not a closer;
3. an unclosed `<pre>` (HTML block type 1), which runs to EOF;
4. a one-line `<!-->`, which is a complete block.

Each let a PR hide a rendered heading, or the rest of the file, from both checks while every gate stayed GREEN. Three independent review rounds found them one at a time, each by rendering a probe with markdown-it (already present in `node_modules`) and comparing. One suite test asserted the wrong premise outright: it "proved" that a column-0 heading after an indented fence was hidden, which is exactly what GitHub does not do.

**Why it matters.** This is [[L4]]'s mechanism (an authored fixture passes by construction) moved from a capability's output to a parser's input model. Every round's fix was correct and GREEN, and the next round still found a new construct, so "the tests pass" carried no information about the constructs nobody had written down. [[L36]] says a presence set is not a closed set. Here the missing closure is over the SYNTAX the check must agree with, and only a reference parser enumerates that. [[L37]] says a doc stating a guard's bounds must be probed against the guard; this is its twin for a guard's own model of its input.

**Bound (P0), and the remedy's status per [[L46]].** No differential test was added in this increment. markdown-it is a transitive devDependency, and pinning a floor test to it would be a new dependency decision. The probes live only in that run's scratchpad, and REVIEW.md records their results. This is therefore a pending-remedy lesson, and the stated exceptions (setext, nested items, blockquotes, HTML types 6–7) remain places where the grammar and GitHub can differ.

**Provenance.**

- feature: `changelog-per-pr`
- commit: `392817f75deed50015ed4074662595514850e6d5`
- source: `.dev/features/changelog-per-pr/REVIEW.md` § Proposed lesson candidate + § Iteration 1 floor-gate finding `.dev/floor/changelog-core.mjs:150`, § Iteration 2 floor-gate findings `.dev/floor/changelog-core.mjs:205` and `:28`, § Iteration 3 advisory finding `.dev/floor/changelog-core.mjs:htmlOpener`
- promoted: 2026-09-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L56 — A parser model's stated LIMITS come from the same model — L55 recurred in the first increment to cite it, in its bound and then in its fix

type: floor · concepts: [differential-testing, parser-parity, stated-bound, lesson-recurrence, false-green, floor-escalation]

**Lesson.** When a check re-implements a parser's model of syntax, the sentences that state the model's LIMITS are written from the same model, and they fail the same way. So a bound needs the same reference-parser probe as a rule does. A fix to the model needs that probe again: a hand-written fixture for the fix certifies the fixer's model too.

**Measured, in `spec-template` — the first increment after L55 to cite L55.** The plan cited L55, deferred its remedy (a markdown-it differential) as a dependency decision, and labeled its own test honestly as "a fixture, not a differential". It then wrote one CommonMark exception down as the grammar's bound: an acceptance criterion inside a fenced block is still counted (fail-open). The first markdown-it probe, by an independent reviewer, showed two things:

- the named exception is not one: a column-0 item after an indented fence renders as an item;
- a real exception existed that nobody had named: a fence opened in an earlier section and closed by an indented line hides the whole `## Acceptance Criteria` section, while the checker said GREEN.

The fix then modeled column-0 blocks. The next probe round found two new divergences from the renderer in that model: a false RED on a fenced example that quotes `## Scope` beside the real section, and a `<!-->` comment treated as unclosed. Every round's own tests were GREEN.

**Why it matters.** A limitation statement reads as the careful, humble part of a claim, so it is the part nobody probes. [[L55]] says fixtures written from the author's model certify that model; this shows the model also writes the disclaimer. Here the disclaimer named a harmless case and missed the harmful one. This is L55's second occurrence, three rounds deep, and [[L20]] says a second occurrence earns a floor check. L55's own bound calls its remedy pending, and this makes it due.

**Remedy (not built here, per [[L46]]).** A differential test that runs markdown-it (already in `node_modules`, a transitive devDependency) over every line-grammar checker's fixtures, and compares the headings and list items it renders with the checker's view. Pinning it is a dependency decision for a human. Until then, the named residual is `spec-ac-grammar-differential`. The discipline in the meantime: run the renderer probe on the stated bounds and on every fix, not only on the rules.

**Provenance.**

- feature: `spec-template`
- commit: `2bea57cb8ce0b536cb137208280b74760573f22f`
- source: `.dev/features/spec-template/REVIEW.md` § Floor-gate findings, finding 1 (`pharn/floor/check-spec.mjs:43`) + § Iteration 2 findings N1 (`pharn/floor/spec-template-core.mjs:288`) and N2 (`pharn/floor/spec-template-core.mjs:149`)
- promoted: 2026-09-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L57 — An explicit path list is not a scope for a config-driven tool — its config can ADD inputs, and root-anchored ignores do not cover nested checkouts

type: tooling · concepts: [writes-scope, bash-escape, formatter, config-globs, live-measurement]

**Lesson.** A remedy of the form "run the tool on exactly these paths" scopes nothing unless the tool treats argv as its WHOLE input. A config-driven tool can ADD inputs of its own: markdownlint-cli2 appends its config's `globs` to the paths it is given. Its `ignores` entries match only at the root, so a checkout nested under the root is not covered. So the argv can look scoped while the run is not, and the only reliable reading is the tool's own count of what it touched. Remedy: pass the flag that makes argv authoritative (`--no-globs` here), read the tool's own count (`Linting: N files`), and pin both with a negative control that shows the unflagged form over-reaching.

**Measured, in `markdownlint-no-globs`.** Every per-stage format step ([[L13]]) and `/pharn-dev-build` Step 2b prescribed `markdownlint-cli2 --fix <own artifact>`, and called it "scoped to this stage's own artifact". Run read-only on one named file, it printed `Linting: 1340 files`. On 2026-09-23 (reported by the human) a Step 2b run rewrote 124 files inside another Claude session's worktree under `.claude/worktrees/`, two of them tracked test fixtures, because the root-anchored `node_modules` and `test-fixtures` ignores did not match there. With `--no-globs`: `Linting: 1 file`, every ignore still applied. The sweep found the same blind spot in a test: `capability-catalog-core.test.mjs` wrote a glob-free `--config` and still linted ~1341 files, because the cwd config's globs were added anyway.

**Why it matters.** This is [[L19]]'s class recurring INSIDE the remedy [[L19]] and [[L16]] prescribed, and it survived for the same reason [[L19]] names: the mechanism was wrong and the result usually looked right. A fix on an already-clean repo changes nothing visible, so every gate stayed green while the reach was 1340 files. The test suite even asserted the flagless form was "a scoped path". Distinct from [[L26]] (config resolves by the FILE's path, so a copy is judged under different rules) and from [[L37]] (probe a quantifier instead of reading it). Here the quantifier was implicit in the argv itself, "these files and no others", and no one had stated it as a claim to probe.

**Remedy (applied).** `--no-globs` on all ten command-prescribed invocations, pinned by a closure test over every command with a per-site mutation control, plus a premise test that executes the installed binary under this repo's config. `.claude/worktrees` was added to the config's `ignores` as a second layer.

**Bound (P0).** The flag narrows the tool's reach and gates nothing. A Bash-run tool still passes neither write guard, so [[L19]] stays true. The closure pins a vocabulary, not a behavior. Other config-driven tools (`prettier --check .` was measured to descend into nested worktrees too) are not covered. That follow-up is named, not built.

**Provenance.**

- feature: `markdownlint-no-globs`
- commit: `d96ef0350c2c43807c8fd8f2dd90a30350c01cfa` (working-tree dogfood built on this commit; uncommitted at promotion time)
- source: `.dev/features/markdownlint-no-globs/REVIEW.md` § Proposed lesson candidate + `.dev/features/markdownlint-no-globs/PLAN.md` § The failure
- promoted: 2026-09-23 via gated `/pharn-dev-memory-promote` (human-approved).

## L58 — A record bound to a live referent must ask which part of that referent may still change — L42 recurred as a snapshot count re-derived from a growing log

type: floor · concepts: [temporal-state, referent-binding, append-only, snapshot-staleness, lesson-recurrence]

**Lesson.** Binding a recorded value to its referent ([[L43]]) is only half a check when the referent is still being written. An equality re-derivation against a live, append-only source answers what the source says NOW, while the record captured what it said THEN ([[L42]]). Before comparing, split the referent into the part the record could see and the part written since: compare the first exactly, bound the second, and name the split in the contract.

**Measured, in `cost-ledger-verify-tail`.** `run-scoped-token-accounting` (6.9.0) added `membership.excluded_requests` to `cost.json` and made `check-cost-ledger.mjs --verify-transcript` compare it by EQUALITY with a re-derivation from the session transcript. Its plan cited L43, not L42. `excluded_requests` counts every session request outside the run window, the tail after `run-stop` included, and a session goes on after the ledger is written: `/pharn-loop`'s own Step 6c commit is part of that tail. So every genuine ledger whose session continued went RED. The downstream instance: `pharn-starter`'s `org-slug-routing/cost.json` read "423 recorded, 508 re-derived", then 550, then 640 as that session kept running, while its rows and totals re-derived exactly the whole time.

**Why it matters.** This is L42's class recurring after L42 was canon, and it arrived through L43's remedy. "Bind the value to its referent" does not ask whether the referent is still being written, so following it faithfully rebuilt the defect L42 names. It also stayed hidden: `--verify-transcript` is wired into no command, so the false RED surfaced only when someone ran it by hand while investigating an unrelated complaint about `cost.json`'s size.

**Remedy.** When a check binds a recorded value to a live referent, name which part of the referent may change after the record was made. Compare the fixed part exactly and bound the growing part: here, the before-window count is exact and the post-`run-stop` tail `t` must satisfy `0 <= t <= live tail`. State the split in the contract. The cheapest place to catch it is the plan: a line citing L43 should ask L42's question in the same breath.

**Bound (P0).** The range is weaker than equality and says so: an `excluded_requests` inflated up to the live total passes, and a test pins that. Closing it needs an emission timestamp in the ledger, which is a schema change and is deferred. "The before-window part is fixed" rests on a platform behaviour (append-only transcripts), not on a floor fact. This entry names no floor check: whether a referent is still being written is a judgment about the source, not a shape a membership test can see, so the remedy stays plan-time discipline.

**Provenance.**

- feature: `cost-ledger-verify-tail`
- commit: `ccca36224923a827e593886342e82641f3b68458`
- source: `.dev/features/cost-ledger-verify-tail/REVIEW.md` § Proposed lesson candidate + `.dev/features/cost-ledger-verify-tail/PLAN.md` § The defect (both on PR #252's branch `fix/cost-ledger-tail-and-compact-rows` at promotion time; `commit` is this branch's `HEAD`, per the command's rule)
- promoted: 2026-09-23 via gated `/pharn-dev-memory-promote` (human-directed: the user instructed this promotion; the rendered entry was not shown to them before the write).

## L59 — A call that FOLLOWS a symlink answers for the target, never for the link — L54 recurred in hashFile, where no fixture held a link

type: floor · concepts: [symlink, follow-semantics, lesson-recurrence, floor-escalation, input-domain]

**Lesson.** When a floor module decides something about an ENUMERATED path, and that path can be a symlink, any call that follows the link (open, stat, `existsSync`) answers for the TARGET. So the question "what is this link?" gets the target's facts: a directory, or nothing at all. Ask the link itself (`readlink`, `lstat`) before trusting a follow-call's verdict. And make the path kinds a fixture must cover an enumeration: regular file, link to a file, link to a directory, dangling link, looping link.

**Measured, in `reconcile-symlink-hash`.** `pharn/floor/reconcile-baseline.mjs`'s `hashFile` opened each enumerated path with `openSync`, which follows a link:

- A link to a directory reached `isFile()` and returned `null`.
- A dangling link threw, and the catch returned `null`.

The anchor therefore never recorded such a link, and `check-bash-reconcile.mjs` read it as "unreadable, treated as changed", so every run gave an `ESCAPE` with zero writes. Verify went `FAIL` and `/pharn-loop` stopped `STOP_TERMINAL`. Downstream, `pharn-starter` tracks 20 `.claude/skills/*` directory links, and twelve of its `STOP_TERMINAL` loop records name them. The defect shipped from 4.0.0 through 6.17.0. Before the fix, neither `reconcile-baseline.test.mjs` nor `check-bash-reconcile.test.mjs` contained a single symlink, so the input domain was "regular files" by omission. The fix (6.17.1) hashes such a link by its raw link text through `readlinkSync`, gated by a closed errno set, and adds a `PATH_KINDS` enumeration that every rule in the suite iterates.

**Why it matters.** This is [[L54]]'s mechanism at a third floor site. The first two were `run-gates.mjs`'s `assertContained` and the first draft of `check-loop-fresh.mjs`'s ledger path. There a follow-call read a dangling link as absent. Here it read a directory link as unhashable. L54 closed with "a general check … is unbuilt", and [[L20]]'s bar had already been met at the second occurrence. So this recurrence is the unbuilt check's cost, not a new surprise. It also hid for a whole release line for the reason [[L41]] names: hermetic fixtures built only the kinds their author pictured, and production held the one kind they did not.

**Remedy.** In any `pharn/floor/` module that stats, opens or hashes a path it did not create (an enumerated path, an operand, a state-root component), classify the link itself before acting on a follow-call's answer. Give the module's suite a `PATH_KINDS`-style enumeration that names the three link kinds (to a directory, dangling, looping), so the next module inherits the set rather than its author's picture of it ([[L29]], [[L52]]).

**Bound (P0), and the remedy's status per [[L46]].** Only `reconcile-baseline.test.mjs` carries `PATH_KINDS` today. No check ranges over the other floor modules that touch the filesystem, so this is a pending-remedy lesson. A test that fails on a follow-call in any function that also handles an enumerated path would be a pattern over source text: it would pin the known shape, never prove the defect absent.

**Provenance.**

- feature: `reconcile-symlink-hash`
- commit: `85bdaa373acc78480fb54872cf6974037a4d6bad`
- source: `.dev/features/reconcile-symlink-hash/REVIEW.md` § Proposed lesson candidate + `.dev/features/reconcile-symlink-hash/PLAN.md` § The defect
- promoted: 2026-09-24 via gated `/pharn-dev-memory-promote` (human-directed: the user instructed this promotion; the rendered entry was not shown to them before the write).

## L60 — A non-vacuity proof is per ASSERTED PROPERTY, not per loop — a mutant alphabet that cannot violate a property, or an anchor that was never found, leaves that assertion unfalsifiable while the count still passes

type: process · concepts: [non-vacuity, test-blindspot, false-green, mutation-testing]

**Lesson.** Two ★ tests in one increment passed with the exact defect they are named for put back, in an increment that cited [[L34]], [[L36]] and [[L52]] and got each of them right. (1) A closure test walked every node of three JSON inputs, replaced each with `null` and `{"toString":1}`, counted its renders, and asserted two properties per mutant: the render completes, and no mutant becomes structure (a heading). Its mutant alphabet could violate the first and never the second, because neither value can carry a newline; with the inline-verdict guard undone in a scratch copy, the test stayed green. (2) A wiring test sliced a command file between two `indexOf` anchors and checked that a token appeared in the slice. An anchor that is not found returns -1, `slice` then runs to the end of the file, and the presence check passes on text from a different step: renaming the anchor heading, or moving the token into the wrong branch, stayed green. Both tests had non-empty domains and correct counts; what neither had was an input that could make THAT assertion fail. Remedy: for every property a test asserts, name the mutant or edit that must turn it red and run it once (a negative control per property, not per loop); assert every anchor is found before slicing on it; and when one test asserts several properties, check that the mutant alphabet reaches each of them.

**Why it matters.** [[L34]] asks whether the domain is empty, [[L36]] whether an enumeration is closed, [[L52]] whether the test covers the right member — and an author can satisfy all three and still ship an assertion no input can falsify, because each of them is a question about the SET the test ranges over, and this is a question about each ASSERTION inside it. A test with two assertions and one kind of mutant is a proof of one property and a decoration on the other, and nothing distinguishes the two at review time: both are green, both are named, and the count proves the loop ran. It was caught by an independent review that re-introduced each defect in a scratch copy, which is the remedy applied by hand; the fixes now carry that control inside the suite (a newline-bearing mutant plus a fence-aware structure check with its own control; anchor assertions plus per-branch placement checks, each measured to fail on its drift). **Honest trigger (P7):** two instances in ONE increment, by one author, caught before merge — by [[L20]]'s bar a first occurrence of this shape rather than a second, promoted at the human's explicit choice at the ship-stage lesson gate, as [[L36]] and [[L47]] were.

**Provenance.**

- feature: `review-leftovers-0924`
- commit: `cf9089763b5b68d820858117b7f79faecc32cb23` (working-tree increment built on this commit; uncommitted at promotion time)
- source: `.dev/features/review-leftovers-0924/REVIEW.md` "L-eval (P1)" (the findings at `render-run-report.test.mjs:791` and `check-spec.test.mjs:926`)
- promoted: 2026-09-25 via gated `/pharn-dev-memory-promote` (human-approved).

## L61 — A gitignored path is still in markdownlint-cli2's reach — every tool that writes markdown into the checkout reddens a local lint:md, and one ignores entry per writer recurs

type: tooling · concepts: [style-gates, whole-repo-scope, config-globs, presence-vs-closure, lesson-recurrence]

**Lesson.** git and prettier 3 skip a gitignored path by default. markdownlint-cli2 does not: its `**/*.md` glob descends into dot-directories, and it reads no ignore file unless configured to. So any tool that writes markdown into an untracked path of a checkout turns a whole-repo `lint:md` RED in that checkout. That covers another session's worktree, an importer's output, and a stage's own scratch. CI has none of those files and stays green. Remedying each writer with one more `ignores` entry works, and it recurs, because the entry is added only after the next writer has already reddened someone's `/pharn-dev-verify`.

**Measured, in `markdownlint-ignore-agents`.** One run in one worktree hit two writers at once:

- Codex's "import from Claude Code" `.agents/skills/*/SKILL.md` (gitignored as `/.agents/`) gave 19 MD025 errors, one per file, because each file nests a command's H1 under the importer's own.
- A PR body the previous `/pharn-dev-ship` run left at `.pharn/pharn-dev-ship/pr-body.md` gave one MD038.

6.13.1 had already added `.claude/worktrees` for the same reason. This increment added `.agents` as a second directory entry and moved the scratch file aside. A probe in a scratch git repo on markdownlint-cli2 0.23.2 tested the tool's `"gitignore": true` option. It skips the paths `.gitignore` lists (`.agents/`, `.pharn/`). It still lints a path excluded only through `.git/info/exclude`, which is how `.claude/worktrees` is excluded here. So that option alone does not close the class either.

**Why it matters.** [[L11]] names the symptom: a whole-repo style gate RED on a file that is not the feature's. Here the file is not even the repo's, and CI cannot reproduce the RED. It surfaces only as a local detour ("measure in a clean copy") that each run pays and records. [[L36]] names the shape of the remedy: a per-member presence set is not closed, and the next member arrives under a name nobody listed. [[L57]] covered one member's reach, nested checkouts. This entry is about the class.

**Remedy (not applied — pending, per [[L46]]).** Close the class instead of adding members. Two options:

- Lint the TRACKED set (`git ls-files`), which drops `.gitignore` and `.git/info/exclude` paths alike.
- Enable the tool's `gitignore` option and keep the `.claude/worktrees` entry beside it.

Either must be reconciled with the config's per-entry `.pharn/` zone note, which today calls re-adding a `.pharn/` entry "the intended cycle". It must also be reconciled with CI, which runs the same `lint:md` script. Until then, when `lint:md` goes RED locally, first check whether every failing path is untracked.

**Bound (P0).** Measured on one tool version and three writers. The `gitignore` probe was one scratch repository, and another markdownlint-cli2 version may read ignore files differently. Nothing detects the next untracked writer, and this lesson is the only record of the class.

**Provenance.**

- feature: `markdownlint-ignore-agents`
- commit: `0eb19bea288d0064539f054aa0581194f08db48f`
- source: `.dev/features/markdownlint-ignore-agents/REVIEW.md` § Advisory findings (rule_id P7, `.markdownlint-cli2.jsonc:27`) + § Proposed lesson candidate
- promoted: 2026-09-25 via gated `/pharn-dev-memory-promote` (human-approved). Accepted as L60; renumbered L61 when merging `origin/main`, where PR #274 had promoted a different L60 first. Re-checked with `check-provenance.mjs` as L61 before this write.

## L62 — A value quoted into a refusal reason must go through a function that cannot throw — `String(v)` throws on parsed JSON, and a refusal that throws is read as a verdict

type: floor · concepts: [refusal-path, untrusted-input, total-function, crash-as-verdict, fail-closed]

**Lesson.** A floor checker that parses untrusted JSON and quotes a raw value into its refusal reason must quote it through a function that cannot throw. `String(v)` is not one: `JSON.parse('{"toString":1}')` yields an object whose `String()` raises TypeError, and so does an array holding one. In 6.22.0's review, `shown()` in `pharn/floor/test-results-formats.mjs` did exactly that. It is the helper every per-test-results refusal quotes through, so two inputs threw instead of being refused: a `pharn-json` document with such a `schema`, and (since 6.15.0) a `pharn.config.json` whose `testResults` format is such a value. Nothing up the stack caught it, so `check-red-run.mjs` and `check-verify.mjs` died with node's exit 1, their own RED/FAIL code, and printed no verdict. Remedy: make the quoting helper total (catch, and fall back to `Object.prototype.toString.call(v)`, which JSON cannot override). Then give every call site that can reach it with a non-string a test built from `{"toString":1}`, with a control asserting that the value really does make `String()` throw.

**Why it matters.** The refusal path is the code least exercised with hostile values. Tests feed it wrong-SHAPED documents (a number where a string goes), which it quotes fine, so a suite of refusal tests certifies the formatter over exactly the inputs that cannot break it. That is [[L60]]'s per-property question, aimed at the error path. A throwing refusal is not fail-closed in the sense the floor needs: exit 1 is a verdict code in these CLIs, so the crash reads as RED with no reason. 6.20.6 and 6.21.1 fixed the same shape for crashing children, but this is distinct: there the crash was in a child's load, and here it is inside the function that renders the refusal itself. **Honest trigger (P7):** one observed instance of this mechanism (two call sites, one shipped since 6.15.0), found by an independent review before merge. It was promoted at the human's choice at the ship-stage lesson gate.

**Provenance.**

- feature: `neutral-test-results`
- commit: `61946606571e63c989bed77943148912a6279c23`
- source: `.dev/features/neutral-test-results/REVIEW.md` § Advisory findings → Important, first finding (`pharn/floor/test-results-formats.mjs:296`) + § Proposed lesson candidate
- promoted: 2026-09-25 via gated `/pharn-dev-memory-promote` (human-approved). Accepted as L61; renumbered L62 when merging `origin/main`, where PR #275 had promoted a different L61 first. Re-checked with `check-provenance.mjs` as L62 against the merged canon.

## L63 — A change to how a recorded value is DERIVED can move it into the still-growing part of its referent — L58 recurred through a checker the change left untouched

type: floor · concepts: [temporal-state, referent-binding, append-only, derivation-change, lesson-recurrence]

**Lesson.** Binding a recorded value to its live referent ([[L43]]), and splitting that referent into the part the record could see and the part still being written ([[L58]]), are questions about a VALUE. A change to how the value is DERIVED can move it from one part to the other while every existing comparison of it stays as it was. `cost-dedup-completed-usage` (6.24.1) moved a cost-ledger row's usage from its request's FIRST transcript line, which never changes once written, to the request's line with the MOST output tokens, which keeps growing while the request is still being written. The plan cited L58 and applied it to run membership, which it keyed on the first line on purpose. It listed `check-cost-ledger.mjs` as not touched, and that checker's `--verify-transcript` still compared totals EXACTLY. So a correct ledger emitted while one of its requests was still streaming went RED once the request completed. Remedy: when a change alters how a recorded value is derived, enumerate EVERY existing re-derivation of that value, including checkers the change leaves untouched, and ask L58 of each: which part of the value can still change after the record is made? Compare the fixed part exactly, and bound the growing part.

**Measured, in `cost-dedup-completed-usage`.** An independent review reproduced it (REVIEW R1). At HEAD the ledger verified GREEN before and after the request completed. With the change, it was GREEN at emission and RED afterwards. The write pattern that reaches it was measured, not supposed: on 2,833 of 45,362 local requests, a reply to one of the request's own lines was written before the request's largest line. So a tool can run while the request that invoked it is still growing, and that tool may be the run-stop marker or the emitter itself. No false RED on a real ledger had been observed. The remedy chosen at the ship gate for this increment bounds the growing classes per row. The input and cache classes must match exactly. For `output` and `output_thinking`, recorded above live is RED, and recorded below live is a WARN that names the two causes it cannot tell apart: a request in flight at emission, and a ledger written before 6.24.1.

**Why it matters.** [[L58]] was promoted when [[L42]]'s class recurred through [[L43]]'s remedy. Here it recurred again, in an increment that cited L58 and applied it, but only to the comparison its author had in front of them. That is [[L52]]'s shape (a remedy quantified over a set, discharged for one member) applied to L58: the set is every comparison of the re-derived value, and a checker the plan does not touch is the member nobody looks at. A rule change is exactly when this happens, because it re-bases a value that a stable checker keeps comparing the old way. **Bound (P0):** the remedy is plan-time discipline, not a floor check. Whether a source is still being written is a judgment about the source, not a shape a membership test can see. **Honest trigger (P7):** an independent review found it before merge. The mechanism was reproduced and the platform behaviour that reaches it was measured, but no false RED was observed on a shipped ledger. By [[L20]]'s bar that is a reproduction, not a second observed failure. It was promoted at the human's choice at the ship-stage lesson gate, as [[L36]], [[L47]] and [[L60]] were.

**Provenance.**

- feature: `cost-dedup-completed-usage`
- commit: `767bf61f493f73c859a9820a01bddcb8f4f40a8d` (working-tree build on this commit; uncommitted at promotion time)
- source: `.dev/features/cost-dedup-completed-usage/REVIEW.md` R1 + § Proposed lesson candidate
- promoted: 2026-09-26 via gated `/pharn-dev-memory-promote` (human-approved).

## L64 — A bound's RESTATEMENT re-derives its quantifier — L37 recurred in the release note and a sibling contract, while the primary sentences it was applied to held

type: contract · concepts: [universal-quantifier, doc-drift, guarantee-audit, restatement]

**Lesson.** [[L37]] says a bound sentence is written from the probe that pins it, never before. An increment can apply that to every PRIMARY sentence — each contract rule and module header bound to a named test — and still ship false bounds, because the same claim is RESTATED elsewhere: in the CHANGELOG entry, in a sibling contract that summarizes it, and in another module's header. A restatement is a new sentence, written later from memory of the primary, and its quantifier drifts upward: "the bounds this increment adds" became "every bound the contract gives the file"; "the refused fields are listed" became "each refusal is listed"; "no C0 control character or DEL" became "no control character"; "no `\n`-delimited line" became "no line". Remedy: L37's probe follows every restatement, not only the primary. Before a stage hands off, grep the increment's diff for each bound's key phrase and probe every hit as a sentence of its own. A CHANGELOG bullet or a sibling contract that summarizes a bound is probed like the primary it summarizes.

**Measured, in `cost-transcript-hostile-values`.** An independent review found four restatements false, each on a probe that took seconds, while the primary sentences they summarized held (REVIEW R1, R2, R3, R5): "every bound the contract gives the file" (two pre-existing FLOOR rows had no checker op); "`cost.json` lists each refusal" (a line refused as a whole is listed nowhere, which the increment's own test asserted); "no control character" (the predicate admits every C1 control); "can no longer print a line of its own" (U+2028 passes raw). Two grill rounds had already caught three sentences of the same shape at plan time (GRILL G2, G3, R2-G3), so the pattern recurred inside one feature after it had been named there.

**Why it matters.** The CHANGELOG is append-only once merged, so a false restatement there can only be corrected by a new entry, and it is the sentence a user reads first (`pharn update` points at it). Restatements multiply with every increment, and each is a place where [[L2]]'s rule — a contract may cite only live floor ops — is checked by nobody. **Bound (P0):** the remedy is discipline, a grep and a probe per hit, not a floor check: no membership test can tell a restatement's quantifier from its primary's. **Honest trigger (P7):** an independent review found the four before merge, and the maintainer chose at the ship gate to fix all four in the same increment; three more of the same shape were caught at grill time in the same feature. It was promoted at the human's choice at the ship-stage lesson gate, as [[L36]], [[L47]], [[L60]] and [[L63]] were.

**Provenance.**

- feature: `cost-transcript-hostile-values`
- commit: `df2e880ca23d8d0f83388236ef893a1f6c8610c0`
- source: `.dev/features/cost-transcript-hostile-values/REVIEW.md` R1,R2,R3,R5 + § Proposed lesson candidate
- promoted: 2026-09-27 via gated `/pharn-dev-memory-promote` (human-approved).

## L65 — A pin is only as strong as the scope around its record — a stage allowed to write the record a later gate compares it against certifies itself

type: floor · concepts: [pinned-record, writes-scope, agreement, self-certification]

**Lesson.** A content-hash pin proves only that the tree still matches the RECORD, so the record itself must sit outside the scope of every stage the pin judges. AC-TESTS.lock.json pinned the AC tests (6.17.0) and the test infrastructure (6.20.0), and for twelve releases a PLAN could still name the lock in its `## Files`: the build was then scoped to the lock, re-pinned whatever it changed (a forging test script, a rewritten pharn-json reporter), and every floor check agreed with the forgery — verify PASS, `ac_gate` PASS, the real AC test failing (the review's H2, reproduced in install-like worlds). [[L43]] names the agreement bound; this names where it bites: the judged stage's write scope. Remedy: when a record is introduced that a later gate compares the tree against, the checker that bounds the judged stage's scope names that record in the SAME increment (here `check-ac-tests.mjs` `ac-artifact-in-plan`), proved through the REAL setter and write guard with a ★ HOOK test — and the record's pin must also cover what the judged stage can reach that decides the comparison (here the files a gate's script names, the scripts it chains to, the `jest` key and the package-manager config).

**Why it matters.** Each record added to strengthen a gate (a lock, a baseline, a stamp) is also a new thing the judged stage can rewrite, and the checks built on it stay GREEN when it is rewritten consistently — the failure is silent by construction. **Bound (P0):** the remedy named here is floor-grade only where a checker enforces the exclusion and a hook test probes it; a Bash rewrite of a record stays detected-not-prevented ([[L19]]). **Trigger (P7):** a read-only review reproduced the forgery end to end; it was promoted at the ship-stage lesson gate, whose accept/deny was delegated by the maintainer to the orchestrating model — recorded as a delegated decision, not a human approval.

**Provenance.**

- feature: `ac-gate-plan-scope`
- commit: `70cb51c8f3f7c1a3405b651106bc35f244948da9` (working-tree build on this commit; uncommitted at promotion time)
- source: `.dev/features/ac-gate-plan-scope/REVIEW.md` LC1
- promoted: 2026-09-27 via gated `/pharn-dev-memory-promote` (accept delegated by the maintainer to the orchestrating model).

## L66 — A wait on a result file in shared scratch is satisfied by another session's stale file — capture into a directory the run creates empty, and read only after the writer has exited

type: tooling · concepts: [input-capture, shared-state, temporal-state, false-green, lesson-recurrence]

**Lesson.** A wait such as `until [ -f .pharn/<cmd>/x.json ]` is a presence test on a path several sessions share. In run-performance-breakdown it passed at once on base/head maps an earlier session had left in `.pharn/pharn-dev-regress/`, the regress verdict was computed over them (void: it measured nothing of this build), and the base worktree was removed while this run's own base side was still executing. The same stale `results.json` appeared at verify and was caught before use. [[L5]] and [[L21]] bound WHAT is captured; this is WHOSE capture is read. Remedy: capture into a directory the run creates empty (a run-private path under `.pharn/<command>/`), and read results only after the background process that writes them has exited (its completion notice or an exit marker it prints last), never on a file's existence.

**Why it matters.** The stale verdict read `no-regressions` — a false green indistinguishable from a real one, reached by a correctly pinned checker over the wrong inputs. **Bound (P0):** discipline, not a floor check — nothing can tell an old file from a new one by its path. **Trigger (P7):** observed once in this run and caught by the orchestrator before the verdict was used; promoted at the maintainer's choice at the ship-stage lesson gate.

**Provenance.**

- feature: `run-performance-breakdown`
- commit: `1f6e2d610b1141ca59b02b84b2a1c798946f1d29` (working-tree build on this commit; uncommitted at promotion time)
- source: `.dev/features/run-performance-breakdown/REVIEW.md` § Proposed lesson candidate + `REGRESSION.md` § A void first run
- promoted: 2026-09-28 via gated `/pharn-dev-memory-promote` (human-approved).

## L67 — A checker that models an external tool's behaviour states its bounds from the inputs its author pictured — enumerate the tool's documented input grammar as fixture kinds

type: floor · concepts: [input-domain, external-model, test-blindspot, stated-bound, lesson-recurrence]

**Lesson.** instruction-files-core.mjs models which files Claude Code loads into every session, and its header listed three under-count routes as the stated bound. An independent review found four more by EXECUTING the tool's documented input grammar rather than the author's examples: YAML scalar kinds for a rule's `paths:` (null, `~`, `{}`, `0`, a block scalar holding `**`) were read as real scoping patterns; a case-variant `claude.md` or `.Claude/rules/` on a case-insensitive volume was not counted; content inside a git submodule was invisible, so `--report` said `no-instruction-files`; an in-root absolute link spelled through an alias (`/tmp` vs `/private/tmp`) read as outside the root. Each let a 10 KB always-loaded file pass the gate as 0 bytes. Remedy: when a floor checker models another tool, enumerate that tool's documented input kinds (each grammar production of the format it parses, each filesystem and git object kind it walks) as a fixture list the suite iterates, run every kind through the checker once, and label the bound list as known-so-far, never complete.

**Why it matters.** This is [[L59]]'s remedy (make the input kinds a fixture must cover an enumeration) recurring in a new domain: the model of an external tool. [[L41]] explains why the suite stayed green: hermetic fixtures held only the kinds the author pictured. [[L60]] asks whether each assertion can fail; this asks whether the input domain was ever enumerated. A modelling checker's stated bounds are the author's model too, so a bound list presented as complete is an overclaim (P0). **Bound (P0):** discipline, not a floor check — nothing can enumerate a grammar the author did not read. **Trigger (P7):** one review, four reproduced under-count routes, promoted at the maintainer's choice at the ship-stage lesson gate.

**Provenance.**

- feature: `instruction-growth-gate`
- commit: `d40667d1e998ecfc3039a658648065cba0243e9c` (working-tree build on this commit; uncommitted at promotion time)
- source: `.dev/features/instruction-growth-gate/REVIEW.md § Advisory findings (instruction-files-core.mjs:169, :79, :40; instruction-files.mjs:150) + § Lessons to feed`
- promoted: 2026-10-05 via gated `/pharn-dev-memory-promote` (human-approved).

## L68 — A human-only edit an increment needs must land outside the build's anchor→verify window — reconcile has no attribution, so the human's own correct write reads as an escape

type: scoping · concepts: [reconciliation, trusted-docs, human-only-patch, attribution, false-red]

**Lesson.** In plan-instruction-file-rule the plan named a LIMITS.md §3e bound that only a human may write (fix #2). The human applied the agreed text mid-run, after /pharn-dev-build had anchored the reconciliation epoch, and a reconcile preview at once reported `escapes: [{file: "LIMITS.md", denied_by: "protect-trusted-paths.cjs"}]` — which would have turned /pharn-dev-verify FAIL and stopped the ship chain. check-bash-reconcile.mjs asks only whether the live guards would deny a changed path; it reports WHAT changed, never WHO (pharn/pharn-contracts/reconciliation-record.md), so a correct human edit and a stray Bash write are the same escape. The clean routes were revert-then-reapply after verify, or land the edit before the anchor; re-anchoring to absorb it is the forbidden 'silence a RED' move. Remedy: when a PLAN needs a human-only write (a trusted doc, CODEOWNERS, a guard file), its plan says WHEN — before /pharn-dev-build's Step 0, or after /pharn-dev-verify — and the human is told that ordering at GATE 1, not after the escape.

**Why it matters.** The escape is a real floor verdict over a correct change, so the only ways past it are a revert, a FAIL a human must override, or the forbidden re-anchor. Agents were already told never to hand-edit the baseline; nothing told the PLAN to sequence the human's write. **Bound (P0):** discipline, not a floor check. Reconcile cannot attribute a write, and no checker reads a PLAN for human-write ordering. **Trigger (P7):** observed once in this run and caught by a preview before verify; promoted at the maintainer's choice at the ship-stage lesson gate.

**Provenance.**

- feature: `plan-instruction-file-rule`
- commit: `d40667d1e998ecfc3039a658648065cba0243e9c` (working-tree build on this commit; uncommitted at promotion time)
- source: `.dev/features/plan-instruction-file-rule/REVIEW.md` § Proposed lesson candidate + `VERIFY.md` § Orchestration notes
- promoted: 2026-10-05 via gated `/pharn-dev-memory-promote` (human-approved). Promoted first as L67; renumbered to L68 when 6.38.0 (#311) merged its own L67.

## L69 — L22 recurred in /pharn-dev-regress's declared-paths step — a PLAN's `## Files` must be read by the canonical parser, never a hand-written split

type: tooling · concepts: [command-prescription, plan-shape, lesson-recurrence, false-red]

**Lesson.** /pharn-dev-regress Step 1.3 tells the agent to read the PLAN's `## Files` back-tick paths in prose and pins no extractor. In claude-md-bootstrap the hand-written extractor split on the first literal `## Files`, which also appears in an Applied-lessons line, and passed an empty --declared, so `scope` reported every planned file as escaped. It failed loud (exit 1) and was re-run, but the opposite mistake (a split that reads too much) would fail OPEN. set-writes-scope.cjs is already the canonical `## Files` parser; the remedy is to pin a line that uses it (e.g. read .pharn/writes-scope.json after --from-plan), not to remember.

**Why it matters.** [[L22]] pinned the `xargs` line in this same command, but Step 1.3's extraction stayed prose, so each run re-implements a `## Files` reader. Two hand readers of one section is [[L39]]'s shape, and per [[L20]] a second occurrence of a discipline-only remedy earns a pinned line.

**Provenance.**

- feature: `claude-md-bootstrap`
- commit: `6ff4dd1ac064087660c03e20b48571868ab45863` (working-tree build on this commit; uncommitted at promotion time)
- source: `.dev/features/claude-md-bootstrap/REVIEW.md` § Proposed lesson candidate + `REGRESSION.md` Run note
- promoted: 2026-10-06 via gated `/pharn-dev-memory-promote` (human-approved).

## L70 — A committed fixture shaped like `.claude/skills/<name>/SKILL.md` is a live skill in every session of this repo — store fixtures outside harness-discovered paths and materialize them at test time

type: tooling · concepts: [test-fixtures, harness-discovery, skill-listing, eval-contamination]

**Lesson.** Claude Code discovers nested `.claude/skills/*/SKILL.md` anywhere in the repository and lists each one's name and description in the session's skill listing. In selective-skill-reads the 29 eval fixture skills were committed under `.dev/floor/test-fixtures/skill-selection/<case>/.claude/skills/`, so every pharn-oss session, including the review's, carried synthetic and deliberately misleading vendor conventions as model-invocable skills. The same channel may have shown descriptions to the eval subagents outside the catalogue under test. Nothing failed: the hazard was only seen in a skill listing. The remedy applied is to store the fixtures under a path the harness does not discover (`<case>/skills/`) and to copy them to `.claude/skills/` inside a `tmpdir()` scratch repo in the test (`materialize()`), with an assertion that no fixture sits under a `.claude` segment.

**Why it matters.** Every gate stayed green while the fixtures were live skills, so no check would surface a recurrence. Any future increment that tests skill discovery, selection or the scanner will want fixtures in the real layout, and the real layout is the one that leaks into the repo's own sessions.

**Provenance.**

- feature: `selective-skill-reads`
- commit: `c441b0965825f9e2e2f8d5e2ef543cc4991ed56a` (working-tree build on this commit; uncommitted at promotion time)
- source: `.dev/features/selective-skill-reads/REVIEW.md` § Advisory findings, finding 2 (P2, the fixture `.claude/skills/` path) + § Proposed lesson candidate
- promoted: 2026-10-06 via gated `/pharn-dev-memory-promote` (human-approved).

## L71 — L20 recurred as an UNDER-grant — set-writes-scope dropped two glob `## Files` bullets silently (37 bullets, 35 paths), because L20's plan-time comparison was never built

type: scoping · concepts: [writes-scope, plan-shape, lesson-recurrence, glob, floor-escalation]

**Lesson.** In entry-run-as-base-evidence the PLAN's `## Files` held 37 bullets, two of them globs (`.dev/features/entry-run-as-base-evidence/**` and `docs/capabilities/**`). `set-writes-scope.cjs --from-plan` printed `35 path(s)`: `isConcrete()` drops a glob with no message. Nobody compared 35 to 37 at the plan gate, so the gap surfaced only mid-build, as a fix #7 deny on `measure.mjs`. The remedy then was to name the files explicitly, re-run the setter and record a reconcile scope amendment. It failed closed this time (a missing grant), the opposite direction from L20's over-grant. But the cause is the same: the setter's parsed set and the plan's bullets disagreed, and only a person reading a printed count could notice. L20 prescribed the fix, a `/pharn-dev-plan` Step 4 line that re-runs the setter and compares its set against the bullets, RED on disagreement. `.claude/commands/pharn-dev-plan.md` has no such step, so L20's remedy is still discipline. Remedy: build that comparison (set membership, primitive #3), and have the setter itself name every bullet it drops instead of only printing a total.

**Why it matters.** [[L20]] is about the correction mechanism failing, and this is that failure a second time: a lesson promoted with a floor-check remedy that nobody built protects no better than a reminder. [[L37]] already recorded the glob drop as a doc-drift example on 2026-09-08. So the behaviour was known for a month, and it still reached a build. The under-grant direction is benign only by luck: had the dropped glob been the plan's sole grant over a path that a Bash step wrote, reconcile would have flagged the write as an escape instead of a deny stopping it.

**Provenance.**

- feature: `entry-run-as-base-evidence`
- commit: `0e38b861f7839a7c19f8bb29756888d84e152568` (working-tree build on this commit; uncommitted at promotion time)
- source: .dev/features/entry-run-as-base-evidence/PLAN.md § Files (the measure.mjs bullet: "named explicitly: the scope setter drops glob entries") + reconcile scope amendment 1
- promoted: 2026-10-06 via gated `/pharn-dev-memory-promote` (pre-authorized by the human in chat — "if there's a lesson to promote do it. do not ask me" — the entry itself was not shown before the write).

## L72 — Renaming a member of a shared decision's return enum is an API change — a caller outside the plan that compares against the old literal silently takes the other branch

type: process · concepts: [enumeration, referent-binding, shared-parser, test-blindspot]

**Lesson.** In regress-base-integrity, `resolveBaseSource` (stage-regress-core.mjs) renamed its dirty-tree kind from `head` to `dirty-head`. `pharn/floor/instruction-files.mjs` still tested `kind === "head"`, was not in the plan's `## Files`, and kept running: its dirty branch fell through to merge-base, so the first /pharn-dev-regress run went RED on 18 outside tests (3 check-instruction-files, 15 stage-verify). Nothing failed at the rename site, because an equality test against a literal that no longer occurs is simply false, not an error. The remedy is mechanical, not memory: before renaming or removing an enum member, grep the whole floor (callers, tests, contracts, commands) for the old literal and declare every hit in `## Files`, or keep the old member as an accepted alias until every caller has moved.

**Why it matters.** The failure was loud only because a test happened to exercise that caller's dirty branch; a caller with no such test would have shipped the wrong branch. It is [[L39]]'s shape (two readers of one decision drift) arriving through a value rather than a parser.

**Provenance.**

- feature: `regress-base-integrity`
- commit: `f27c759b6d3c0cca175d2f76f8c0fea1c3264d5a`
- source: .dev/features/regress-base-integrity/REGRESSION.md Run 1 + REVIEW.md Proposed lesson candidate
- promoted: 2026-10-07 via gated `/pharn-dev-memory-promote` (pre-authorized by the human in chat — "promote lesson" — the entry itself was not shown before the write).

## L73 — A refusal or classification that guards a filesystem action must compare the target's on-disk identity, not its lexical spelling — a case-folding volume and a symlinked parent make two spellings name one file

type: floor · concepts: [path-identity, case-folding, symlink, refusal-path, lesson-recurrence]

**Lesson.** When a floor module decides what to do with a path — refuse it, delete it, or classify why it is still there — and that decision rests on the path's NAME, compare the identity the filesystem resolves, not the spelling the input carried: `realpathSync.native`'s spelling of the leaf, or `dev`/`ino` against the protected file, or the verdict of the tool that owns the classification. A lexical normalization (`toLowerCase`, NFC) under-approximates what the volume equates. Two occurrences, both in deletion work on the reconcile/deletion floor: (1) `plan-declared-deletions` (6.56.0): `apply-plan-deletions.mjs` refused control paths by exact and lower-cased spelling, and on APFS `LIMITſ.md` (U+017F) and `.claude/ſettings.json` deleted the real `LIMITS.md` and `.claude/settings.json`; fixed by re-running every refusal over the leaf's `realpathSync.native` spelling and matching exact control files by `dev`/`ino`. (2) `deletion-follow-ups` (6.57.0): `check-bash-reconcile.mjs`'s `absenceState` read a successful `lstat` as "still on disk, so it became git-ignored"; a case-only rename on APFS (`git mv src/Out.txt src/out.txt`) and a parent directory replaced by a symlink both kept the old spelling lstat-able with no ignore rule, so an out-of-scope change read CLEAN on macOS and ESCAPE on Linux; fixed by requiring `git check-ignore`'s own answer before the warning branch.

**Why it matters.** A guard that compares spellings is only as strong as the equivalence its author pictured, and the volume's equivalence is wider: the failure is fail-OPEN (a protected file deleted, an escape cleared) and platform-dependent, so a Linux CI run stays green over it. Distinct from its neighbours: [[L36]] is an enumerated value acquiring variant spellings inside one closed set — a lexical problem the set can close; here no lexical set can close it, because the equivalence is the filesystem's. [[L54]] / [[L59]] are about follow semantics — a call that follows a link answers for the target — while here `lstat` does not follow the leaf and still answers for a different name (a case alias) or through a followed PARENT. [[L67]] is the general rule that a model of an external tool states its bounds from the inputs its author pictured; this is the specific, recurring instance for path identity, with its remedy: ask the filesystem (realpath, dev/ino) or the owning tool (`git check-ignore`) instead of inferring from the name. **Bound (P0):** discipline plus per-site tests; no floor check ranges over every module that refuses or classifies by path, and a realpath that does not return the stored spelling on some platform falls back to the lexical test.

**Provenance.**

- feature: `deletion-follow-ups`
- commit: `fc107972719de32fb1b82871923cb26a1a0a39c7`
- source: .dev/features/deletion-follow-ups/REVIEW.md F1 (probes 2, 3, 7) + .dev/features/plan-declared-deletions/REVIEW.md § Floor-gate findings (blocking) (F1 in that feature's PLAN.md § Amended after review)
- promoted: 2026-10-11 via gated `/pharn-dev-memory-promote` (human-approved).

## L74 — A differential probe is independent only where its reference decides — a predicate the probe borrows from the checker under test hides that predicate's errors

type: floor · concepts: [differential-testing, shared-oracle, verification-fidelity, false-green, lesson-recurrence]

**Lesson.** When a check is probed against a reference implementation, the probe is independent only for what the reference itself computes. A predicate the probe borrows from the checker under test (here: which heading texts open an omitted section) is applied identically on both sides, so the two always agree on it, and an error in it cannot show. Two occurrences, both in `griller-extract.mjs`'s section omission: the 6.60.0 probe (`grill-griller-trim`, MEASUREMENTS.md § 3) and the first-round 6.63.0 probe (`grill-griller-slim`) let markdown-it decide where headings and sections render, but picked the omitted sections with the extract's own prefix test (`text.startsWith(prefix)`, no word boundary). Both reported no divergence while `### Layer 10`, `## Finding outputs` and `## Guarantee auditing` were dropped. An independent reviewer found it by writing near-miss headings by hand. The fix round's probe takes its reference from a literal list of the 65 committed heading lines plus hand-written expected outcomes, and was shown to flag all seven near-misses on the pre-fix rule.

**Why it matters.** [[L55]] and [[L56]] say to probe a re-derived parser against the renderer; this is the gap left after you do. A differential reads as the strong check because it compares against something external, so the parts it silently shares with the code under test are the ones nobody re-tests. The remedy: for each probe, list which decisions the reference makes and which the probe inherits, give every inherited predicate its own oracle (a literal list, hand-written expectations, near-miss inputs), and show the probe flags a known-bad version. **Bound (P0):** discipline only; no checker can tell which of a probe's predicates came from the code under test.

**Provenance.**

- feature: `grill-griller-slim`
- commit: `1e0ff70aeb49e3aba6e1ed9110411791ace1c645`
- source: .dev/features/grill-griller-slim/REVIEW.md finding 2 + § Lesson candidates, Candidate A
- promoted: 2026-10-18 via gated `/pharn-dev-memory-promote` (human-approved).

## L75 — A sweep line that names its phrases but not its hits cannot be checked — record each hit with a disposition, and let grill re-run the grep

type: process · concepts: [sweep-scope, declaration-audit, enumeration, doc-drift, lesson-recurrence]

**Lesson.** A plan's sweep declaration that names its search phrases but not their hits cannot be checked by any later stage, and it fails exactly where the hits fall outside the plan's `## Files`. Measured in `review-lens-grouping`: the PLAN's L33 line said claims that expire on landing "were swept (`fan-out`, `subagent per lens`, `68k`, `prefix`)". At the reviewed commit that one phrase matched 21 lines in 20 shipped files, 19 lens bodies and `pharn/floor/merge-findings.mjs:4`, and two more sites said the same in other words (`pharn/floor/count-lenses.mjs:5`, `README.md:877`). Every one still described one subagent per lens after the increment replaced that behaviour. None was edited or listed: the hits lay outside `## Files` and the plan's "no lens changes" scope, so they were dropped without a word. `/pharn-dev-grill` read the line and could not catch it, because `check-plan-lessons.mjs` verifies that L33 is cited and referenced, never what its sweep found; an independent `/pharn-dev-review` re-ran the grep. Remedy: the sweep declaration lists each phrase with every hit (`path:line`) and one disposition per hit (edited, follow-up `<slug>`, or still true), and `/pharn-dev-grill` re-runs each phrase's grep over the product surface and REDs on a hit with no disposition (set membership, primitive #3).

**Why it matters.** [[L33]] says a repair pass misses variant spellings, [[L49]] that a completed-sweep claim is verified only where a checker exists and should state its coverage boundary, and [[L50]] that a sweep must also enumerate the cites of a broken referent. This plan applied L33's phrase discipline and still dropped every hit: a stated phrase list declares a method, not coverage, and it reads as thoroughness. Unlike L49's remedy (state the boundary) and L50's (sweep by referent), this one is checkable, because the hits are a set a grep recomputes, so a hit with no disposition is a membership failure, not a judgment. **Bound (P0), and the remedy's status per [[L46]]:** the check is not built, so until `/pharn-dev-grill` re-runs the phrases this is a PENDING-remedy lesson and the sweep stays discipline. Built, it would still see only the phrases a plan names, never a variant spelling the plan omits (`count-lenses.mjs:5` and `README.md:877` here), which stays L33's residual. **Honest trigger (P7):** a recurrence inside the L33 → L50 family, found by review before merge.

**Provenance.**

- feature: `review-lens-grouping`
- commit: `829d097ec3e4624cf790f83dce45de89d571e115`
- source: .dev/features/review-lens-grouping/REVIEW.md A1 + § Lesson candidate
- promoted: 2026-10-18 via gated `/pharn-dev-memory-promote` (human-approved).

## L76 — A mechanism restated in N capability bodies needs a sweep each time its owner changes — on the second sweep, replace the restatement with a cite and pin its absence

type: contract · concepts: [doc-drift, single-source, restatement, lesson-recurrence, floor-escalation]

**Lesson.** When N capability bodies restate a mechanism that another file owns, every change to the owner needs a sweep over all N, and a sweep that rewrites the restatement to the new truth sets up the next sweep. Measured on the "Two clocks" blockquote of 18 `pharn/pharn-review/*` lens bodies plus two sentences in `race-condition`: #168 (2.7.15, `a0cfd0d2`) wrote "`/pharn-review` Step 4 spawns one subagent per lens" into them; 6.64.0 grouped the lenses by family and made that false; `subagent-per-lens-sweep` (6.64.2) swept the same 19 files again and wrote "one subagent per lens family (`pharn/floor/lens-family-map.json`)", which is true today and false the next time Step 4 or the family map changes. The lens's own point, that its scanner is floor and its act of running it is advisory, never needed the spawn unit. Remedy, at the second sweep: replace the restatement with a cite of the owner (here "`/pharn-review` Step 4"), and add a `.dev/floor/` regex test that REDs when a capability body outside `evals/` matches the restatement's spellings (for this case `subagents? per` and `spawns (one|\*\*one)`), enum-regex, primitive #3. Follow-up `lens-spawn-cite` carries it for the lens bodies.

**Why it matters.** P4 says enforcers cite rather than restate, and [[L25]] says an explanation reaches only the file it sits in. Both remedies are discipline, and per [[L20]] a discipline-only remedy that recurs earns a floor check: this is that recurrence, on the same files. It is distinct from the sweep lessons. [[L33]] (the repair pass misses variant spellings), [[L47]] (replacing a false quantifier with a new count rebuilds the defect at the new value; here a new spawn unit rebuilt it) and [[L75]] (record every sweep hit with a disposition, and let grill re-run the grep) govern how to sweep; this one removes the need for the sweep. **Bound (P0):** the test would see only the spellings it names (L33's residual), and until `lens-spawn-cite` lands this is a PENDING-remedy lesson ([[L46]]). **Honest trigger (P7):** the second sweep of one restatement over the same 19 files, found by `/pharn-dev-grill` (P3) and `/pharn-dev-review` (R1) of `subagent-per-lens-sweep` before merge.

**Provenance.**

- feature: `subagent-per-lens-sweep`
- commit: `e940ff2685ba7c1c8245e5e8e22c13299db8788a`
- source: .dev/features/subagent-per-lens-sweep/REVIEW.md R1 + § Lesson candidate; .dev/features/subagent-per-lens-sweep/GRILL.md P3 (Coupling)
- promoted: 2026-10-19 via gated `/pharn-dev-memory-promote` (human-approved).

## L77 — A dependency-direction rule forbids one arrow, not both — before keeping a copy-pair because an install strips one side, check whether the stripped side can import the shipped one

type: process · concepts: [dev-product-boundary, dependency-direction, redundant-identity, remedy-design, lesson-correction]

**Lesson.** A dependency-direction constraint forbids one arrow, never both. [[L35]] cited the `check-provenance` and `lessons-index-core` dev/product pairs as copies that must both exist, "which cannot be merged because a user's install ships `pharn/floor/` without `.dev/`", and [[L31]] described them as deliberate copy-pairs. That reason forbids only an import from `pharn/` into `.dev/`. The other direction was already in use (at the parent of 6.69.0, nine non-test `.dev/floor/*.mjs` files imported `pharn/floor/runtime-floor.mjs`), and `lessons-canon-root` (6.69.0) merged both pairs by making the four `.dev/floor/` lessons files thin wrappers over the product modules, with a closure test that refuses any grammar declaration in a wrapper. Remedy: before keeping a copy-pair "because the install strips one side", check whether the stripped side can import the shipped one; if it can, the copy is L35's redundant second copy, not L31's obligatory pair.

**Why it matters.** This corrects the example both lessons rest on, not their rules. L35's question ("must the second copy exist?") was right, and its own example answered it wrongly because the reason given was never tested against the arrow it actually forbids. L31's rule still governs copies that genuinely must both exist, and the obligation set it asked for still stands as `LESSONS_SWEEP_WIRING`; but its named code pairs are no longer copies. A reader of L31 or L35 alone still meets the stale example, because canon is append-only by this command: read them together with this entry. **Bound (P0):** discipline only; nothing checks which import directions a copy-pair's stated reason rules out. **Honest trigger (P7):** the stale reason was found while applying L35 in `lessons-canon-root`'s PLAN ("Applied lessons", L35) and recorded in its `REVIEW.md` "Proposed lesson candidate".

**Provenance.**

- feature: `lessons-canon-root`
- commit: `54171c3d774038e6c9386d44e478d575df347311`
- source: .dev/features/lessons-canon-root/REVIEW.md § Proposed lesson candidate + .dev/features/lessons-canon-root/SHIP.md lesson: deferred
- promoted: 2026-10-20 via gated `/pharn-dev-memory-promote` (human-approved).

## L78 — A mechanical path rewrite needs a dated-record exclusion class, not only a file list — a line that records a past measurement or state keeps the path it was true of

type: process · concepts: [relocation, sweep-scope, dated-record, migration, false-record]

**Lesson.** A relocation sweep that rewrites every root-anchored mention of a moved path treats every line as present-tense text. Some lines are records of the past: a probe table that says which payload a hook denied, an audit fixture ("a Bash edit of LIMITS.md read CLEAN"), a legacy constant naming where an old version left a leftover, a "before 6.x" comment. Rewriting their path makes each one false while it still looks well formed — the probe table reports a verdict its input could not have produced, and the legacy constant names a path no version created, so the cleanup that keys on it goes dead. In pharn-footprint-move the file-level exclusions (`.dev/features/**`, merged CHANGELOG entries, dated measurement files) held, and the rewrite still produced four false records inside otherwise-current files; three independent reviewers found them, not the suite. The remedy is a class in the rewrite rule set, decided per LINE: a line that records a measurement, a probe, a dated state or a legacy path keeps the path it was true of and gains a migration label on the same line (so a line-based acceptance grep can exempt it), instead of being rewritten to the new path.

**Why it matters.** A false record looks exactly like a correct one: a well-formed table row, a constant that parses, a comment that reads fine. Nothing in the suite checks a record for truth, so the defect passes every gate. Records are also what later readers cite as evidence (one of these sat in a trusted doc), so the falsehood propagates. The cost of the remedy is one judgment per hit, which the per-hit record [[L75]] already asks for.

**Provenance.**

- feature: `pharn-footprint-move`
- commit: `2ae9f0241a089578a62835c4449c537e6f09a47e`
- source: .dev/features/pharn-footprint-move/REVIEW.md § Proposed lesson candidate + § Advisory findings (LIMITS §7, reconciliation-record.md:39, stage-regress-core.mjs:94)
- promoted: 2026-10-25 via gated `/pharn-dev-memory-promote` (human-approved).

## L79 — A "cannot omit" claim over an output built from .pharn/ state must name the write tools, not only Bash

type: contract · concepts: [overclaim, run-state, mirrored-state, writes-scope]

**Lesson.** When tested code builds an output — a commit paragraph, a report line — from a file under `.pharn/`, the output is only as fixed as that file. `.pharn/**` is writable by the Write tool in every posture (`enforce-writes-scope.cjs`), `Bash` reaches it too, and reconcile never sees it, because it is git-ignored. So a sentence saying "the record and the commit cannot leave out X" holds only while that file is unaltered. In `loop-isolation-stop` the claim reached four places (`.claude/commands/pharn-loop.md`, the LIMITS/THREAT-MODEL drafts, `docs/guarantees.md`, and the PLAN's own amendment A1), and every stage before review was green over it. Remedy: when a claim's evidence is a `.pharn/` file, state its bound in terms of the write tools as well as `Bash`, and say whether a mismatch gates anything — here the record check's RED did not gate the commit.

**Why it matters.** It is [[L65]]'s mechanism (a pin is only as strong as the scope around its record) reaching a claim in shipped text rather than a gate: no checker reads the sentence, so it survived plan, grill, build, regress and verify and fell only to an independent review that parsed a hand-written witness. **Bound (P0):** discipline only; nothing checks the wording of a claim against where its evidence lives. **Honest trigger (P7):** one increment, four occurrences, found by `/pharn-dev-review` before merge.

**Provenance.**

- feature: `loop-isolation-stop`
- commit: `7e71753ce2ba3ed7493264d5e7a2430d45a46440` (working-tree build on this commit; uncommitted at promotion time)
- source: .dev/features/loop-isolation-stop/REVIEW.md F1,F2,F3,F4
- promoted: 2026-10-25 via gated `/pharn-dev-memory-promote` (human-approved).

## L80 — L41 recurs through a fixture's environment: when every fixture copies the dev repo's own configuration, an install's default posture is tested by nothing

type: process · concepts: [test-blindspot, default-values, fixture-environment, lesson-recurrence, floor-escalation]

**Lesson.** [[L41]] named a default every test OVERRIDES. This is its sibling: a setting every test INHERITS, and it lives in the fixture's environment (an ignore file, a config file), not in a function parameter, so a reading of the code under test never shows it. `check-bash-reconcile.test.mjs`'s `makeRepo()` and `reconcile-baseline.test.mjs` both default to a `.gitignore` that ignores `pharn/.run/`, and so does this repository's own `.gitignore`. Neither the suite nor dogfood ever ran reconcile over a tree where PHARN's run state is visible to git. In an installed project it was visible, and a correct build failed verify on 55 escapes, 54 of them under `pharn/.run/` (#408). Remedy: when a floor check's answer depends on the host project's configuration (ignore rules, config files, the install posture), at least one fixture must take the posture of an install that never touched that configuration, and the dev repo's own configuration must not be the fixture default.

**Why it matters.** It is L41's second occurrence, which is [[L20]]'s bar for giving the remedy a floor check (for example, a test pin that every reconcile fixture asserting state-root behaviour passes its `.gitignore` explicitly). Every new checker that reads git's ignore rules reuses the same fixture helper, so it would recur. **Bound (P0):** discipline only; nothing checks which posture a fixture takes, and this entry adds no checker.

**Provenance.**

- feature: `reconcile-state-root`
- commit: `ea11383a65ce3901f4867ce34025ba1ffaac2530`
- source: .dev/features/reconcile-state-root/REVIEW.md § Proposed lesson candidate; .dev/features/reconcile-state-root/PLAN.md § The failure
- promoted: 2026-11-02 via gated `/pharn-dev-memory-promote` (human-approved).

## L81 — A test that copies a hand-picked list of floor modules into a scratch tree holds a second copy of their imports — a new import breaks it with no edit to the test

type: floor · concepts: [test-fixtures, scratch-tree, copy-list, dependency-set, second-copy]

**Lesson.** A test that builds a scratch tree by copying NAMED modules (to run a checker against a fixture, or to mutate one module and run it) carries the copied modules' import closure as a hand-written list. Nothing ties that list to the imports, so the first new import in any copied module breaks the test with `ERR_MODULE_NOT_FOUND`, in a file the change never touched. Measured in 7.2.0: `607d82c2` (#407) made `validate.mjs` and `count-lenses.mjs` import the new `capability-files-core.mjs`, and 12 tests in three files failed (`lens-groups.test.mjs`, `render-review-assignments.test.mjs`, and `validate.test.mjs`'s CHECK 6 mutation control, whose mutant then exited 1 instead of 0). The fix, `0b18864b`, added the file to each list by hand. Remedy: copy the whole directory (as `check-ac-style.test.mjs` does), or derive the list from the modules' own `import` lines, never a hand list; a mutation control that writes one module alone into a temp dir has the same defect.

**Why it matters.** It is [[L35]]'s second copy, hidden in a test: the import list lives once in the module and again in each test that copies it. It is not the first occurrence: `cost-transcript-hostile-values` found `transcript-core.test.mjs`'s `mutantCore()` writing one module alone into a temp dir, so a new import broke its mutant controls. By [[L20]]'s bar a floor check is now eligible, for example a test that every scratch-tree copy list covers its modules' static imports. **Bound (P0):** discipline only; this entry adds no checker, and the hand-added entries in `0b18864b` are still hand lists.

**Provenance.**

- feature: `ac-tests-style-gate`
- commit: `ea11383a65ce3901f4867ce34025ba1ffaac2530`
- source: .dev/features/ac-tests-style-gate/REVIEW.md § Proposed lesson candidate; .dev/features/ac-tests-style-gate/PLAN.md § Notes — mid-run fast-forward and re-anchor
- promoted: 2026-11-02 via gated `/pharn-dev-memory-promote` (human-approved).

## L82 — L14's reason was Perl's `$`, not JavaScript's — the guard-first rule holds because validators trim before the anchored regex

type: floor · concepts: [regex-anchoring, control-char-guard, lesson-correction, live-measurement]

**Lesson.** In JavaScript, `$` without the `m` flag matches only at end of input: `/^P[0-7]$/.test("P2\n")` is false (measured, Node 24). L14 said it is true, and three floor comments repeated it. The hole L14 guards is real but sits elsewhere: a validator that `.trim()`s or line-splits before its anchored regex (`/^P[0-7]$/.test("P2\n".trim())` is true), which is exactly what L14's own `RULE_ID_OK` does. Keep the guard first; state that reason, and measure a regex claim before promoting it.

**Why it matters.** This corrects the reason [[L14]] gives, not its rule: the control-char guard still runs first, and it is load-bearing exactly where a value is trimmed or split before the anchored regex. The false reason had spread into `lessons-index-core.mjs`, `mark-phase.mjs` and `merge-findings.mjs` comments (corrected in 7.3.0). Canon is append-only, so L14's bytes stay: read it together with this entry, as [[L35]] is read with [[L77]]. **Bound (P0):** discipline only; nothing checks a regex claim in canon against a measurement.

**Provenance.**

- feature: `lesson-heading-parser`
- commit: `5a307fb7bcdef7e5ed20fdeb01cd9c7999802bb2`
- source: .dev/features/lesson-heading-parser/REVIEW.md R6
- promoted: 2026-11-03 by the maintainer's owner-run docs script for the 2026-11-03 audit batch (the candidate was validated with `.dev/floor/check-provenance.mjs`; not a `/pharn-dev-memory-promote` run).

## L83 — A refusal added at a later stage must be surfaced at the earliest stage that pins the input it refuses

type: process · concepts: [stage-seam, refusal-path, early-detection, writes-scope]

**Lesson.** 7.3.0 taught set-writes-scope.cjs to refuse instruction files (and, in an installed project, PHARN's own surface) from a plan, and /pharn-plan documented the refusal. /pharn-spec, which pins the acceptance criteria that decide what a plan must write, was not updated. On 2026-11-10 an installed project's /pharn-spec --model-approve pinned a SPEC whose AC-13 required correcting CLAUDE.md; no plan could scope that write, and the run found out only at the plan stage and stopped S10 after about 17 minutes, 33 requests and 6.2M cache-read tokens. Remedy: when a stage gains a refusal, list the earlier stages that commit to the input it refuses (here the SPEC that pins criteria) and give the earliest one a check that asks the refusing owner itself, never a copy of its rule (7.4.0: check-spec-unscopable.mjs runs the setter's --check).

**Why it matters.** A refusal that fires late spends a whole run on input that was fixed at an earlier, cheaper point; [[L1]] asks a plan to scope the docs an increment makes stale, and this asks the same of the stages before a new refusal. Asking the owner keeps one copy ([[L35]]). **Bound (P0):** discipline only; nothing lists which stages consume an input a refusal judges.

**Provenance.**

- feature: spec-unscopable-criteria
- commit: 1b4271ea2dd84a1d3943b1e11609b73f07e05018
- source: .dev/features/spec-unscopable-criteria/REVIEW.md § Proposed lesson candidate; .dev/features/spec-unscopable-criteria/PLAN.md § The failure
- promoted: 2026-11-10 via gated `/pharn-dev-memory-promote` (human-approved).

## L84 — A feature whose only effect is a branch off a safe default needs a test that takes the branch on realistic input — the default makes a dead branch read as 'nothing to do yet'

type: floor · concepts: [safe-default, validator-reuse, test-blindspot, partial-state]

**Lesson.** 7.5.0's early entry read (`entry-gates.mjs --peek`) reuses `validateStamp` to judge run-gates' in-progress record. As planned, the view kept the record's `required` list, so `validateStamp`'s final `coverageGap` check refused every real partial run, and `--peek` would have printed `continue` — its safe default — on every call. No gate would have gone red: `continue` is also the correct answer whenever no gate has failed yet, so a dead branch and "nothing to do yet" print the same thing. Remedy: when an optional or early path falls back to a safe default, write one test that builds the realistic input (here, a state with required gates that have not run) and asserts the non-default outcome; and when a validator is reused on partial input, read its whole rule list for the conditions a partial input cannot meet.

**Why it matters.** The grill caught it by reading the validator, and a mutation at build confirmed it: dropping the `required` narrowing fails three tests. Without either, the feature would have shipped doing nothing while every gate stayed green. Neighbours: [[L34]] (an assertion set over an empty domain says nothing), [[L41]] (a default every test overrides is exercised by nothing), [[L60]] (non-vacuity is per asserted property). This is their shape arriving through a fail-safe fallback.

**Provenance.**

- feature: entry-verdict-early-read
- commit: ba7b5bb256bf4c7647cfd3cf253ec9a5c5e885d9
- source: .dev/features/entry-verdict-early-read/GRILL.md § Inline — guarantee audit / evals (the P6 blocking finding); .dev/features/entry-verdict-early-read/REVIEW.md § Proposed lesson candidate
- promoted: 2026-11-10 via gated `/pharn-dev-memory-promote` (human-approved).

## L85 — Re-anchoring after merging origin/main mid-ship drops the build's own writes out of reconcile's window — keep the anchor and let `merged` take upstream's bytes

type: scoping · concepts: [reconciliation, upstream-merge, re-anchor, reconcile-window, false-record]

**Lesson.** Since 6.52.0 `check-bash-reconcile.mjs` lists a would-be escape whose bytes are the ones HEAD merged in from upstream under `merged` (`pharn/pharn-contracts/reconciliation-record.md` §2a), so merging `origin/main` into a branch whose epoch is open needs no re-anchor. A re-anchor hashes the working tree into a new baseline, so every write made before it, committed or not, leaves the window verify reconciles. Measured in CORE-314 (`delegated-signoff-2026-11-23`): `origin/main` moved four times. After the first two merges the run re-ran build Step 0 (setter, then `--anchor`), as its batch brief said, and verify's reconcile read `CLEAN` with `reconciled: 0`, while the record's P0 section first named reconcile among the checks over the build's two files. After the last two merges it kept the anchor, and reconcile listed all 24 upstream paths under `merged` with no escape. Remedy: after merging `origin/main`, keep the anchor. When a merge brings bytes `merged` cannot classify — a commit that is not upstream's, such as a fast-forward onto a local sibling commit, or a hand-resolved conflict on an out-of-scope path (§2a's "stays RED by design") — the escapes are real verdicts: land the change upstream first, or revert and re-apply it, and never re-anchor to absorb them ([[L68]]). If a re-anchor happens anyway, the record says which writes the window no longer covers.

**Why it matters.** The re-anchor fails nothing: it narrows what reconcile saw without a sound, so a record can name a reconcile its window never held, as CORE-314's did until its review caught it. Nothing reads a record for which writes the window covered. It is the same window as [[L68]] (a human write must land outside it), seen from the other side: there an outside write would enter the window, here the build's own writes are pushed out of it. [[L48]] is the scope half of the same epoch (a scope set after the anchor is invisible to it), and [[L17]] is the failure class §2a was built against. **Bound (P0):** discipline only; no checker compares a verify's reconciled set with the paths the build wrote. **Trigger (P7):** observed once, in CORE-314; that run's lesson step could not ask from a subagent, and the maintainer asked for the promotion in chat on 2026-11-23.

**Provenance.**

- feature: delegated-signoff-2026-11-23
- commit: 8d626cae3b6fffbc10289e4ef84214fa3e432a4d
- source: .dev/features/delegated-signoff-2026-11-23/REVIEW.md § Proposed lesson candidate and its first advisory finding; .dev/features/delegated-signoff-2026-11-23/VERIFY.md § Orchestration notes
- promoted: 2026-11-24 via gated `/pharn-dev-memory-promote` (human-approved).

## L86 — An apparatus-only change can still break the download — what decides whether a change can break installs is the archive's bytes, not the dev/product split

type: process · concepts: [source-archive, install-path, dev-product-boundary, apparatus-only, non-file-entry]

**Lesson.** pharn-cli installs by downloading the whole codeload tarball of a ref and unpacking it with its own extractor (`src/lib/tar-extract.ts`), which judges every entry of the archive and refuses the whole tarball on the first one it does not accept, such as a symbolic link. So every tracked entry ships in the download, whatever the dev/product split says about it: `.dev/**`, `.claude/skills/**` and every other apparatus path included. "Ships nothing" (no `SKILLS_VERSION` bump, outside `pharn-install.json`'s install roots) is a statement about which bytes an install KEEPS, not about which bytes it must UNPACK. Measured in CORE-380: `ace51362` (#491, "chore(deps): bump pharn-dev/pharn-ci from 0.11.0 to 0.12.0") committed one git symlink (mode 120000), `.claude/skills/security-audit`, pointing into the gitignored `.agents/skills/`, and `04a11bcc` (#495, "chore: add pharn-ci agent skills") committed six more beside it. Both were correctly classed apparatus-only and bumped nothing, but the extractor refused all seven entries (`UNSUPPORTED_TYPE`, type '2'), so every `pharn init` and `pharn update` failed and releases v7.25.3, v7.25.4 and v7.25.5 could not be installed; v7.25.2 was the last good one. Every CI gate passed, because none of them built the archive. A tool-installed file is the likely carrier: a skills installer or a generator can write a symlink or another non-file entry that no human typed. Remedy: before merging a change that adds or changes tracked entries, judge it by what the archive would hold, and let the gate that now holds this decide — `npm run check:archive` (`.dev/floor/check-source-archive.mjs`, inside `npm run check` and CI's "Source-archive check" step since CORE-383), which builds `git archive` the way codeload serves it and walks it with a port of the extractor's rules. The contract it checks is `docs/install-manifest.md` `## The source-archive contract`. CORE-381 (7.25.6) replaced the seven symlinks with pinned regular-file copies.

**Why it matters.** The dev/product boundary answers "does this change what an install keeps, so must it bump?" — `check:surface-bump` and the install-manifest generator are built on it, and both stayed silent here because they were right to. Reading that answer as "this cannot affect users" is what let three releases ship uninstallable. Nothing in the repo exercised the download path until the archive gate existed, the same shape as [[L80]]: the path a user's install takes was tested by nothing. **Bound (P0):** `check-source-archive.mjs` is a port of pharn-cli's extractor rules at a pinned pharn-cli commit, not the CLI itself, and its gzip size is Node's, not codeload's; a rule the CLI adds later is not seen until the port is updated. **Trigger (P7):** a real failure, CORE-380 (three uninstallable releases).

**Provenance.**

- feature: core-381-skill-symlinks
- commit: 918680e6dfe2a86020f3ec38296079789e9c0290
- source: .dev/features/core-381-skill-symlinks/REVIEW.md § Proposed lesson; .dev/features/core-383-archive-check/PLAN.md § Trigger (P7); .dev/features/core-383-archive-check/ARCHIVE-RUNS.md § `v7.25.5` — RED and § `v7.25.2` — GREEN
- promoted: 2026-11-25 via gated `/pharn-dev-memory-promote` (model-accepted under the maintainer's delegation).

## L87 — A command sentence can be pinned verbatim by a test outside the plan's ## Files — before planning a command edit, match every sentence it changes against the test files

type: process · concepts: [command-prose, pinned-text, plan-shape, test-blindspot, false-red]

**Lesson.** CORE-398 (`loop-entry-peek-before-spec`) planned a third entry-gate peek in `/pharn-loop` and listed the command, its close part and the one test that pins the peek wiring (`entry-gates.test.mjs`). The build also reworded the close-part pointer sentence ("(Step 1a and Step 2 name them)" gained "Step 3's first peek"), an edit the plan did not list. `.dev/floor/command-family.test.mjs` pins that sentence verbatim in `POINTER_PINS`, and it was outside `## Files`, so the build could not fix it and nothing before regress looked: the run stopped at `/pharn-dev-regress` (`verdict: regressions`, one pass→fail flip) after a full build, and a re-plan added the test. The plan had grepped the PEEK wording it meant to change, by phrase, and so found the one pin it expected; the sentence it changed in passing was the one that was pinned elsewhere. Command prose is pinned word for word by many suites (`command-family`, `command-hygiene`, `entry-gates`, `stage-load-budget` and more), which are the floor's way of holding prose a model executes, so any reworded sentence can be another file's assertion. Remedy: before planning a command edit, list every sentence the edit will change (for a build already done, the `-` lines of `git diff -U0 -- .claude/commands`) and match each against the tracked `*.test.*` files, for example by 40-character windows; every test that holds one goes into `## Files` with the reason, or the sentence stays as it is. The re-plan did exactly that, and only the one pin turned up.

**Why it matters.** Pinning prose word for word is how the floor holds text a model executes, so the set of suites that pin command prose grows with every increment, and none of them is visible from the command file. Distinct from [[L36]] (an enumeration's closure) and [[L69]] (parsing `## Files`): here the plan's file set was well formed and still missed a file that asserts on its text. **Trigger (P7):** one real STOP, caught by regress before merge; promoted at the human's explicit choice at the ship-stage lesson gate.

**Provenance.**

- feature: loop-entry-peek-before-spec
- commit: 94347bc8c0d82e4ead431d0bb5d8f4ff12e895bd
- source: .dev/features/loop-entry-peek-before-spec/REGRESSION.md § History — the first run of this plan (STOP); .dev/features/loop-entry-peek-before-spec/PLAN.md § Re-plan (2026-11-26, after a RED-verdict STOP at regress)
- promoted: 2026-11-26 via gated `/pharn-dev-memory-promote` (human-approved).

## L88 — L68 recurred with its remedy followed — a human-only patch script handed over before verify passes gets run at once, so the script must refuse until verify has passed

type: process · concepts: [human-only-patch, reconciliation, trusted-docs, lesson-recurrence, sequencing]

**Lesson.** CORE-397 (`loop-host-execution-consent`) needed one sentence in `pharn/LIMITS.md`, a human-only trusted doc. The PLAN followed [[L68]] to the letter: it said WHEN ("before build Step 0 or after verify"), and the human was told at GATE 1. After GATE 2 the human chose "fix review nits first" and asked for a patch script. The script was handed over while regress and verify were still to run, with "run it after verify" in the reply, and it was run at once. Verify run 3's `reconcile` then read `ESCAPE` on `pharn/LIMITS.md` (`denied_by: protect-trusted-paths.cjs`); committing the edit did not clear it, because reconcile judges the anchor→verify window and has no attribution. The repair cost a `git reset --soft`, a restore of the doc to main's bytes, a regenerated manifest, a fourth regress and a fourth verify, then a second hand-over of the script after PASS. L68's remedy is an instruction to people — plan the timing, tell the human — and a script that is ready to run is run when it arrives, whatever the message around it says. Remedy: a human-only patch script is handed over only after `/pharn-dev-verify` reads PASS, and the script itself refuses unless the feature's `verify-report.json` reads `PASS` (so an early run fails loudly instead of landing in the window); when a human asks for the script earlier, say it will come at PASS rather than handing over a runnable one.

**Why it matters.** Each recurrence of L68 costs a full regress + verify cycle on a correct change, and the escape is a real floor verdict, so the only ways past it are a revert, a human-overridden FAIL, or the forbidden re-anchor. Distinct from [[L68]], which says to plan WHEN: here the timing was planned and stated, and the hand-over is what broke it. **Trigger (P7):** one real STOP (verify run 3 FAIL, `reconcile`), repaired by revert-and-reapply; promoted at the human's explicit choice at the ship-stage lesson gate.

**Provenance.**

- feature: loop-host-execution-consent
- commit: 76188fa152ccca159811848bef3b3ed947ea521f
- source: .dev/features/loop-host-execution-consent/REVIEW.md § Lesson candidate (proposed, not canon); .dev/features/loop-host-execution-consent/VERIFY.md § History — Run 3
- promoted: 2026-11-26 via gated `/pharn-dev-memory-promote` (human-approved).

## L89 — A human-only patch landed before build Step 0 must also sit at or below regress's base — the regress scope check has no attribution either

type: process · concepts: [human-only-patch, regress-base, attribution, sequencing, lesson-recurrence]

**Lesson.** CORE-625 (`guard-exec-wiring`) followed [[L68]] and [[L88]]: the maintainer's `.claude/settings.json` and `pharn/LIMITS.md` patch was applied and committed on its own (`3532024a`) before `/pharn-dev-build` Step 0 anchored, so `reconcile` read CLEAN. But the PLAN, approved at GATE 1, also pinned `/pharn-dev-regress --base b89bb3b2` — the commit BELOW the patch — to keep the base's `tests` gate green. At that base, `check-regress.mjs scope` computes every path changed since the base, and `.claude/settings.json` was changed and not in the build's `## Files`, so the maintainer's own patch would have been reported as the build escaping its scope: a scope exit 1, a STOP. `--feature` exempts only the four trusted docs and the feature's own artifacts, never another human-only path. It was caught only by reading `check-regress.mjs` before running it, and the run used the command's own default base (`HEAD`, the patch commit). Remedy: when a plan lands a human-only patch before Step 0, its regress base is that patch commit or later — never a commit below it — and a worry that the patch makes the base red is answered by the per-test comparison and by the patched area's tests being inside the feature, not by moving the base down.

**Why it matters.** [[L68]] and [[L88]] sequence a human-only patch against reconcile's anchor→verify window. Regress has a second checker without attribution, keyed to a different reference point (its base, not the anchor), and a correctly sequenced patch still trips it when the plan moves the base below it. Distinct from both: here the timing was right and the hand-over was right, and the base choice is what would have broken it. **Trigger (P7):** no STOP occurred. The plan's choice was caught by reading the checker before running regress. Promoted at the human's explicit choice at the ship-stage lesson gate.

**Provenance.**

- feature: guard-exec-wiring
- commit: 3532024a622ea60d27ef0bffe6284fb97ebc5f26
- source: .dev/features/guard-exec-wiring/REVIEW.md § Proposed lesson candidate; .dev/features/guard-exec-wiring/REGRESSION.md § Base (Deviation from the PLAN)
- promoted: 2026-11-30 via gated `/pharn-dev-memory-promote` (human-approved).
