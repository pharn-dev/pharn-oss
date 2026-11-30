# PLAN — hook-wiring-flags (Linear CORE-594, pharn-oss side)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L26, L37, L64, L88]
- increment: Propose the `pharn/LIMITS.md` text for what `pharn status` reports from pharn-cli 0.23.0 on
  (`"disableAllHooks": true` in a project settings file, a guard wired without `"onFailure": "block"`), as a patch a
  human applies after 0.23.0 is published. Nothing is applied here.
- layer(s): build apparatus (`.dev/features/hook-wiring-flags/`); root repo-meta (`CHANGELOG.md`). No product surface,
  so no `SKILLS_VERSION` bump (`CLAUDE.md`, "SKILLS_VERSION discipline": `.dev/**` and `CHANGELOG.md` do not bump).
- constitution_refs: [P0, P6, P7]
- mode: a small direct change, not a `/pharn-dev-ship` run (the orchestrator's classification). This file exists to
  declare the writes-scope (`set-writes-scope.cjs --from-plan`); there is no grill, build, regress or verify record.

## Trigger (P7)

pharn-dev/pharn-cli#450 (CORE-594) makes `pharn status` report both conditions, which makes `pharn/LIMITS.md §6`'s
"nothing PHARN ships checks either file" stale once 0.23.0 is published. The ticket asks for the replacement text and
for the case it describes (no sandbox profile, since none ships; CORE-587 is pending).

## Files

- `.dev/features/hook-wiring-flags/PLAN.md` — this file.
- `.dev/features/hook-wiring-flags/proposed/LIMITS.md.patch` — the proposed §6 and §7 change.
- `.dev/features/hook-wiring-flags/proposed/APPLY.md` — when and how to apply it, and each claim mapped to its source.
- `CHANGELOG.md` — one `[Unreleased]` entry.

## Lessons applied

- L26: the patch was checked with `git apply --check` inside this worktree, against `pharn/LIMITS.md` at the branch
  point, not against a copy outside the repository.
- L37: every bound in the patch was read off the pharn-cli source at the pull request head `8e9be88` (file and line
  in `APPLY.md`), not off the session summary of it.
- L64: the CHANGELOG entry names the bounds only as pointers and states no quantifier the patch does not.
- L88: no patch script is handed over; `APPLY.md` says to apply only after `npm view @pharn-dev/pharn version`
  prints 0.23.0, and the PR that applies it runs its own gates.
