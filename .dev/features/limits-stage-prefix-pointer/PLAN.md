# PLAN — limits-stage-prefix-pointer

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L68]
- increment: Ship the human-applied `pharn/LIMITS.md` §3g edit (CORE-598). The sentence that said the `pharn-stage`
  first request's size against `general-purpose` "is not measured in this document" now gives the 2026-11-23
  benchmark figure (33,011 against 60,207 tokens, 45.2% smaller), cites the record and states its bounds. The
  agent drafted the patch under `proposed/` and a human applied it with a patch script. This increment bumps
  `SKILLS_VERSION` to 7.29.1 (patch: a correction to shipped bytes), the README badge with it, adds the CHANGELOG
  entry and regenerates `pharn-install.json`, which records the SHA-256 of `pharn/LIMITS.md`.
- layer(s): version files, the install manifest.
- constitution_refs: [P0, P6]
- approval: NOT a `/pharn-dev-plan` output. It is a direct task (Linear CORE-598). The orchestrator, acting under
  the user's delegation, decided that the applied trusted-doc edit lands in this PR.

## Files

- `.dev/features/limits-stage-prefix-pointer/PLAN.md`
- `SKILLS_VERSION`
- `README.md`
- `CHANGELOG.md`
- `pharn-install.json`

## Applied lessons

- L68: the human-applied `pharn/LIMITS.md` edit is committed on its own, before the version bookkeeping, so the
  always-reconciled control surface compares against a committed blob rather than an uncommitted maintainer edit.

## Notes

- `pharn/LIMITS.md` is not in `## Files`: the agent never writes it. The human-applied post-image sha256 is
  `d94e4bdb5467f74f1f7176b9f878b168ae6ed1e2e1614ea5012c7f96be9e225a`. The orchestrator checked it after the user
  ran the script, and the agent checked it again before committing.
- `check:ship-record` exempts the four trusted docs (`HUMAN_ONLY`, `.dev/floor/check-ship-record.mjs`), and the
  other paths here are repo-meta, so this direct task needs no `/pharn-dev-ship` record.
