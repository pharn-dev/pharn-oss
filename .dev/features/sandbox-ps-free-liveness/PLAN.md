# PLAN — sandbox-ps-free-liveness (Linear CORE-615)

- spec_content_hash: 8566b4432ed6cc7035de5d925dafe3755086e23b12acacde0dcdda07a43a9167
- applied_lessons: [L31, L35, L37, L54, L58, L60, L62, L64, L66, L81, L84]
- increment: `entry-gates.mjs --abort` (and `--start`'s supersede, which shares `killRunner`) stops the runner it started, and the gate that runner is running, when `ps` cannot run, by a liveness and identity witness the runner writes itself (a beat from a worker thread) plus run-gates' own record of the running gate's process group; an unverifiable pid is still never signalled.
- layer(s): product floor (`pharn/floor/entry-gates.mjs`, `pharn/floor/entry-gates-core.mjs`); tests; apparatus guide; release files
- constitution_refs: [P0, P2, P5, P6, P7]

## Trigger (P7)

Measured, `.dev/measurements/sandbox-probe-2026-11-29.md` (main `a5a10181`), L3's stop: under Claude Code's Bash sandbox
on macOS, `node pharn/floor/entry-gates.mjs --abort --feature 'profile-todo-cleanup'` printed `ps is unavailable, so
the recorded pid could not be verified; nothing was signalled`; the entry gate runner and its `vitest run` were left
running with no session. `/bin/ps` is setuid root and the sandbox refuses its exec (K3). The record's go-criteria list
"a `ps`-free liveness check in the three floor CLIs" first.

## Discovery (read this run)

- **Where `ps` is called** (grep `spawnSync("ps"` / `execFileSync("ps"` over `pharn/floor/*.mjs`, tests excluded):
  - `entry-gates.mjs:268` `psShowsNonce` — `ps -ww -p <pid> -o args=` shows `--nonce <nonce>`: the runner's identity.
    Read by `killRunner` (`--abort`, and `--start` superseding an earlier runner) and by `--wait` (is the runner alive).
  - `entry-gates.mjs:302` `psRows` — `ps -A -o pid=,ppid=,pgid=`: every descendant process group of the runner (the
    gates run in their own groups, run-gates spawns them `detached`), frozen and killed by `killRunner`.
  - `run-gates.mjs:701` `leaderStartMs` — `ps -o etime= -p <pgid>`: the identity of an ORPHANED gate group a killed
    run-gates left (CORE-299), checked before the stale-lock recovery signals it.
  - `stage-direct.mjs:313` `psShowsRunner` (a declared copy of `psShowsNonce`) and `:334` `groupAlive`
    (`ps -A -o pid=,pgid=,stat=`, zombie filtering): liveness only. stage-direct never signals a recorded pid (its one
    `process.kill(-child.pid, …)` targets its own fresh child).
- **How the sandbox refuses `ps` to node** — measured here with `sandbox-exec` and a profile denying `process-exec` of
  `/bin/ps` (an approximation of the Seatbelt rule, not Claude Code's sandbox): `spawnSync("ps", …)` returns
  `error.code === "EPERM"`, `status: null`. Every call site above already classifies a spawn error as "ps unavailable"
  (`r.error` → `null` / the catch), so no classification change is needed; the K3 exit 127 is zsh's own report.
- **What `ps` decides in `killRunner` today, and the fail-closed rule:** no signal at all unless `ps` shows the nonce;
  with no `ps`, `unverifiable` when the pid is alive (`--start` refuses `runner-unverifiable`, wiping nothing). This plan
  keeps that rule unchanged and adds one more way to reach "verified".
- **Two facts the design rests on, both measured this run** (probe kept at `pharn/.run/probe/beat-probe.mjs`, not
  shipped): (1) a `worker_threads` Worker keeps writing a file every 200 ms while the main thread is blocked in
  `spawnSync` (`sleep 2`: seq 3 → 8 across 1 s), and stops when the process exits (10 → 10 after exit); (2) a child
  of a SIGSTOPped node parent that exits stays a zombie (`ps` stat `Z`; `kill(-pgid, 0)` → `EPERM` on macOS, so its
  pid and group id stay reserved) until the parent is killed, after which launchd reaps it (`ESRCH`).
- The runner's own work is synchronous (`drainEntry` runs `spawnSync(run-gates run --next)` per gate), so it cannot
  answer anything on its main thread while a gate runs — hence a worker thread, not a socket or a signal handler.
  Unix sockets are also refused by the sandbox's default (`network.allowUnixSockets`, record N3/N5).
- run-gates writes `<out>/lock.child` = `{runner_pid, pgid, started_ms}` atomically right after spawning a gate and
  removes it when the gate's leader exits (`run-gates.mjs:1455-1463`); for the entry runner `<out>` is
  `pharn/.run/pharn-entry/gates`, which `--start` wiped before this run began.
- `pharn/.run/` is the state root: excluded from the entry fingerprint (`worktree-fingerprint.mjs:217`
  `isStateRootPath`) and from the reconciled set, so a beat file rewritten during a gate is not a tree change between
  gates and not a reconcile escape — the same class as `progress.json` and `result.json` today.
- No trusted doc mentions `ps` (grep of the four, `pharn/pharn-contracts/**`, `.claude/commands/**`: the only `ps`
  mentions are the floor files above, `gate-run-record.md:528` about run-gates' etime reap, and frozen CHANGELOG
  sections). So no protected path is needed.

## Design — the liveness and identity witness

**The beat.** The runner (`entry-gates.mjs --runner`), first thing after it accepts its record, starts one Worker
(`eval` of a fixed string; `workerData` only) that writes `pharn/.run/pharn-entry/beat.json` =
`{schema: "pharn-entry-beat/1", feature, nonce, pid: process.pid, seq}` every 250 ms (tmp + rename), `seq` counting
up from 1. The worker is `unref`'d: it never keeps the runner alive, and it dies with the process — a dead runner stops
beating. A worker that cannot start or write leaves no beat: the pid stays unverifiable, today's behavior.

**Identity, in `killRunner`, in this order:** the pid is not alive → `no runner is running` (as today, `ps` not
needed); `ps` runs → its answer, exactly as today; `ps` cannot run → read the beat, then poll it (50 ms) for up to
5 s: verified only when a later read is bound to the runner record (same `nonce`, `feature` and `pid`) and its `seq`
is greater than the first bound read's. No advance within the window (a dead runner whose pid was reused, a frozen
or starved runner, no beat at all) → `null`: unverifiable, nothing signalled. The beat can only turn "unverifiable"
into "verified"; it never says "not this runner".

**The gates, when `ps` cannot list descendants** (`psRows()` is null): after SIGSTOP of the verified runner's group —
which freezes the runner and its `run-gates run --next` child (spawned without `detached`, so in that group) — read
`pharn/.run/pharn-entry/gates/lock.child` (lstat-first, never followed, bounded: `readInProject`). It names the running
gate's group when it is a regular file holding integer `pgid > 1` and `runner_pid > 1`, `pgid` not the runner's,
`runner_pid` alive and `kill(-pgid, 0)` answering. Then the same sequence as today: SIGSTOP that group, SIGTERM +
SIGCONT, the 2 s grace, SIGKILL if it survives, SIGKILL the runner's group, record `aborted`. Why the SIGKILL of a
survivor is safe without `ps`'s frozen-triple match: the gate's leader is a child of the frozen run-gates, so even if
it exits it stays an unreaped zombie and its pid — and with it the group id — cannot be reused until the runner group
is killed (measured fact 2). When `ps -A` runs, the existing descendant listing and `killableGroups` are used,
unchanged.

**What stays as it is:** `--wait` keeps `psShowsNonce` (with no `ps` a live pid reads alive — the fail-closed
direction; a beat could only confirm what it already assumes). run-gates and stage-direct stay degraded, below.

## The two CLIs that stay degraded (the ticket's "state explicitly why")

- **run-gates' orphan reap (`leaderStartMs`, `run-gates.mjs:701`) — no `ps`-free route on macOS.** The group it judges
  belongs to an arbitrary gate program PHARN does not instrument, so no beat can come from it; macOS has no `/proc` to
  read a start time from; and the reap runs after its run-gates parent died, so no frozen parent keeps the leader's pid
  reserved. Without `ps` it keeps today's fail-safe answer (not signalled, record dropped, one `note —` line). This
  increment makes the loop's stop independent of it: `--abort` now stops the running gate itself on the `ps`-free
  path. A Linux route (`/proc/<pid>/stat` field 22) exists but no failure was observed there (P7): named follow-up
  `run-gates-proc-start-time`.
- **stage-direct's liveness (`psShowsRunner`, `groupAlive`) — `ps` is used only to read a reused pid as dead and a
  zombie-only group as empty; it never authorizes a signal.** Without `ps` a live pid reads alive and a zombie member
  reads populated: the call refuses `in-flight` / `orphaned`, or the resume line waits — the fail-closed direction,
  costing a stuck resume a person clears, never a wrong signal or two runners. A beat cannot restore the lost check: it
  proves a runner alive but cannot prove one dead (a stopped or starved runner also stops beating), and reading a live
  runner as dead starts a takeover beside it, the unsafe direction. Not exercised in the measured sandbox runs (no loop
  reached regress or verify). Named follow-up `stage-direct-ps-free-liveness`, to reopen on an observed stuck resume.
- **Are these degraded paths hit by a NORMAL sandboxed loop? No — only with a leftover or stale record** (GATE 1
  condition (a); the probe record says both paths "were not exercised", `.dev/measurements/sandbox-probe-2026-11-29.md`
  :139-140, and that they "lose their `ps` checks", :377-379 — read against the code this run):
  - stage-direct, fresh call (`stage-direct.mjs:1046-1066`): an earlier run whose `result.json` is bound is skipped
    before any liveness read (`ps = null`), and every normal runner writes its result LAST. The `ps` read is reached
    only for an earlier run with NO result (a crashed or killed runner). Even then a dead pid reads dead by `kill(pid, 0)`
    alone; only a pid the OS REUSED reads alive without `ps` (refuse `in-flight`). Resume / wait (`:961-968`): while
    the runner runs it is alive with or without `ps` (correct: wait); when it finishes, the wait reads the result first.
    Without `ps` the one difference is a runner that died with no result while its parent call still waits (a zombie
    reads alive by `kill 0`): that call waits out its budget (exit 5) and the next resume line, a new process, takes
    over — one extra wait, on a crash only. The existing test `with no \`ps\` on PATH (in-process)`
(`stage-direct.test.mjs:3128`) pins these readings.
  - run-gates' reap (`reapOrphanGroup` / `reapLeftoverGate`): reached only under a STALE `<out>/lock` with a
    `lock.child` present, i.e. a run-gates killed mid-gate (a harness SIGKILL; the Bash tool's timeout backgrounds a
    call, it does not kill it). A normal loop's gate runs end normally and remove `lock.child`. The one routine kill —
    the loop stop's `--abort` of a still-running entry runner — now stops the gate group itself, and the next
    `--start` deletes `pharn/.run/pharn-entry/` with `rmSync`, not through the reap.
  - So neither refusal fires on every stage of a normal run; the cost appears only after a crash or a pid reuse.

## Grill folded in before the build (GRILL.md, all advisory; within the same `## Files`)

- The Worker gets an `error` listener (and nothing waits on its `exit`), so a beat that fails can never crash the
  runner; it only leaves the pid unverifiable.
- The check polls for the FIRST bound beat as well as for its advance, so an `--abort` right after `--start`, while
  the runner is still booting, is not read unverifiable at once; the window is 10 s instead of 5 s (the success path
  returns at the first advance, about 250 ms, so the longer window costs only the unverifiable case). This supersedes
  the "5 s" above.
- One CLI fixture leaves `pharn/.run/` visible to git (no `.gitignore` entry) and asserts no beat path reaches
  `progress.json`'s `gate_changes` and no gate reads `mutated`.
- The guarantee audit's "FLOOR-class primitive #3" is reworded in shipped text as "a tested deterministic rule over
  unauthenticated records".

## Applied lessons

- L31 — `stage-direct.mjs`'s `psShowsRunner` is a declared copy of `psShowsNonce`. `psShowsNonce` is left byte-identical
  (the beat is a separate function), so the copy-pair's obligation is unchanged; the plan states why stage-direct does
  not take the beat (above) rather than leaving the pair silently diverged.
- L35 — the beat's binding reuses the runner record's own `nonce` / `feature` / `pid` (no second identity is minted),
  and the gate group is read from run-gates' existing `lock.child` rather than a second record the runner would write.
- L37 — every bound sentence written (the window, "a gate's own detached sub-groups are not reached without `ps`",
  "never says not this runner") is written from the test that pins it, and the AC2 tests execute the excluded members
  (no beat, a frozen beat, an advancing beat bound to another nonce).
- L54 — `beat.json` and `lock.child` are read through `readInProject` (containment walk + `O_NOFOLLOW` + fstat regular
  file), never `existsSync`/`readFileSync`; a FIFO or symlink there is `unusable`, so nothing is signalled.
- L58 — the beat is a live, still-written referent: the decision compares only what one window can see (two bound reads,
  seq strictly greater), and the stated bound names the part that can change after it (the runner dying after the last
  beat, before the signal).
- L60 — each asserted property gets its own negative control: AC1's gate-gone assertion fails with the beat route
  disabled; AC2's not-signalled assertions each have a positive twin (the same advancing writer with the right nonce IS
  signalled), so the binding check is falsifiable; a test asserts the beat file exists before relying on it.
