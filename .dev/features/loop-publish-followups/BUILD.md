# BUILD — loop-publish-followups (#533)

Built from `PLAN.md` (GATE 1: a delegated orchestrator decision, recorded there). Spec hash matched the pin. Scope set
from the plan's `## Files` and the reconcile epoch anchored after it (`--by pharn-dev-build`, 17 scope entries).

## What landed

- **Items 1 and 2:** the two comments, as planned. One addition to item 2: the `LOOP_MODES` sentence now names
  `loop-closeout.mjs` as well (it builds its `MODE_ENUM` from it; grep showed three importers, not the two the
  sentence named).
- **3a:** `labelArgs` is `gh api graphql --hostname=<host> --raw-field query=<LABEL_QUERY> --raw-field owner=…
--raw-field name=… --raw-field label=agent`; `hasAgentLabel` reads `data.repository.label` with own-property tests.
  Both GRILL findings are folded in: the host is one `--hostname=` token (a host starting with `-` cannot be parsed as
  a flag), and the partial-result shape (`errors` beside `data`) is pinned as `gh-failed`. The module's source scan is
  unchanged and still passes: `"-f"` stays forbidden, which `--raw-field` avoids.
- **3b:** `pharn/floor/closeout-names-core.mjs` holds the four names, moved unchanged. `loop-closeout.mjs` imports
  them and re-exports none; `loop-publish.mjs` and `fix-workflow.mjs` import them from the core. The one-owner scan
  treats `SCHEMA` by its literal (`pharn-loop-closeout/1`), since every floor module names its own schema `SCHEMA`
  (`loop-publish.mjs` included). Following the GRILL testability note, the scan also refuses a re-export.
- `fix-workflow.mjs`: its import line plus the two comment lines that named `loop-closeout.mjs` (26, 114). Line 230
  (GATE 1 Q1's third line) cites `isLoopBranchOf` without naming any module, so it stays as it is.
- `fix-workflow.test.mjs`: the `CLOSEOUT_SCHEMA` import, and its E2E stub gh answering `api` with the GraphQL shape.

## Hand check against real gh (read-only, once; not suite coverage — L67)

The built `labelArgs("github.com/pharn-dev/pharn-oss")` was run through `gh` 2.106.1 with this machine's
authentication. Every call was a GraphQL query, so nothing was written:

| variant                  | exit | stdout                                                           | `hasAgentLabel` |
| ------------------------ | ---- | ---------------------------------------------------------------- | --------------- |
| as built (`label=agent`) | 0    | `{"data":{"repository":{"label":null}}}` (the repo has none)     | `false`         |
| `label=bug`              | 0    | `{"data":{"repository":{"label":{"name":"bug"}}}}`               | (exact found)   |
| `label=BUG`              | 0    | `{"data":{"repository":{"label":null}}}`                         | —               |
| `name=no-such-repo-xyz`  | 1    | `{"data":{"repository":null},"errors":[{"type":"NOT_FOUND",…}]}` | `null`          |

So the argv is accepted as written (`--hostname=` form, raw fields as GraphQL variables). An absent label is `null`
at exit 0, and an unresolvable repository exits 1 with `errors`. On this measurement `label(name:)` matched case
sensitively (`BUG` did not find `bug`), so the exact-name equality is consistent with GitHub's own answer. That is
one observation on one repository, not a documented guarantee.

## The fix workflow's publish-job token (GATE 1 ask)

`pharn/floor/fix-workflow.yml`, read live: the workflow default is `permissions: {}`. The `publish` job, the only one
that runs `loop-publish.mjs`, holds `contents: write` and `pull-requests: write`, and passes `GH_TOKEN: ${{
github.token }}`. GitHub's fine-grained permissions table (docs.github.com, "Permissions required for fine-grained
personal access tokens", fetched this run) lists `GET /repos/{owner}/{repo}/labels` and `GET …/labels/{name}` under
**Issues: read** or **Pull requests: read**, and not under Contents. So `contents: read` alone is **not** documented
as enough. The job's `pull-requests: write` includes the read, so the label read is covered. It is also the same
permission the replaced `gh label list` (GraphQL `repository.labels`) needed, so the publish job's permissions do not
change. ADVISORY (P0): GitHub documents the REST mapping; that the GraphQL `label` field follows it is inferred, not
measured in Actions here. No `fix-workflow.yml` change is needed.

## Floor

`node pharn/floor/validate.mjs .` — see below (Step 3). Suites run one at a time: `closeout-names-core.test.mjs` 5/5,
`loop-publish.test.mjs` 23/23, `fix-workflow.test.mjs` 25/25, `loop-closeout.test.mjs` 75/75. `npm run docs:generate`
rewrote `pharn-install.json` and the README current-state block (floor checkers 172 → 173); `docs/capabilities/` and
the lessons index regenerated with no byte change.
