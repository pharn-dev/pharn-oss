---
name: spec-contract
trust: trusted
layer: pharn-contracts
purpose: "Single source of truth for pharn/features/<name>/spec-contract.json: the approved SPEC's id, pin and criteria, plus the tests and test files the AC-TESTS lock pinned before the build, in canonical bytes, for a CI reader to compare a change against. Schema only, zero behavior (P3, pharn/ARCHITECTURE.md §4). Code half: pharn/floor/spec-contract.mjs; tool-neutral half: pharn/floor/spec-contract.v1.schema.json."
---

# Contract — spec-contract

> A `pharn-contracts` schema (zero behavior, no `role:` — it is not a Capability). Enforcers **cite** it and
> **conform** to it; they do not restate its semantics (P4). The principles (P0, P2, P5) live in
> `pharn/CONSTITUTION.md`; the floor primitives in `pharn/ARCHITECTURE.md §2`.

## Why it exists

A CI check outside PHARN (pharn-ci) needs to know, for a pull request, which criteria were approved and which tests
were pinned for them before the build. PHARN's own record of that is the AC-TESTS lock (`ac-tests.md`, "The lock"),
whose shape changes with PHARN (`ac-tests-lock/7` today). A reader that parsed the lock would break on each change,
so PHARN writes a small, separate file with a published schema instead (orchestrator decision D1, 2026-12-07,
delegated; Linear CORE-472, CORE-538). The lock does not change for it (D7).

The contract restates facts the SPEC and the lock already hold, on purpose. It is never a second authority: every
value is derived by the floor from those two files, and **no PHARN gate reads it** in 7.36.0.

## The file

`pharn/features/<name>/spec-contract.json`, written only by `pharn/floor/spec-contract.mjs`, in two steps:

- **`/pharn-spec` Step 5** (`--start`), after the SPEC is pinned: the **approved part**.
- **`/pharn-test` Step 6b** (`--complete`), after its red run is recorded: the **completed part**, added to the
  approved part, which it may not change.

```json
{
  "approval": { "by": "model" },
  "criteria": [{ "id": "AC-1" }, { "id": "AC-2" }],
  "pinned": [{ "path": "tests/ac/demo.unit.test.js", "sha256": "<64 lowercase hex>" }],
  "schema": "spec-contract/1",
  "spec": { "content_hash": "<64 lowercase hex>", "id": "demo", "path": "pharn/features/demo/SPEC.md" },
  "tests": [
    { "criterion": "AC-1", "test": "tests/ac/demo.unit.test.js::AC-1: resets the counter" },
    { "criterion": "AC-2", "test": "tests/ac/demo.unit.test.js::AC-2: keeps the total" }
  ]
}
```

| key                 | part      | rule                                                                                                   |
| ------------------- | --------- | ------------------------------------------------------------------------------------------------------ |
| `schema`            | approved  | exactly `spec-contract/1`                                                                              |
| `spec.id`           | approved  | the SPEC's `spec_id`, which must equal `<name>` (a slug)                                               |
| `spec.content_hash` | approved  | the SPEC's `spec_content_hash` — the pin `check-spec-approved.mjs` re-verifies                         |
| `spec.path`         | approved  | `<features-dir>/<name>/SPEC.md`, relative to the project root (`pharn/features/…` by default)          |
| `approval.by`       | approved  | `model` when the SPEC's frontmatter `approved_by` is `model`, else `unstated` (D2)                     |
| `criteria[].id`     | approved  | the SPEC's `## Acceptance Criteria` ids, `AC-<n>`, unique, sorted by number; at least one              |
| `tests[].criterion` | completed | an id from `criteria`; every criterion has at least one test                                           |
| `tests[].test`      | completed | a test id from the lock's `red_run.acs`, in its `<path>::<name>` form, copied verbatim                 |
| `pinned[].path`     | completed | the lock's `files[].path`, sorted, unique                                                              |
| `pinned[].sha256`   | completed | the lock's `files[].sha256`                                                                            |
| `scope.allowed`     | optional  | globs, unique; with `scope.forbidden`, the optional scope part D4 defines. Nothing writes it in 7.36.0 |

The approved part is `schema`, `spec`, `approval` and `criteria`. The completed part is `tests` and `pinned`, both or
neither. Exactly these keys at every level. Every string value is non-empty, at most 4,096 characters, with no
control character.

