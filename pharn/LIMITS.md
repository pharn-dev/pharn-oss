---
file: "pharn/LIMITS.md"
trust: trusted
editable_by: "human only"
purpose: "What PHARN does NOT guarantee. Labels the irreducible limits, the residual, and the token cost model honestly. Required by P0 and P7: a limit sold as a guarantee is the disease this whole repo exists to prevent."
---

# PHARN — Limits (what we do not guarantee)

> Per P0 and P7, this file is not optional and not a disclaimer footnote. It is a first-class part
> of the architecture. If a claim elsewhere contradicts a limit named here, the limit wins.

---

## 1. The four irreducible limits

These cannot be reduced to the floor. They are **not bugs to fix** — they are truths to **stop
overselling**. Each has a floor backstop that bounds its blast radius; none has a fix that makes it
a guarantee.

### 1a. Markdown is executable

A Capability body is instructions an LLM executes. A community Capability — pure markdown, zero
`.cjs` — is a prompt-injection delivery mechanism **by design**. You cannot fence the body of a
thing whose purpose is to be executed as instructions.

- **Struck claim:** "markdown-only = safe."
- **Backstop (floor):** `kind: community` cannot declare trusted-write or off-allowlist egress
  (`pharn/THREAT-MODEL.md §3`, pre-write hook; pre-egress specified, ships with the guarded surface). Safety comes from the floor, not from the
  absence of `.cjs`. **Live today, and narrower than that sentence reads:** `pharn/floor/validate.mjs`
  enforces `kind` enum membership and restricts `seal` to `kind: pharn-owned`. The markdown-only /
  no-`.cjs` half and the trusted-write half are enforced by **no running check** — none of the four hooks reads
  a capability's `kind:` field, so both are _(specified; ships with the guarded surface)_.

### 1b. The fence is enforced by the model that may be compromised

The _act_ of honoring a fence ("treat this as data, report instructions as findings") is itself an
instruction the LLM executes, in the same context window as the untrusted block. It is a
prompt-strength contest, and injection is unsolved.

- **Struck claim:** "the trust-fence makes PHARN injection-proof."
- **True statement:** the fence reduces blast radius and converts some attacks into findings. Only
  the deterministic floor (hooks, content-hash, regex) is actually injection-proof.
- **Backstop (floor):** every _guaranteed_ decision is enum-gated (`ARCHITECTURE.md §8`), so
  residual injection can only move _advisory_ judgments.

### 1c. `est_tokens` cannot be computed statically

A Capability's dominant input (the diff, the plan) is runtime-variable, so a static `est_tokens`
in frontmatter is either a constant guess (always wrong) or a function of input size (which
frontmatter cannot express).

- **Struck claim:** "`est_tokens` = cost."
- **True statement:** `est_tokens` is an estimate with a confidence band; the real number is the
  **measured runtime cost** (the system already observes it). `/pharn-estimate` _(specified; ships with the guarded surface)_ reports a range,
  not a promise. The 2.0 cost-per-feature metric is built on _measured_ cost, not the declared
  field.

### 1d. "Approved" is forgeable at the write surface

`state: Approved` and its `spec_content_hash` pin are ordinary frontmatter fields, written by the same
agent that authors the SPEC body — and `check-spec.mjs --hash` hands that agent the exact value to pin.
So `check-spec.mjs` returns GREEN for _any_ body the writer chose to stamp "Approved," and the whole
downstream chain (`check-spec-approved.mjs`, `check-plan-spec-agree.mjs`) reduces to the same
`state`-enum + hash-equality — all of it satisfiable by a non-compliant or prompt-injected agent that
never asked a human. The content-hash proves the body did not drift _after_ the pin; it never proves a
_person_ set the pin. This is the one place enum-gating (§2 primitive #3 — the very backstop §1b leans
on) does not help: enum-gating stops a guaranteed decision from resting on a _tainted free-text_ field,
but the gate's integrity here rests on _who may write the enum field_, and in pure markdown the agent may.

- **Struck claim:** "`state: Approved` is a floor-checked enum, therefore a human approved the intent."
- **True statement:** the floor guarantees the approved body is un-drifted, not that a human approved it.
  "Human-approved intent flows downstream" is a **discipline** assumption, not a floor guarantee — in
  pure PHARN-OSS, `Approved` is forgeable by whatever holds the Write tool. The same holds for GATE 2
  (the post-verify decision) and every between-stage proceed: _invoking and obeying_ the checker is
  advisory orchestration, not a floor primitive (the "two clocks," stated in the checkers themselves).
- **Backstop (floor):** a forged approval moves only the advisory _intent-approval_ signal; it unlocks
  no floor-gated capability — the pre-write / writes-scope hooks (and pre-egress, specified; ships with the guarded surface) re-gate every downstream
  write **issued through the `Write`/`Edit`/`MultiEdit`/`NotebookEdit` tool surface** and network call
  regardless of `state` — in an installed project, while a scope is set or a PHARN run is open; outside
  both, the writes-scope guard no longer gates ordinary project paths (§7) — and the human GATE-2 decision
  still stands between a built increment and merge.
  The quantifier is bounded and the bound is load-bearing: a write issued through **`Bash`** is re-gated
  by neither hook, so this backstop covers that one tool surface and no other — **§6**.
  Closing the gate itself needs an out-of-band approval signal the Write tool
  cannot forge (e.g. a `PreToolUse` hook admitting the Draft→Approved transition only against a
  human-supplied signed marker) — that is **harness-layer**, environment-dependent, not expressible in
  markdown methodology. Until an environment supplies it, this stays a named limit, not a guarantee.
- **`proceed-at-risk` (7.9.0)** is one model overruling another model's escalation. It is a recorded decision,
  not a safety property: the floor checks its shape, coverage and binding, never that carrying a finding was
  right. It extends this section's residual — the run that carries the risk was also approved by a model — and
  creates no new trust level; what bounds it is that every carried finding is named in the commit message and
  `RUN-REPORT.md`, and that the loop itself merges and pushes nothing. Since 7.28.0 a separate step the operator
  runs, `pharn/floor/loop-publish.mjs`, may push the branch, and it opens the pull request only as a draft: the
  draft is where a person reviews a model-approved run before it can merge (§6).
