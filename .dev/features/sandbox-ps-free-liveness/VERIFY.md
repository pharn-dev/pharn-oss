# VERIFY — sandbox-ps-free-liveness (Linear CORE-615)

Attempt 3, after the GATE 2 fix round; earlier attempts under "History". Gates measured by `run-gates.mjs` (stamp
`3436ac4b…a022`, fingerprint `worktree-fingerprint/3+sha256` `4134bf45…edbc`), verdict by `check-verify.mjs`.

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

**VERIFIED: floor gates PASS.** Build completeness: every `## Files` path present.

No verifiers registered — floor gates only.

Verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.

## History

- **Attempt 1 — FAIL (`lint:md` exit 1), environmental.** All other gates that ran exited 0 (`test`, `validate`,
  `lint`, `format:check`, `instruction-growth`; `reconcile` not reached). `lint:md` reported three MD038 errors in
  `.dev/features/template-mask-suppression/PLAN.md` and `.dev/features/template-mask-suppression-2/PLAN.md`, files this
  increment never touched. Cause: this worktree had no `node_modules`, so `npx` resolved the main checkout's stale
  `markdownlint-cli2` 0.16.0 instead of the pinned 0.24.2. Fixed with `npm ci` in this worktree; the stage was re-run
  from `init`. Records: `pharn/.run/pharn-dev-verify/attempt1-gates/`.
- **Attempt 2 — FAIL (`test` exit 1), load timing.** One test failed:
  `CLI cache (AC3): a green clears the slot; a timed-out, a style-only or a peeked red is never recorded`
  (`pharn/floor/entry-gates.test.mjs`, "red with an unmeasured gate beside it", 6 !== 4) — at load 145 its red `test`
  gate's npm start outran the test's 1000 ms per-gate timeout and read unmeasured. The test passed in attempt 1 and
  in isolation. Fixed in the fix round inside `## Files` (8000 ms, which still times out the 30 s gate it targets),
  then regress and this stage were re-run. Records: `pharn/.run/pharn-dev-verify/attempt2-gates/`.
