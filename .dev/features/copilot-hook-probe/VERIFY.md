# VERIFY — copilot-hook-probe

This is the verify of the fix iteration after GATE 2 (`SHIP.md`, "Fix iteration"). It replaces the first verify,
whose stamp was `bccd76a0…` (`PASS`, over the tree before `main` was merged in and before the fix). The tree
verified here is the merge of `main` at `555d4277` (commit `625a2cd4`) plus the fix: more tests in
`kit/evidence.test.mjs`, two sentences in `kit/README.md`, and the wording of this increment's CHANGELOG entry.

The gates ran through `pharn/floor/run-gates.mjs` (`init`, then one `run --next` call per gate, with
`--timeout-ms 3600000`), and the verdict is `check-verify.mjs --stamp`, exit 0. The seven `run --next` calls were
started one after another by one small Node loop in a single background call, which stops at the first call that
does not exit 0 or that finalizes the stamp.

| gate                 | exit | wall    |
| -------------------- | ---: | ------- |
| `test` (`npm test`)  |    0 | 978.8 s |
| `validate`           |    0 | 0.5 s   |
| `lint`               |    0 | 37.1 s  |
| `format:check`       |    0 | 265.7 s |
| `lint:md`            |    0 | 60.8 s  |
| `instruction-growth` |    0 | 0.7 s   |
| `reconcile`          |    0 | 0.9 s   |

The wall times are long because other sessions held this machine's load average near 65 during the run.

- **`npm test`:** 7,435 tests, 7,434 passed, 0 failed, 1 skipped.
- **Completeness** (`stamp.aux.completeness`): exit 0, every concrete `## Files` path present (29).
- **Stamp:** `stamp_sha256` `91d22196…`. Fingerprint `worktree-fingerprint/3+sha256` `0b5f467c…`.
- **Reconcile:** `CLEAN`, epoch anchored by `pharn-dev-build` after the merge commit `625a2cd4`, 3 paths reconciled
  (`CHANGELOG.md`, `kit/README.md`, `kit/evidence.test.mjs`), `escapes: []`. `CLEAN` means no escape was detected,
  never that none occurred.
- **The increment's own test** (`.dev/features/copilot-hook-probe/kit/evidence.test.mjs`, now 22 tests) is inside
  `npm test` through its `.dev/**/*.test.mjs` glob. No eval pair ships with this increment, so there is no `eval:*`
  gate.

**VERIFIED: floor gates PASS.**

No verifiers are registered (`count-verifiers.mjs`: `{"registered":0,"verifiers":[]}`), so this verdict comes from the
floor gates only.

## The run before this one was a FAIL, and it is recorded

The first run of the fix iteration (stamp `43717404…`) read `VERIFY FAILS: gate(s) test red`: 7,433 passed, 1 failed.
The failing test was this increment's own sweep:

```text
no committed file of this feature holds a home path, a temp root, a token shape or an e-mail address
+ 'kit/README.md: temp root'
```

The cause was the fix itself. Its new sentence in `kit/README.md` named the two macOS temp roots with their slashes,
which is the shape the sweep looks for. The sentence was reworded, the test file passed alone (22 of 22), and the
stage was run again from `init`. The table above is that second run; no gate value was carried over from the first.

_verified = the named gates passed; this is NOT a guarantee of correctness beyond what those gates check — verifier
concerns are advisory help, not assurance._ In particular:

- Nothing here re-runs a measurement against Copilot CLI. The record's figures rest on the 80 invocations of
  2026-12-06, not on these gates.
- The gates hold that every citation in `RECORD.md` has a row in `evidence/`. They do not hold that a committed row is
  the line Copilot wrote, nor that `RECORD.md` equals the comments on CORE-630: the raw logs and the comment listing
  are outside the repository.
- The new tests run `kit/collect-evidence.mjs` on a small runs folder the test builds. They hold how the collector
  scrubs and what it refuses on that folder, not what it did on the real runs.
- The committed kit was not run against Copilot CLI. Its one-time check with a stub named `copilot` is described in
  `kit/README.md` and is not a gate.
- `/pharn-dev-regress` was not run again for the fix. Its verdict (`REGRESSION.md`) is over the first build at base
  `51e7efe2`. The fix changed three paths, all declared in the plan, and the whole-repo gates above ran over the
  merged tree.
