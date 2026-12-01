# NOTES — guard-nul-parity

Measurements behind the 7.33.2 change. Exit codes are written `protect / enforce`. Node 24.13.1. Each posture is a
scratch project holding its own copy of both guards and a `.git` entry; "dev" has `.dev/floor/`, "installed" has
`pharn.config.json` with a `skillsVersion`; neither has a scope or an open run.

## Before and after

Before = the `f9431d27` guards (7.33.1); after = the proof tree that became `cd02db2a`.

| payload                                             | before, dev | before, installed | after, dev | after, installed |
| --------------------------------------------------- | ----------- | ----------------- | ---------- | ---------------- |
| `Write`, `file_path` `x\u0000y.md`                  | 2 / 2       | 2 / 0             | 2 / 2      | 2 / 2            |
| `Edit`, `path` `x\u0000y.md`                        | 2 / 2       | 2 / 0             | 2 / 2      | 2 / 2            |
| `NotebookEdit`, `notebook_path` `x\u0000y.ipynb`    | 2 / 2       | 2 / 0             | 2 / 2      | 2 / 2            |
| `MultiEdit`, `edits[].file_path` `x\u0000y.md`      | 2 / 2       | 2 / 0             | 2 / 2      | 2 / 2            |
| no tool name, `file_path` `x\u0000y.md`             | 2 / 2       | 2 / 0             | 2 / 2      | 2 / 2            |
| `Write`, `.dev/features/x/PLAN\u0000.md` (dev)      | 2 / 0       | —                 | 2 / 2      | —                |
| `Write`, `src/x\u0000.js` (installed)               | —           | 2 / 0             | —          | 2 / 2            |
| `Write`, `file_path` `src/x.js` (control)           | 0 / 2       | 0 / 0             | 0 / 2      | 0 / 0            |
| `Write`, `file_path` `pharn/CONSTITUTION.md` (ctrl) | 2 / 2       | 2 / 2             | 2 / 2      | 2 / 2            |

**Wider than the trigger said (GRILL G1).** The 7.33.1 notes and this increment's brief put the disagreement in the
installed posture only, because in the dev posture `x\u0000y.md` already gave 2 / 2. That 2 came from the scope decision
(`x\u0000y.md` is outside the dev default-safe-set), not from a NUL check: a NUL-bearing path INSIDE the dev
default-safe-set was allowed by enforce (2 / 0). The test's "in-scope path with a NUL byte added" row shows this by exit
code in both postures.

**Echo, found by the new fixed-text test.** On the `f9431d27` guards, enforce's dev-posture scope deny of
`NUL-PATH-MARKER-4b1e\u0000NUL-PATH-MARKER-4b1e.md` printed the path (the marker) in its message. The malformed-input
deny prints fixed text only, so the patched guard does not.

**Excluded member (L37).** A NUL in the payload `cwd` is a different field: both guards ignore an unusable `cwd` and
judge from their launch directory (`enforce-writes-scope.test.cjs`, "an unusable payload cwd … NUL-bearing"). It is not
denied, and the change does not touch it.

## The human patch

