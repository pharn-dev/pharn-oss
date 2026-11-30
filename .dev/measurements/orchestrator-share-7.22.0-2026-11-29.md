# The orchestrator's share of the green 7.22.0 run, against CORE-113's reopening threshold (2026-11-29)

A measurement record for Linear CORE-597. It writes down the orchestrator's share of weighted cost in run 2 of
`.dev/measurements/loop-real-run-7.22.0-2026-11-23.md`, the full `/pharn-loop` on pharn-app at 7.22.0 that ended
`STOP_GREEN`, and sets it against the first reopening condition of CORE-113
(`.dev/features/loop-driver-spike/RECORD.md` §7). **It does not reopen CORE-113 and decides nothing about it.** It gives
CORE-321 a figure to cite.

- **Dated** by its name. Every figure was derived on **2026-11-29**, with this repository at `c6b27cf5` (7.29.0, the tip
  of `origin/main` after a fetch).
- **Changes:** this file, the derivation script `.dev/features/orchestrator-share-record/share.mjs`, a scope-only
  `PLAN.md` beside it, and one CHANGELOG entry. No product-surface byte, no `SKILLS_VERSION` bump.
- **n = 1.** One run on one benchmark: the feature `profile-todo-cleanup` in `~/Projects/pharn-app` (named
  `pharn-starter` in older records), base `8c896454`, intent v2.

## 1. The answer

| reading                                                         | orchestrator requests | orchestrator / all weighted units | share of weighted cost |
| --------------------------------------------------------------- | --------------------: | --------------------------------- | ---------------------: |
| A. `cost.json`, the run window                                  |     36 of 138 (26.1%) | 613,663.9 / 2,276,795.95          |             **26.95%** |
| B. the whole session, transcript, exact 5m/1h split             |     46 of 148 (31.1%) | 955,315.6 / 2,618,447.65          |             **36.48%** |
| C1. the whole session, `tokens.json`, every cache write at 2    |     46 of 148 (31.1%) | 955,315.6 / 3,079,077.4           |                 31.03% |
| C2. the whole session, `tokens.json`, every cache write at 1.25 |     46 of 148 (31.1%) | 832,215.1 / 2,495,347.15          |                 33.35% |
| C3. the whole session, `tokens.json`, the widest split          |     46 of 148 (31.1%) | (see section 3)                   |          28.15%–36.48% |

All rows are `[R·m]`: A and C from the committed bundle, B from the machine-local transcript.

**Verdict on condition 1: not met.** The condition names `cost.json`, and run 2's `cost.json` puts the orchestrator at
**26.95%**, 0.75 points below the baseline's 27.7% pooled. Every whole-session reading is above 27.7%, but the
condition does not name that reading (section 3). The verdict is about this run. One run cannot say whether another
run on 7.19.0 or later would cross the line.

## 2. How each figure was made

**Inputs (read-only, `trust: untrusted`).**

