# NOTES — guard-pathless-write (CORE-628)

Measurements behind the 7.33.1 change. Exit codes are written `protect / enforce`.

## Before and after (2026-12-01, Node 24.13.1)

Measured with one script over the same payloads: before on the `4b76ee2a` guards (the issue's table, reproduced on
2026-11-30 at `b89bb3b2`, whose guard scripts are byte-identical), after on the proof tree that became `e84872c6`. Each
posture is a scratch project holding its own copy of both guards and a `.git` entry; "installed" has
`pharn.config.json` with a `skillsVersion`, no scope and no open run.

| payload                                      | before, dev | before, installed | after, both postures |
| -------------------------------------------- | ----------- | ----------------- | -------------------- |
| `Write`, `file_path` `pharn/CONSTITUTION.md` | 2 / 2       | 2 / 2             | 2 / 2                |
| `NotebookEdit`, `notebook_path` trusted doc  | 2 / 2       | 2 / 2             | 2 / 2                |
| `Write`, in-scope path                       | 0 / 0       | 0 / 0             | 0 / 0                |
| `Read`, `.claude/settings.json`              | 0 / 0       | 0 / 0             | 0 / 0                |
| `Write`, no `tool_input`                     | 0 / 0       | 0 / 0             | 2 / 2                |
| `Write`, `file_path` is a number             | 0 / 0       | 0 / 0             | 2 / 2                |
| `Write`, `file_path` is `""`                 | 0 / 2       | 0 / 2             | 2 / 2                |
| `Write`, path under `target_file`            | 0 / 0       | 0 / 0             | 2 / 2                |
| `MultiEdit`, no path anywhere                | 0 / 0       | 0 / 0             | 2 / 2                |
| no tool name, no path                        | 0 / 0       | 0 / 0             | 2 / 2                |
| no tool name, `file_path` trusted doc        | 2 / 2       | 2 / 2             | 2 / 2                |
| no tool name, in-scope path                  | 0 / 0       | 0 / 0             | 0 / 0                |
| `write_file`, `file_path` trusted doc        | 0 / 0       | 0 / 0             | 0 / 0                |

Edge payloads probed on the patched guards (GRILL G2, G3): `{"tool_name":["Write"],"tool_input":{}}` → protect 2 (the
regex test coerces the array to `"Write"`); `{"tool_name":{},"tool_input":{}}` → protect 0 (another tool name);
`Write` with `file_path` `"x\u0000y"` → enforce 2 in the dev posture.

**Found while building, not changed:** in the installed posture with no scope and no run, `enforce-writes-scope.cjs`
allows `Write` `x\u0000y.md` (exit 0) where `protect-trusted-paths.cjs` denies it (exit 2). Audit SEC-11 added the NUL
deny to protect only. Node's `fs` refuses such a name, so no file is written either way. The new test records the row
as its one parity exception.

## The human patch

Proved on a scratch copy of `4b76ee2a` extracted with `git archive` (with its `eslint.config.mjs`, `.prettierrc.json`
and `.markdownlint-cli2.jsonc`, L26): prettier wrote the two hooks; eslint clean; `prettier --check` clean.
`pharn/LIMITS.md` is outside prettier and markdownlint (`.prettierignore`, `.markdownlint-cli2.jsonc`), so its bytes are
as written. Hook suites on the proof tree: 708 tests, 708 pass.

The maintainer ran `apply.mjs` in this worktree; every target was then `cmp`-equal to the proof's post-image, and the
three files were committed alone as `e84872c6`.

| file                                      | pre-image sha256 (`4b76ee2a`)                                      | applied sha256                                                     |
| ----------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `.claude/hooks/protect-trusted-paths.cjs` | `e97a5fe4e183f6d01b86bac79b6536c45854ca448d57b69922c3f1d6827da620` | `e1a4e9076116eabfa3f7e35c1c76454a8535c06a728328875a2e9798c9f0df6b` |
| `.claude/hooks/enforce-writes-scope.cjs`  | `f553511e7173a37a201b85dbc2a9f522d46254520842683664cddc229d29ae6b` | `2e9d745df4775691e69366d4cc8b81113da48686f322448dc0f1cf955abec3da` |
| `pharn/LIMITS.md`                         | `22d1aa6049d064daf7966d7e576657e2ed26e40a824981f54ef1a3d0ca06fd79` | `6ee7462ac9ac8d4d5b14a34bd7821c03a38f126e3d15b196eaa209260d36c742` |

The applied text differs from the GATE-1 text in four places (GRILL.md G1): the bullet's position, its back-reference,
the measurement date, and the hook comment's wording.

## Prototype run (before planning finished)

The same decision change on a scratch copy of `b89bb3b2`: hook suites 702/702; the 20 floor suites that spawn a guard,
1577 tests, 1576 pass, 1 fail — `render-run-report.test.mjs` CTX-14, which runs `check-instruction-files.mjs --report`
with the scratch copy as its repository and needs git; it passes in this worktree.

## Negative control for the new test

`guard-pathless-write.test.cjs` run against the `4b76ee2a` guards (exported with `git show`): 3 pass, 3 fail. The two
ROWS + PARITY tests fail first on `Write, no tool_input` (protect exit 0, expected 2), and FIXED TEXT fails (exit 0). The
two ATTRIBUTION tests pass on both versions, as controls should: their twins carry a readable in-scope path.
