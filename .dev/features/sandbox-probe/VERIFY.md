# VERIFY — sandbox-probe

Gates run by `pharn/floor/run-gates.mjs` (`init --stage verify --feature sandbox-probe`, then `run --next` until
finalized) at HEAD `ad223cfc` (the build, the regress commit and the merge of `origin/main` `7047320f`), and judged by
`check-verify.mjs --stamp` (exit 0). Stamp sha256 `73908ad9…2cd1`.

| gate               | exit | duration |
| ------------------ | ---- | -------- |
| test               | 0    | 906 s    |
| validate           | 0    | 0.1 s    |
| lint               | 0    | 6 s      |
| format:check       | 0    | 74 s     |
| lint:md            | 0    | 57 s     |
| eval:trust-fence   | 0    | 0.05 s   |
| instruction-growth | 0    | 0.6 s    |
| reconcile          | 0    | 15 s     |

**VERIFIED: floor gates PASS.** Completeness: every concrete `## Files` path of the plan is present.

`reconcile`: `CLEAN`, 0 escapes, 2 exempted (this feature's pipeline artifacts), 50 `merged` (paths whose bytes are the
upstream bytes the `origin/main` merge brought in, which is what that list is for). The build's own writes after the
anchor were all to paths the plan's `## Files` declares: the record, runbook, kit, evidence, `.prettierignore` and
`CHANGELOG.md`, including the two review-fix edits made under a re-set plan scope after regress.

Verifiers: no verifiers registered — floor gates only.

Orchestration notes (advisory): the `run --next` line was repeated by `pharn/.run/pharn-dev-verify/next-loop.mjs`
(the same argv, one gate per call, stopping on `finalized` or a non-zero exit) because the session is worktree-isolated
and the call had to run in the background; no gate was measured outside the runner.

Verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance. In particular no gate reads the record's claims about the sandbox.