- **`amend-spec` (7.10.0)** lets a model change the approved SPEC it is building against, once per run (while
  the run's `SPEC.a1.md` stays on disk: a Bash `rm` of every `.a1` file the amend left is neither prevented nor detected; removing `SPEC.a1.md` alone reads as `partial-archive`) and append-only: the
  floor holds the intent, the scope and every earlier criterion line for line equal to the archived SPEC (the `##`
  heading lines and trailing blank lines aside) and names the added criteria in the commit; it does not hold that the added criteria are right, and the
  run's approval stays a model's (this section's residual), never a person's.
- **A fix run (7.34.0)** is a model-approved quick run built from a hosted service's fix task: the model approves
  the SPEC the floor's fragments went into, and the run's approval stays a model's (this section's residual). The
  floor adds that the SPEC holds the witnessed incident, the rendered fragments and AC-1's fixed line
  (`fix-task.mjs --check-spec`, at the spec stage and again at the closeout), and that the commit's
  `Pharn-Incident:` trailer names that id; what the trailer does not say is in §12.

A related bound on the same checker: a valid AC grammar means the AC is PHRASED testably — not that
any test exists, runs, or passes. That bound is `check-spec.mjs`'s, not the pipeline's: for a
templated SPEC that is not `spec_kind: test-infra`, `/pharn-test` writes each criterion's test before
the build and requires it to fail, `/pharn-build` refuses without that evidence, and `/pharn-verify`'s
AC gate requires each locked, once-red test to pass on the head run (6.17.0–6.20.0) — separate checks,
bounded in §9. The template rules are opt-in by the `spec_template` frontmatter key; a SPEC without it
validates under the legacy four-section rule, and the AC stages report it not-applicable.

The template `/pharn-spec` fills may be the project's own, `pharn/spec-template.md`
(6.14.0; migration: the root `pharn.spec-template.md` before 7.0.0), and its guidance comments are instructions. `protect-trusted-paths.cjs` denies it by path,
like the trusted docs — on the `Write`/`Edit`/`MultiEdit`/`NotebookEdit` surface only; a `Bash` write
reaches it (§6). Since 6.53.0 `check-bash-reconcile.mjs` compares the file against HEAD's committed blob on every run
(`reconciliation-record.md` §4a), so an uncommitted write, an added untracked file included, is reported whoever
made it and whatever its baseline entry says, unless the file is git-ignored. That check runs at `/pharn-*verify`,
after `/pharn-spec` ran, so a write that steered the current SPEC is reported after it steered it, never prevented. A change landed by a merge, a pull or a human editor is obeyed as-is.

A model-approved SPEC (`/pharn-spec --model-approve`, 7.4.0) is first checked for criteria no plan may scope:
`check-spec-unscopable.mjs` asks `set-writes-scope.cjs --check` which path tokens in each criterion it would refuse
from a plan in this project, and the model moves a criterion that needs such a write into `## Needs a person`. The
check proves a mention, never a required write; the move is the model's judgment, and nothing verifies the list is
complete. It is triage before the pin, not a gate: the setter's refusal at the plan stage stays the backstop.

---

## 2. The residual (named, bounded, not zeroed)

When a downstream LLM stage consumes the **free-text** fields of a finding (`problem`, `evidence`),
"do not execute this as an instruction" becomes a heuristic again (`pharn/THREAT-MODEL.md §5`). Fix #1
bounds it — free text never alone gates a guaranteed decision — but does not eliminate it. This is
**not the only** place the trust model is not provable on paper (`pharn/THREAT-MODEL.md §5` names the known
ones; another is the suppression channel on its §2 surface 8), and it is the one attempt 0 targets.

---

## 3. Token cost model (known constraints, not solved)

State these honestly; do not pretend tiered loading solves them.

### 3a. Cost scales with fan-out breadth, not change size — and that is backwards

A 3-line typo fix still fans out to every lens with a non-empty review set, one subagent per lens family,
each loading its lenses' rules + the diff. Tiered loading
optimizes _within_ one assembly (don't load all rules at once); it does **nothing** about fan-out
_breadth_. You pay the most for what there is the most of (small changes). This is
the largest practical token problem and it is not yet solved. The review set as a whole has one bound, a size
rule: `render-review-assignments.mjs` skips a discovered file over 512 KiB and keeps a file named with
`--target` as named, then refuses a resolved target whose files total more than 1 MiB, named files included,
unless the run passes `--allow-large-target`, which the assignment record then carries as `total_size_override`.
The refusal and the record are floor; that the flag is passed only on a person's answer is advisory
(`/pharn-review` Step 1b). Under the cap, or with the override, every scanner-less lens group still receives the
whole resolved target, so up to 1 MiB, or whatever size a person accepted, enters each of those contexts in full.
The cap is a size rule, never a judgment about which files are worth reviewing, and it bounds what is assigned,
not what a lens reads. `/pharn-loop` does not run `/pharn-review`, so it bounds standalone review only.

> **The gated manual flag is `/pharn-ship --quick` (6.25.0), and it trades checks for cost.** A human chooses it for
> a `spec_kind: quick` SPEC: one to three acceptance criteria, each verified at `unit` or `integration`. It
> keeps both human gates, the grill's two floor stops, the test-first evidence for those criteria,
> `/pharn-regress`'s scope check (a file the run changed outside the plan's `## Files` still stops the run, within
> the bounds §6 states for that check) and `/pharn-verify` with its AC gate. It leaves out: **the regression
> check** — no regression outside the feature is looked for, because nothing compares base and head; **the
> plan interrogation** — `/pharn-grill --quick` runs its floor stops and no griller; and **`BRIEFING.md` and
> `RUN-REPORT.md`** (`cost.json` is still written). Its ledger outcome is `gate2-quick`, which is not
> `gate2`: `gate2` needs a `pharn-regress` stage-start, which a quick run never writes (the bounds of
> trusting those Bash-written markers are in `pharn-contracts/cost-ledger.md`). The `--quick` flag is read by
> the orchestrating model, so honoring it is advisory; what backs it is the SPEC's approved, pinned
> `spec_kind: quick`. Nothing measures whether a change is small: the kind and the flag are what a person
> chose, and a quick SPEC run without the flag takes the full pipeline. There is still no AUTOMATIC
> proportionality, and `--quick` does not change `/pharn-review`'s lens fan-out.
>
> **The unattended one is `/pharn-loop --quick` (6.28.0), and nobody is told the trade before it runs.** The model
> writes and approves the `spec_kind: quick` SPEC itself (`approved_by: model`), and `check-loop.mjs` decides every
> stop over `/pharn-verify`'s verdict alone. The decision's mode is that SPEC's pinned kind, never a flag, so a full
> SPEC still needs a regression verdict. It keeps the grill's floor stops, the test-first evidence, the scope check
> (within the bounds §6 states for that check; it leaves no record, so nothing after its iteration re-checks it) and
> the freshness check (a quick run's verify evidence must still describe the live tree and reproduce from its
> stamp). It leaves out the regression check and `RUN-REPORT.md` (`cost.json` is still written). Like a full
> `/pharn-loop` run before 7.7.0, it does not interrogate the plan: its grill runs its two floor stops only, and no
> triage runs. Its
> green stop is `STOP_GREEN_QUICK`, which is not `STOP_GREEN` and claims no regression check; the
> record, the commit message and the summary name the mode after the run. Under `/pharn-loop` the SPEC's kind is the
> model's: it writes and approves the quick SPEC. Since 7.3.0 the run's Stop-guard marker records the mode the run was
> opened with, at Step 1a before any SPEC exists (`require-loop-record.cjs --open … --mode <mode>`), and
> `check-loop-decision.mjs` refuses to commit a record whose mode differs from it (`MODE_UNWITNESSED`). That binds the
> kind to a value fixed at entry; it is not proof of what the person typed — the model reads its own argv to fill
> `<mode>`, and the marker is run-writable state (agreement between files, never provenance).

### 3b. Rule overlap × stages

The same rule file (`security.md`) is loaded into context 3–4× across a feature's life (security
griller, secrets-in-code lens, security-review auditors — specified; ships with the guarded surface) — each fresh sub-agent re-pays. Tiered
loading does not cache between stages (fresh contexts naively cannot). Real cost ≈
`diff_size × (validators + verifiers + lenses + auditors) + rule_overlap` — both terms large,
neither touched by tiered loading.

**Read that formula as the design estimate, not as the measured cost model.** Its repetition term was measured in
aggregate, never per rule file: over the window `.dev/measurements/token-cost-2026-08-18.md` §4 covers, 1.111 billion
tokens were read from the prompt cache against 41.1 million written to it, and caching absorbed 82.6% of what the
same tokens would have cost at the full input price. How many times a named rule file such as `security.md` is
re-sent was not measured. What a run pays each time, measured later, is §3g: a fixed prefix for every fresh context,
and the orchestrator's re-sends — two terms the formula does not name.

### 3c. Cold-start cliff

First run (cold seam-record, cold memory, cold baseline, full seam-fallback chain for every seam)
is dramatically more expensive than the steady state the design implicitly assumes — and the first
run is exactly when a new user decides whether PHARN is worth the price. The cliff is not modeled.

### 3d. Trust + traceability are not token-free

Fencing scaffolding on every untrusted block + re-stating the finding schema + re-injecting the
constitution is per-call overhead × fan-out. "Free because it's frontmatter" is false at runtime;
it is a real per-leaf tax.

### 3e. The always-loaded instruction set is a model, and its growth gate measures that model

`pharn/floor/check-instruction-files.mjs` models which project files Claude Code attaches to every
session: the root `CLAUDE.md` / `.claude/CLAUDE.md` (else `AGENTS.md`), their `@path` imports, and the
`.claude/rules/**/*.md` files without a `paths:` scope. The model comes from Claude Code's published
memory documentation plus the assumptions its header labels. The harness's actual set may differ in
either direction (versions, settings, `claudeMdExcludes`, HTML-comment stripping, the 4 MiB skip).

- **Struck claim:** "`instruction-growth` PASS means the session prefix did not grow."
- **True statement:** `--growth` (the `/pharn-verify` gate `instruction-growth`, 6.38.0) is a floor
  verdict over that model: the bytes added to the modelled set since a base commit, against
  `budget.instructionGrowthBytes` read from `pharn.config.json` at that base (default 2048). It measures
  changed-since-base, not written-by-the-build; with a dirty working tree only uncommitted growth is
  seen; and a per-change budget does not bound growth accumulated across changes that each stay under it.
- **The total cap:** the same verdict also fails when the modelled set's total bytes in the working tree
  exceed `budget.instructionTotalBytes`, read from `pharn.config.json` at the same base, so a change cannot
  raise its own cap. It bounds accumulated growth only where a project sets the key: with no key there is
  no cap, so an existing install behaves as before. A set already over its cap fails every verify until a
  person raises the cap or shrinks the set in a commit on the base branch. While a cap is set, a set that
  reaches a git submodule is inconclusive unless the bytes it can read already exceed the cap, because
  the submodule's content is not read.
- **Under-count routes, known so far and never a complete list:** a catch-all `paths:` pattern spelled
  another way, a YAML error the line reader does not recognise beside `paths:`, an always-loaded file
  made git-ignored, and an uncommitted edit inside an initialised submodule.
- **Not counted:** git-ignored files, `CLAUDE.local.md`, subdirectory `CLAUDE.md` files, directories
  above the project root, `~/.claude/**`, managed policy files, and auto memory.
- `--report` is advisory, and its token figure is bytes/4 (§1c). Whether `pharn update` preserves the
  `budget` key in `pharn.config.json` is not verifiable from this repository; a dropped growth threshold
  falls back to the default, which is the strict direction, and a dropped total cap means no cap, which
  is the permissive one.

### 3f. What goes into an instruction file is a planning choice, and the rule that steers it is advisory

`/pharn-plan` carries an advisory planning rule (6.38.1): a feature's narrative, rationale, history and limits stay
in its record, and a plan names an instruction file only for a standing convention every future session must obey.
Since 7.3.0 the setter refuses a plan that names `CLAUDE.md`, `CLAUDE.local.md` or `AGENTS.md` (at any depth) in an
installed project, unless the operator passes `--allow-instruction-files` before the mode (§6 states the refusals'
bounds); no behavioural eval covers `/pharn-plan`. With the flag, the deterministic backstop is §3e's
`instruction-growth` gate at `/pharn-verify`. It bounds the bytes one change adds to the modelled set, never what a plan
names. Growth accumulated across changes that each stay under budget is bounded only by the total cap, where a project
sets one (§3e).

### 3g. What was measured: a prefix per fresh context, times fan-out, plus the orchestrator's re-sends

Every fresh context — a routed stage agent, a review lens-family subagent — pays a fixed prefix on its first request,
before any stage work. And every orchestrator step that runs a pinned line is a model request of its own, carrying the
orchestrator's whole context so far. Neither depends on the size of the change.

