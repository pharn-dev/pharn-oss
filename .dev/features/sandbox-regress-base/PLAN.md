# PLAN — sandbox-regress-base (Linear CORE-616)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L1, L41, L45, L60, L62, L67, L84, L85]
- increment: when `git worktree add` in the project's repository fails, `/pharn-regress`'s stage script makes its BASE
  checkout in the same temp-root directory with `git clone --shared --no-checkout` plus a detached checkout of the
  base commit, which writes nothing under the project's `.git`, so a sandboxed regress still reaches a base-and-head
  verdict; when `worktree add` succeeds every byte the stage writes is today's.
- layer(s): product floor (`pharn/floor/`), contract (`pharn/pharn-contracts/regression-report.md`), dev guide
  (`.dev/guides/floor-gates.md`), repo-meta (version, CHANGELOG, badge, install manifest)
- constitution_refs: [P0, P2, P5, P6, P7]
- skills_version: 7.31.0 → 7.32.0 (minor: new behaviour on a path that failed before). CORE-615 bumps from 7.31.0 too;
  whichever PR merges second renumbers.

## The failure this answers (P7)

`.dev/measurements/sandbox-probe-2026-11-29.md` (CORE-586, main a5a10181), measured under Claude Code's Bash sandbox:

- `:71-74` — `.git/worktrees/` is refused in the main checkout and in a linked worktree; session G's
  `git worktree add` failed `fatal: could not create directory of '.git/worktrees/sbx-probe-wt-G': Operation not
permitted` (exit 128). A repository under the temp dir was not affected (H2: `base-worktree.test.mjs` ran
  `git worktree add` in a scratch repo there, 9/9 sandboxed).
- `:256` — `allowWrite: ["./.git/worktrees"]` did not lift it (G2). No setting fixes it.
- `:148`, `:377-379` — so a regress that must create its base checkout would fail. Predicted from probes; no loop
  reached regress. The record's "what a go would need" lists this change second.

`pharn/floor/stage-regress.mjs:1030` is the one `git worktree add` a product regress runs; on failure it emits
`unusable git-failed` and the stage has no verdict.

## Decision at the plan gate (the ticket's choice between (a) and (b))

**Chosen: (a), a base checkout outside the project's `.git`, by `git clone --shared` into the existing temp-root
directory, used only when `git worktree add` fails.** (b) is rejected as the fix and stays what it is today.

| cost                      | (a) clone fallback (chosen)                                                                                                                                                                                                                                               | (b) reuse the entry's base evidence                                                                                                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| covers AC1                | every regress whose `worktree add` fails: standalone, `/pharn-ship`, `/pharn-loop`, every iteration                                                                                                                                                                       | only an open `/pharn-loop`/`/pharn-ship` run whose entry offer passes every check of `entry-base-evidence-core.mjs`; a MISS (any slot shape change, an explicit `--install`, a tree that moved, a standalone regress) still needs a checkout |
| time, outside the sandbox | none: `worktree add` runs first and succeeds, nothing else runs                                                                                                                                                                                                           | none (already shipped, 6.49.0)                                                                                                                                                                                                               |
| time, inside the sandbox  | one failed `worktree add` (refused before checkout) + the clear + clone and checkout. Measured on a temp copy of this repository (4,329 files, load ~29, 3 runs): `worktree add` 1,236–1,690 ms, clone + checkout 1,327–1,618 ms; removal 452–1,579 ms vs `rm` 520–826 ms | zero checkout, install and base-gate time on a HIT                                                                                                                                                                                           |
| reconcile / merged paths  | none. The checkout is in the temp root, outside the reconciled tree; the clone writes nothing in the project's tree or its `.git` (`worktree add` wrote `.git/worktrees/<name>`, also outside the reconciled set). `merged` concerns HEAD's commits and is untouched      | none                                                                                                                                                                                                                                         |
| what makes it a decision  | a deterministic exit status (`worktree add` non-zero) → the fallback; recorded in the report                                                                                                                                                                              | the existing HIT/MISS predicate                                                                                                                                                                                                              |

Why (a): (b) cannot satisfy AC1 on its own (every MISS and every standalone regress still runs `worktree add`), and
whether it hits on a clean sandboxed start was not measured (record `:148`). (a) composes with (b): a HIT still skips the
checkout entirely, as today.

