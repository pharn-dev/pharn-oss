# REVIEW — contract-scope-pin (CORE-539, 7.37.0)

- **Reviewed:** `36402191..be54306f`. That covers plan `b713ec96`, grill `30411c99`, build `4d6cb4b0` + `0c51b051`,
  regress `2f9a3eca` and the merge of CORE-538's head `b25b42b1`.
- **Trust:** the increment is `trust: untrusted`. Nothing in the reviewed files read as an instruction to the reviewer,
  and nothing changed this review's behavior.
- **Floor first:** `node pharn/floor/validate.mjs .` reports GREEN, verify is `PASS` (8 gates, post-merge) and regress
  is `no-regressions` (7,433 outside tests, per-test).

## Floor-gate findings (blocking)

None.

## Advisory findings

```yaml
- type: FINDING
  rule_id: "P0"
  severity: important
  file: "pharn/pharn-contracts/spec-contract.md"
  problem: >-
    The test-stage gate now reads the contract's scope, but no PHARN gate reads the rest of the contract. The full
    --check verdict (SPEC pin, criteria, tests, pinned files) is still read by no gate, so /pharn-loop can still
    commit a green result whose spec-contract.json is RED outside its scope. This narrows CORE-538's review finding 1
    without closing it.
  evidence: >-
    check-test-stage.mjs shells only `spec-contract.mjs --check-scope`. The contract doc says "One PHARN gate reads
    it since 7.37.0", and that gate compares the scope only. Follow-up: shell `--check` in the same place, or in
    check-loop-fresh.mjs.
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "pharn/floor/check-test-stage.mjs:214"
  problem: >-
    contract-unusable is emitted as a RED (exit 1) rather than as UNUSABLE (exit 2). check-loop-fresh.mjs maps every
    exit-1 RED from the test stage to ac-evidence-invalid (S13, "set the build aside"), so a malformed contract after a
    build reads as S13 rather than as front-stage-red (S11).
  evidence: >-
    loop-fresh-core.mjs: "if (t.status === 1 && /^RED /.test(token)) ... reason_code: \"ac-evidence-invalid\"". The loop
    still stops in both cases. Only the remedy named in the record differs.
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "pharn/pharn-contracts/spec-contract.md"
  problem: >-
    Deleting spec-contract.json, or only its scope key, reads as a pre-7.37.0 feature, and the gate passes.
  evidence: >-
    The doc states this as a P0 bound ("without a lock change (D7) the floor cannot tell the two apart"). The bound is
    labeled, so this is recorded and not a defect.
- type: FINDING
  rule_id: "P7"
  severity: minor
  file: "pharn/floor/spec-contract.mjs:178"
  problem: >-
    toGlob writes each of [ ] { } and a leading ! as `?`, which widens an allowed entry to paths that differ only in
    those characters.
  evidence: >-
    pharn-ci has no escape syntax (read at e1c0cf4d), and the contract doc names the widening. The drift check against
    pharn-ci's rule is deferred to pharn-ci CORE-476, together with the SC03 fixture AC.
```

## Lens notes

- **L-floor (P0).**
  - The new guarantee is "`/pharn-build` refuses when the PLAN's lists differ from the contract's scope". It reduces to
    an enum/regex check plus a content comparison in `spec-contract.mjs --check-scope`, read by exit code in
    `check-test-stage.mjs`.
  - Every refusal kind is in a closed set, `SCOPE_REDS` and `TEST_STAGE_REASONS`, and both are pinned by tests.
  - The schema's glob pattern is bound to `GLOB_RE.source` by `.dev/floor/spec-contract-schema.test.mjs`.
  - "Staying inside the scope" is explicitly not claimed. It is pharn-ci's check, deferred to CORE-476.
- **L-eval (P1).** No capability was added or changed. The floor checkers carry their tests: spec-contract has 45 plus
  538's merged test, and check-test-stage has 48. The diff-coverage gap in `withScope` was closed by exporting
  `fromScopeCheck` and testing it in-process.
- **L-trust (P2).**
  - PLAN and AC-TESTS.md paths are treated as data. They are read by the `## Files` grammar and put through the
    setter's `--check`, then `lstat`-ed (symlinks refused, dangling ones too). They are never resolved further or run.
  - Refusal lines quote PLAN text through `shown()`. The test-stage gate passes the child's lines on as data, and
    `check-loop-fresh.mjs` truncates and JSON-escapes them.
- **L-axis (P3).** `spec-contract.mjs` imports the floor's own cores (`plan-files-core.mjs`, `ac-tests-lock.mjs`) and
  shells the setter by path, following the precedent of check-spec-unscopable. No sibling capability reference.

## Process notes (stated, not findings)

- **Build Step 2b.** The pinned `xargs`/`$VAR` format block was not run, because worktree isolation refuses that
  shell form. prettier, eslint and markdownlint ran on each scoped file by name instead, and the repo-wide
  `format:check`/`lint`/`lint:md` were clean (and are verify gates).
- **Regress.** The pinned test line ran with `--test-concurrency=4` on both sides, under a host load of about 118 from
  other projects. The base checkout symlinked this worktree's `node_modules`. The base is `36402191`, passed
  explicitly (`REGRESSION.md`).
- **Verify.** It ran once before the merge (reconcile CLEAN over the build epoch), then again after re-anchoring
  following the merge of `b25b42b1` (`VERIFY.md`).

## Lessons

No candidate is proposed. The re-anchor after merging a sibling branch is already the recorded practice for a local,
non-origin merge, and nothing in this run was a new recurring failure (P7).

**Verdict: GREEN. 0 floor-gate findings, 4 advisory.**