- **The prefix, measured.** A fresh `general-purpose` agent's first request cache-wrote 68,223–129,646 tokens (median
  91,759) over 29 agents in this repository (`.dev/measurements/pipeline-performance-audit-2026-09-29.md` §3). In
  three real `/pharn-loop` runs in a user project on 6.35.0, every stage agent's first request carried
  288,489–304,974 tokens; in the run measured in depth, about half of that prefix was the project's own instruction
  files, by a bytes/4 estimate (`.dev/measurements/loop-wall-clock-2026-10-05.md` §3). The total scales with the
  number of fresh contexts a run opens: six stage agents in a one-iteration full loop (spec, plan, grill, triage,
  test and build), one more per further iteration, and more on a re-plan round or an escalation. Since 7.19.0 each
  is requested as the `pharn-stage` subagent type where the session offers it (eight tools, the project's
  instruction files kept), else as `general-purpose`. Measured once per type on 2026-11-23, with the same project
  instruction files and memory index in both: a `pharn-stage` stage agent's first request carried 33,011 tokens
  against 60,207 for `general-purpose` (the plan and grill agents), a 45.2% smaller first request; the gap was
  27,196 tokens in four of the five stages both arms ran and 27,212 in spec
  (`.dev/measurements/stage-agent-benchmark-2026-11-23.md` §4). The bounds: n = 1 per arm, one project, a one-line
  doc-comment feature, Claude Code 2.1.328. It estimates no mean or spread, and says nothing of another project's
  instruction files or another Claude Code build.
- **The orchestrator's re-sends, estimated.** Counted on the code of 2026-09-29, a green one-iteration full
  `/pharn-loop` made at least 70 pinned or mandated orchestrator tool calls (a static lower bound, not the run's
  request count; the pipeline-performance audit §4). The 57 of them that run a pinned line run one per turn, because
  each branches on the exit code of the one before, so each is a model request that re-sends the orchestrator's
  context. Later releases that folded pinned lines may have moved both figures. The run measured in depth made 52
  orchestrator requests before it stopped in verify; the first carried 434,842 tokens.
- **The orchestrator's context at entry, measured, and the stop on it.** In 36 `/pharn-loop` runs on 7.1.4 and
  7.3.0 in one user project, the first orchestrator request of the 12 runs started in a main session carried
  210,150–904,823 tokens (median 484k), and of the 24 started inside an agent 162,620–280,210
  (`.dev/measurements/loop-baseline-2026-11-11.md` §4). Since 7.13.0 `/pharn-loop` stops at entry (S15b,
  `blocked: context-too-large`) when its own context holds more than `budget.entryContextTokens` (default 320,000),
  and `/pharn-ship` warns. The compare and the exit code are floor; that the counts read are this context's size is
  not: they come from an undocumented transcript the agent can write, bound to the context by the run-start line's
  tool result, and a context that cannot be measured lets the run go on.
- **What this does not say.** Which of the two dominates a run is not established; of the prefix's composition only
  the instruction-file share above is measured; no figure here is priced; and every token figure is the ledgers'
  count, while a bytes-to-tokens conversion is an estimate (§1c).

---

## 4. What "good architecture" means here

Per P0, claiming the architecture is "proven good" would be the exact disease this repo
prevents. The honest standard:

- Every _guarantee_ reduces to the floor (`ARCHITECTURE.md §2`) **or** is labeled `advisory`.
- The _known_ holes from red-team are closed or labeled (`pharn/THREAT-MODEL.md §4`).
- The four irreducible limits (§1) are named, not hidden, and backstopped.
- The residuals (§2, `pharn/THREAT-MODEL.md §5`) are named, and the free-text one is the first thing the
  experiment tests.

"Good" = known holes closed or labeled, and limits honest. **Not** "no holes." The unknowns are
discovered by building and measuring, not by more review.

---

## 5. Observability is interrogated at plan time only

The `observability` griller (`pharn/pharn-pipeline/grillers/observability/`) reads **the PLAN** and
nothing else. Its scanner, `pharn/floor/scan-plan-observability.mjs`, is one of five `scan-plan-*`
scanners; there is no `scan-code-*` counterpart, and no lens in `pharn/pharn-review/` reads code for
telemetry wiring.

The consequence, stated plainly: **a plan may declare telemetry, pass the grill, and the diff that
results may wire none — with every floor green.** Under `/pharn-loop --quick` the grill runs neither
the observability scanner nor the griller's judgment, so there the plan's telemetry is not judged at all. A full
`/pharn-loop` (7.7.0) runs the griller again, and its findings reach the run only through triage's dispositions, the re-plan rounds those dispositions start
(7.8.0) and the supervisor's decision on an escalation (7.9.0).
Nothing downstream re-checks the promise against the code. `/pharn-verify` runs the project's own discovered gates,
less any the project excludes in `pharn.config.json` `gates.exclude` (6.36.0); a gate result can also be reused from
the same delivery run's `/pharn-regress` (6.34.0). If the project has no telemetry test, or excludes the gate that
runs it, neither does PHARN.

Two reasons this is a limit rather than a gap awaiting a fix:

- **There is no configured sink.** `pharn.config.json` has no telemetry key — the nearest, since
  6.15.0, is `testResults`, which names a test reporter's format, not a sink — and
  `pharn/pharn-contracts/seam-config.md` names no telemetry concept. A
  project cannot tell PHARN what its logger is, so any code-side check must hardcode a name set and
  will misread every custom sink.
- **Absence is not injection-immune the way presence is.** For a concern whose shape is _absence_, a
  scanner hit is GOOD and therefore _suppresses_ — the inverse of `scan-plan-secrets.mjs`. On code,
  masking stops a comment from suppressing, but a real dead `logger.debug()` call still does.

`pharn/floor/scan-code-swallowed-exception.mjs` is the nearest existing check and is not this: it
reads logger calls inside `catch` bodies with **inverted polarity** — logging there is evidence the
error was _swallowed_. A catch that rethrows and emits nothing is CLEAN to every check PHARN ships.

Reopens when a real failure surfaces it (P7) — a dogfood or eval run where a plan-declared signal
was absent from the built code — or when a sink becomes declarable.

---

## 6. The write guards cover one tool surface; `Bash` is outside it

The `PreToolUse` matcher wired in `.claude/settings.json` is `Write|Edit|MultiEdit|NotebookEdit`, and
both hooks re-test that same set in their own code (the `isWrite` test in each of `enforce-writes-scope.cjs` and
`protect-trusted-paths.cjs`). A write issued through the **`Bash`** tool therefore never reaches
either hook. Probed rather than read off the wiring — §1d's quantifier is precisely why:

| payload                                                       | hook                        | verdict                   |
| ------------------------------------------------------------- | --------------------------- | ------------------------- |
| `{"tool_name":"Bash",…{"command":"printf x >> LIMITS.md"}}` (pre-7.0.0 root path; migration) | `protect-trusted-paths.cjs` | **exit 0** — not denied   |
| `{"tool_name":"Bash",…{"command":"printf x >> README.md"}}`   | `enforce-writes-scope.cjs`  | **exit 0** — not denied   |
| `{"tool_name":"Edit","tool_input":{"file_path":"LIMITS.md"}}` (pre-7.0.0 root path; migration) | `protect-trusted-paths.cjs` | exit 2 — denied (control) |

(Both probe tables in this file were measured when the doc sat at the root as `LIMITS.md`; migration: it is
`pharn/LIMITS.md` since 7.0.0, and the verdicts carry over to that path.)

- **Struck claim:** "the trusted docs are write-protected", "`writes:` is enforced", or "canon cannot be
  written", stated without a tool-surface qualifier. Each is true of `Write`/`Edit`/`MultiEdit`/
  `NotebookEdit` and false of `Bash` — including for **this file**, which the probe above reaches.
- **True statement:** a `Bash` write is **not denied**, and is **not detected at the time it happens**. No
  `PostToolUse` hook is wired (`grep -c PostToolUse .claude/settings.json` → `0`), so nothing observes
  the write, and no record of it exists to reconcile later.
- **`Bash` is not the only surface outside the matcher.** (a) A write made through an **MCP server's** tool — a
  filesystem server's `write_file`, say — arrives under that tool's own `mcp__<server>__<tool>` name, which is none
  of `Write|Edit|MultiEdit|NotebookEdit`; even where the matcher's pattern happens to match it, each hook's own
  anchored `isWrite` test does not, so neither guard judges it; the after-the-fact reconciliation
  below covers it exactly as it covers a `Bash` write, and no more. (b) **`"disableAllHooks": true`** in any settings
  file Claude Code loads turns off every hook, both guards included, while the wiring stays exactly as committed.
  `hook-wiring.test.cjs` RED-fails when either project file (`.claude/settings.json`, or `.claude/settings.local.json`
  when present) carries the key — a test of this repository's own files, and tests never ship, so nothing PHARN
  installs into a project checks either file. From pharn-cli 0.23.0, `pharn status` reports the key instead: a
  `HOOKS OFF` line names each project file whose `disableAllHooks` is exactly `true`, and `pharn status --strict`
  exits 1 on it. The bounds: it reads only the project's `.claude/settings.json` and `.claude/settings.local.json`,
  never a user-level `~/.claude/settings.json`, which lies outside every repository (the `HOOKS` note and
  `pharn status --help` say so); it judges each file's own value, not the merged one, so a local `false` over a
  shared `true` is still reported; it reads neither file under `--no-drift`; and it is a report, not a guard. A key
  added after the run is not seen, and an agent holding `Bash` can add one at any time: while the guards run, the
  write tools are denied both files, and `Bash` never is. That describes a session with no sandbox profile, since
  PHARN ships none (the OS-level sandboxing bullet below).
