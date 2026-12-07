# VERIFY — fix-publish-retry

Gates declared explicitly at `run-gates.mjs init --stage verify` (`source: explicit`); `instruction-growth` and
`reconcile` were added by the helper. Each gate ran through `run-gates.mjs run --next`, one process at a time.
`check-verify.mjs --stamp pharn/.run/pharn-dev-verify/gates/stamp.json --feature fix-publish-retry` exited 0.

This is the second verify run. The first also passed, with stamp `042c9ee4…`. After it, two declared files changed.
The `ghStub` in `pharn/floor/fix-workflow.test.mjs` now answers either form of the label read (`gh label list`, or
the `gh api graphql` read the parallel 7.37.1 branch adopts), and one `CHANGELOG.md` sentence was corrected. The
gates were then re-run from `init`, and the verdict below comes from that run.

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

`reconcile`: `CLEAN`, epoch anchored by `pharn-dev-build`, 7 reconciled, no escapes, nothing merged. Exempted are the
regress and verify stages' own artifacts.

Stamp `d5d2c7c653b33f4ee1550211afdfa4979760bcb72ba67c5a8445f92a041dc432`, fingerprint
`e4e827ad7b1aba723a7d539cb97d84aa82f58770087294790fd7eb03696297c1`. A stamp certifies internal consistency, not
provenance (P0).

No `check-structural` gate: the feature commits no eval pair of its own (no capability changed).

Verifiers: no verifiers registered — floor gates only.

VERDICT: **PASS**
