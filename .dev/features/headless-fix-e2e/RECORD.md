# headless-fix-e2e: one headless fix run in a GitHub Actions runner (CORE-536)

Status: the fixture and a no-model preflight are measured (2026-12-06). The paid fix run was not dispatched (§5); it
moves to follow-up pharn-dev/pharn-oss#531.

## 1. What was measured

In one GitHub Actions job on `ubuntu-latest`, with PHARN 7.35.0 and Claude Code 2.1.333, before any model ran:

- the fix job's steps got no `GITHUB_TOKEN`, no `GH_TOKEN` and no git `http.*.extraheader` (§4);
- PHARN's isolation check read `ISOLATED` with `env:GITHUB_ACTIONS` as its only evidence (§4);
- Claude Code started headless (`claude -p … --permission-mode auto`) with `permissionMode: auto` and `/pharn-loop` among
  its slash commands, then stopped at once because no credential was set yet (§4).

Not measured: a full headless fix run, its stop decision, its cost and duration, the loop commit's isolation line, and
D1 (whether a model finds an input that reaches the frame). §5 says why.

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
- The model credential is the repository secret `CLAUDE_CODE_OAUTH_TOKEN`, a Claude subscription OAuth token from
  `claude setup-token`, not an API key (fixture commit `c5f09965`; the template names this alternative to
  `ANTHROPIC_API_KEY`). So the dollar figure in a run's `cost.json` would be notional, a list-price estimate Claude Code
  reports, not an amount billed; the token counts are the measurement. The secret was set on 2026-12-06 after the
  preflight; no run has used it.
- Repository setting: default workflow token `read`. "Allow GitHub Actions to create and approve pull requests" is off
  (§5).

## 3. Versions

Preflight run 47707971844: runner `ubuntu-latest`, Node 24 (`actions/setup-node`), Claude Code 2.1.333 (the template's
pin), PHARN 7.35.0 (release `v7.35.0`), pharn-cli 0.23.0, vitest 5.0.1.

## 4. Token, extraheader and isolation check

**Preflight, no model** (run 47707971844, 2026-12-06, dispatched before any credential existed, so no model tokens were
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
and stopped at once on `Not logged in · Please run /login` (`total_cost_usd: 0`), as expected with no credential. The
handoff and publish steps were skipped. The isolation line above is the check run by a separate step under a throwaway
feature name, not the isolation line of a loop commit: no loop ran.

## 5. Not run: the paid fix run

The fix run was not dispatched. The publish job opens the draft pull request with the job token, which needs the
setting "Allow GitHub Actions to create and approve pull requests". It is off for the `pharn-dev` organization, so the
repository cannot turn it on: `PUT repos/pharn-dev/pharn-fix-fixture/actions/permissions/workflow` with
`can_approve_pull_request_reviews=true` answered `409 Conflict` ("The organization does not allow GitHub Actions to
create or approve pull requests") on 2026-12-06, before and again after an attempt to change the organization
setting, and the read-back stayed `false`.

Dispatching anyway would waste the paid run. A green loop's publish job pushes `pharn-loop/fix-inc-discount-0001` and
then fails to open the draft (`loop-publish.mjs` exit 4). The branch stays on origin, so every later dispatch for the
incident stops in job `fetch` at `already-published`, before any model runs (the template's header says so). The draft
would have to be opened by hand, or the branch deleted before a retry.

Follow-up: pharn-dev/pharn-oss#531 runs the fix once the organization setting is on and completes §5 to §7 of this
record: the stop decision, duration per job, the token counts from `cost.json`, the loop commit's isolation line, every
stop or retry, D1's measurement and the draft pull request.

## 6. Defects found

None in what ran. The preflight exercised the fixture's fetch stand-in, the dependency install, both no-model checks and
Claude Code's headless start; none of the loop's own steps ran.

## 7. Bounds (P0)

- One run on one GitHub-hosted runner image on one day. The token and extraheader lines are what that job's steps saw;
  they follow from the workflow's `permissions:`, `persist-credentials: false` and env blocks, which a team's copy can
  change.
- The yes/no check reads the step's environment and git's config at every scope. It does not show what else the
  runner process can reach; `pharn/floor/fix-workflow.yml`'s header states that bound.
- `ISOLATED` is PHARN's advisory isolation check over environment-supplied evidence (`check-run-isolation-core.mjs`), and
  since 7.3.0 it does not count `GITHUB_TOKEN` under `GITHUB_ACTIONS` (DECISION.md C2), which is why the token check is
  a separate workflow step.
- The fetch job here reads a committed task; the template's pharn.dev request (pharn-app CORE-508) is unmeasured.
