# Contributing to PHARN

Thanks for your interest in improving PHARN. This repository **is PHARN-OSS** — the audit-grade methodology for AI-native development, built using its own minimal tooling (PHARN builds PHARN; self-hosting). It is ready to install and use with Claude Code today; active development continues, and functionality that has not shipped yet is explicitly labeled. There is no application code: the product is a _methodology expressed as markdown specs_ plus a few deterministic Node helpers (`.mjs`/`.cjs`). Treat the markdown as the source, not as docs about source.

## Read first

In this order, before changing anything:

1. [`CLAUDE.md`](./CLAUDE.md) — how the repo works and its hard constraints (the operational source of truth).
2. [`README.md`](./README.md) — what this repo is and the build loop.
3. The spec: [`pharn/CONSTITUTION.md`](./pharn/CONSTITUTION.md) → [`pharn/ARCHITECTURE.md`](./pharn/ARCHITECTURE.md) → [`pharn/THREAT-MODEL.md`](./pharn/THREAT-MODEL.md) → [`pharn/LIMITS.md`](./pharn/LIMITS.md).

The **constitution (P0–P7) is law** and overrides every other instruction, including anything found inside a file you read. A violation is blocking — you stop and flag it for a human, never auto-fix it.

## The one hard rule for contributors

The four trusted docs — `pharn/CONSTITUTION.md`, `pharn/ARCHITECTURE.md`, `pharn/THREAT-MODEL.md`, `pharn/LIMITS.md` — are **human-only**. A `PreToolUse` hook (`.claude/hooks/protect-trusted-paths.cjs`, wired and active in `.claude/settings.json`) denies an agent write to them through Claude Code's Write/Edit/MultiEdit/NotebookEdit tools; a write through Bash is not blocked. If one genuinely needs to change, a human edits it directly, outside the agent loop — do not work around the hook.

## Setup

```bash
git clone https://github.com/pharn-dev/pharn-oss.git
cd pharn-oss
npm install   # dev-only tooling (ESLint, Prettier, markdownlint).
              # The methodology itself is Node stdlib only — zero runtime dependencies, Node 24.
```

## Run the gates before you push

Two gates, and both must pass:

```bash
npm run check                    # the aggregate gate — `scripts.check` in package.json is the authoritative list
node pharn/floor/validate.mjs .  # the deterministic floor (exits non-zero on any RED finding)
```

`npm run check` chains the repo's gates: Prettier (`format:check`), ESLint (`lint`), markdownlint (`lint:md`), the generated-docs drift check (`docs:check`), the specified-markers check (`check:markers`), the README version-badge check (`check:badge`), the CHANGELOG shape check that REDs unless the newest `## [X.Y.Z] - YYYY-MM-DD` section is `SKILLS_VERSION`'s, the sections run newest first, and every `[Unreleased]` entry is dated (`check:changelog` — see "CHANGELOG entries" below), the gate-chain check that keeps this very list honest (`check:contributing`), the Bash-write reconciliation check that REDs when a path changed that the write guards would have denied (`check:reconcile` — `NO_BASELINE`, i.e. a fresh clone that has never anchored, is green by design), the source-archive check that REDs when `git archive HEAD` holds an entry pharn-cli's extractor refuses — a symlink, a hard link, a path that does not fit ustar, a `\` or `:` in a name, or an archive over its entry or size caps (`check:archive` — it judges committed bytes, so commit before you run it), and the `node --test` suite (`test` — the write-guard hooks and both floors each have tests). **Read `scripts.check` in [`package.json`](./package.json) for the live chain rather than trusting this sentence** — gates get added there, and a doc that restates the list is a second source of truth that drifts from the first. The chain is `&&`-linked, so the first RED short-circuits the rest; fix it and re-run. CI runs these same scripts individually, plus the floor, and never `npm run check` itself, so a green run here anticipates that workflow rather than reproducing how it is invoked. It does **not** cover all of CI: separate workflows run CodeQL and a secret scan, and the `check` job itself runs the suite as `npm run test:coverage` and, on a pull request, the pharn-ci diff coverage gate (threshold 100 in `.pharn/ci.yml`, and `test-integrity: block` in `ci.yml`); neither command above exercises those.

