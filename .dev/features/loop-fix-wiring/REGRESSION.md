# REGRESSION — loop-fix-wiring

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.**
(`check-regress.mjs verdict` exit 0, `"verdict": "no-regressions"`; machine report: `regression-report.json`.)

This is iteration 3, run 2. It follows the PR's first CI round (PR #530): build iteration 3 fixed the CodeRabbit
findings and the coverage gap (`BUILD.md`). Iteration 3's run 1 found a real regression, fixed inside `## Files`
(below). The earlier runs are summarized at the end.

## Base

`01c9ff0f4a26644681e09960b259310b37e771d5`, the REVIEW + SHIP commit. The working tree was dirty, so the command's
default base is `HEAD`. It holds the human-patched trusted docs (`173b594c`) and the regenerated manifest
(`725f94d8`). Checked out detached with `git worktree add` in the system temp directory and removed after the run.

## Partition

- **Inside (9):** `pharn-loop-close.md`, `pharn-loop-fix.md`, `pharn-loop.md`, `pharn-spec.md` and `pharn-test.md`
  under `.claude/commands/`, plus `CHANGELOG.md`, `pharn-install.json`, `pharn/floor/render-run-report.mjs` and
  `.dev/features/loop-fix-wiring/BUILD.md`.
- **`check-regress.mjs scope`:** exit 0, `escaped: []`; `escape_exempt`: `.dev/features/loop-fix-wiring/BUILD.md`.
- **Outside gates:**
  - `tests`: 214 outside test files, through the per-test reporter;
  - `validate`;
  - the one committed eval pair, `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json`
    ↔ `.dev/features/trust-fence/findings.json`.

  No shared style config is inside, so the style gates are skipped on both sides.

## Gates (iteration 3, run 2)

| gate                                                                                       | base | head |
| ------------------------------------------------------------------------------------------ | ---- | ---- |
| `tests`                                                                                    | 0    | 0    |
| `validate`                                                                                 | 0    | 0    |
| `structural:pharn/pharn-review/trust-fence/evals/expected/expected-injection-comment.json` | 0    | 0    |

- `regressions`: none. `pre_existing`: none.
- Per test:
  - base: 7443 passed, 0 failed, 9 skipped;
  - head: 7451 passed, 0 failed, 1 skipped;
  - `new_failures: []`.

## Iteration 3, run 1 (superseded)

`tests` went from 0 to 1, `verdict: regressions`. The two new failures, quoted as DATA:

```text
.dev/floor/check-install-manifest.test.mjs::✧ the real tree is GREEN, through the CLI as CI runs it
.dev/floor/install-manifest-core.test.mjs::✧ the work tree's pharn-install.json is the real tree's manifest (the docs:check verdict, inside npm test too)
```

**Cause:** the command edits changed shipped bytes, but `pharn-install.json` still held the old manifest.

**Fix:** `npm run docs:generate` rewrote `pharn-install.json`, a declared path, and changed nothing else.

## Earlier runs (base `a8cfb1d8`, before the PR)

- Run 1: two closure failures in `frontmatter-core.test.mjs`. Build iteration 2 fixed them by reading the mode through
  `loopModeOf`.
- Run 2: `no-regressions`. Base: 6876 passed, 0 failed, 7 skipped. Head: 6882 passed, 0 failed, 1 skipped.

## How the gates ran (advisory orchestration)

The worktree-isolated session refuses the command's pinned `xargs` and `$VAR` forms. So Steps 1–3 ran from one
runner, `pharn/.run/pharn-dev-regress/capture.mjs`, which calls each pinned command as an argv array (`spawnSync`):

- the same `plan-files-core.mjs` declared-list line;
- `check-regress.mjs scope`;
- `node --test` with the absolute per-test reporter and destination on each side;
- `validate.mjs`;
- `check-structural.mjs`, after both paths were confirmed readable;
- `check-regress.mjs verdict --per-test`.

The gate set was identical at base and head.

The comparison catches what the suite catches, nothing more. A regression that no test, rule, eval or lint covers is
invisible to it.
