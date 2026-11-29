# VERIFY — stop-guard-session-root

Gates run through `pharn/floor/run-gates.mjs`, verdict by `pharn/floor/check-verify.mjs`. **Run 2** (stamp `e636afdd…`),
on the tree after `origin/main` (7.27.0, #508) was merged in and this release renumbered 7.26.3 → 7.27.1; run 1
(stamp `a2b30568…`, before the merge) was also PASS on every gate.

| gate               | exit |
| ------------------ | ---- |
| test               | 0    |
| validate           | 0    |
| lint               | 0    |
| format:check       | 0    |
| lint:md            | 0    |
| instruction-growth | 0    |
| reconcile          | 0    |

`npm test` took 887 s (747 s in run 1). `reconcile` is CLEAN: no path changed since the build's anchor that the write guards would have
denied (the maintainer's patch was committed before the anchor, L68). Build completeness: every `## Files` path is
present.

VERIFIED: floor gates PASS.

Verifiers: no verifiers registered — floor gates only.

Verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance.