Within (a), the method — clone, not `git archive` and not a temp-index checkout:

- `git archive` honours `export-ignore` attributes, so the base tree could silently lack files a gate reads; it also
  needs `tar`.
- a temp-index `read-tree` + `checkout-index` keeps the project's config but leaves no `.git` in the base, so a base
  gate or install script that runs git (a `prepare` hook installer, say) behaves differently from a worktree.
- `git clone --shared --no-checkout -- <project> <dir>` then `git -C <dir> checkout --detach --quiet <sha>` gives a git
  repository detached at the base commit, objects read through `objects/info/alternates` (no copy). Probed
  (`pharn/.run/probe616/run.mjs`, scratch): with `.git/worktrees` made unwritable (`chmod 555`) `worktree add` failed
  with the same message shape as session G (`could not create directory of '.git/worktrees/wt1': Permission denied`,
  exit 128) and left the target directory empty; the clone + checkout then succeeded, HEAD == base, `status` clean,
  nothing written under the project's `.git/worktrees`; cloning from a linked worktree's path works too.

**Why fall back on ANY `worktree add` failure, not on a parsed "sandbox" message (P5, L6):** the branch is the exit
status, a membership test. Git's stderr is never parsed. If the clone also fails, the stage stops `unusable git-failed`
exactly as today, its detail naming both failures (each redacted). A non-sandbox `add` failure that the clone then
survives yields a correct base checkout, and the report says it was cloned.

## What changes

1. **`pharn/floor/base-worktree.mjs`** (the one owner of where and how the BASE checkout is made) gains:
   - `BASE_CHECKOUTS = ["worktree", "clone"]`;
   - `cloneBaseCheckout(dir, projectReal, sha)` → `{ok: true}` | `{ok: false, detail}` (redacted with `redact`): refuses
     unless `isOurBaseDir(dir, projectReal)`, then `git clone --shared --no-checkout --quiet -- <projectReal> <dir>`
     and `git -C <dir> checkout --detach --quiet <sha>` through `gitSync` (argv only, never a shell);
   - `removeBaseCheckout(path, projectReal)` → `{ok, error}`: refuses a path `isOurBaseDir` rejects; else the existing
     `removeEntry` rule (a link unlinked, never followed; only an own real directory removed); `ok` is "nothing left at
     the path" (lstat).
   - The header gains the method, the trigger and the bounds below.
2. **`pharn/floor/stage-regress.mjs`**, phase `worktree`: unchanged up to the `add`. On a non-zero `add`: a stderr note
   (redacted), `clearBaseWorktree()` (removes what the failed `add` left, best-effort as today), `createBaseDir` again,
   `cloneBaseCheckout`; on failure `unusable git-failed` naming both details. `state.baseCheckout` is set to `worktree`
   or `clone` and persisted. Phase `cleanup`: `clone` → `removeBaseCheckout`; `worktree` (or absent) → today's code,
   unchanged. Report: the conditional key `base_checkout: "clone"`, after `base_install` and before
   `entry_gate_changes`, ONLY when this invocation's fresh BASE side was cloned — so a run whose `add` succeeded writes
   today's bytes (AC2). The header's G10 exception gains the clone's argv.
3. **`pharn/floor/stage-regress-core.mjs`**: `validateProgress` accepts an optional `baseCheckout` (absent, `null` or a
   `BASE_CHECKOUTS` member; absent reads as `worktree`, so a `/4` record persisted before this version still resumes,
   the `installResult.ms` precedent). No schema bump.
4. **`pharn/floor/render-regression.mjs`**: one fixed line in REGRESSION.md when `base_checkout` is `clone`, saying the
   base was a clone because `git worktree add` failed, and what a clone does not carry (bounds below). Absent → no line,
   bytes unchanged.
5. **`pharn/pharn-contracts/regression-report.md`**: the conditional `base_checkout` key (key order sentence, the
   field table, a short section with its bounds).
6. **`.dev/guides/floor-gates.md`** `## stage-regress.mjs`: one paragraph (the guide index requires the floor guides to
   describe the CLI).