- The evidence bundle `.dev/features/core-310-real-loop-record/evidence/run2.json` (sha256
  `ff3ddb32a8d3d9a0ac89b1bdf5f4e1410a4008ca960631de3de5cb290dad4151`, committed by #470), members
  `worktree/feature/cost.json` and `tokens.json`. The ledger: schema `pharn-cost-ledger/2`, membership `run-window/2`,
  `status: bounded`, `context: main`, `coverage: partial`, `skills_version` 7.22.0, Claude Code 2.1.328.
- The session's transcript, machine-local and not committed (the bundle left transcripts out): session
  `ebaad774-db78-48a7-942b-db6185ee6e84` under `~/.claude/projects/-Users-<user>-Projects-pharn-app/`. It is seven
  `.jsonl` files. The main thread's sha256 is `6038aa9f0d269ac21f20f4d3e1fe2aaeaa4c94b25579168ee17880267a6644e6`, last
  written 2026-11-23 14:07 CET at the session's end; the six agent files are the six routed stages.

**The rules, from `.dev/measurements/loop-baseline-2026-11-11.md` §2.**

- **Weighted cost:** `input + 1.25·cache_write_5m + 2·cache_write_1h + 0.1·cache_read + 5·output`, in units of one
  input token. `output_thinking` is a subset of `output` (`pharn/floor/render-cost-ledger.mjs`, `TOKEN_CLASSES`), so it
  is not added. No figure is priced.
- **The orchestrator:** a request whose context equals the run's own. In run 2 the run's context is `main`, so the
  orchestrator's requests are the rows with `sidechain: false` and `agent_id: null`, and every other request belongs to
  a stage agent. A ledger row's context is read with `rowContext` from `render-cost-ledger.mjs`. A transcript
  request's context is read with `sessionScan` from `pharn/floor/transcript-core.mjs`, the module the ledger itself
  reads through, and its usage is normalized with the ledger's `normalizeTokens`.
- **Not used:** the raw processed-token share. It weights a cache read like an output token.

**The commands** (from the repository root; each prints one JSON object):

```sh
B=.dev/features/core-310-real-loop-record/evidence/run2.json
S=.dev/features/orchestrator-share-record/share.mjs

# A. cost.json, the run window: 36 of 138 requests, 613,663.9 of 2,276,795.95 units
node $S cost $B

# C. tokens.json, the whole session: "uniform" prints C1 and C2, "any_split" prints C3's two ends
node $S tokens $B

# B. the transcript, the whole session, exact split: 46 of 148 requests, 955,315.6 of 2,618,447.65 units. With the
#    bundle it also sorts the orchestrator requests that are not cost.json rows by the run window (8 before, 2 after).
node $S transcript ~/.claude/projects ebaad774-db78-48a7-942b-db6185ee6e84 $B
```

Commands A and C reproduce from committed bytes. Command B reproduces only on the machine that holds the transcript.

**Cross-checks** [R·m]:

- The transcript's 148 requests sum to 13,303,655 processed tokens, the total in `tokens.json` and in the 7.22.0
  record.
- Every one of `cost.json`'s 138 rows is a transcript request (`ledger_rows_not_in_transcript: 0`). The 10 transcript
  requests that are not rows all belong to the orchestrator, and none falls inside the run window.
- Inside the window, the transcript's cache reads (12,470,014 − 775,729 − 341,818 = 11,352,467) and 1-hour writes
  (164,134 − 96,630 − 8,581 = 58,923) equal `cost.json`'s totals.
- The stage agents carry the same 102 requests and 1,663,132.05 units in readings A and B.

## 3. Why the readings differ, and which one the condition means

**Which one.** RECORD.md §7 reopens on a run "whose `cost.json` puts the orchestrator's share at or above the
baseline's 27.7% pooled". The condition names `cost.json`, so its reading is A, **26.95%**. A is also the like-for-like
reading: the baseline's 27.7% was computed from 24 `cost.json` ledgers with the same membership method (`run-window/2`),
so they left out the same kinds of requests.

**Why the whole session is higher.** Two causes, both measured from the transcript [R·m]:

1. **Ten orchestrator requests are outside the run window, and no stage request is.**
   - 8 come before `run-start` (12:27:37 UTC), in the 35 s between the session's first request and the marker. They weigh
     278,208.9 units, including 96,630 tokens of 1-hour cache writes. `cost.json` records them as
     `excluded_requests: 8`.
   - 2 come after `run-stop` (13:07:23 UTC): the close-out turns after the ledger was rendered, 63,442.8 units. The
     ledger's coverage note says such turns are never in it.
   - Together they add 341,651.7 units to the orchestrator and nothing to the stages, which takes 26.95% to 36.48%.
2. **The cache-write split is lopsided.** Every orchestrator cache write is a 1-hour write (164,134 tokens; none at
   5 minutes), and every stage-agent write is a 5-minute write (614,173 tokens; none at 1 hour). The orchestrator's
   writes therefore carry weight 2 and the agents' weight 1.25.

**Why the uniform `tokens.json` range is not a bound.** `tokens.json` gives one `cache_create` per context, with no
5-minute/1-hour split. The ticket's hand computation weighted every cache write at 2 and then at 1.25 and got
31.0%–33.4%; this record re-derives the same two values (C1 31.03%, C2 33.35%). Those are not the extremes, because
the orchestrator's writes and the agents' writes need not carry the same weight. The widest range `tokens.json` allows
is **28.15%** (the orchestrator's writes at 1.25, the agents' at 2: 832,215.1 / 2,955,976.9) to **36.48%** (the
reverse: 955,315.6 / 2,618,447.65). The exact figure B sits at the top of that range.

**Where this record disagrees with the ticket.** The ticket's whole-session reading, 31.0%–33.4%, does not hold: the
exact transcript figure is 36.48%, outside it. Its `cost.json` reading agrees: 27.0%, 613,664 of 2,276,796 units, 36 of
138 requests (here 26.95%, 613,663.9 of 2,276,795.95).

## 4. What the figure does not show

- **n = 1.** One run of one feature, after two runs that did not end green (the 7.22.0 record).
- **The comparison is loose, as `.dev/measurements/delegated-signoff-2026-11-23.md` §6.2 already said.** Run 2 is a
  headless main-session run. The 27.7% is pooled over 24 runs on 7.1.4 and 7.3.0 that were started inside an agent. The
  baseline's main-session group sat at 96.0%, because those runs ran their stages inline.
- **The benchmark is not one of the spike's.** `profile-todo-cleanup` reached a green stop, which RECORD.md §7 asks of
  the benchmark. The spike's own benchmark, `lg3-remove-files`, cannot (RECORD.md §6).
- **Weighted units are not money.** The formula weights token classes, not models. Here the orchestrator ran on sonnet
  and four of the six stages on opus, so a share priced per model would come out lower than the weighted share. No
  priced share is computed here.
- **It corrects one estimate.** `delegated-signoff-2026-11-23.md` §6.2 assumed the ledger missed one orchestrator
  request (the one that opened the window) and estimated about 27.4% with it. The transcript shows no orchestrator
  request missing inside the window: 8 fall before it and 2 after it, and the condition's reading leaves out all ten.
- **Condition 2 is not touched.** "A ledger that can see a driven run" (RECORD.md §7) is about the ledger, not a share,
  and this record says nothing about it.

## 5. What CORE-321 can cite

> Run 2 of `.dev/measurements/loop-real-run-7.22.0-2026-11-23.md` (full `/pharn-loop`, 7.22.0, `STOP_GREEN`, benchmark
> `profile-todo-cleanup` on pharn-app) puts the orchestrator at **26.95%** of weighted cost in its `cost.json` (36 of
> 138 requests). That is below CORE-113's 27.7% threshold, so RECORD.md §7 condition 1 is **not met** by this run
> (n = 1). The whole session, which the condition does not name, puts it at 36.48% (46 of 148 requests).
> Source: `.dev/measurements/orchestrator-share-7.22.0-2026-11-29.md`.

Whether to reopen CORE-113 stays CORE-321's decision, and RECORD.md §7's conditions stay as written.

## Labels (the 2026-11-11 baseline's convention)

- **Source:** `R` — run 2's own files: the committed bundle or the machine-local transcript, as section 1 says; `O` — an
  earlier record, cited by path; `S` — static, read in this repository on 2026-11-29.
- **Precision:** `m` — measured. Every figure here is computed from recorded token counts with the formula above, and
  none is an estimate. Shares are printed to two decimals; counts are exact.