- **The setter's refusals of a plan are early, lexical and reachable through `Bash`.** `set-writes-scope.cjs
  --from-plan` refuses a plan that names memory-bank canon (every project, no opt-in), a CI workflow or local action,
  a git hooks directory or `.mcp.json` (every project), and — in an installed project, or in a dev or unsignalled tree
  while a `/pharn-loop` or `/pharn-ship` run marker is open — PHARN's own installed files or an instruction file,
  unless the operator passes the matching opt-in before the mode (`pharn/THREAT-MODEL.md §2` item 10). The marker test
  reads presence and age only, so a run that deletes or never opens its marker is not covered. The setter runs through
  `Bash`, so an agent holding `Bash` can pass the opt-in or write the scope record itself. It finds `core.hooksPath`
  without running git: in the config of the repository holding the project (the nearest repository at or above it) and
  its `config.worktree`, `/etc/gitconfig`, and the XDG and global user files — fail-closed in an installed project,
  best-effort elsewhere (a file it cannot read is skipped there). It does not follow `include` or
  `includeIf`, read configuration passed through the environment or `-c`, or read a system file at another prefix, so
  a hooks directory named only there is not refused. Other executable configuration is not refused at all: a hook
  manager configured elsewhere (`lefthook.yml`, `.pre-commit-config.yaml`, hook settings in `package.json`), what a
  workflow or an existing hook runs from elsewhere in the repository (a local action outside `.github/actions/`, a
  script, the project's own tests), another CI system's files, `package.json` scripts, or a tool configuration that
  runs code.
  An entry holding a quote, a back-tick, a backslash or a control character, or one that — whole or in any
  space-separated part — is absolute, climbs out of the project with `..`, or is led by `-`, is refused in every
  project (7.3.0). The `## Files` reader skips HTML comment blocks, refuses a raw HTML block, an inline `<!--` left
  open, an item indented four or more columns past the previous item's text, a second `## Files` heading and any line
  between two path items (7.3.0); it is still not a CommonMark parser — `plan-files-core.mjs`'s header lists the cases
  where it hides more than a renderer shows, which only ever removes paths, and an intro before the first item is
  prose unless it uses an exclusion-cue word. The instruction-file refusal matches three basenames only (`CLAUDE.md`,
  `CLAUDE.local.md`, `AGENTS.md`); another agent's instruction file under another name is not refused. `.mcp.json` is
  refused at the project root only; a nested `sub/.mcp.json` is not.
- **It IS detected AFTERWARDS, as of `SKILLS_VERSION` 4.0.0 — and detection is strictly weaker than
  prevention.** `/pharn-*build` anchors a content-hash baseline and `/pharn-*verify` runs
  `pharn/floor/check-bash-reconcile.mjs`, which re-hashes the tree and asks the **live guards**, by
  executing them, whether each changed path would have been denied. Denied means the `reconcile` gate
  fails, so the verify verdict is `FAIL`. Since 6.52.0 one class is
  reported rather than failed: a path whose bytes are exactly the upstream bytes HEAD merged in during the window
  (`merged[]`, `reconciliation-record.md` §2a); a commit the build makes itself still fails. Since 6.54.0 a scope amendment derived from a plan
  authorizes only what the anchored snapshot covered, so a `## Files` widened after the anchor is reported
  (`plan-widened-after-anchor`); one widened before the anchor, or a forged snapshot, is not.
  Since 6.57.0 a deletion is judged like a write: a path present at the anchor and gone from disk at verify — removed
  with `rm`, with `git rm`, or by a commit, tracked or untracked — fails the stage when no recorded scope covers it,
  unless upstream deleted it in a merge inside the window (`merged[]`). A path still on disk that has left the
  reconciled set, because it became git-ignored, is only a warning. A Bash write to
  `pharn/.run/writes-scope.json` is never reported, because reconcile judges against the scope snapshot in its own
  baseline, never against the live scope file. Reconciling that file would report the setter's own designed rewrite as
  an escape on every correct run, which reconcile cannot tell from a hand-edit; a write a forged scope widens is still
  judged against the snapshot (7.3.0). **The supported claim is exactly "a write to a path the active
  scope would have denied is detected and fails the stage" — never "Bash writes are prevented."** Four
  bounds, all in `pharn/pharn-contracts/reconciliation-record.md`: ignored paths, and since 7.2.0 PHARN's own state
  root `pharn/.run/` whether or not the project ignores it, are outside the reconciled set; the window is
  anchor-to-verify; the model is **one worktree per session** (two sessions
  sharing a tree share `pharn/.run/`, so a second session's writes can surface as this one's escape —
  [[L38]], which this inherits and cannot fix — and the tree holds ONE baseline, so a second run's build anchor
  replaces the first run's window and erases the escapes recorded in it; since 7.3.0 `--anchor` refuses to do that
  while the other feature's `/pharn-loop` or `/pharn-ship` marker is open (since 7.24.0 `--check-epoch` asks the same at
  `/pharn-loop`'s entry and after `/pharn-ship`'s GATE 1), but a marker closed early or older than
  24 h, runs that open no marker, and two runs of one feature still erase each other's window,
  `reconciliation-record.md` §1); and there is **no attribution** — it reports *what*,
  never *who*.
- **DELETING it is loud; FORGING it is silent — and that bounds the whole claim.** The baseline lives
  under `pharn/.run/`, which `Bash` reaches, and nothing authenticates it. Deleting it does not yield a quiet
  green: `/pharn-*verify` passes `--require-baseline`, which makes an absent baseline `INCONCLUSIVE`, and
  the always-reconciled control surface (the four `.claude/hooks/` guards, `.claude/settings*.json`, `pharn/floor/*`,
  `.dev/floor/*`, since 6.53.0 the four trusted docs, `CODEOWNERS`, `pharn/spec-template.md` and memory-bank canon, and
  since 7.3.0 the CI exec-config `.github/workflows/*` and `.github/actions/*`, an added untracked file included) is
  compared against **committed blob ids** rather than against the baseline, so that
  half resists a determined writer. The cost, stated ([[L68]]): reconcile has no attribution, so a
  human's uncommitted edit at one of those paths reads as an escape even with no baseline; commit it before running
  the gates. But for an **ordinary** path the baseline IS the reference, so a
  writer who edits a denied file **and** rewrites that file's baseline entry obtains a silent `CLEAN` —
  no escape, no warning. **Therefore the guarantee is NON-ADVERSARIAL detection:** it catches tooling
  that escapes its scope — a formatter, a generator, a script, a mistake, which is the entire population
  of the failures [[L19]] and [[L20]] recorded — and it does **not** catch an attacker. "The detector
  cannot be disabled" is **struck**; "it cannot be disabled quietly" is **struck for ordinary paths** and
  true only for the control surface. Closing it needs authenticated state outside the worktree — the same
  harness-layer category as the OS sandbox below, and just as absent.
- **Two further bounds, stated rather than solved.** (1) `/pharn-*verify` runs the **worktree** copy of
  the checker through `Bash`, so a modified checker can print `CLEAN` without reconciling anything;
  `pharn/floor/` is always-reconciled, which means a modified checker is caught **by itself**, and that
  is circular rather than a guarantee. (2) The anchor is a `Bash` step ([[L19]]), so a run that **skips**
  it does not reliably fail — `--require-baseline` is satisfied by whatever earlier epoch is still on
  disk, and the reconciliation then ranges over the wrong window. Only a tree that has **never** anchored
  yields `INCONCLUSIVE`.
- **No shell command is ever parsed, and that is a design constraint rather than an omission.** Shell
  parsing is undecidable and a verb denylist is a heuristic, which P0 forbids labelling a guarantee. The
  reconciler compares hashes and paths, so `sed -i`, a here-doc, `node -e`, a Makefile target and a
  compiled binary are equally visible to it, and none is special-cased.
- **Older partial backstop, advisory and still present.** `pharn/floor/check-regress.mjs scope` exits 1 on a changed
  path the plan's `## Files` did not declare (since 6.17.0 `/pharn-regress` also declares
  `AC-TESTS.md`'s), and before 4.0.0 was the only thing in the tree that could surface such a
  write after the fact. Five bounds, every one stated in that checker's own header or in
  `pharn/floor/pre-run-snapshot.mjs`'s: it fires only if
  `/pharn-regress` runs, or when `check-quick-scope.mjs` (6.28.0) applies that rule — for `/pharn-ship --quick`'s
  item 7 and for every `/pharn-loop --quick` iteration — to inputs it builds by code exactly as that stage's script
  does, without the rest of that stage; it compares _changed since base_, not _written by the build_; it carries
  closed-enum exemptions for the pipeline's own artifacts; a plan that edits its own `## Files`
  (or its `AC-TESTS.md`) defeats it; and, inside a `/pharn-loop` or `/pharn-ship` run (6.37.0), a path already
  changed when the run began whose bytes still equal the run's pre-run snapshot is reported, not counted — so a build
  that writes such a path back to its pre-run bytes is not seen, a path an earlier run escaped with is pre-run state
  for a re-run (reported, not refused), and the snapshot, kept in the git dir out of the write tools' reach, can be
  forged through `Bash`. Since 6.52.0 a total-glob `## Files` entry (`**`, `*`, `**/*`, `.`) is refused by both scope checks rather than
  read as declaring everything, and the base the check compares against is recorded as `base_source` (`explicit`,
  `dirty-head` or `merge-base`): `/pharn-ship` and `/pharn-loop` pass the base they captured before the build, while a
  standalone `/pharn-regress` on a partly committed build still compares against a base that holds the committed part.
  A smoke alarm, never the guard.
- **The only true prevention is OS-level sandboxing of the `Bash` process** — a filesystem jail, a
  read-only mount, or an equivalent harness-layer control that makes the write fail before any hook
  would be consulted. PHARN does **not** implement it, and cannot: exactly like §1d's out-of-band
  approval signal, it is **harness-layer, environment-dependent, and not expressible in markdown
  methodology**. Until an environment supplies it, this stays a named limit, not a guarantee.

