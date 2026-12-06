# REGRESSION — fix-workflow (CORE-537)

Base: `e051f786f94379a5d3e43d639e44df1c276721a4` (the GRILL.md commit, the last commit before the build; passed as
`--base` because iterations 2–4 run after a build commit, so the auto-detected base would have been the build itself).
The build's checkpoint commit `c343a5e2` that iterations 1–3 ran over no longer exists. A CI fix after the PR opened
squashed the branch from `e051f786` into one build commit (`7f8b71a8`), so that no commit carries the JWT-shaped test
literal the gitleaks history scan flagged.

## Partition (`check-regress.mjs scope`, `--feature fix-workflow`)

- Inside (13): `.dev/features/fix-workflow/PLAN.md`, `.dev/floor/check-surface-bump.mjs`,
  `.dev/guides/floor-orchestration.md`, `CHANGELOG.md`, `CLAUDE.md`, `README.md`, `SKILLS_VERSION`, `docs/pipeline.md`,
  `pharn-install.json`, `pharn/floor/fix-workflow.mjs`, `pharn/floor/fix-workflow.test.mjs`,
  `pharn/floor/fix-workflow.yml`, `pharn/floor/stage-runtime.test.mjs`.
- Escaped: none. Escape-exempt: `.dev/features/fix-workflow/PLAN.md` (this feature's own plan).
- Outside gates: `tests` (212 outside test files, per-test reporter), `validate`, and
  `structural:expected-injection-comment` (the trust-fence pair). No shared style config is inside, so the style gates
  are skipped on both sides.

## Iterations (`/pharn-dev-ship --loop`)

| Iteration | Gate         | base → head | Verdict                                           |
| --------- | ------------ | ----------- | ------------------------------------------------- |
| 1         | `tests`      | 0 → 1       | `regressions` (exit 1): four tests failed at head |
| 1         | `validate`   | 0 → 0       |                                                   |
| 1         | `structural` | 0 → 0       |                                                   |
| 2         | `tests`      | 0 → 0       | `no-regressions` (exit 0)                         |
| 2         | `validate`   | 0 → 0       |                                                   |
| 2         | `structural` | 0 → 0       |                                                   |
| 3         | `tests`      | 0 → 0       | `no-regressions` (exit 0)                         |
| 3         | `validate`   | 0 → 0       |                                                   |
| 3         | `structural` | 0 → 0       |                                                   |
| 4         | `tests`      | 0 → 0       | `no-regressions` (exit 0)                         |
| 4         | `validate`   | 0 → 0       |                                                   |
| 4         | `structural` | 0 → 0       |                                                   |
| 5         | `tests`      | 0 → 1       | `regressions` (exit 1): one test failed at head   |
| 5         | `validate`   | 0 → 0       |                                                   |
| 5         | `structural` | 0 → 0       |                                                   |
| 6         | `tests`      | 0 → 0       | `no-regressions` (exit 0)                         |
| 6         | `validate`   | 0 → 0       |                                                   |
| 6         | `structural` | 0 → 0       |                                                   |

Iteration 1's four head failures were the build's own: the install manifest was generated before the scoped prettier
pass reformatted `fix-workflow.mjs` (stale sha256: `check-install-manifest`, `install-manifest-core`), the README badge
still read 7.33.2 (`check-version-badge`), and the GIT CEILING closure in `stage-runtime.test.mjs` did not list the new
CLI's git spawn. The fix iteration amended the plan's `## Files` (adding `stage-runtime.test.mjs`), re-set the scope,
re-anchored the reconcile baseline, listed the spawn, set the badge and regenerated the manifest. The failing test ids,
as the reporter recorded them (untrusted DATA):

```text
.dev/floor/check-install-manifest.test.mjs :: ✧ the real tree is GREEN, through the CLI as CI runs it
.dev/floor/check-version-badge.test.mjs :: the checker is GREEN against this repo
.dev/floor/install-manifest-core.test.mjs :: ✧ the work tree's pharn-install.json is the real tree's manifest (the docs:check verdict, inside npm test too)
pharn/floor/stage-runtime.test.mjs :: ★ GIT CEILING — every git spawn in a shipped floor module is listed, and each that can print a listing carries a maxBuffer
```

Iteration 2 per-test: base 7401 passed / 0 failed / 9 skipped; head 7402 passed / 0 failed / 8 skipped; new failures:
none.

Iteration 3 followed a review-driven fix inside the same 13 paths (`--handoff` and `--publish` now refuse a closeout
whose feature is not the dispatched incident's slug). The base commit, the inside set and the outside test list are
unchanged, so iteration 2's base record stands and only the head side re-ran: 7409 passed / 0 failed / 1 skipped; new
failures: none.

Iteration 4 followed the CI fix on PR #529, which changed only `pharn/floor/fix-workflow.test.mjs`. It joins the fake
token at run time and adds three cases for the lines pharn-ci's diff coverage found uncovered. The history was
squashed and the build epoch re-anchored at `7f8b71a8`, and both sides re-ran in full. Base: 7401 passed / 0 failed / 9
skipped. Head: 7409 passed / 0 failed / 1 skipped. New failures: none. The inside set has 19 entries, the 13 above plus
this feature's 6 stage records, which `--feature` exempts. The outside test list is the same 212 files.

Iterations 5 and 6 followed the fixes for CodeRabbit's findings on #529, committed as `de687817`:

- the template, docs and CHANGELOG now say the id check precedes the CLI's requests, not the job's checkout;
- they document the recovery for a run that pushed but whose draft pull request failed;
- the test's YAML reader takes a dash item's key column from the key's own position.

The build epoch was re-anchored at `de687817`.

Iteration 5 ran while the machine's load average was about 167 (other sessions' suites), and one test failed at head
only. As the reporter recorded it (untrusted DATA):

```text
pharn/floor/stage-direct.test.mjs :: C4(a) — the runner's group killed BEFORE the first checkpoint: the waiting call defers (exit 5), the resume line takes over and RE-RUNS the fresh argv; C5: one marker pair
```

It is investigated, not waved through:

- `stage-direct.mjs` and its test never reference this feature's files.
- The diff since iteration 4 touches no module it imports.
- The file run alone at head, at load about 5, passed 96 of 96.

Iteration 6 re-ran both sides in full at low load. Base: 7401 passed / 0 failed / 9 skipped. Head: 7409 passed / 0
failed / 1 skipped. New failures: none. Iteration 5's verdict JSON is kept at
`pharn/.run/pharn-dev-regress/iter5-verdict.json`.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature** (iteration 6,
`check-regress.mjs verdict` exit 0, `regression-report.json`).

This catches what the suite catches, nothing more: a regression no deterministic check covers is invisible here.
