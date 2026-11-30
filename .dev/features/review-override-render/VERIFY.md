# VERIFY — review-override-render (CORE-617)

Gates run through `pharn/floor/run-gates.mjs` (the pinned `init` line, one `run --next` per gate in the background),
verdict by `pharn/floor/check-verify.mjs --stamp`. Three stage runs, each from `init`, each recorded verbatim below.
Only the last stamp is the verdict.

## Run 3 — the verdict (2026-11-30 14:25–14:45, load average ~5)

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

`test`: 7,336 passed, 0 failed, 1 skipped (836 s). Stamp sha256 `ab1fb63a…b7552`; `check-verify.mjs` exit 0.

**VERIFIED: floor gates PASS.**

## Runs 1 and 2 — FAIL, recorded (environmental, fixed, then re-run)

- **Run 1** (12:05–13:30, load average 60–200): `verdict: FAIL`, `failing_gates: ["lint:md", "test"]`, stamp sha256
  `c8a11531…3ed1`.
  - `lint:md`: three MD038 errors in `.dev/features/template-mask-suppression{,-2}/PLAN.md`, files this increment does
    not touch. Cause: this worktree had no `node_modules`, so `npm run` resolved the main checkout's stale install
    (`markdownlint-cli2` 0.16.0, `markdownlint` 0.36.1) instead of the lockfile's (0.24.2 / 0.42.2). Fix: `npm ci` in
    this worktree (gitignored `node_modules`; `prettier` 3.10.1 in both). Run 2 and run 3 read `lint:md` 0.
  - `test`: 7,328 passed, 1 failed — `pharn/floor/entry-gates.test.mjs` "CLI cache (AC3)", assertion "red with an
    unmeasured gate beside it", `6 !== 4`.
- **Run 2** (13:42–14:25, load average 63–233 during `test`): `verdict: FAIL`, `failing_gates: ["test"]`, stamp sha256
  `27697471…360a`. The same single test failed the same way (7,335 passed, 1 failed).
- Cause of the `test` red: that test starts the entry-gate runner with a 1,000 ms gate timeout
  (`start(slow, "1000")`) and expects the fast `test` gate to finish inside it. Under a load average of 60–230 on 8
  cores, the spawned gate's own start exceeds 1 s, so both gates read unmeasured (exit 6) instead of one red and one
  unmeasured (exit 4). The file is outside this increment's `## Files`. It passed at base and at head in
  `/pharn-dev-regress` (concurrency 3), and the same test failed at base only in CORE-596's regress
  (`.dev/features/review-target-total-cap/REGRESSION.md`). The environment fix was the machine's load dropping to ~5;
  run 3 started then, from `init`, and the test passed.

## Verifiers

No verifiers registered (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`) — floor gates only.

Verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
