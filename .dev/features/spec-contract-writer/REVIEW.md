# REVIEW — spec-contract-writer (CORE-538, 7.36.0)

- **Reviewed:** `555d4277..36402191` (build `ce4886c3`; regress `f1d96d95`; verify `36402191`)
- **Trust:** the increment is `trust: untrusted`. Nothing in the reviewed files read as an instruction to the reviewer,
  and nothing changed this review's behavior.
- **Floor first:** `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities`. Verify `PASS` (7 gates),
  regress `no-regressions`.

## Floor-gate findings (blocking)

None.

## Advisory findings

```yaml
- type: FINDING
  rule_id: "P0"
  severity: important
  file: ".claude/commands/pharn-test.md:331"
  problem: >-
    Under /pharn-loop the test stage is decided by check-test-stage.mjs, which does not read the contract. A
    contract-red or contract-unusable stop in Step 6b is therefore not a loop stop, and a loop can commit a green
    result whose spec-contract.json is missing or RED.
  evidence: >-
    pharn-test.md labels it "Advisory: that the step runs" (pharn-spec.md claims bullet), and spec-contract.md says
    "no PHARN gate reads it in 7.36.0". The claim is labeled, so this is not a floor-gate finding. It matters once
    pharn-ci reads the file (CORE-473).
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: ".claude/commands/pharn-test.md:331"
  problem: >-
    Step 6b names exits 1 and 2 of --complete/--check. Exit 3 from --complete (a legacy SPEC or a bootstrap lock) is
    covered only by "--check must print GREEN".
  evidence: >-
    Not reachable on the test-first path: a test-first lock needs criteria ids, and a bootstrap lock goes through
    Step B, which says there is no contract step.
- type: FINDING
  rule_id: "P2"
  severity: minor
  file: ".claude/commands/pharn-loop.md:178"
  problem: >-
    The loop grants `spec-contract.mjs --start *` / `--complete *` / `--check *`, so `--base <dir>` is reachable
    through them, exactly as with the existing `ac-tests-lock.mjs --write *` grant.
  evidence: >-
    The write lands only at <base>/<name>/spec-contract.json, and only when an Approved, un-drifted SPEC is there
    (check-spec-approved.mjs). It is a Bash write (pharn/LIMITS.md §6). This matches the lock grant, so it is accepted.
- type: FINDING
  rule_id: "P4"
  severity: minor
  file: "pharn/ARCHITECTURE.md §6"
  problem: >-
    The pipeline artifact table does not name spec-contract.json. The contract doc and both commands do, so nothing
    is unowned. This is a trusted doc, so a human makes the edit.
  evidence: >-
    Follow-up for a maintainer. No patch script was written, because no build step needs the edit.
```

## Lens notes

- **L-floor (P0):** every new claim reduces to a primitive or is labeled. `--start` re-verifies the SPEC's content-hash
  by spawning `check-spec-approved.mjs`. `--complete` and `--check` compare closed shapes against `checkLock` (the
  lock's own content-hash check) and the SPEC pin. Canonical bytes are byte equality. The schema file is called a
  draft, the stricter validator is named as the floor one, and a dev test binds the two. Provenance, a person, and
  that the step runs are each stated as not proven.
- **L-eval (P1):** no Capability was added (`validate` GREEN, 37 unchanged). The checker ships with its suite
  (`spec-contract.test.mjs`, 31 tests, every RED kind). `.dev/floor/spec-contract-schema.test.mjs` ran at verify, not
  skipped. The orchestrator's CI-log condition (the ajv tests must RUN in `ci.yml`) is checked after push.
- **L-trust (P2):** `tests[].test` is copied as untrusted data and never printed. Refusals name kinds, AC ids and
  paths. The SPEC is read only for frontmatter scalars and criteria ids.
- **L-axis (P3):** `spec-contract.mjs` imports only floor modules (`frontmatter-core`, `spec-template-core`,
  `ac-tests-lock`, `shelled-verdict-core`, `gate-run-core`). The contract doc is schema-only under `pharn-contracts`.
  `check-ac-tests.mjs` keeps a literal `CONTRACT_NAME`, which a parity test pins to the writer's, rather than
  importing the writer.

## Verdict

**GREEN: 0 floor-gate findings, 4 advisory (1 important, 3 minor).**

## Proposed lesson candidate (not canon; promotion is a separate human-gated `/pharn-dev-memory-promote`)

- **Candidate:** a new non-test `pharn/floor/*.mjs` that reads frontmatter (`matchFrontmatter`, `frontmatterEntries`,
  `looseFrontmatter`, `FM_RE`, a `^---` literal) must be added to `CONSUMERS` in `pharn/floor/frontmatter-core.test.mjs`.
  Plan that test file in `## Files`, or the build's first full `npm test` REDs on the 6.65.2 closure. Widening the
  plan after the anchor then forces a second anchor.
- **Provenance:** feature `spec-contract-writer`, commit `ce4886c3`, source `VERIFY.md` "The reconcile epoch". This
  is one real occurrence. The PLAN's Discovery named the sweep as an invariant but not the list.