- L62 — the beat and `lock.child` parsers are total over parsed JSON (`{"toString":1}` values included); no beat field is
  quoted into a message.
- L64 — the header, the core header, the guide line and the CHANGELOG entry each restate the bound; before the build hands
  off, each restatement is grepped from the diff and checked against the tests, not only the primary.
- L66 — the beat is read only under the runner record's nonce (and feature and pid), in a directory `--start` created
  empty, so a stale beat from an earlier run cannot verify this one.
- L81 — no new module: the code goes into `entry-gates.mjs` / `entry-gates-core.mjs`, so the tests that copy the floor
  (`stage-direct.test.mjs` copies the whole directory) and import these modules see no new import to miss.
- L84 — the feature is a branch off a safe default ("unverifiable, nothing signalled"), so AC1 runs a REAL runner and a
  real sleeping gate with `ps` unavailable and asserts the non-default outcome (both gone, `aborted` recorded).

## Files

- `pharn/floor/entry-gates-core.mjs` — `ENTRY_PATHS.beat` and `ENTRY_PATHS.gateChild`; `BEAT_SCHEMA`; total parsers
  `beatRecordDefect`, `beatAdvanced(first, next, runnerRec)`, `gateChildGroup(value, runnerRec)`; header: the beat record
  and the TRUST line — layer product floor
