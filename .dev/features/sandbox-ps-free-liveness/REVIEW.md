# REVIEW — sandbox-ps-free-liveness (Linear CORE-615)

Reviewed: the working-tree increment on `66c487cf` (the eight `## Files` paths). Reviewed as `trust: untrusted`; no
instruction-looking content in the reviewed files changed this review.

## Floor (P0)

`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. No capability or `enforces` changed, so
L-eval has nothing for the floor to bind. Standing verdicts at this review: regress `no-regressions`; verify NOT yet PASS — attempt 1 `lint:md` red on two untouched `.dev/features/template-mask-suppression*` plans (this worktree had no `node_modules`, so `npx` used the main checkout's stale markdownlint-cli2 0.16.0; fixed by `npm ci`), attempt 2 `test` red on one load-timing test (below). Both attempts are recorded in `VERIFY.md`.

## Floor-gate findings

None. No guarantee is claimed without a floor reduction or an `advisory`/bounded label, no capability lacks evals,
no sibling reference was added (`entry-gates.mjs` imports only `entry-gates-core.mjs`, as before).

## Advisory findings

### L-trust → P2

```yaml
- type: FINDING
  rule_id: P2
  severity: important
  file: "pharn/floor/entry-gates-core.mjs:92"
  problem: "The stated bound compares the beat to ps as equals ('as a process started with --nonce <n> in its argv satisfies ps'), but they differ for a forger: under ps a forged runner.json can point --abort only at a process whose kernel-held argv carries the nonce, while the beat's pid field is self-reported, so a Bash writer of pharn/.run/ (runner.json plus an advancing beat.json) can direct the no-ps --abort's SIGSTOP/SIGKILL at ANY same-user process group. It grants nothing such a writer lacks (it can run kill itself), but the sentence understates the difference."
  evidence: "Bash reaches, so agreement is checked, never provenance (as for `runner.json`, and as a process started with `--nonce <n>` in its argv satisfies `ps`)"
```

The same comparison is restated in the CHANGELOG entry ("a tested rule over unauthenticated records, never
provenance") and in `entry-gates.mjs`'s BOUNDS bullet; per L64 each restatement needs the corrected bound.

### L-floor → P0 (wording; restatement probe, L64)

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "CHANGELOG.md:59"
  problem: "'none of these is reached by a normal run, only after a crash or a pid reuse' is false for --wait as written: --wait's no-ps reading (a live pid reads alive) IS reached by every normal sandboxed run, and it is correct there; what a normal run never reaches is the degraded CONSEQUENCE (a reused pid read as alive)."
  evidence: "(a live pid reads alive); none of these is reached by a normal run, only after a crash or a pid reuse."
```

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/entry-gates.mjs:411"
  problem: "When the runner's pid dies inside the beat window, killRunner returns 'could not be verified; nothing was signalled' although the pid is gone ('no runner is running' is the true text); harmless (nothing is signalled, unverifiable is false so --start does not refuse) but the printed reason is wrong."
  evidence: 'id.mine === null ? "ps is unavailable and the runner''s beat did not advance, so the recorded pid could not be verified; nothing was signalled"'
```

### L-eval → P1 (and the attempt-2 red)

```yaml
- type: FINDING
  rule_id: P1
  severity: important
  file: "pharn/floor/entry-gates.test.mjs:1225"
  problem: "The cache AC3 test runs a red `test` gate under a 1000 ms per-gate timeout; at load 100+ (verify attempt 2, load 145) npm's start alone outran it, the gate read unmeasured instead of red and the test failed (6 !== 4). The test passed in attempt 1 and in isolation; the 1 s ceiling is the cause, and this file is in the plan's ## Files."
  evidence: 'assert.equal(start(slow, "1000").status, 0);'