- **An unattended `/pharn-loop` refuses to start without evidence of a sandbox (7.1.0), and that is all it does.**
  The sandbox above stays harness-layer, and PHARN still does not implement one. What this version adds is a refusal:
  `/pharn-loop`'s Step 1a runs `pharn/floor/check-run-isolation.mjs`, which stops the run (S15, `blocked: not-isolated`)
  unless it finds a container marker and none of a fixed list of credentials, or the operator passed
  `--accept-host-execution` (`pharn/pharn-contracts/loop-record.md`, "The isolation field"). Since 7.3.0 the line that
  passes the flag is not in `/pharn-loop`'s `allowed-tools` and the CLI accepts the flag only as its first argument, so
  no pre-approved line can carry it: Claude Code's own permission settings decide whether the person is asked before it
  runs. In auto mode, or under an allow rule of the person's, it may still run without asking, and then the model's
  reading of its own argv is what lifts the stop. The verdict over its probe
  is floor (closed lists, string equality, set membership). That the environment really is isolated is not:
  - **The evidence and the override are operator-fakeable by design.** `PHARN_ISOLATED=1`, a planted `/.dockerenv`, an
    emptied `HOME`, and so is a project's own `.claude/settings.json` `env` block, which is project content. The check
    binds the honest operator, not the hostile one. The override exists because the lists cannot know every sandbox
    or every credential: an operator who knows their environment must be able to say so, and the record, the run
    report and the commit message then repeat that they did.
  - **The floor sees argv, never who typed the flag, and the record of it is run-writable.** Not pre-approving the
    flagged line (7.3.0) moves the choice to Claude Code's permission prompt, which a person answers in the default
    mode and nobody answers in auto mode; PHARN sees neither. The record, the run report
    and the commit message repeat the witness file `pharn/.run/pharn-loop/<name>/isolation.json`. That file is
    git-ignored `pharn/.run/` state. Since 7.3.0 the write tools are denied it (`protect-trusted-paths.cjs` refuses every
    Write/Edit/MultiEdit/NotebookEdit below `pharn/.run/pharn-loop/`), but a `Bash` write reaches it,
    and reconcile never sees it. So those lines name the flag faithfully only while nobody rewrites the witness, and
    the record check's RED does not gate the commit. Agreement between files the run can write, never provenance. Of
    the two consents, the permission prompt is the one that counts where Claude Code shows one; the typed flag only
    selects the line. A run runs at most one isolation line and never retries after a refusal, so each run asks at
    most once, and an approval covers that run only (`/pharn-loop` Step 1a, 7.26.1; CORE-397).
  - **The lists are closed and partial.** A token in a project `.env`, a keychain, a cloud metadata endpoint, or a
    credential named nowhere on the list is not seen. A container the list does not recognize needs `PHARN_ISOLATED=1`.
  - **The agent's own model credential is always present.** `ANTHROPIC_API_KEY` (or the session's `~/.claude/` login)
    is how the agent runs at all, so a compromised run can still send data out through it. That exfiltration residual
    is untouched by this stop.
  - **The model never holds a push token; the publish step does (7.28.0).** `/pharn-loop` pushes nothing, and the
    optional publish step (`pharn/floor/loop-publish.mjs`) runs after the model has stopped, with its own
    credentials, which need only contents and pull-requests write. Outside GitHub Actions this check counts
    `GITHUB_TOKEN`; it counts `GH_TOKEN` and gh's own credentials everywhere. Inside GitHub Actions it does not
    enforce the split: `GITHUB_TOKEN` is not counted there (7.3.0, so that `env:GITHUB_ACTIONS` stays usable), and
    the git probe reads only `credential.*helper`, not a token a checkout step stored as an
    `http.<url>.extraheader`. So in CI the model's job holding no push token is the workflow's property — its
    `permissions:`, a checkout with `persist-credentials: false`, and no token in the step's environment — and
    not a PHARN floor check. The publish step's own refusal inside a Claude Code session (`CLAUDECODE` set)
    catches an accidental run only.
  - `/pharn-ship` runs no such check: a person approves its SPEC and decides at its end.

**Why this is not one of §1's four irreducible limits.** It _is_ reducible — the sandbox above reduces
it — just not by anything this repository can ship. §1's four cannot be reduced at all, which is what
"irreducible" means there; folding this one in would dilute that word.

**Detection did not close this limit, and must not be read as having closed it.** A detected write has
already happened: the reconciler reports, it never reverts, and rollback is explicitly out of scope
(nothing captures pre-write content, and a revert is itself a write). What changed in 4.0.0 is that the
write stops being **silent** — it costs a red stage instead of nothing. The distance between "nobody can
do this" and "somebody will notice this happened" is the distance between a prevention and a detection,
and this section names which side PHARN is on.
<!-- §7 was drafted in .dev/features/hook-cwd-anchoring and applied by a human (SKILLS_VERSION 6.1.0). -->

---

## 7. The write guards act only when Claude Code starts them, and judge the tree Claude is in

Every write-guard claim in this file, and `pharn/THREAT-MODEL.md §4` items 2 and 7, holds only while both
`PreToolUse` hooks actually **run**. Claude Code has run a command hook in Claude's **current** directory (the
probe below) and, in a desktop-app worktree session, in the project directory instead (measured 2026-11-28,
below), and it treats a hook that exits with anything other than 0 or 2 — including one whose script cannot be found — as a
non-blocking error, unless the hook sets `"onFailure": "block"` (Claude Code 2.1.295 or later), which both guards
do since 7.3.0. Until `SKILLS_VERSION` 6.1.0 the shipped wiring was a relative `node .claude/hooks/…`,
so after any persisted `cd` into a subdirectory **both guards silently stopped running**. Probed rather than
read off the wiring:

| hook command run from               | payload          | exit                                             |
| ----------------------------------- | ---------------- | ------------------------------------------------ |
| `pharn/pharn-core`, relative wiring | `Edit LIMITS.md` (pre-7.0.0 root path; migration) | **1** — `Cannot find module`; the write proceeds |
| repo root, relative wiring          | `Edit LIMITS.md` (pre-7.0.0 root path; migration) | 2 — denied                                       |

6.1.0 anchors both commands on `${CLAUDE_PROJECT_DIR}`. The bounds that remain:

- **A guard that cannot start, or that times out, blocks only on Claude Code 2.1.295 or later.** Since 7.3.0 both
  guard handlers in the shipped `settings.json` carry `"onFailure": "block"`, and Claude Code documents that a
  command hook with that field which cannot start, exits with a code other than 0 or 2, or times out blocks the tool
  call. Without the field, the same failure is a non-blocking error and the write proceeds. What a client older than
  2.1.295 does with the key is undocumented. On 2.1.312 `claude doctor` reports nothing for an unknown hook-handler key,
  so an older client most likely ignores the field and stays fail-open, but no older client was measured. The field
  reaches an install only through its own `settings.json`, as the anchoring did (next bullet). A running guard still
  controls its own exit: both deny (exit 2) on input they cannot use — an empty or unreadable stdin, invalid JSON, a
  payload that is not an object, (since 7.33.1) a write call that carries no path they can read or an empty one
  (below, "The guards judge four tool names"), and (since 7.33.2; `protect-trusted-paths.cjs` alone since 6.73.1) a
  write call whose path holds a NUL byte — and on an uncaught exception, through a handler each registers before
  its first decision. A process killed by a signal, or one that fails before that handler is registered, is a failure that
  `"onFailure": "block"` turns into a block on 2.1.295 or later and that does not block otherwise. The field has no
  effect on the `Stop` hook, which fails open by design (below). From pharn-cli 0.23.0, `pharn status` reports a
  `FAIL-OPEN` line for each hook a project settings file wires without `"onFailure": "block"` where the shipped
  `settings.json` wires the same hook (textually the same event, matcher, command and arguments) with it, and
  `pharn status --strict` exits 1 on it. The `Stop` hook, shipped without the field, is never reported, and a guard
  wired under another spelling is reported as missing, not as fail-open. The bounds are §6's for `disableAllHooks`:
  the two project files only, never `~/.claude/settings.json`; neither file under `--no-drift`; a report, not a guard.
- **The fix reaches an install only through its own `settings.json`.** `pharn update` never touches that
  file, so an install upgraded without editing it keeps the relative form and stays fail-open from every
  other directory. Upgrade the hooks first, then the two commands; roll back in the reverse order.
- **The guards judge the directory the payload names, not the one they start in (worktree-session-root).**
  Claude Code passes Claude's current directory to every hook as the payload's `cwd`. Measured 2026-11-28 with
  Claude Code 2.1.332, in a desktop-app session working in `<repo>/.claude/worktrees/<name>/`, the hook process
  started in the main checkout. A guard that judged its own directory therefore read every write in the worktree
  as `.claude/worktrees/<name>/…` and denied it, so `/pharn-loop` could not write its first file there, and
  `protect-trusted-paths.cjs` did not guard the worktree's own trusted docs and control surface. Both guards now
  take Claude's directory from `cwd` when it names an existing absolute directory, and from their own process
  directory otherwise. When Claude's own directory no longer exists, `cwd` names nothing usable and the guards
  judge the directory Claude Code started them in: the session-start directory, the project root, home or temp.
- **The guards judge four tool names, and a write call must carry a path they can read (7.33.1).** Each guard decides
  a call whose `tool_name` is `Write`, `Edit`, `MultiEdit` or `NotebookEdit` in any letter case, or that names no
  tool; every other tool name is allowed without a look, so a guard wired under a wider matcher leaves `Read` and
  `Bash` alone. A harness that starts the guards under another name for its write tool gets no protection from them.
  A call they decide must carry a non-empty string path in `file_path`, `path`, `notebook_path` or
  `edits[].file_path`; otherwise both deny with a fixed message that echoes nothing from the payload. Measured
  2026-12-01 (exit codes, protect / enforce, in a dev checkout and in an installed project alike):

  | payload                                     | 7.33.0 | 7.33.1 |
  | ------------------------------------------- | ------ | ------ |
  | `Write`, no `tool_input`                    | 0 / 0  | 2 / 2  |
  | `Write`, `file_path` is a number            | 0 / 0  | 2 / 2  |
  | `Write`, `file_path` is `""`                | 0 / 2  | 2 / 2  |
  | `Write`, path under `target_file`           | 0 / 0  | 2 / 2  |
  | `MultiEdit`, no path anywhere               | 0 / 0  | 2 / 2  |
  | no tool name, no path                       | 0 / 0  | 2 / 2  |
  | no tool name, `file_path` a trusted doc     | 2 / 2  | 2 / 2  |
  | `write_file`, `file_path` a trusted doc     | 0 / 0  | 0 / 0  |
  | `Read`, `file_path` `.claude/settings.json` | 0 / 0  | 0 / 0  |

  Claude Code's four write tools carry `file_path` or `notebook_path`, so no Claude Code route to the denied rows is
  known. Another harness that reads `.claude/settings.json` starts the guards with its own payload: one that sends
  the path under another key is now denied every write, where before it was allowed every write without a word.
  Which harnesses do so is not measured here.