- `pharn/floor/entry-gates.mjs` — the runner starts the beat worker; `killRunner` verifies by `ps`, else by the beat;
  reads the running gate's group from `lock.child` when `ps -A` cannot run; the unverifiable and superseded texts name
  the beat; header (`--start`, `--abort`, BOUNDS) — layer product floor
- `pharn/floor/entry-gates.test.mjs` — core unit tests; ★ AC1 (real runner, `ps` absent and `ps` refused, the runner and
  its gate gone, a bystander alive, `aborted`); ★ AC2 (live bystander pid: no beat, a frozen beat, an advancing beat bound
  to another nonce → not signalled; positive twin with the right nonce → signalled) — layer test
- `.dev/guides/floor-gates.md` — the entry-gates block: one sentence on the `ps`-free route and its bounds — layer
  apparatus
- `SKILLS_VERSION` — 7.31.0 to 7.31.1 (patch: a correction to a shipped CLI's existing pinned line, no new command,
  checker or contract)
- `README.md` — the badge to 7.31.1
- `pharn-install.json` — regenerated by the docs generator (skillsVersion and the two changed files' sha256)
- `CHANGELOG.md` — a 7.31.1 section dated 2026-11-30 with one Fixed entry (CORE-615), moving the `[Unreleased]` entries
  into it per the file's rule

### Not in this increment

- `pharn/floor/run-gates.mjs`, `pharn/floor/stage-direct.mjs` — unchanged (above: why each stays degraded).
- No trusted doc, hook, settings file, `CODEOWNERS` or `pharn/.run/writes-scope.json`.

## Contracts satisfied

- `pharn/pharn-contracts/gate-run-record.md` — unchanged: `lock.child` is read, never written or reshaped; the entry
  bullet does not describe `--abort`'s mechanism.
- `pharn/pharn-contracts/cost-ledger.md` — unchanged: the `abort` observation keeps its fields (`stopped`,
  `wrote_result`).

## Evals to write (P1)

No capability (`role:` file) changes, so no eval. The behavior is pinned by tests in `entry-gates.test.mjs`:

- `beatRecordDefect` → each field's refusal (schema, slug, 32-hex nonce, positive safe-integer pid and seq,
  `{"toString":1}` values); `beatAdvanced` → true only for two bound reads with a strictly greater seq; false for an
  equal seq, another nonce, feature or pid, a defective record.
