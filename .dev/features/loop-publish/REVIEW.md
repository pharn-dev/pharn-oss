# REVIEW — loop-publish (CORE-535)

Floor first: `node pharn/floor/validate.mjs .` — GREEN (37 capabilities). Verify PASS and regress no-regressions stand
(`VERIFY.md`, `REGRESSION.md`). Reviewed: `pharn/floor/loop-publish.mjs` and its suite, the `loop-closeout.mjs` kept
document and its tests, the `pharn-loop-close.md` Step 7 bullet, `docs/pipeline.md`, `docs/guarantees.md`, `README.md`,
`CHANGELOG.md`, the floor guide section. Everything below is advisory.

## Floor-gate findings

None.

## Advisory findings

### L-floor (P0)

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/loop-publish.mjs:307"
  problem: "The label lookup reads at most 100 labels matching gh's fuzzy search for 'agent'; in a repository with more than 100 such labels the exact `agent` label could fall outside the page and the PR would open without it (reported as `label: absent`), never with a wrong label."
  evidence: 'return ["label", "list", "--repo", repo, "--search", AGENT_LABEL, "--json", "name", "--limit", "100"];'
```

Every guarantee the increment states reduces to tested code over equality, enum and regex checks (the closeout
document's fields, the argv, the ref compare), and each doc says what stays advisory: the document's honesty
(agreement, not provenance), the accidental-only session check, the token's scope, and in GitHub Actions the
workflow's own job of keeping a push token out of the model's session. No sentence calls a hook, a test or a contract
a guarantee beyond that.

### L-eval (P1)

No capability (`role:`) is added, so no eval binding applies. The suite covers each refusal code, the three argv lists
and their order against a local bare remote, the quick-run body, the slug refusal before any spawn, and per-pattern
controls for the source scan (L60).

### L-trust (P2)

No instruction-looking content was found in the reviewed files. `RUN-REPORT.md` text reaches GitHub only as the PR body
on stdin, never as an argv, and no branch reads it. The residual (GitHub renders the body, so text a fence fails to hold
could show a link, an image or a mention in the draft) is stated in the module header and in `docs/pipeline.md`.

### L-axis (P3)

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: "pharn/floor/loop-publish.mjs:85"
  problem: "Importing four names from loop-closeout.mjs pulls the closeout's whole load graph (supervisor, spec-amend, pre-run-snapshot) into the publish step; a load failure anywhere in it crashes publish with exit 1. That is the fail-safe direction (nothing is pushed), but a small shared core would cut the coupling."
  evidence: 'import { GREEN_TOKENS, SCHEMA as CLOSEOUT_SCHEMA, closeoutDocPath, isLoopBranchOf } from "./loop-closeout.mjs";'
```

One reason to change per file holds: `loop-publish.mjs` changes when the publish rules change, and the closeout keeps
only the document write. Not a sibling-module reference (both live in `pharn/floor/`).

## Verdict

GREEN — 0 floor-gate findings, 2 advisory (minor). Both are follow-ups, not blockers: `publish-label-paging` (page the
label read, or look the label up by exact name) and `closeout-names-core` (move `SCHEMA`, `GREEN_TOKENS`,
`isLoopBranchOf` and the document path into a dependency-free core).

## Lesson candidate

None proposed. The one surprise of the run (verify run 1's `lint:md` red from a worktree with no `node_modules`
resolving the main checkout's stale devDependencies) is a session-environment issue, not a failure of a PHARN mechanism.