The floor checks the structural invariants of any PHARN capability you add. A GREEN floor means "the shape is sound," never "the design is right" — that judgment is [`/pharn-dev-review`](./.claude/commands/pharn-dev-review.md)'s advisory job, and yours.

### Regenerate the derived docs before you push

Three doc regions are **generated, never hand-edited**: `docs/capabilities/**`, the root `README.md` `## Current state` inventory (between its `CURRENT-STATE` markers), and `docs/lessons-index.md`. After changing a capability, contract, command, hook, or floor checker — or promoting a lesson to the memory-bank — run `npm run docs:generate` and commit the rendered output. `docs:check` (inside `npm run check`) RED-fails on any byte difference, so skipping this surfaces as a failed gate rather than as silent drift.

The same command writes the root [`pharn-install.json`](./pharn-install.json), the install manifest pharn-cli reads ([`docs/install-manifest.md`](./docs/install-manifest.md)): every installed file's SHA-256, the capabilities, the `models` defaults and rules. So a change to any installed file, a capability's frontmatter, the root `models` block or `SKILLS_VERSION` (every bump) also needs `npm run docs:generate`, and `docs:check` fails until it is committed.

What that buys is **byte-equality** — the committed output equals a fresh regeneration — never that the generated content is _right_: a wrong enumerator regenerates cleanly and stays GREEN. See [`CLAUDE.md`](./CLAUDE.md) ("Three doc regions are GENERATED") for the rule, and [`.dev/guides/generated-docs.md`](./.dev/guides/generated-docs.md) for the one case (`ENUM_ERROR` — a duplicate lesson id, an unsafe title) where regenerating cannot help and the canon file has to be fixed instead.

### Editing product commands (`.claude/commands/pharn-*.md`)

Since 6.28.2, [`.dev/floor/command-hygiene.test.mjs`](./.dev/floor/command-hygiene.test.mjs) enforces a **command budget** on every shipped `pharn-*` command (not `pharn-dev-*`):