**Canonical bytes.** Keys sorted at every level, `JSON.stringify(value, null, 2)`, one trailing LF. Arrays are in the
writer's order: `criteria` by AC number; `tests` by criterion, then that criterion's tests in the lock's (sorted)
order; `pinned` by path. Two runs over the same SPEC and lock write the same bytes, and `--check` REDs any other
bytes (`not-canonical`), which also catches a repeated key.

## Who writes what, and the refusals

- `--start` derives the approved part from the pinned SPEC and replaces any earlier contract: a re-approval or an
  amend re-pins the SPEC, and the next `/pharn-test` completes the new part. A legacy SPEC (no `spec_template`) has
  no criteria ids, so it gets no contract (exit 3).
- `--complete` re-derives the approved part. A contract on disk whose approved part differs is refused
  (`approved-part-changed`) and nothing is written: `/pharn-test` never changes what `/pharn-spec` wrote. No contract
  on disk (a SPEC pinned before 7.36.0) → the approved part is written too, with a `NOTE —` line. The completed part
  comes from a lock that `checkLock` (`ac-tests-lock.mjs`) finds clean with a recorded red run, whose `spec` equals the
  SPEC's pin and whose `red_run.acs` ids equal the SPEC's criteria. A **bootstrap** lock (`spec_kind: test-infra`)
  pins no test, so its contract keeps the approved part only (exit 3).
- `--check` re-derives both parts and compares. Its RED kinds: `not-canonical`, `spec-id-mismatch`,
  `spec-path-mismatch`, `hash-mismatch`, `criteria-mismatch`, `approval-mismatch`, `spec-not-approved`,
  `criteria-unusable`, `tests-mismatch`, `pinned-mismatch`, `lock-spec-mismatch`, `lock-red`. No contract is exit 3;
  a malformed one is `contract-malformed`, exit 2. The exit codes are the module's header.

`/pharn-loop` commits the file with the feature's other artifacts (`loop-closeout.mjs` `STAGE_ARTIFACTS`).
`/pharn-regress` exempts it (it changed since base by design); reconcile does not (`reconcile-ignore.json`
`pre_anchor_artifacts`), so a change during the build window stays visible; `/pharn-plan`'s mapping check REDs a
PLAN that would scope the build to it (`ac-artifact-in-plan`, `ac-tests.md`).

## The schema file

`pharn/floor/spec-contract.v1.schema.json` is the first draft of the tool-neutral schema (JSON Schema draft-07). It
admits every contract the floor writes, and a little more: it cannot state the orders, the one-test-per-criterion
rule or that a test's criterion is listed. The floor validator in `spec-contract.mjs` is the stricter of the two, and
a dev test binds the schema's keys, enums and patterns to it. The pharn-ci reader, its fixture, and a drift check
between this schema and pharn-ci's copy are **deferred to CORE-473** (D1): no reader exists yet.

## What it proves, and what it does not (P0)

- **Floor:** the contract on disk equals what the pinned SPEC (content-hash, re-verified by `check-spec-approved.mjs`)
  and the clean lock (`checkLock`, its own content-hash check) yield — equality over closed shapes (enum/regex), at
  `--check`.
- **Not provenance.** The SPEC, the lock and the contract are all files in the writable tree, so a self-consistent
  rewrite of the three passes `--check` and any reader alike (`pharn/LIMITS.md §9`, which this file repeats here,
  beside the writer).
- **Not a person.** `approval.by` never says a person approved (D2): `model` means `/pharn-spec --model-approve`;
  `unstated` means the file does not say (`pharn/LIMITS.md §1d`).
- **Not that the tests ran well.** `tests` copies the test ids the red run matched; what they assert is the lock's
  bound (`ac-tests.md`, "What it proves, and what it does not").
- **Bash reaches it.** The write guards cover the Write-tool surface only (`pharn/LIMITS.md §6`); only reconcile sees
  a change made during the build window.
- **It can go stale.** On a loop stop that is not green, the SPEC is set back to Draft and the uncommitted contract
  on disk no longer matches it (`--check` REDs `spec-not-approved`); the next approval re-runs `--start`.

## Trust (P2)

From the SPEC, the writer reads only frontmatter scalars and criteria ids. `tests[].test` is text a test runner
reported (a test title), copied as untrusted data: a reader matches it against its own results and never runs or
renders it as instructions. The writer never prints a test id; a refusal names kinds, AC ids and paths.
