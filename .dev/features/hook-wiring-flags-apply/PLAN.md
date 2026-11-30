# PLAN — hook-wiring-flags-apply

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L26, L37, L68]
- increment: Ship the human-applied `pharn/LIMITS.md` §6 and §7 edit (CORE-594), proposed in
  `.dev/features/hook-wiring-flags/proposed/` (#515). §6's "nothing PHARN ships checks either file" now says what
  `pharn status` reports from pharn-cli 0.23.0 on (`HOOKS OFF`, `--strict` exits 1) and its bounds; §7's `onFailure`
  bullet gains the `FAIL-OPEN` report with the same bounds. pharn-cli 0.23.0 is published: on 2026-11-30 the npm
  registry listed `0.23.0` as the package's version. This increment bumps `SKILLS_VERSION` to 7.30.1 (patch:
  a correction to shipped bytes), the README badge with it, adds the CHANGELOG section and regenerates
  `pharn-install.json`, which records the SHA-256 of `pharn/LIMITS.md`. It was first numbered 7.29.2; #516 (CORE-595,
  7.30.0) merged first, so this branch merged `origin/main` and renumbered. #516 had already moved #515's
  `[Unreleased]` entry into its own section, so the 7.30.1 section holds only this increment's entry.
- layer(s): version files, the install manifest.
- constitution_refs: [P0, P6]
- approval: NOT a `/pharn-dev-plan` output. It is a direct task (Linear CORE-594). The orchestrator, acting under
  the user's delegation, decided that the applied trusted-doc edit lands in this PR.

## Files

- `.dev/features/hook-wiring-flags-apply/PLAN.md`
- `SKILLS_VERSION`
- `README.md`
- `CHANGELOG.md`
- `pharn-install.json`

## Applied lessons

- L26: the rebased patch was checked with `git apply --check` inside this worktree against `pharn/LIMITS.md` at
  `origin/main` `c58b023c`, and the apply script was tested on a scratch copy whose result was compared byte for byte
  with `patch -p1`'s.
- L37: every claim in the patch was re-read off pharn-cli at the published `v0.23.0` commit `26e0be87`, not off the
  pull request head the proposal cited; `proposed/APPLY.md` records the lines.
- L68: the human-applied `pharn/LIMITS.md` edit is committed on its own, before the version bookkeeping, so the
  always-reconciled control surface compares against a committed blob rather than an uncommitted maintainer edit.

## Notes

- `pharn/LIMITS.md` is not in `## Files`: the agent never writes it. The human-applied post-image sha256 is
  `ce9fa85073b7b29fcb7d535067b2b89d496ba6eda85ad753d5b0b8960c4cd19a`. The orchestrator checked it after the user
  ran the script, and the agent checked it again before committing. After the merge of `origin/main` `87563af6`
  (#516's §3e/§3f edit, other hunks) git merged the file cleanly; its diff against `origin/main` is exactly the
  proposed patch's lines, and the merged file's sha256 is
  `749e36ffea42bc993ffdb2c8cae2a242ff435c07bfc6e1e4d0e6cc8025cabd00`.
- `.dev/features/hook-wiring-flags/proposed/` (the rebased patch and `APPLY.md`) is in the default safe set and was
  committed before the script ran.
- `check:ship-record` exempts the four trusted docs (`HUMAN_ONLY`, `.dev/floor/check-ship-record.mjs`), and the
  other paths here are repo-meta, so this direct task needs no `/pharn-dev-ship` record.