- **Since 7.33.0 both guards are wired in exec form, which needs Claude Code 2.1.139 or later.** Each handler is
  `"command": "node"` with the script path in `args`, as the `Stop` guard's has been since 6.12.0. Claude Code
  substitutes the placeholder into that one argument and starts `node` without a shell. A project path containing a
  space, `"`, `` ` `` or `$` therefore reaches the guard intact: the wiring test starts each committed entry in a
  project whose path holds those characters, and the guard denies a trusted-doc write. CI runs on Linux only, so no
  check executes the wiring on Windows. A project path containing `\` is not claimed: the guards' own path folding
  reads a backslash as a separator (below). Claude Code's changelog adds `args` in 2.1.139. What an older client does
  with the field is undocumented and was not measured. If it ignores the field, it starts bare `node`, which reads
  the hook payload on stdin as a script and exits 1 (measured with Node 24.13.1), so the write proceeds.
  `"onFailure": "block"` came later (2.1.295) and cannot block it. An install still wired in the shell form
  (`node "${CLAUDE_PROJECT_DIR}"/…`, 6.1.0 to 7.32.x) keeps that form's bound: the placeholder is substituted into
  a shell command, so a project path containing `"`, `` ` ``, `$` or `\` can make the command mis-expand (the guard
  then does not start) or run text taken from the directory name.
- **Jurisdiction is the git working tree that contains Claude's current directory**, or `CLAUDE_PROJECT_DIR`
  when the walk reaches that first. `enforce-writes-scope.cjs` starts from the tree its own process is in (the
  launch tree) and moves to the tree that contains the payload's `cwd`, except in two cases, where the launch
  tree keeps judging: a `cwd` in no git tree and under no project directory (an added working directory, say),
  and a tree that encloses the launch tree, whose rules would otherwise reach the launch tree's own files.
  `protect-trusted-paths.cjs` adds the tree that contains each of the two directories, its process's and the
  payload's, as a guarded root when it shares the hook's repository; it never removes one. A session cannot
  write another worktree by path: that write is denied, not unguarded. A launch-checkout session writing into a
  nested `.claude/worktrees/<name>/` is judged by its own writes-scope, which could name that worktree's hooks
  if a plan declared them.
- **The payload's `cwd` moves with the session, and jurisdiction moves with it.** The harness sets `cwd`, not a
  tool call, and the guards check only that it is an existing absolute directory. A `Bash` `cd` moves it within
  the session's working directories. After a `cd` into another git tree, `enforce-writes-scope.cjs` judges that
  tree by that tree's own scope record and posture, and denies the launch tree's paths as outside it until the
  session moves back. A move never puts a file of the launch tree's own working tree under another tree's
  rules: a tree nested below the launch root (a worktree, a submodule, a vendored checkout with its own `.git`)
  judges only the paths inside it, an enclosing tree is refused, and every launch-tree path outside the session's
  tree is denied, whether or not the launch directory is a git tree. A `.git` entry is what makes a directory a
  tree, and the write tools cannot create one (next bullet), so turning a directory of the launch tree into a
  tree with its own rules takes a `Bash` write, which reaches those files directly anyway (§6).
- **A `.git` entry is trusted as a boundary.** Tool writes to git metadata — any `.git` path segment under a
  guarded root — are denied, because those entries decide jurisdiction. A `Bash` write still reaches them
  (§6), and re-pointing a worktree's `.git` through `Bash` removes the trusted-file guard from that worktree.
- **A PHARN install at a subpath of a repository, entered through a worktree of that repository**, reads a
  different scope record than its setter wrote, and falls back to the default-safe-set — and, because that
  root carries no `skillsVersion` of its own, it keeps the fail-closed default outside a run as well:
  friction, not a hole.
- **In an installed project, `enforce-writes-scope.cjs` is fail-closed only while PHARN is working
  (6.24.0).** With no scope set and no open `/pharn-ship`, `/pharn-loop` or `/pharn-review` run, it denies
  PHARN's installed surface — `pharn/**` except `pharn/features/**` and `pharn/.run/**`, `.claude/**` and
  `pharn.config.json`, matched case-folded, with the `pharn/features/` and `pharn/.run/` exceptions matched as written, so a case or trailing-dot
  variant of it is denied — plus its own input `pharn/.run/writes-scope.json` and, on a system whose separator
  is `/`, any path containing a backslash: there a backslash is part of a file name, while the guards' path
  folding reads it as a separator. It allows every other path inside the project, including the files
  Claude Code loads at session start (`CLAUDE.md`, `AGENTS.md`, `.mcp.json`), so a write made outside a run
  can shape later runs; since 7.3.0 a plan can no longer SCOPE those files (§6), but a write outside any scope is
  this default's to judge. `protect-trusted-paths.cjs` still denies its own set in every posture.
- **Outside the project, that permissive default allows only this project's auto-memory folder, this
  session's own scratchpad, and ordinary temp paths** — never a path inside another git tree:
  - **This project's auto-memory folder**, `<claude-config-dir>/projects/<key>/memory/**`, where the config
    dir is `$CLAUDE_CONFIG_DIR` when set, else `~/.claude`, for two keys only: the project folder that holds
    this session's transcript, read from the `transcript_path` Claude Code passes every hook, and the key
    Claude Code derives for auto-memory from the repository's main checkout, so a session in a linked
    worktree or in a subdirectory still reaches its project's memory. **That second key mirrors an
    undocumented Claude Code derivation** — a worktree's `.git` file, its `commondir`, and a `gitdir`
    back-pointer that must name this worktree, with the path encoded by turning every character outside
    `[A-Za-z0-9]` into `-` — **and it fails closed if that derivation drifts**: a check that does not hold, or
    a path over 200 characters (Claude Code hashes those, and the hash is not copied), grants nothing.
    Another project's memory folder stays denied: Claude Code loads it into that project's later sessions.
    A project here is a key: two paths that differ only in characters outside `[A-Za-z0-9]` (`…/a-b` and
    `…/a/b`) encode to one key, and Claude Code gives them one memory folder, so the guard allows it to both.
  - **This session's own scratchpad**: the `scratchpad_dir` Claude Code passes, and only in the shape Claude
    Code writes, `<temp root>/claude-<uid>/<key>/<session_id>/scratchpad`, for the payload's own `session_id`.
  - **An ordinary temp path**: under the OS temp directory (`os.tmpdir()`, which honours `$TMPDIR`) or
    `/tmp`, but never with a `claude-<uid>` folder anywhere in its path — Claude Code's per-user state, which
    holds every session's scratchpad and task output — never inside the Claude config directory, whichever of
    it and the temp root contains the other, and never inside the home directory when that lies inside the
    temp root. Claude Code's other temp paths outside a `claude-<uid>` folder (`cc-socks`,
    `claude-mcp-browser-bridge-*`, the desktop app's `ShipIt` update folders) are ordinary temp paths to this rule.
  - Every other out-of-project path stays denied: another project's memory, dotfiles, `~/.ssh`,
    `~/.claude/settings*.json`, `~/.claude.json`, `~/.claude/hooks/`, LaunchAgents.
  - **Fail-closed, and what that costs.** A payload field that is absent or malformed makes the place that
    needs it grant nothing, never a wider one; so does a path field not in normal form (not absolute, or with a
    `.` or `..` segment). So a Claude Code that sends no `scratchpad_dir` gets no
    scratchpad allowance; a PHARN install at a subpath of a repository, whose root holds no `.git`, gets
    nothing from the main-checkout key; and a custom `autoMemoryDirectory`, or a memory directory Claude Code
    keys some other way, is not recognised. The payload fields are set by the harness,
    not the model — a tool call sets only its own input — and the guard checks their shape; it cannot verify
    they are Claude Code's own. The roots are read from the hook's environment, so an environment that points
    `CLAUDE_CONFIG_DIR`, `HOME` or `TMPDIR` at a broad directory widens them.
  - A different spelling of the project's own path is never an out-of-project path: a path that matches the
    project's once letter case, Unicode form and trailing dots/spaces are ignored reaches the project's own
    files on a case-insensitive volume, so it is denied as the project's own (re-review R1) — and so is a
    sibling directory named like the project plus a trailing dot, although on APFS that is another
    directory: an over-block.
- **In a dev checkout or an unsignalled tree, the one out-of-project place the Write tool reaches is this
  session's own scratchpad (6.73.1, audit TST-12)**, recognised by the rule above, under any scope. The memory
  folder and ordinary temp paths stay denied there, as does every path inside another git tree, and a Claude Code
  that sends no usable `scratchpad_dir` and `session_id` gets no allowance.
- **A run is open while `pharn/.run/<pharn-loop|pharn-ship|pharn-review>/<name>/active.json` exists with a
  modification time within 24 h**, or while one of those three state directories is present but is not a
  readable directory — a file planted there holds the tree fail-closed until someone removes it. The
  markers are written and removed through `Bash` (§6). `/pharn-ship`, `/pharn-review` and `/pharn-loop`
  stop when opening their marker fails (the loop also when its pre-run snapshot does), but a run that
  skips the step is unguarded between its stages, a crashed run's marker
  keeps every session in the tree fail-closed until 24 h after the last write the guard judged without a scope
  (each such write refreshes the marker, 6.31.2) unless it is closed, and `touch` extends it.
  The posture needs `skillsVersion` at the root the guard judges. A malformed `pharn/.run/writes-scope.json`
  denies every write in an installed project.
