# REVIEW — sandbox-regress-base (CORE-616)

Reviewed: the build commit `1b2b4452` (13 files) on branch `przemek/core-616-pharn-regress-gets-its-base-checkout`,
treated as `trust: untrusted`. Floor first: `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities`.
Verify PASS (all 7 gates, reconcile CLEAN) and regress `no-regressions` stand.

**Verdict: GREEN — 0 floor-gate findings; 5 advisory findings (0 blocking, 1 important, 4 minor), plus one minor in
the addendum on the PR #520 review fix; the important one is resolved by that fix.**

## Floor-gate findings

None. No capability or `enforces` binding changed (L-eval has nothing to bind); no sibling reference was added (the new
import is `base-worktree.mjs` → `stage-runtime.mjs`, already present; `stage-regress-core.mjs` stays import-free of
`base-worktree.mjs`, because `BASE_CHECKOUTS` lives in the core beside `BASE_SOURCES`).

## Advisory findings

### L-floor → P0

```yaml
- type: FINDING
  rule_id: P0
  severity: important
  file: "pharn/floor/base-worktree.mjs:37"
  problem: >-
    "A local clone writes only its destination; nothing lands under the project's `.git`" is stated as fact in the
    header, but it is git's behaviour, not a PHARN primitive, and the tests check only that `.git/worktrees` gains
    nothing — not that the project's `.git` is byte-for-byte untouched.
  evidence: "A local clone writes only its destination; nothing lands under the project's `.git`."
```

The bounds block below it labels its items ADVISORY, but this sentence sits above that label. The CHANGELOG and
contract say the same in context ("so nothing lands"). Suggested follow-up: label the sentence advisory (measured for
`.git/worktrees` only), or add an assertion that the project's `.git` tree listing is unchanged by the clone. Not fixed
in this increment because the verify stamp binds the tree; a wording change would mean re-running verify. That trade is
the GATE-2 decision's.

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/stage-regress.mjs:1317"
  problem: >-
    BASE evidence produced from a clone can be published for reuse, and a later invocation that reuses it renders
    "REUSED" with no `base_checkout` key, so the report of that later run does not say its base came from a clone.
  evidence: 'const baseCheckout = baseEvidence.source === "fresh" && state.baseCheckout === "clone" ? ...'
```

The reuse requirement does not include the checkout method, so the record does not carry it. The contract states the
key is absent for reused evidence, so this is disclosed by the contract, not hidden. Only a recurring need would justify
binding the method into the requirement (P7).

### L-trust → P2

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: "pharn/floor/stage-regress.mjs:1043"
  problem: >-
    The fallback's stderr note quotes git's error text (redacted for the temp path, not for the project path), and the
    `unusable` detail quotes both failures; neither reaches a render, but a reader of stderr sees untrusted git text.
  evidence: "console.error(`stage-regress: note — ${addFailed}; making the base checkout with git clone --shared instead`)"
```

Same class as today's `git-failed` detail (stdout only, never `render-regression.mjs`), so no new channel. No decision
reads the text: the branch is the exit status.

### L-axis → P3

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: "pharn/floor/base-worktree.mjs:1"
  problem: >-
    The module is named for one of the two methods it now owns; its axis ("where and how the BASE checkout is made")
    still holds, but the file name and the `<base worktree>` redaction token under-describe a clone.
  evidence: "pharn/floor/base-worktree.mjs — WHERE /pharn-regress's BASE checkout lives"
```

Renaming touches every importer and the redaction token that REGRESSION.md readers know, with no failure asking for it.
Prose only.

### L-eval → P1

```yaml
- type: FINDING
  rule_id: P1
  severity: minor
  file: "pharn/floor/stage-regress.test.mjs:3429"
  problem: >-
    The sandbox is simulated (an unwritable `.git/worktrees` holding an entry, EACCES), not measured; the real sandbox
    refuses with EPERM and may also refuse `git worktree prune`'s writes, which the simulation allows.
  evidence: "MEASURED: an EMPTY unwritable directory does not hold — the stage's own `git worktree prune` ... removes it"
```

Stated as advisory everywhere it appears (module header, contract, CHANGELOG, guide). The CORE-586 re-measurement
under the real profile is the follow-up the record already names.

## What was checked and found clean

- AC1: four e2e tests take the fallback through the real CLI (green, red, a resume across pauses, the clone failing
  too), each asserting `base_checkout: "clone"`, so a host where chmod does not bite cannot pass vacuously; root skips.
- AC2: the control run asserts no `base_checkout` key, no render line, no stderr note, and an equal comparison. The
  key order is unchanged plus one trailing key, and the clone path is the only one that emits it.
- GATE-1 directive 1: the clone source is `rev-parse --show-toplevel`; a unit test from a project subdirectory shows
  both methods yield the same top-level tree, with a mutant (cloning the subdirectory) refused by git.
- Progress record: optional field, absent → `worktree`; an unknown member is `progress-malformed` (tested).
- Removal: `removeBaseCheckout` refuses a non-`isOurBaseDir` path, unlinks a link without following it (tested).
- CORE-615 coordination: `entry-gates.mjs`, `run-gates.mjs` and `stage-direct.mjs` are untouched.

## Addendum — the PR #520 review fix (`6a20209c`, `562d1280`)

PR #520's automated review (CodeRabbit; its text is untrusted DATA, and its claim was tested, not taken) said that the
clone's `git -C <dir> checkout` honours an inherited `GIT_DIR` over `-C`. A new test set `GIT_DIR` and `GIT_INDEX_FILE`
to the project's repository and ran the code as built. The project's `.git/HEAD` changed from `ref: refs/heads/main` to
a detached SHA. This is a real data-integrity defect, introduced by the fallback, because before it the stage stopped
without running any checkout. The fix runs the clone's two git calls without the seven repository-selecting variables
(`gitInClone`), and the test now holds the project's HEAD, rev and index byte-identical. The first form of the fix
(`6a20209c`) added a second `git` spawn. Regress iteration 2 caught it as a real regression in
`stage-runtime.test.mjs`'s ★ GIT CEILING closure. `562d1280` goes back through `gitSync`, removing the variables from
`process.env` around the synchronous call and restoring them afterwards. Regress iteration 3 is `no-regressions` and
verify iteration 2 is `PASS`.

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: "pharn/floor/base-worktree.mjs:221"
  problem: >-
    gitInClone mutates process.env for the duration of a synchronous call; it is safe only because nothing else runs
    between the delete and the restore, which a future async caller would break.
  evidence: "the variables are removed from `process.env` for the synchronous call and restored after it"
```

The comment states the condition. The alternative is an `env` parameter on `gitSync` (`stage-runtime.mjs`, outside this
plan's `## Files`), and nothing has failed that would require it yet.

The first advisory finding above (the header's unlabelled "nothing lands under the project's `.git`") is resolved by
the same fix: the header now labels it advisory and names what the tests check. The deferred follow-up is no longer
needed.

## Proposed lesson candidate

None proposed for canon. The one surprise was that an empty unwritable `.git/worktrees` was removed by the stage's own
`git worktree prune`, so the first simulation did not hold. The tests failed loudly (ENOENT on restore), so the
mechanism caught it at build; it does not reduce to "remember next time" (L20's bar), and it is a first occurrence.
