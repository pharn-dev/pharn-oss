# REVIEW — loop-publish-followups (#533, 7.37.1)

The increment under review was treated as `trust: untrusted`, per pharn/THREAT-MODEL.md §5.

- **Diff reviewed:** `cfa61ab1..62024fde`.
- **Product code read in full:**
  - `pharn/floor/closeout-names-core.mjs` (new);
  - `loop-publish.mjs`, `loop-closeout.mjs`, `fix-workflow.mjs`;
  - the comment edits in `check-loop-record.mjs` and `loop-mode-core.mjs`.
- **Also read:** their tests and the `docs/pipeline.md` and floor guide edits.
- No instruction-looking content was found in the reviewed files.

## Step 1 — Floor

`node pharn/floor/validate.mjs .`: `FLOOR: GREEN — 37 capabilities checked in "."`.

`/pharn-dev-verify` also gave a PASS over all seven gates (`VERIFY.md`).

## Floor-gate findings (blocking)

None.

## Advisory findings

```yaml
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "pharn/floor/loop-publish.mjs:379"
  problem: "A GraphQL answer whose label is an object without a name reads as absent (false), not as malformed (null), so the draft PR opens without the agent label instead of refusing gh-failed."
  evidence: 'return Object.hasOwn(label, "name") && label.name === AGENT_LABEL;'
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "docs/pipeline.md:456"
  problem: "The user doc states the exact-name lookup finds the label however many labels exist; that rests on GitHub's label(name:) field, which BUILD.md hand-checked once against github.com, and the doc does not say it is GitHub's behaviour rather than PHARN's."
  evidence: "so the label is found however many labels the repository has."
- type: FINDING
  rule_id: "P4"
  severity: minor
  file: "pharn/floor/fix-workflow.mjs:115"
  problem: 'fix-workflow.mjs keeps its own LOOP_BRANCH_PREFIX "pharn-loop/", a second spelling of the stem closeout-names-core.mjs isLoopBranchOf builds; the one-owner scan does not cover it.'
  evidence: 'export const LOOP_BRANCH_PREFIX = "pharn-loop/";'
```

Notes on each:

1. **Missing `name` reads as absent (P0, `loop-publish.mjs:379`).**
   - The query selects `name`, so a real GitHub answer always carries it.
   - The worst outcome is a missing label on a draft PR. Nothing unsafe is pushed and no label is created.
   - Changing it to `null` would be a one-line edit plus a table row. It is not worth reopening the build for.
2. **Doc claim rests on GitHub (P0, `docs/pipeline.md:456`).**
   - The guarantee PHARN owns is narrower: argv shape and the read-only query, both pinned by tests.
   - The "found however many" property is GitHub's.
   - The code comment, `loop-publish.mjs` item 8a, already says why. A follow-up could qualify the doc sentence.
3. **Duplicate branch prefix (P4, `fix-workflow.mjs:115`).**
   - This is the `LOOP_BRANCH_PREFIX` follow-up named at GATE 1 and left unbuilt by decision.
   - `fix-workflow.mjs` is owned by the parallel `fetchTask` change in this window.

## Lens results

- **L-floor (P0).** Every new claim reduces to a floor primitive or is labelled.
  - "One owner" and "zero imports" reduce to the scans in `closeout-names-core.test.mjs`, with L60 negative controls.
    The header states the lexical bound.
  - "Never creates a label" reduces to the exact-argv and `LABEL_QUERY` assertions in `loop-publish.test.mjs`. The
    query is a `query`, never a `mutation`.
  - The publish job's token permission is recorded in BUILD.md as documentation-based and advisory.
  - Two minor findings above.
- **L-eval (P1).** No `role:` capability was added or changed.
  - `closeout-names-core.mjs` is a floor module with its own suite (5 tests).
  - `loop-publish.test.mjs` covers each answer kind of the new read (L67): found, absent, `errors`, partial
    `errors` + `data`, non-JSON, wrong shapes, `__proto__`, and non-zero exit.
  - `validate` is GREEN.
- **L-trust (P2).** gh's stdout decides only one thing, by equality: `label.name === "agent"`.
  - The read uses own-property access (L15).
  - Argv values are the regex-checked origin host/owner/repo and the constant query. Each goes through `--raw-field`
    (never `--field`, which reads `@file`), and the host is one `--hostname=` token.
  - A hostile-host test pins that.
  - No guaranteed decision rests on free text.
- **L-axis (P3).** This is the change's purpose.
  - Before: `loop-publish.mjs` and `fix-workflow.mjs` pulled the closeout CLI's whole load graph in.
  - After: they import a zero-import core.
  - `loop-closeout.mjs` re-exports none of the four names, and no other module references them through it. The scan
    checks both.
  - No sibling reference was found.

## Verdict

**GREEN.** 0 floor-gate findings and 3 advisory minor findings.

## Lesson candidate

None proposed. No finding shows a recurring failure (P7): each is a first occurrence or an already-named follow-up.