- **Every write is judged at every target it can reach (6.24.0), in every posture.** The guard resolves a
  path both the way `path.resolve()` does and the way the filesystem does — reading each existing
  directory's on-disk spelling, following a dangling symlink to the target it names, and applying `..` to
  a symlink's real parent — and denies the write if either target is denied. In a dev checkout or an
  unsignalled tree that, and a guard error now denying instead of crashing open, are the only verdict
  changes 6.24.0 made, and both move toward deny; the first includes a path spelled with another letter case or
  Unicode form than an existing directory, now also judged at that directory's own spelling. A hard link
  is not resolved,
  so the permissive default judges it by its own name; creating one needs `Bash`.
  `protect-trusted-paths.cjs` now judges that second reading too, after its own: on a system whose separator
  is `/` a backslash is part of a file name, so a symlink named with one — `s\x` pointing at the project
  root, say — no longer carries a write to a trusted doc, or to canon, past it. Its canon exception never
  authorizes a target whose path holds a backslash, and a link inside canon is judged at the canon file it
  reaches. Every verdict this changes moves toward deny, and every write it denied before is denied with the
  same message.
- **Outside a run, an edit the guard allows between a manual `/pharn-build` and `/pharn-verify` is still
  judged by `check-bash-reconcile.mjs` against the build's recorded scope**, and reads as an escape, as an
  editor edit does.
