# APPLY — review-target-total-cap (CORE-596), human-only patch

> **STATUS: APPLIED on 2026-11-29, before build Step 0, by the user running the apply script.** The batch orchestrator
> removed the version number from the script's text before handing it over ("rule (7.31.0):" became "rule:"), so the
> text survives a renumber; `LIMITS.md.patch` is the diff of the bytes actually applied, and the post-image hash below
> is the applied file's. One patch, to `pharn/LIMITS.md §3a`. `pharn/LIMITS.md` is one of the four trusted docs;
> `protect-trusted-paths.cjs` denies the agent's write tools there, and the agent does not route the write through Bash.

## What it changes

`§3a` stated that the review set has no bound as a whole ("no cap exists"). This increment adds one: the emitter
refuses a resolved target over 1 MiB unless `--allow-large-target` is passed, and the record carries the override. The
patch replaces the four-line "Nor is the review set bounded as a whole" passage with the new bound, what is floor and
what is advisory in it, what it still leaves (the scanner-less lens groups get the whole target, up to the cap or any
size a person accepted), that it is a size rule and not a judgment about which files are worth reviewing, and that
`/pharn-loop` does not run `/pharn-review`.

## When — before `/pharn-dev-build` Step 0 (L68)

Reconcile judges the anchor→verify window and cannot tell who wrote a file, so a human edit to a trusted doc inside
that window reads as an escape and turns `/pharn-dev-verify` FAIL. This patch therefore lands BEFORE the build
anchors, committed on its own:

1. Run the apply script (no arguments). It refuses, writing nothing, if `pharn/.run/reconcile/baseline.json` exists
   in the worktree (the build has anchored), if `pharn/LIMITS.md` is not the expected pre-image, or if the patch is
   already applied.
2. The agent then verifies the post-image hash, regenerates `pharn-install.json` (`npm run docs:generate`; the
   manifest records LIMITS.md's sha256) and commits both, alone, before build Step 0.

## Hashes

- pre-image (origin/main at 7.29.0): `76951fe018b96bae2741863adc27451fff9e46831ee0b833d79770c063e28f0c`
- post-image (applied, verified with `shasum -a 256`): `70a665963716c4d77e775ed85a37786b33b54f4a7cca8563b54b002624860182`
- the agent's original script, with "(7.31.0)" still in the text, produced `a2d402bb…3028014`; not applied.

Verified before hand-over on a scratch copy of this worktree's `pharn/LIMITS.md`: the script applies once, refuses a second run, and
refuses while a `baseline.json` exists; `git apply --check` of `LIMITS.md.patch` is clean in the worktree. (The file is
listed in `.prettierignore` and in markdownlint's ignores, as every trusted doc is.)

## Merge note

CORE-595 (7.30.0) edits `§3e`/`§3f` and CORE-598 (7.29.1) edits `§3g`; this hunk is `§3a` only. Whichever merges later
re-derives its pre-image from `origin/main` and regenerates `pharn-install.json`.
