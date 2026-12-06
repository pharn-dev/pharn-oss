# headless-fix-e2e: one headless fix run in a GitHub Actions runner (CORE-536)

Status: Phase A done (fixture pushed, no-model preflight green up to the model step). Phase B (the model run) pending the secret.

## 1. What was measured

Pending (Phase B).

## 2. Fixture repository

- `pharn-dev/pharn-fix-fixture`, private, created 2026-12-06 for this record. No template, no secrets at creation.
- A Node 24 ES-module project: `src/discount.js` (`applyCoupon`), `src/cart.js` (`cartTotal`), five passing vitest
  tests in `tests/discount.test.js`. vitest is pinned at 5.0.1, the version PHARN's `vitest-json` adapter was checked
  against (`pharn/pharn-contracts/test-results-record.md`). `vitest.config.js` adds the `json` reporter only while
  `PHARN_TEST_RESULTS` is set, so the results carry per-test `failureMessages` (DECISION.md C3).
- The bug: `applyCoupon` reads `COUPONS[code].percent` with no check, so an unknown coupon code raises
  `TypeError: Cannot read properties of undefined (reading 'percent')` at `src/discount.js:12`. No existing test passes
  an unknown code, so the suite is green at entry and the loop's test stage has to write the reproduction itself.
  Measured locally before the push: a test calling `applyCoupon(1000, "NOPE")` fails, and its vitest `failureMessages`
  entry holds `TypeError` and `/src/discount.js:12:47`, the class and `<frame-1 path>:<digit>` the red run's reason
  check (`fix-task.md`, D6) looks for.
- The committed task `fix-tasks/inc-discount-0001.json` (`fix-task/1`): incident `inc-discount-0001`, repository
  `pharn-dev/pharn-fix-fixture`, production commit `fc4f42c9` (the commit holding the bug), error class `TypeError`
  with code null, frames `src/discount.js:12 applyCoupon` then `src/cart.js:6 cartTotal`, `introduced_by` null,
  `line_untested` false (the line runs under the existing tests; the failing input does not), `fix_must`
  `[regression-test-fails-first]`. It passes `fix-task-core.mjs` `checkTaskBytes`. It holds no error message and no
  input, as the producer's tasks will not (D1).

- PHARN installed with `npx @pharn-dev/pharn@0.23.0 init --yes` from the **release tag `v7.35.0`** (the CLI's default
  `latest` channel; `pharn.config.json` records `ref: latest`, commit `51e7efe2`, the merge of PR #530), after the
  release workflow tagged it. `pharn.config.json` adds `"testResults": {"test": "vitest-json"}`.
- `.github/workflows/pharn-fix.yml` is `pharn/floor/fix-workflow.yml` (7.34.0) with three changes, stated in its header:
  job `fetch` runs `.github/pharn-fix/read-task.mjs`, which reads `fix-tasks/<incident>.json` in place of the
  pharn.dev request and keeps every other `--fetch` check through the installed floor's own exports (id grammar,
  default branch, environment grammar, `publishedBranches` over `git ls-remote`, `checkTaskBytes`, incident and
  repository equality), so the job holds no `id-token` permission; job `fix` gains two no-model steps before the model
  step (the yes/no token check, and PHARN's isolation check under a throwaway feature name) and uploads
  `pharn/.run/pharn-loop/` and `pharn/features/` as an artifact whatever the outcome; the model step adds
  `--output-format stream-json --verbose`, so the transcript goes to the log, where GitHub masks the secret, and never
  to an artifact. Job `fix` keeps `permissions: contents: read` only, `persist-credentials: false`, and no
  `GITHUB_TOKEN`/`GH_TOKEN` in any env block; job `publish` is unchanged.
- Repository setting: default workflow token `read`. "Allow GitHub Actions to create and approve pull requests" could
  not be turned on: the API answered 409, "The organization does not allow GitHub Actions to create or approve pull
  requests". It is an organization setting that needs an org admin.
- The model credential is the repository secret `CLAUDE_CODE_OAUTH_TOKEN`, a Claude subscription OAuth token from
  `claude setup-token`, not an API key (fixture commit `c5f09965`; the template names this alternative to
  `ANTHROPIC_API_KEY`). So the dollar figure in the run's `cost.json` is notional, a list-price estimate Claude Code
  reports, not an amount billed; the token counts are the measurement.

## 3. Versions

Phase A (preflight run 47707971844): runner `ubuntu-latest`, Node 24 (`actions/setup-node`), Claude Code 2.1.333 (the
template's pin), PHARN 7.35.0 (release `v7.35.0`), pharn-cli 0.23.0, vitest 5.0.1. Phase B: pending.

## 4. Token and extraheader check

**Preflight, no model** (run 47707971844, 2026-12-06, dispatched before the secret existed, so no model tokens were
spent): job `fetch` read and checked the task (`read-task: read incident=inc-discount-0001 sha256=d9096595…`), and in
job `fix`, before the model step:

```text
GITHUB_TOKEN in step env: no
GH_TOKEN in step env: no
git http extraheader: no
{"outcome":"ISOLATED","evidence":["env:GITHUB_ACTIONS"],"accepted_host_execution":false}
check-run-isolation exit: 0
```

The model step then started Claude Code 2.1.333 with `permissionMode: auto` and `/pharn-loop` among its slash commands,
and stopped at once on `Not logged in · Please run /login` (`total_cost_usd: 0`), as expected with no secret. Phase B's
run repeats the check.

## 5. The run

Pending (Phase B).

## 6. Stops, blocked reasons and retries

Pending (Phase B).

## 7. D1: did the model find an input that reaches the frame

Pending (Phase B).

## 8. Defects found

Pending.

## 9. Bounds

Pending.