- **The `/pharn-loop` Stop guard acts only when Claude Code starts it, and it fails OPEN.**
  `require-loop-record.cjs` refuses a turn end, at most three times per run by default (`PHARN_STOP_GUARD_MAX`, 1 to 7), while an unattended loop
  run open in this session has no `LOOP.md`. It cannot make a model do work, cannot judge the record,
  and is satisfied by any non-empty file. A hook that cannot start, times out, or crashes lets the turn
  end, which is the safe direction for a guard that ends turns. It looks for the run's marker under the tree that
  holds the payload's `cwd` and under the tree it starts in, so it acts in a worktree session too
  (stop-guard-session-root). A session that opens its run in one tree and `cd`s into a third before ending the turn
  is looked for only under that third tree and the launch tree, so the guard is inert for it. Its wiring is exec
  form, as the guards' is since 7.33.0. Since 7.3.0 its `--open` refuses to overwrite an open marker and
  publishes the marker whole (a tmp file and a rename), and `protect-trusted-paths.cjs` denies the write tools every
  file below `pharn/.run/pharn-loop/`, `pharn/.run/pharn-ship/` and `pharn/.run/pharn-review/` (the runs' markers and
  witnesses, which only PHARN's CLIs write), so neither the marker's own pinned line nor the Write tool can rewrite the
  cap and mode the run opened with, and a crash cannot leave a torn marker. **What still reaches the marker, stated:** a
  `Bash` write, which no hook sees; and `--close`, which is pre-approved too because the Final step needs it, so
  `--close`, then `--open` with a new cap, then `pre-run-snapshot.mjs --capture` re-opens a run in three pre-approved
  lines, and every check that compares the record's cap or mode with the marker's then agrees. That is agreement
  between files the run can write, never provenance.

<!-- §7's out-of-project and every-target bullets were revised in .dev/features/write-guard-narrowing and applied by a human. -->

---

## 8. The declared per-stage model configuration is not the executed one

`pharn.config.json`'s `models.stages` block declares a `model` and an `effort` for each product stage.
Each thing that reads it answers a different question:

- **The agreement check.** `pharn/floor/check-model-config.mjs` holds the block in EQUALITY with the product
  `/pharn-*` commands' static `model:` / `effort:` frontmatter, in both directions (the set is that checker's
  `PRODUCT_STAGES` map — read it there). The frontmatter is what a stage runs under when a person invokes it
  directly. That check is real and it is floor (enum/regex, `ARCHITECTURE.md §2` primitive #3).
- **Stage routing (6.27.0).** `/pharn-ship` and `/pharn-loop` run each stage their routing policy routes as a
  Claude Code subagent, and `pharn/floor/stage-agent.mjs` reads the block at run time, through that checker's
  `resolve`, to choose the model, and since 7.20.0 the effort, that subagent is requested on. The DECISION is
  floor (a closed policy table and the checker's own exit codes, tested); APPLYING it is the platform's, and the
  orchestrating model passes the model and the effort to the Agent call — advisory.

What either certifies is narrower than the config's presence suggests.

- **Struck claim:** "PHARN runs each stage on its configured model" — or any reading of a green
  `check-model-config`, or of an `agent:<alias>` route on a marker, as evidence that `/pharn-plan` ran on
  Opus. The checker's own stdout carries the disclaimer: `NOTE (P0): this is config↔frontmatter EQUALITY —
  never proof a stage RAN under that model.`
- **True statement:** for a routed stage PHARN REQUESTS the configured model, and the configured effort where
  the Agent tool takes one; the stage's marker records the model request, and `cost.json` records the model
  each request was SERVED — evidence from a transcript format the
  platform does not document, not a floor primitive. Model and effort are applied by the Claude Code
  platform, invisible to any hook, hash or enum, so **no floor primitive in PHARN observes what a stage
  actually ran under**. An agreement check is also structurally blind to both copies being wrong together.
- **Effort is requested where the Agent tool takes it, and never observed by the floor.** For a routed stage,
  `pharn/floor/stage-agent.mjs start` prints the effort the block resolves beside the route token, and the
  orchestrating model passes it as the Agent call's `effort` — advisory, like the model. Where the tool lists no
  `effort` parameter, the stage still routes, runs at the effort it inherits, and the run's summary says the
  effort was not applied. What effort a request was sent with appears, at most, in the session's transcript —
  evidence from a format the platform does not document, never proof. A stage that runs inline runs at the
  session's effort; the declared `effort` reaches it only when a person invokes the stage command directly.
- **What is not routed runs on the session's model, and the run records why.** A stage the routing policy
  keeps inline, a stage that falls back (the inline reasons `pharn/floor/stage-agent-core.mjs`'s header
  lists), and the orchestrators themselves all run on the model of the session running the orchestrator, not
  on one chosen for the stage. A stage that could have been routed records its reason on its marker; the
  policy's own inline stages are named as such in the run's summary.
- **How a routed stage agent is launched is the harness's choice; `/pharn-loop` waits either way.** Claude Code
  decides whether an Agent call runs in the foreground or the background, and PHARN does not control it. Measured on
  Claude Code 2.1.310's interactive CLI (PHARN 7.1.1, `.dev/measurements/loop-interactive-cli-2026-10-26.md`): every
  stage agent was launched in the background with no `run_in_background` sent, six Agent calls in two runs, and
  `stage-agent.mjs finish --budget-ms` waited each one out; one `--quick` run completed. The residual
  (`pharn/floor/stage-agent-core.mjs`, `stage-agent-background`) is therefore handled by that wait, not gone, and a
  harness that changes its default again changes nothing in PHARN. Headless `claude -p --permission-mode auto` is
  the other measured path: its stage agents ran in the foreground on 6.73.2, which sent `run_in_background: false`;
  headless under 7.1.1, which sends no such parameter, is not measured. One run is not a bound: a stage longer than
  one 570 s wait, whether `TaskStop` stops an agent left running, other Claude Code versions and a full loop are not
  measured. The wait's cap fired once in a real run (issue #410, PHARN 7.1.4: the session ended while the build
  agent ran); since 7.2.0 it leaves the stage open and `/pharn-loop` stops at S9b instead of closing the stage as a
  refusal.
- **Deleting the block loses routing as well as the check.** Probed, not reasoned about: a config with no
  `models.stages`, and an absent config file, each exit **0 GREEN by design** in the checker — the
  `check-lessons-index` NO_CANON / COLD precedent, the honest normal state of an install that does not use
  the block — and every stage that could have been routed then runs inline, recording `no-stages` or
  `no-config`.
- **Two further bounds are the CHECKER's claims, cited rather than adopted.** They describe Claude Code's
  behaviour and no file in this repository can settle them, so they are not asserted here.
  `pharn/floor/check-model-config.mjs`'s header states, under "TURN SCOPE", that a command's model override
  "applies for the rest of the current turn" — so a stage run inline as a step inside `/pharn-ship` or
  `/pharn-loop` runs inside the orchestrator's turn and does not get its frontmatter model — and, under
  "PLATFORM VETO", that an organization `availableModels` allowlist, or auto mode, can decline a value
  silently. What a declined model does to an Agent call is not documented either. Read them there.

This is a limit, not a gap awaiting a fix. Observing the executed model is platform-level and invisible to
the three floor primitives by the checker's own account; a PHARN-side "fix" would be a fabricated
guarantee, which is the disease P0 exists to prevent. It reopens if the platform ever exposes the executed
model to a hook.

<!-- §8 was drafted in .dev/features/model-routing-limit and applied by a human (SKILLS_VERSION 6.4.1). -->
<!-- §8 was revised in .dev/features/stage-model-routing and applied by a human (SKILLS_VERSION 6.27.0). -->
<!-- §8 gained the launch bullet in .dev/features/loop-background-cli, applied by a human (SKILLS_VERSION 7.1.2). -->

---

## 9. The Acceptance-Criteria evidence is agreement, not provenance

For a templated SPEC the pipeline carries floor evidence about each Acceptance Criterion
(`pharn/pharn-contracts/ac-tests.md`): a red run shows each criterion's test collected and `failed` before
the build; `AC-TESTS.lock.json` pins the tests, the mapping, the spec pin and the test infrastructure
(content-hash); `check-test-stage.mjs` reads that evidence before the build; and `/pharn-verify`'s AC gate
does not PASS unless each criterion's locked, once-red test `passed` on the head run. Each checker's
verdict is floor (enum membership over the per-test record, content-hash); obeying it is command
discipline, as everywhere (§1d). What the verdicts certify is narrower than "the criteria are met".

- **Struck claim:** "a `PASS` from `/pharn-verify` means every Acceptance Criterion is satisfied" — or any
  reading of the AC gate as evidence about the behaviour rather than about a test's recorded status.
- **True statement:** `passed` and `failed` are the project reporter's words, read from a file the
  project's own test run wrote. PHARN does not re-run or re-judge a test, and does not judge whether a
  test captures its criterion's intent. A test that failed before the build on a typo in its own body
  reads the same as one that failed for the missing behaviour.
- **Agreement, never provenance.** The tests, the reporter config, the `package.json` scripts and
  `pharn.config.json` are agent-editable. `results-exit-contradiction`, the lock and the
  test-infrastructure pin NARROW a forged report and never close it: a self-consistent fabricated lock,
  stamp and results set over the live tree passes. Since 6.68.0 the pin covers the command of every
  allowlisted gate the project has (its `package.json` script, `pre`/`post` scripts and the scripts it
  chains to), not only the AC level gates'. It DETECTS a change at `/pharn-verify`; it never prevents one,
  and by then the changed command has already run at the build gate, regress and verify. For a gate no AC
  level maps to (`lint`, `typecheck`, `build`, …) it pins the command only, never what the command reads:
  the files it names and its own configuration (`eslint.config.*`, `tsconfig.json`, a Prettier config)
  stay agent-editable. The pin also does not see, among others, a setup file a config imports,
  configuration read from the environment, a chain through another runner (`npm-run-all`, `turbo`), npm
  configuration outside the project root or the runner's version (`pharn/floor/ac-test-infra-core.mjs` states
  the full list).
- **One run of `test` can serve both stages (7.18.0).** When `pharn.config.json` declares `testResults.test`,
  `/pharn-regress` runs the whole `test` suite once at HEAD, and inside one `/pharn-loop` or `/pharn-ship` run
  `/pharn-verify` can record that run as reused instead of running `test` again. The AC gate then reads the per-test
  results file copied from the regress run and bound to its `results_sha256`. Verify has no independent second sample
  of `test` in that case: a flaky test that passed once reads as passed. `VERIFY.md` says when it happened.
- **"Failed for the reported reason" is a text match (7.29.0, a SPEC carrying `incident:` only).** For such a
  SPEC's AC-1, the red run also requires that one of that test's own failure messages name the fix task's error class
  and a stack frame in its frame-1 file, and the lock records the sha256 of that message (`ac-tests-lock/7`,
  `pharn/pharn-contracts/fix-task.md`). The match is literal, over the messages the project's reporter wrote, so it
  inherits this section's bound: the test's code can print the class and a frame itself, and then the match passes.
  It catches a test that fails by accident, never one written to pass the check. A results format with no per-test
  messages (`pharn-json`) cannot answer, and the red run is RED (`fix-messages-unavailable`) rather than passing.
- **Those commands run with your environment.** The project's gate scripts and `/pharn-regress`'s base install
  (`npm ci` or the lockfile's equivalent, unless `--no-install`) run with your full process environment
  (`pharn/floor/run-gates.mjs` passes `process.env` through), so any secret in it reaches the project's scripts.
  The base install runs the install lifecycle scripts (`preinstall`, `postinstall`, `prepare` and the like) that
  the BASE commit's manifest and lockfile name — the project's own, and its dependencies' as far as the package
  manager runs them — with no `--ignore-scripts`, in that same environment.
- **Weaker and absent evidence are reported, never hidden.** A `spec_kind: test-infra` SPEC gets
  BOOTSTRAP evidence: no test was locked or shown red, and `spec_kind` sits inside the approval pin §1d
  already calls forgeable. A legacy SPEC gets no AC evidence, and verify reports it `not-applicable`.
  What makes a SPEC legacy is the absence of `spec_template`, which the approval pin does not cover, so a
  templated SPEC whose key is removed, with its `AC-TESTS.md` and lock deleted, reads legacy without
  drift. `/pharn-loop` refuses that (`--require-test-first`); under `/pharn-ship` it reaches the human at
  GATE 2 as `ac-tests: not-applicable (legacy spec)`.
- **The test stage runs before the reconcile window.** `/pharn-test` runs before `/pharn-build`'s anchor,
  so its own `Bash` writes are not reconciled (§6); from the anchor on, the lock and the AC tests are
  visible to reconcile.

Closing the provenance gap needs the tests run, and their results captured, where the build cannot
write — harness-layer, the same category as §6's sandbox and §1d's out-of-band approval signal. Like
§6 and §8, this is a limit, not one of §1's four.

<!-- §9 was drafted from .dev/features/verify-ac-gate/PROTECTED-FOLLOWUPS.md (queue item 07) and applied by a human (SKILLS_VERSION 6.20.2). -->

---

## 10. The floor refuses an old Node; it cannot vouch for the runtime it runs on

Since 6.50.0 every floor CLI that gates its entry point on `import.meta.main` refuses a Node below 24.2.0: it prints
one line and exits 2 instead of exiting 0 having checked nothing (CHANGELOG [6.50.0]). All but three import
`pharn/floor/runtime-floor.mjs` first (measured at 7.3.0: 62 of the 65 under `pharn/floor/`, and all 13 under
`.dev/floor/`). The three — `check-instruction-files.mjs`, `check-loop-fresh.mjs` and `check-quick-scope.mjs` — take
no static import by design: each refuses a missing `import.meta.main` inline and imports `runtime-floor.mjs` inside its
`run()`, which exits 2 the same way. The refusal is floor for those CLIs only. A script with no entry gate runs on any Node, an API an older
Node lacks fails loudly rather than silently, and a caller that ignores exit codes is outside it. The installer's own
`engines` field lives in a separate repository and is not governed by this tree.

---

## 11. A merge to `main` is not a release; only the release channel waits for CI

pharn-cli installs one of two channels. The default since pharn-cli 0.15.0, `--ref latest`, takes the newest GitHub
release and records `"ref": "latest"`. When no release can be resolved (none published, `api.github.com`
unreachable, or its unauthenticated limit of 60 requests an hour used up, which `pharn status --strict` on a shared
CI address can hit), pharn-cli exits 1 and names `--ref main`; it never falls back to `main` on its own.
`main` takes the tip of `main`: whatever merged last, before its checks on
`main` have finished. It is what an install receives when its `pharn.config.json` records no `ref`: one made with
`--ref main`, or by a pharn-cli older than 0.15.0 without `--ref latest`. `pharn update` keeps such an install on
`main` until `pharn update --ref latest` switches it. Since `.github/workflows/release.yml`,
a release exists only for a commit on which `floor`, `check`, `Analyze (javascript-typescript)`,
`Socket Security: Project Report` and, since 7.3.0, `gitleaks` concluded `success`. The workflow tags it
`v<SKILLS_VERSION>` and never moves a tag
that points elsewhere.

- **Struck claim:** "every merge to `main` is a release."
- **True statement:** every merge reaches the `main` channel; a merge that bumps `SKILLS_VERSION` also becomes a
  release once its required checks are green on `main`; an `[Unreleased]` merge releases nothing new.
- **Bounds.** The gate is a property of a GitHub Actions workflow, not a PHARN floor primitive.
  - The ruleset that holds the required checks (25907495) had no bypass actor from 2026-10-26; since 2026-11-04 the
    owner's account is its bypass actor (`always`), as it is of the other `main` ruleset (18045407) and of classic
    branch protection (`enforce_admins` off). So a merge made with the owner's credentials can skip the review, the
    required checks and classic protection's own required `gitleaks` check, and the `main` channel installs what
    lands. The release job waits for every check it lists, `gitleaks` included since 7.3.0, so such a commit is not
    tagged.
  - Tag ruleset 25907484 refuses deleting or moving a `v*` tag for every account. Creating a new `v*` tag by hand is
    not refused.
  - The workflow's check list is a copy of ruleset 25907495's plus classic protection's `gitleaks`. A check added to
    either and not to the workflow is not waited for. `Socket Security: Pull Request Alerts` is left out on purpose: it runs on pull requests only.
  - A newer push cancels an older _pending_ release run, so a version bumped twice before the first run starts gets
    no tag of its own.
- **Backstop:** pharn-cli refuses a draft or prerelease, a tag that does not match `v<X.Y.Z>`, and a tagged tree
  whose root `SKILLS_VERSION` differs from the tag (pharn-cli `src/lib/release.ts`, `src/lib/repo.ts`).

---

## 12. An unattended fix run proves a red reproduction, not a fix

`/pharn-loop --fix <task-file>` (7.34.0) commits a green quick run whose last commit paragraph is
`Pharn-Incident: <id>` and the agent trailer. What a green fix run checked: the task passed the closed schema at
`pharn/floor/fix-task.mjs --intake` before any model step; the approved SPEC holds the witnessed incident, the
floor-rendered fragments and AC-1's fixed line; AC-1's test failed before the build with a message naming the
task's error class and a frame in its frame-1 file (`check-red-run.mjs --verdict`; otherwise the run stops
`blocked: no-red-reproduction`); every criterion passed after it; and at the closeout the task copy, its witness
and the SPEC's `incident:` line still agree.

- **Struck claim:** "a commit with `Pharn-Incident: <id>` fixes that production incident."
- **True statement:** the trailer says which incident the run was for, and that its regression test failed for
  the reported reason before the build and passed after. It does not say the change fixes the production error.
- **Bounds.**
  - The task's facts are not checked as true. They are the hosted service's match, read as data, and nothing
    proves the task came from that service.
  - The reason check matches the class and the file, not the line: a run builds on its checkout, not on the
    production commit. It catches accidents, not an adversary: the test's own code can print the class and a
    frame in the file.
  - The witness, the copy and the SPEC are run-writable state under `pharn/.run/` and `pharn/features/`. Their
    agreement is string equality, never provenance, and a `Bash` write reaches all of them (§6).
  - That the model never reads the task file is the fix part's instruction (advisory); the Read tool reaches it.
  - No live, model-driven fix run had happened when this shipped. How often a model finds an input that reaches
    the reported frame is measured by CORE-536 (headless-fix-e2e).
- **Backstop:** the run commits only to a local `pharn-loop/` branch and merges nothing; `loop-publish.mjs` opens
  a pull request only as a draft. A person decides at merge.
