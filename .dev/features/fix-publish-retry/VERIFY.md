# VERIFY — fix-publish-retry

Gates declared explicitly at `run-gates.mjs init --stage verify` (`source: explicit`); `instruction-growth` and
`reconcile` were added by the helper. Each gate ran through `run-gates.mjs run --next`, one process at a time.
`check-verify.mjs --stamp pharn/.run/pharn-dev-verify/gates/stamp.json --feature fix-publish-retry` exited 0.

This is the third verify run, and its verdict is the one recorded below.

1. **First run:** PASS, stamp `042c9ee4…`.
2. **Second run:** PASS, stamp `d5d2c7c6…`. It followed the test stub change for the 7.37.1 label read and a
   `CHANGELOG.md` sentence fix. This was the head of PR #540 at `9a35bced`.
3. **Third run:** after `origin/main` merged #539 (7.37.1, `95f20f26`) and that was merged into this branch (merge
   commit `d5ba3e6c`). The merge kept main's `[7.37.1]` CHANGELOG section byte-for-byte below `[7.37.2]`.
   `SKILLS_VERSION` and the README badge stay 7.37.2, and `pharn-install.json` was regenerated with
   `npm run docs:generate`. The re-run tests' gh stub dropped its legacy `gh label list` arm and now expects
   `api graphql`.

| gate                 | exit |
| -------------------- | ---- |
| `test`               | 0    |
| `validate`           | 0    |
| `lint`               | 0    |
| `format:check`       | 0    |
| `lint:md`            | 0    |
| `instruction-growth` | 0    |
| `reconcile`          | 0    |

`reconcile` came back `CLEAN`. The epoch is the build's, anchored by `pharn-dev-build`, and was not re-anchored. It
reconciled 26 paths with no escapes. The 19 paths #539 brought in are listed under `merged`, with a warning that HEAD
moved since the anchor (`d8b82411` → `d5ba3e6c`): each of those paths' bytes now is its blob at `95f20f26`. The
pipeline stages' own artifacts are exempted.

Stamp `42593219aaeb4488b647fe912f02d823723bbaf3b1e09816d00bbe4a298e4b35`, fingerprint
`78cbd931a7fe350391b73a5a60d1f6d1c77f983da320aaeb90ef7c5da4da61b6`. A stamp certifies internal consistency, not
provenance (P0).

No `check-structural` gate: the feature commits no eval pair of its own (no capability changed).

Verifiers: no verifiers registered — floor gates only.

VERDICT: **PASS**