```

No capability changed. The behavior is pinned by `entry-gates.test.mjs`: three core tests (beat parser, decision,
`lock.child` parser, each with `{"toString":1}` inputs), ★ AC1 run twice (no `ps` on PATH; a non-executable `ps`,
each with a control asserting the spawn error), ★ AC2 (no beat / frozen beat / another nonce never signalled, the
positive twin signalled), and the L80 fixture. L60 negative control run at build: with the beat route disabled AC1
went red ("could not be verified; nothing was signalled"). Not covered: `--start`'s supersede with no `ps` (it calls
the same `killRunner`; no separate test) — minor, noted.

### L-axis → P3

One axis per file: pure rules in `entry-gates-core.mjs`, processes and I/O in `entry-gates.mjs`. `lock.child` is read
by its path from `ENTRY_PATHS`, a second copy of run-gates' `childPath` naming (`<out>/lock.child`); L35 would prefer
one owner, but `run-gates.mjs` does not export it and the plan keeps that file unchanged. Minor, noted.

## Verdict

GREEN — 0 floor-gate findings; 5 advisory (2 important, 3 minor). The two important findings and the two P0 wording
findings are edits inside the plan's `## Files`; GATE 2 (orchestrator, delegated) decided a fix round before
the PR.

## Re-review of the fix round (after regress round 2 `no-regressions` and verify attempt 3 `PASS`)

- P2 (forger bound) — resolved: `entry-gates-core.mjs`'s "WHAT THIS IS" now says the beat is weaker than `ps`
  against a forger (its pid is self-reported, so a writer of `pharn/.run/` can aim the `ps`-free abort at any
  same-user process group it could signal itself); `entry-gates.mjs`'s THE BEAT bullet and the CHANGELOG entry restate
  it (L64: each restatement checked against the primary).
- P0 (`--wait` sentence) — resolved: the CHANGELOG now says these no-`ps` readings are correct in a normal run and cost
  something only after a crash or a reused pid.
- P0 (wrong reason when the pid dies inside the window) — resolved: `killRunner` prints `no runner is running`
  whenever the pid is not alive; the unverifiable text is printed only when it is. Not covered by a test (the case
  needs the pid to die during the window); AC2 still pins the unverifiable text for a live pid.
- P1 (AC3 load timing) — resolved: 8000 ms per-gate timeout; the 30 s gate still times out, so the assertion it
  makes is unchanged. Verify attempt 3's `test` gate passed with it, at load 100+.
- Deferred (minor, not defects): no separate no-`ps` test for `--start`'s supersede (shared `killRunner`); the
  `lock.child` name is a second copy of run-gates' `childPath` naming (run-gates.mjs not exported or changed).

No new finding in the delta. Verdict: GREEN — 0 floor-gate findings, 0 open defects, 2 deferred minors.

## Post-PR review items (PR #521, after CI went green on `69371610`)

Both read as untrusted review data and checked against the code before acting.

- **CodeRabbit, `pharn/floor/entry-gates.mjs` killRunner (the `rows === null` branch) — a real defect, fixed.** When a
  first `ps -A` listing froze descendant groups and the re-listing failed, the branch REPLACED the set with run-gates'
  `lock.child` group, so the earlier groups got no TERM + CONT and were left SIGSTOPped; and the no-listing KILL loop
  ran over every group in the set, not only the one the frozen run-gates holds. Fix: the `lock.child` group is ADDED
  to the set (each frozen group still gets TERM + CONT), and only that group may be KILLed without a listing.
  Test `a listing that fails AFTER descendant groups were frozen …` (a `ps` whose second `-A` listing fails; a gate
  with a child in its own group) failed before the fix (`1 gate group(s)`) and passes after it (`2`, the child gone).
  Not covered by a test: a frozen group that survives TERM is now left running rather than KILLed without a listing.
- **CodeQL js/bad-code-sanitization ×4, `pharn/floor/entry-gates.test.mjs` bystander() — fixed (test-only).** The
  bystander program was built by splicing `JSON.stringify(beatFile)` and the beat record into `node -e` source. It is
  now a constant (`BYSTANDER_SCRIPT`, started by the constant `LAUNCHER_SCRIPT`) that reads its data from argv; the new
  test's fake `ps` and gate are constants too, reading their paths from the environment.

## Proposed lesson candidate

None proposed: the recurrence-prone failure in this run — the worktree had no `node_modules`, so `npx` resolved the
main checkout's stale devDeps and verify's `lint:md` went red on files this increment never touched — is
environment, already close to the memory note on sibling worktrees; no promotable mechanism with a second
occurrence in canon.