- `gateChildGroup` → the pgid for a well-formed record; null for a pgid ≤ 1, the runner's own pid, a non-integer, a
  missing `runner_pid`.
- ★ AC1, per no-`ps` PATH kind (none on PATH; a non-executable `ps` on PATH, refused at exec): `--start` a real runner
  with a 60 s gate, wait for its pid file and `beat.json`, `--abort` with that PATH → exit 0, the stopped text, the
  runner's pid and the gate's pid gone, a detached bystander alive, `result.json` `aborted`. Negative control at build:
  the beat route disabled → the gate survives and the test is RED.
- ★ AC2, with no `ps`: a runner record naming a live detached bystander, (a) no beat, (b) a beat bound to it that never
  advances, (c) an advancing beat written by the bystander for ANOTHER nonce → each `could not be verified; nothing was
signalled`, bystander alive; (d) the same writer with the record's nonce → signalled (positive twin of c).
- The existing tests stay green: `--start` refuses `runner-unverifiable` with no `ps` and no beat; `--abort` with `ps`
  stops a running gate; a reused pid under `ps` is `no runner is running`.

## Guarantee audit (P0)

- "with `ps` unavailable, `--abort` stops the runner it started and the gate it is running" → the DECISION is
  deterministic equality and integer comparison over two records (beat: nonce/feature/pid equality + seq order;
  `lock.child`: integer shape), tested (FLOOR-class primitive #3 over the records); that the records tell the truth is
  ADVISORY (agreement, never provenance: both live under `pharn/.run/`, which Bash reaches — as `runner.json` already
  does; a forger can equally run a process with `--nonce <n>` in its argv for `ps` to show).
- "an unverifiable pid is never signalled" → tested by AC2 and the existing R6 tests; holds by construction: every
  signal follows `mine === true`.
- "a beat that advanced means the runner is alive" → BOUNDED: the runner may die after its last beat and its pid be
  reused before the SIGSTOP — a pid wrap inside about 5 s plus the signal time, the same class as today's window
  between the `ps` read and the signal, and as run-gates' 10 s etime tolerance.
- "the gate group is still the gate's when SIGKILLed without `ps`" → BOUNDED by measured fact 2 (a frozen parent keeps
  an exited leader as a zombie); one window remains: run-gates reaped the leader and was frozen before it removed
  `lock.child`, and the empty group's id is then reused before the signal (a pid wrap inside that window).
- "a gate's own detached sub-groups are stopped" → NOT CLAIMED without `ps`: only the group `lock.child` names is
  reached (with `ps`, the descendant listing as today). Stated in the header.
- "the beat costs nothing" → ADVISORY: one small file renamed every 250 ms under the state root while the runner lives;
  not measured beyond the probe.

## Trust audit (P2)

- `beat.json` and `lock.child` are runtime records under `pharn/.run/` (Bash-reachable): parsed by total functions,
  only integers and hex/slug strings are used, nothing is quoted into output, executed or interpolated into a shell.
  The texts printed are fixed vocabulary plus integers (the group count).

## Determinism audit (P5)

- Every branch is a membership or integer test: pid alive (`kill 0`), `ps` ran (spawn error or not), beat bound
  (equality) and advanced (`>`), `lock.child` shape. The window and the poll are fixed constants. No judgment; the
  terminal fallback is "nothing signalled", which the orchestrator reports to the person.

## Open questions (HALT)

1. stage-direct: keep it degraded as argued above (recommended), or add a beat-based "dead" reading with a long
   window, accepting that a stopped or starved runner would read dead and be taken over?
2. run-gates: keep the macOS reap degraded and name the Linux `/proc` route as a follow-up (recommended), or build the
   Linux route now without an observed Linux failure?
3. Version: 7.31.1 (patch, recommended — the companion CORE-616 also bumps from 7.31.0; whichever merges second
   renumbers by diff).