Proved on a scratch copy of `f9431d27` extracted with `git archive` (its `eslint.config.mjs`, `.prettierrc.json`,
`.markdownlint-cli2.jsonc`, and the worktree's `node_modules` symlinked; L26): `prettier --check` and `eslint` clean on
the patched hook. `pharn/LIMITS.md` is outside prettier and markdownlint, so its bytes are as written.

- Hook suites on the proof tree (`node --test .claude/hooks/*.test.cjs`, with the draft test): 714 tests, 714 pass.
- The 24 floor suites that name a guard (`grep -l 'enforce-writes-scope\|protect-trusted-paths'` over
  `pharn/floor/*.test.mjs` and `.dev/floor/*.test.mjs`): 1676 tests, 1673 pass, 3 fail, all expected outside the real
  tree. Two (the manifest CLOSURE test and "the work tree's pharn-install.json is the real tree's manifest") fail because
  the proof tree's `pharn-install.json` was not regenerated; the build regenerates it. The third,
  `render-run-report.test.mjs` CTX-14, needs git and fails in any non-git copy (also recorded by CORE-628); it passes
  in this worktree.

`apply.mjs` (sha256 `f8ed8c496add91411c11e8cd6e6b49c62a4da303947850e8d27ebc4afa41c374`) refuses when
`pharn/.run/reconcile/baseline.json` exists, when a target is not its `f9431d27` pre-image, when an anchor is missing or
repeated, and when the result is not the proved post-image. On a fresh copy: the first run printed both post-image
shas, the second refused (not the pre-image), and a copy with a baseline refused. The maintainer ran it in this worktree;
both targets were then `cmp`-equal to the proof's post-image and were committed alone as `cd02db2a`, before build Step 0.

| file                                     | pre-image sha256 (`f9431d27`)                                      | applied sha256                                                     |
| ---------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `.claude/hooks/enforce-writes-scope.cjs` | `2e9d745df4775691e69366d4cc8b81113da48686f322448dc0f1cf955abec3da` | `070450d416ade5a8c357585d8b475f43e97cd09efcbcb46c9cbfed6851611988` |
| `pharn/LIMITS.md`                        | `6ee7462ac9ac8d4d5b14a34bd7821c03a38f126e3d15b196eaa209260d36c742` | `d6eb64f12cc3dfdecb7b4207a6593b04fa6da9d14e653e5b65a9fffec6f3d6a7` |

## The second human patch (GATE 2 fix)

`/pharn-dev-review` found the first LIMITS clause false for non-write tools (`REVIEW.md`, L-floor important): `Read` and
`Grep` carrying `x\u0000y.md` in `file_path` / `path` exit 0 / 0 in both postures on the built guards. At GATE 2 the
maintainer chose "Fix in this PR". `apply2.mjs` (sha256 `3bd7d61876f26aa1780626561feeb0c74b4f8eb370f24b7e7cf91e463fa02554`)
adds the "write call" qualifier to the LIMITS clause and widens the hook comment to both measured disagreements. It
refuses unless this feature's `verify-report.json` reads PASS (L88), when a target is not its `cd02db2a` image, when an
anchor is missing or repeated, and when the result is not the proved post-image. Proved on a `git archive` copy of
`cd02db2a` (prettier and eslint clean; hook suites 715/715 with the test as built then); on a fresh copy it refused
without a PASS report, applied once with one, and refused a second run. The maintainer ran it after verify PASS; both
targets `cmp`-equal the proof and were committed alone as `0e4adda5`. The build then re-anchored after that commit, and
regress and verify ran again.

| file                                     | `cd02db2a` sha256                                                  | `0e4adda5` sha256                                                  |
| ---------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `.claude/hooks/enforce-writes-scope.cjs` | `070450d416ade5a8c357585d8b475f43e97cd09efcbcb46c9cbfed6851611988` | `332a652ca59b33a6face489b21dbc8548a7bcbd6a8f91df77661974aa8b08827` |
| `pharn/LIMITS.md`                        | `d6eb64f12cc3dfdecb7b4207a6593b04fa6da9d14e653e5b65a9fffec6f3d6a7` | `f71f24a2eed8c79cdb29b5194b8a9762c8268435e2d25896d96e6ab278e3a1d5` |

## Negative control for the edited test

`guard-pathless-write.test.cjs` as built, run against the `f9431d27` guards: 4 pass, 3 fail. Both ROWS + PARITY tests
fail first on "Write, an in-scope path with a NUL byte added" (enforce exit 0, expected 2), and the 7.33.2 FIXED TEXT
test fails on "enforce echoed the path (dev)". On the patched guards: 7 pass, 0 fail.

## CI fix after the PR opened (Auto-fix)

PR #525's `check` job went red at `a3082920` on the pharn-ci diff coverage gate's test-integrity rule: "This change
removes tests from test files that stay … `.claude/hooks/guard-pathless-write.test.cjs`". The NON-VACUOUS test had been
renamed ("… and both reasons" → "… and all three reasons"), which reads as a removal. The original test is back under
its original name, asserting the two reasons it names; a new test, "★ NON-VACUOUS (7.33.2): the table holds NUL deny
rows, and no row is exempt from parity", carries the NUL and no-exemption assertions. Every test name on `main` is
present on the branch. Locally: 8 pass on the patched guards; against the `f9431d27` guards 5 pass, 3 fail (the same
three deciding tests). Test-only (never ships): no bump, no guard or LIMITS byte changed.