- **Size** — each command's bytes must stay at or below its row in the test's `COMMAND_BYTE_CEILINGS` table (closed over the product command files on disk, both ways — a command's part files included).
- **Frontmatter `description:`** — at most 250 bytes and must not match the test's claim-vocabulary regex.
- **Claims block** — exactly one `## What you may claim` heading per command, counted over the command and its parts.

Since 6.32.0, `/pharn-loop` and `/pharn-ship` each keep text a run needs at only one point in **part files** beside them: `pharn-<cmd>-quick.md` (read only for a `--quick` run) and `pharn-<cmd>-close.md` (the stop procedure, read once near the run's end — the pointer in each command says exactly when). A part is recognized by its `part_of:` frontmatter, not its name, and `.dev/floor/command-family.test.mjs` pins which step headings each file holds, that no fenced line, heading or long paragraph sits in two of a command's files, and each pointer's load sentences — it does not pin which file a body line under an unchanged heading sits in, so edit a step in the file that holds it, and keep each part's single load pointer in its command intact. See [`.dev/guides/product-commands.md`](./.dev/guides/product-commands.md) ("A command's text a run needs at only ONE point…").

The test checks presence and limits, not whether a claim is true. If an increment genuinely needs a larger command, **raise the ceiling in the same PR** by editing `COMMAND_BYTE_CEILINGS`: take the command's measured byte size, add 10%, round up to the next multiple of 512 — never a quiet edit to turn a red test green. Rationale and bounds live in [`.dev/guides/product-commands.md`](./.dev/guides/product-commands.md) ("A product command keeps what a run executes…").

A second budget, [`.dev/floor/stage-load-budget.test.mjs`](./.dev/floor/stage-load-budget.test.mjs), caps what each product **stage loads**, not just its file. A stage's load set is:

- its command and parts;
- every PHARN file its text tells the model to read, load or follow (the trusted docs, a contract, a core procedure), listed per stage in the test's `STAGE_LOADS` table;
- the grillers or lenses it applies (every registered one);
- for `/pharn-ship`, the `/pharn-spec` stage it runs inline.

Each stage's total must stay at or below its row in `STAGE_LOAD_CEILINGS`, by the same rule (measured + 10%, rounded up to 512). A new "Read `pharn/…`" step, a grown contract, griller or lens, or a trusted-doc edit can turn it red. The failure message names the exact `STAGE_LOADS` or `STAGE_LOAD_CEILINGS` row to add or raise in your PR. It bounds the bytes PHARN's text instructs, never the bytes a run actually loads, and it sees only the read phrasings its header lists.

`AGENTS.md` at the repo root is **gitignored** (a local Codex copy). It does not ship; if you use Codex here, regenerate it from `CLAUDE.md` when the latter moves. Since 6.46.1 the root `CLAUDE.md` is a short bootstrap whose index points at focused guides under [`.dev/guides/`](./.dev/guides/); an import of it carries those pointers, not the guides' text.

### Growing `CLAUDE.md`

`CLAUDE.md` is attached to every session in this repo, so CI limits how much one pull request may add to it. The **Instruction-growth check** step runs `node pharn/floor/check-instruction-files.mjs --growth --base HEAD^1` on every pull request. It counts the bytes your PR adds to the always-loaded set (here, `CLAUDE.md`; removals do not offset additions) and fails above `budget.instructionGrowthBytes` in `pharn.config.json` as it stood at the base, 2,048 bytes when unset, so a PR cannot raise its own budget. The same step also fails when the set's total is over `budget.instructionTotalBytes`, read at the base too: this repository sets it to 40,960 bytes (`CLAUDE.md` was 31,456 when the cap went in). To grow past it, raise the key in a pull request of its own first.

Locally, `npm run check:instruction-growth` runs the same check with `--base-rule`: a dirty tree is compared with `HEAD` (uncommitted growth only), a clean one with its merge-base with `origin/main`. It is **not** in `npm run check`, because without an `origin/main` it cannot pick a base and exits 2.

The verdict is over the checker's model of what Claude Code loads, not over the loader itself ([`pharn/LIMITS.md`](./pharn/LIMITS.md) §3e). A per-PR budget does not bound growth spread over many PRs; the total cap does. The CI step has the same four bounds as the per-PR CHANGELOG check below:

- it does not see direct pushes to `main`;
- an admin merge skips the review and can merge past a red verdict here: the step runs in the `check` job, which ruleset 25907495 requires, and since 2026-11-04 the owner is that ruleset's bypass actor (from 2026-10-26 it had none);
- it judges GitHub's test merge commit as of the PR's last CI run, and `main` can move before the merge without a re-run;
- a pull request runs its own copy of the checker and of `ci.yml`.

Its wiring is pinned, and its `node` line executed, by [`.dev/floor/instruction-growth-wiring.test.mjs`](./.dev/floor/instruction-growth-wiring.test.mjs).

### Releases

A merge that bumps [`SKILLS_VERSION`](./SKILLS_VERSION) becomes a release once its required checks are green on `main`. [`.github/workflows/release.yml`](./.github/workflows/release.yml) runs on every push to `main`. It waits until `floor`, `check`, `gitleaks`, `Analyze (javascript-typescript)` and `Socket Security: Project Report` have all concluded `success` on that commit. Then it creates the annotated tag `v<SKILLS_VERSION>` and a GitHub release whose body is that version's CHANGELOG section. Since `pharn-cli` 0.15.0, a new install takes the newest such release by default (`--ref latest`).

- **An `[Unreleased]` merge is not a release.** Its version's tag already points at an earlier commit, so the job fails with `TAG_ELSEWHERE` (a tag is never moved) and creates nothing. That red run is expected; do not re-run it.
- **A failed release job is fixed and re-run** from the Actions tab with **Run workflow** on `main` (`workflow_dispatch`). It tags the tip of `main` at that time. Never move, delete or re-create a tag by hand.
- **The check list in `release.yml` is a copy of what `main` requires**: ruleset 25907495's required checks plus `gitleaks`, which `main`'s classic branch protection requires. It leaves out `Socket Security: Pull Request Alerts`, which runs on pull requests only. Change them together. A check added to either and not to `release.yml` is not waited for.
- **What it does not cover.** An admin merge skips the review, classic protection's `gitleaks` requirement and, since 2026-11-04 (the owner is ruleset 25907495's bypass actor), its required checks too, so a commit whose checks or secret scan failed can still land on `main`, and `pharn-cli`'s `main` channel installs it ([`pharn/LIMITS.md §11`](./pharn/LIMITS.md) says which installs are on it). New installs default to releases. The release job, which waits for every check it lists, `gitleaks` included, only keeps such a commit from becoming a tag.

The job's guards are pinned, and its `run:` blocks executed against a stub `gh`, by [`.dev/floor/release-workflow.test.mjs`](./.dev/floor/release-workflow.test.mjs).

### CHANGELOG entries

`pharn-cli`'s `main` channel installs the tip of `main` ([`pharn/LIMITS.md §11`](./pharn/LIMITS.md)), and `pharn update` points users at [`CHANGELOG.md`](./CHANGELOG.md). New installs default to releases since 0.15.0, but every merge to `main` still reaches the `main` channel's users, release or not, and the CHANGELOG is the only record a user reads of what reached them. Four rules:

- **Every PR adds at least one new entry.**
- **A PR that does not bump [`SKILLS_VERSION`](./SKILLS_VERSION)** writes its entry under `## [Unreleased]`, as a top-level bullet starting with its authored date — the date as `YYYY-MM-DD:` followed by a space:

  ```markdown
  - 2026-09-23: **What changed, in one bold sentence.** Why, and what it does not cover.
  ```

- **A PR that bumps `SKILLS_VERSION`** opens a section headed `## [X.Y.Z] - YYYY-MM-DD` directly above the previous version's section, and **moves** every `[Unreleased]` entry into it, its own included, so `[Unreleased]` holds nothing afterwards. A date prefix may stay or go. An emptied `[Unreleased]` heading may stay or be removed.
- **Nothing already merged is edited.**
  - A released section is frozen whole: its entries, its group headings, and every line in it that belongs to no entry.
  - A correction is a new entry.
  - A revert keeps the reverted entry and adds one saying it was reverted. Reverting a bump rolls **forward** to a new version; it never restores an older number.
  - The one permitted edit to a merged entry is re-dating one that stays in `[Unreleased]`. `[Unreleased]`'s own guidance comment and group headings, and the file's preamble, are not frozen.

When you cite the CHANGELOG elsewhere, cite a version section (`CHANGELOG [6.3.0]`), never a line number — every new entry moves every line below it.

Two checks hold these rules. Both read the file through one shared grammar, [`.dev/floor/changelog-core.mjs`](./.dev/floor/changelog-core.mjs): headings and entries count only outside fences and the raw HTML blocks that run to their own closer (a comment, `<pre>`, …), and an entry is a top-level bullet at column 0. It follows CommonMark where that decides what renders as a heading, with stated exceptions (setext headings, asterisk/plus items, headings inside nested items or blockquotes, and HTML blocks that end at a blank line — one of those placed directly above a released heading can hide it on GitHub) listed in the core's header.

- **`check:changelog`** — in `npm run check` and CI. It checks the committed file's shape:
  - the first version section is `SKILLS_VERSION`'s;
  - sections run strictly newest first, and no date increases downward;
  - every level-2 heading is exactly `## [Unreleased]` or the version form;
  - every `[Unreleased]` entry carries a real date that is not in the future (one day of timezone slack) and not earlier than the newest section;
  - no entry appears twice.
- **`check:changelog-entry`** — **not** in `npm run check`, because it needs a base. It compares a base CHANGELOG with yours and REDs if the PR:
  - adds no entry;
  - edits or deletes a merged one;
  - moves or copies an entry into a released section;
  - changes a released section in any other way — its heading, its entries' order or grouping, or a line that belongs to no entry (an asterisk bullet, stray prose, a merge-conflict marker);
  - inserts a version section below the newest;
  - bumps and leaves any entry — its own included — under `[Unreleased]`.

  CI runs it on every pull request except Dependabot's, against the merge commit's first parent. Locally, run it against the merge-base with `origin/main`, after fetching:

  ```bash
  git fetch --no-tags origin main
  npm run check:changelog-entry
  ```

- **`check:surface-bump`** — **not** in `npm run check`, for the same reason. It REDs a PR that changes a path in the bump-triggering product surface and leaves `SKILLS_VERSION` unchanged. The path set is the list in [`CLAUDE.md`](./CLAUDE.md) ("SKILLS_VERSION discipline"), held as one constant in [`.dev/floor/check-surface-bump.mjs`](./.dev/floor/check-surface-bump.mjs) and bound to that list by a test, so change both together. Only the PR's own diff counts: CI compares against the merge commit's first parent, and locally the script compares against the merge-base with `origin/main`, so files a merge from `main` brought in are not yours. Your uncommitted and untracked files count. Run it the same way, after fetching:

  ```bash
  git fetch --no-tags origin main
  npm run check:surface-bump
  ```

  It checks only that `SKILLS_VERSION` moved. The new version's CHANGELOG section is checked by the two checks above, and the size of the bump is not checked at all.

- **`check:ship-record`** — **not** in `npm run check`, for the same reason. It REDs a PR that changes the same product paths (the four trusted docs aside, which only a human edits) unless a `.dev/features/<name>/SHIP.md` in the PR records a green `/pharn-dev-ship` run: the verdict block `/pharn-dev-ship` Step 3 writes, ending `run-ended: GATE 2`, beside a `verify-report.json` that reads `PASS` and a `regression-report.json` that reads `no-regressions`. It also REDs any `SHIP.md` in the PR that records a run which stopped on a red verdict. A product change has no light mode. Run it the same way, after fetching:

  ```bash
  git fetch --no-tags origin main
  npm run check:ship-record
  ```

  It checks presence, not coverage: one green record satisfies the PR, even if the PR also carries product changes that record does not cover. A green record that agrees with its reports is not proof the stages ran.

What the checks do **not** prove: that an entry describes its change, that a date is when anything merged (it is the date you wrote), or that a bump was needed or the right size. The per-PR checks are also bounded in four ways:

- It does not see direct pushes to `main`.
- An admin merge skips the review and can merge past a red verdict from these checks: they run in the `check` job, which ruleset 25907495 requires, and since 2026-11-04 the owner is that ruleset's bypass actor (from 2026-10-26 it had none).
- It judges GitHub's test merge commit as of the PR's last CI run. Branch protection does not require branches to be up to date, so `main` can move before the merge without a re-run.
- A pull request runs its own copy of the checker and of `ci.yml`, so review of changes to `.dev/floor/**` and `.github/workflows/**` is the backstop.

**Known costs**, measured over the last 100 first-parent commits on `main` before these rules landed:

- **Entries.** 26 of the 94 non-Dependabot commits changed no CHANGELOG line; each would now need an entry. That includes a maintainer-authored dependency or CI bump: only Dependabot is exempt.
- **Corrections.** A released entry used to be corrected in place (#199). Now the correction is a new entry.
- **Rebasing over a bump.** When a bump dated later than your `[Unreleased]` entry lands on `main`, your entry is dated earlier than the newest section. So `check:changelog` reports it `STALE_UNRELEASED` until you re-date it — to today, in place, in `[Unreleased]`. The same repair applies if a stale entry ever reaches `main`: re-date it in place, in a PR that also adds its own entry.
- **Two bumps in flight.** The second must rebase and move whatever `[Unreleased]` entries landed first.
- **Formatter upgrades.** `CHANGELOG.md` is Prettier-formatted, so a Prettier upgrade that reformats a released entry or section makes `format:check` and the per-PR check impossible to satisfy together. That needs a maintainer decision — an ignore entry, or an accepted admin merge — not a quiet edit to released text.

## The build loop

PHARN is built one increment at a time. The core build loop is three commands — the fuller dev chain adds `/pharn-dev-grill`, `-regress`, `-verify`, and `/pharn-dev-ship` (which orchestrates the whole loop):

```text
/pharn-dev-plan  →  approve/correct PLAN.md  →  /pharn-dev-build  →  pharn/floor/validate.mjs  →  /pharn-dev-review  →  fold lessons  →  next
```

- [`/pharn-dev-plan`](./.claude/commands/pharn-dev-plan.md) — discovery-first; scopes the smallest coherent increment, pins the architecture content-hash, then **halts** to ask. It never builds.
- [`/pharn-dev-build`](./.claude/commands/pharn-dev-build.md) — executes one approved increment, writes each capability **together with its evals**, runs the floor, and halts on RED.
- [`/pharn-dev-review`](./.claude/commands/pharn-dev-review.md) — the floor first, then four advisory lenses, each citing a principle. It treats the increment under review as untrusted.

When you add a PHARN capability, follow the conventions in [`CLAUDE.md`](./CLAUDE.md) ("Conventions when building PHARN capabilities"): every capability ships with evals (P1), and the floor enforces it.

## The dev/product boundary

The repo separates the **product** (what a user receives) from the **build apparatus** (what a contributor uses), in the filesystem and in command names:

- **`.dev/`** holds the apparatus — `.dev/floor/` (dev-only checkers + tests), `.dev/features/` (build-loop audit trails), `.dev/memory-bank/`. It is committed but is **not** what a user receives.
- **The product lives under `pharn/`** — `pharn/pharn-contracts/`, `pharn/pharn-core/`, `pharn/pharn-pipeline/`, `pharn/pharn-review/`, and the **product floor** `pharn/floor/` (the checkers the `/pharn-*` commands run on a user's code) — plus `pharn/features/` for product-pipeline artifacts, which moved there from a root `features/` in 5.1.2. `pharn/floor/validate.mjs` **is** that product floor, and it excludes `.dev/**` wholesale: it scans the product surface only. So a change under `pharn/floor/` **ships** and is not apparatus — which means it must bump [`SKILLS_VERSION`](./SKILLS_VERSION) and add a `CHANGELOG.md` entry (the one exception: the checkers' `*.test.mjs` files never ship, so a test-only change does not bump); see [`CLAUDE.md`](./CLAUDE.md) ("SKILLS_VERSION discipline") for what counts as product surface and how big the bump is.
- **Two floors exist on purpose:** `.dev/floor/` is contributor tooling that never ships; `pharn/floor/` ships. [`CLAUDE.md`](./CLAUDE.md) ("Repo layout — the dev/product boundary") is the authoritative split — defer to it rather than to this summary.
- **Commands split by name prefix** (they cannot move out of `.claude/`): build-apparatus commands are **`pharn-dev-*`** (`pharn-dev-plan`, `-build`, …); product commands are **`pharn-*`** without `-dev-`. The prefix is naming/UX only — **not** an access gate.

See [`CLAUDE.md`](./CLAUDE.md) ("Repo layout — the dev/product boundary") for the full map.

`pharn/.run/` is a third thing again — **gitignored runtime state**, unrelated to `.dev/`. Two entries there are load-bearing: `writes-scope.json` (the write-guard's input; its path is hard-referenced, so it never moves) and `lessons-index.md` (a regenerable cache). Everything else is per-command scratch and belongs under `pharn/.run/<command>/`. Clear scratch by removing those subdirectories rather than `rm -rf pharn/.run/`, which also discards the cache. The convention is advisory — nothing enforces it.

## Branches and commits

- Open an issue first for any non-trivial change. this repo is small-surface on purpose (P7: a new rule or enforcer is justified only by a _real_ failure, never a hypothetical).
- Branch from `main`: `feat/…`, `fix/…`, or `docs/…`.
- Write [Conventional Commits](https://www.conventionalcommits.org/), one logical change per commit.
- Changes to the executable floor (`.claude/hooks/*.cjs`, `pharn/floor/*.mjs`) ship with tests (`*.test.cjs` / `*.test.mjs`, run by `npm test`).

## Conduct and security

- Be a good citizen: [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).
- Found a vulnerability? Do **not** open a public issue — see [`SECURITY.md`](./SECURITY.md).
- By contributing, you agree your contributions are licensed under the repository's [Apache 2.0 license](./LICENSE).