7. Meta (L1): `SKILLS_VERSION` 7.32.0, a `CHANGELOG.md` entry, the README badge (`check:badge`), `pharn-install.json`
   regenerated by `npm run docs:generate` (skillsVersion + four floor sha256s + the contract's sha256).

Not changed: `.claude/commands/pharn-regress.md` (a thin caller; its exit table and reason codes are unchanged — no new
reason code), `pharn/pharn-contracts/stage-exit.md`, `check-regress.mjs` (the verdict), `check-loop-fresh.mjs`, the
retained/entry reuse rules, `/pharn-dev-regress` (dev prose; this repository's own regress). No file CORE-615 edits:
`entry-gates.mjs`, `run-gates.mjs` and `stage-direct.mjs` are untouched. No trusted doc and no protected path is
needed (LIMITS.md says nothing about the regress base checkout under a sandbox).

## Files

- `pharn/floor/base-worktree.mjs` — `BASE_CHECKOUTS`, `cloneBaseCheckout`, `removeBaseCheckout`, header — layer floor
- `pharn/floor/base-worktree.test.mjs` — unit tests for the two helpers in scratch repositories — layer floor (test)
- `pharn/floor/stage-regress.mjs` — the fallback in `worktree`, the clone branch in `cleanup`, the report key — layer
  floor
- `pharn/floor/stage-regress-core.mjs` — optional `baseCheckout` in `validateProgress` — layer floor
- `pharn/floor/stage-regress.test.mjs` — end-to-end: `worktree add` refused → done with the same verdict; control —
  layer floor (test)
- `pharn/floor/render-regression.mjs` — the clone disclosure line — layer floor
- `pharn/floor/render-regression.test.mjs` — the line present for `clone`, absent otherwise — layer floor (test)
- `pharn/pharn-contracts/regression-report.md` — the conditional `base_checkout` key — layer pharn-contracts
- `.dev/guides/floor-gates.md` — the stage-regress section paragraph — apparatus
- `CHANGELOG.md` — the 7.32.0 entry — repo-meta
- `SKILLS_VERSION` — 7.31.0 → 7.32.0 — repo-meta
- `README.md` — the version badge — repo-meta
- `pharn-install.json` — regenerated install manifest — repo-meta (generated)

## Contracts satisfied

- `pharn/pharn-contracts/regression-report.md` — additive, conditional key; every key the checker printed keeps its
  bytes; absent in every report whose base was a worktree, a retained HIT or entry evidence.
- `pharn/pharn-contracts/stage-exit.md` — unchanged envelope and reason codes (`git-failed` keeps its meaning: the base
  checkout could not be made).
- `pharn/pharn-contracts/reconciliation-record.md` — no new path in the reconciled set.

## Evals to write (P1)

No capability is added (floor code), so no `evals/` pair. Tests:

- `base-worktree.test.mjs`
  - `cloneBaseCheckout` in a scratch repo with two commits: the checkout's tracked files equal `git ls-tree -r` of the
    base commit (content, not the newer commit's), HEAD is the base SHA detached, `status --porcelain` empty, and the
    project's `.git/worktrees` gains no entry.
  - refuses a directory `isOurBaseDir` rejects (no git call reaches it), and a bad SHA → `{ok: false}` whose detail
    holds no absolute temp path (redacted).
  - `removeBaseCheckout` removes an own clone; unlinks a symlink at a well-shaped path without following it (the target
    survives); refuses a foreign path.
- `stage-regress.test.mjs` (end-to-end through the real CLI, L45; skipped when running as root, where `chmod` does not
  refuse):
  - ★ `.git/worktrees` made unwritable (`chmod 0o555`, the measured failure shape): `done`, the SAME verdict and the same
    `gates` comparison as an unrestricted control run over the same tree; the report carries `base_checkout: "clone"`,
    REGRESSION.md carries the disclosure line and no absolute temp path; no base checkout is left in the temp root.
  - the control (unrestricted): the report has no `base_checkout` key (AC2 at the byte level for this key).
  - a `regressions` verdict through the fallback (a declared change breaking an outside test), so the branch is taken on
    a red case, not only a green one (L84).
  - resume: a `--budget-ms 1` run under the restriction pauses after the `worktree` phase and `--resume` reaches done
    through the persisted `baseCheckout: "clone"`, with cleanup removing the clone.
- `render-regression.test.mjs`: the line for `base_checkout: "clone"`; absent when the key is absent.

## Guarantee audit (P0)

- "the fallback runs only when `worktree add` fails" → floor: enum-regex (an exit-status membership test in tested
  code) — the stage's act of running is advisory orchestration, as before.
- "outside the sandbox the verdict and the report are unchanged" → advisory, held by tests: the code path after a
  successful `add` is the old one and the key is conditional; the control test pins the key's absence. Not a floor
  primitive.
- "the clone writes nothing under the project's `.git`" → advisory, measured (probe) and tested (no `.git/worktrees`
  entry; `git clone` of a local path writes only the destination). It is git's behaviour, not a PHARN primitive.
- "the clone is the same base as a worktree would be" → NOT CLAIMED in full. Same commit and tracked content, through
  git's checkout (filters and eol conversion run); bounds below.
- "a sandboxed regress now reaches a verdict" → advisory; the sandbox itself is simulated in tests by an unwritable
  `.git/worktrees` (same git error, `EACCES` instead of `EPERM`). Not re-measured under the real sandbox in this
  increment; the CORE-586 re-measurement is the follow-up the record names.
- "the base checkout's removal cannot be aimed elsewhere" → floor: enum-regex (`isOurBaseDir` shape test) plus the
  existing lstat rule, as for the worktree path.

### Bounds of the clone (stated in the contract, the render and the module header)

- The project's repository-local configuration is not carried: `.git/config` (a local `core.autocrlf`, a local
  `filter.*` such as an LFS smudge configured only in the repository), `.git/info/attributes` and `info/exclude`.
  Global and system config apply. `worktree add` shared them.
- Submodules are not initialized — the same as `worktree add`.
- LFS content resolves only as the global filter can resolve it from the clone; unmeasured.
- A shallow source, or one that itself uses alternates, is unmeasured.
- The sandbox refuses a file named `.gitmodules` anywhere (record `:76`), so a base commit holding one fails its
  checkout — `unusable git-failed`, as `worktree add` would have.
- The clone's `origin` remote is the project's path; a base gate that fetches reads the project's repository.
- `--shared` relies on the project's objects staying present for the checkout's lifetime (minutes); a `git gc --prune`
  of an object only the base needs during the run is the one way it breaks. The base commit is reachable, so not
  pruned.

## Trust audit (P2)

No new untrusted input. Git's stderr from a failed `add` or clone is quoted only into the stderr note and the
`unusable` detail (stdout, never a render), redacted with `redact`, and the report key is a fixed enum member, never
text. The base path is absolute and machine-local, handed to git as an argv element (the existing G10 exception, now
also for `clone`/`checkout`), never to `render-regression.mjs`.

## Determinism audit (P5)

One new branch: `worktree add` exit status. Cleanup branches on the persisted `baseCheckout` member (validated against
`BASE_CHECKOUTS`; absent → `worktree`). A progress record with any other value is `progress-malformed`, fail-closed.

## Applied lessons

- L1 — the meta-docs this increment changes are named in `## Files`: the contract, the floor guide, CHANGELOG,
  SKILLS_VERSION, the README badge and the generated install manifest.
- L41 — the fallback is a branch every existing fixture skips (their `add` succeeds), so a test must take it: the ★
  e2e test makes `add` fail for real instead of mocking it.
- L45 — the new path is exercised through the real CLI (`stage-regress.mjs` spawned over a real repository), the same
  entry point the pinned command line runs, not only through the helper's unit tests.
- L60 — each asserted property has a test that can fail: verdict equality against an unrestricted control, the key's
  presence AND its absence in the control, no leftover checkout, no absolute path in the render.
- L62 — the failure details are built only from `gitFailureDetail` (total) and `redact`; no raw value is `String()`-ed
  into a refusal.
- L67 — git is the external tool being modelled; its documented inputs the clone does not carry (local config,
  attributes, submodules, LFS, shallow/alternates sources, `.gitmodules` under the sandbox) are enumerated as stated
  bounds rather than left to the author's picture.
- L84 — the feature's only effect is a branch off the normal path; the tests take that branch on realistic state
  (a real refused `add`, a red verdict and a resume), not only a green happy path.
- L85 — if `origin/main` moves (CORE-615 merging first), merge it into this branch without re-anchoring; `merged`
  takes upstream's bytes, and only the version and CHANGELOG renumber.

## Open questions (HALT)

- none for the orchestrator beyond GATE-1 approval: option (a) is chosen above with its costs; no protected path is
  needed; CORE-615's three files are untouched.
