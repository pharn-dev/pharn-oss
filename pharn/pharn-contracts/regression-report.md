---
name: regression-report
trust: trusted
layer: pharn-contracts
purpose: "Single source of truth for the machine regression-report — the pharn/features/<name>/regression-report.json /pharn-regress and /pharn-dev-regress emit at the regress stage. Schema only, zero behavior. Defines the ONE floor-relevant field (`verdict`, enum-gated at four live consumer sites) versus the rest of the object, which is ADVISORY shape documentation no floor op reads (pharn/ARCHITECTURE.md §6; P0, P2)."
---

# Contract — regression-report

> A `pharn-contracts` schema (zero behavior, no `role:` — it is not a Capability). It is the SoT for the
> machine report the regress stage emits. Enforcers **cite** it and **conform** to it; they do not restate
> their own rules through it (P4). It elaborates `pharn/ARCHITECTURE.md §6` (the `regress` stage); the
> principles (P0, P2, P5) live in `pharn/CONSTITUTION.md`, and the enum-gated vs tainted-free-text split
> it inherits is defined once in `pharn/pharn-contracts/finding-shape.md` — cited here, never re-defined.
>
> **Read this before quoting anything below (P0).** Exactly **one** field in this artifact is
> floor-relevant: `verdict`, and only because four live checkers test it for **enum membership**. Every
> other field in this document is **ADVISORY shape documentation** — a description of what the emitter
> writes, **not** a constraint anything enforces. **Writing this contract did not make any report conform
> to it**, and no checker validates a report against this file. "There is a contract for the
> regression-report" therefore does **not** mean "the regression-report's shape is guaranteed" — that
> inference is the exact disease this repo exists to prevent.

The regression-report is `pharn/features/<name>/regression-report.json` (product) /
`.dev/features/<name>/regression-report.json` (dev) — the machine half of the regress stage, written
beside the human-facing `REGRESSION.md`. It is `pharn/floor/check-regress.mjs`'s **`verdict` subcommand**
stdout, plus — in the product report — three additive advisory blocks, `base_evidence` (6.33.0; its `source` and
`entry` keys 6.49.0),
`pre_run_snapshot` (6.37.0) and `head_install` (6.40.0), the key `base_source` (regress-base-integrity), only when the
project's declaration decided this invocation's fresh base install, `base_install` (6.66.0), only when `git worktree add`
failed and the base checkout was cloned instead, `base_checkout` (7.32.0), and, only when the run's entry gates recorded
changes, `entry_gate_changes` (6.42.0), all below.

**Since `stage-regress-script` (6.23.0), the WRITER is `pharn/floor/stage-regress.mjs`, not the model.** The
product stage script shells `check-regress.mjs verdict` and writes its output atomically (a tmp file under
`pharn/.run/pharn-regress/`, then `rename`), so no stray tmp file lands in the feature directory. Since 6.33.0 it
appends `base_evidence`, since 6.37.0 `pre_run_snapshot` after it, since 6.40.0 `head_install`, then `base_source`
(regress-base-integrity), since 6.66.0, when present, `base_install`, since 7.32.0, when present, `base_checkout`, and since 6.42.0, when present, `entry_gate_changes` last, as the object's last keys and re-serializes with the same `JSON.stringify(…, null, 2)`
the checker prints with, so every key the checker printed keeps its bytes: the report minus those blocks is the
checker's stdout, byte for byte (`stage-regress.test.mjs` pins it). The dev
twin (`/pharn-dev-regress`) is unchanged: the model writes the checker's bytes by hand and adds no block.

## What this artifact IS and IS NOT (P0 — the honesty bar)

- **IS:** a machine-readable record of a **base→head exit-code comparison** over the gates that ran
  **outside** the feature's declared scope, plus the deterministic verdict computed from that comparison.
- **IS NOT** a claim that **nothing broke**. The regress stage catches exactly what the project's own
  deterministic suite catches — a regression with no covering test, rule or eval is **invisible** here.
  `verdict: "no-regressions"` means _"no gate that was green at base is red at head"_, nothing wider.
- **IS NOT** a report on the feature itself. Gates already red **at base** are classified `pre_existing`
  and deliberately **excluded** from the verdict (since 6.72.0, a dev report computed `--per-test` excepts a
  gate red on both sides when a test failed at head that did not fail at base — `per_test`, below; since 7.17.0 a
  product report does the same for `test` when the project declares `testResults.test`) — they are not the increment's fault, and blaming them
  on it would train an operator to wave through the one signal that must never be waved through.

## The object

```json
{
  "base": "HEAD",
  "inside": [".claude/commands/pharn-dev-ship.md", "CHANGELOG.md"],
  "outside_gates": { "tests": { "base": 0, "head": 0 }, "validate": { "base": 0, "head": 0 } },
  "regressions": [],
  "pre_existing": [],
  "verdict": "no-regressions"
}
```

## Field shape + trust classes

| field            | shape                                                                                                                                        | class                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `base`           | the git ref the baseline was captured at, or `null`                                                                                          | ADVISORY — no floor op reads it                                                       |
| `inside`         | array of repo-relative paths counted as inside the feature                                                                                   | ADVISORY — no floor op reads it                                                       |
| `outside_gates`  | `{ "<gate-id>": { "base": <int>, "head": <int> } }`                                                                                          | ADVISORY — no floor op reads it                                                       |
| `regressions`    | array of gate-ids that were `0` at base and non-zero at head — and, with `per_test`, its gate when red on both sides with a new head failure | `check-loop.mjs` compares it with the previous iteration's copy (no-progress, 7.23.0) |
| `pre_existing`   | array of gate-ids already non-zero at base, except a `per_test` gate with a new head failure                                                 | ADVISORY — no floor op reads it                                                       |
| `verdict`        | **enum** — `no-regressions` · `regressions` · `inconclusive`                                                                                 | **FLOOR-RELEVANT** — enum-gated by 4 sites                                            |
| `reason`         | a diagnostic sentence, present only on `inconclusive`                                                                                        | ADVISORY — no floor op reads it                                                       |
| `base_timed_out` | gate-ids whose BASE run timed out — stamp path, present only when non-empty                                                                  | ADVISORY — the verdict already reflects it                                            |
| `head_timed_out` | gate-ids whose HEAD run timed out (6.59.0) — stamp path, present only when non-empty                                                         | ADVISORY — the verdict already reflects it                                            |
| `per_test`       | the opt-in per-test comparison of one gate (6.72.0 dev path; 7.17.0 product path, `test`) — below                                            | ADVISORY — no floor op reads it; its ids are untrusted DATA                           |
| `base_source`    | **enum** — `explicit` · `dirty-head` · `merge-base` (product report only)                                                                    | ADVISORY — no floor op reads it                                                       |
| `base_checkout`  | **enum** — `clone`, present only when `git worktree add` failed and the BASE checkout was cloned (7.32.0, product report only) — below       | ADVISORY — no floor op reads it                                                       |

**`regressions` being empty is not the guarantee — `verdict` is.** The two always agree in emitter
output, but only one of them is read, so a hand-edited report with `regressions: []` beside
`verdict: "regressions"` would stop the pipeline, and one with a populated `regressions[]` beside
`verdict: "no-regressions"` would not. Stated because the array is the field a human's eye goes to.

**Trust (P2).** Every field carries deterministic-tool output — gate-id strings, integer exit codes, and
file paths from `git diff` and path-set membership: the enum-gated / floor-verifiable class. **This
artifact contains no untrusted free text — with one exception since 6.72.0:** a report with a `per_test` block (a
dev report computed with `--per-test`, or since 7.17.0 a product report under the `testResults.test` opt-in) carries test ids (test titles from the repository) in `per_test.new_failures`, below. They are
untrusted DATA, rendered fenced, read by no floor op. Otherwise this is a genuine difference from the verify-report and is
why its residual section is narrower. The `scope` subcommand (below) _does_ emit `finding-shape` objects
with free-text `problem` fields, but those go to the command's own output and `REGRESSION.md` — **not**
into this file.

## What is NOT in this artifact: the `scope` subcommand's output

`pharn/floor/check-regress.mjs` has **two** subcommands, and only one produces this artifact:

- **`verdict`** — the base→head comparison. Its stdout **is** `regression-report.json`.
- **`scope`** — the pre-suite path-set partition (`inside` ⊆ declared `writes:`; the fix #7 escape check).
  Its output object is a **different shape** (`inside`, `declared`, `escaped`, `escape_exempt`,
  `findings`, `outside_tests`, `outside_eval_pairs`) and is **not** this contract's subject. A reader
  finding an `escaped` or `findings` key in a committed regression-report is looking at a hand-assembled
  file, not emitter output — see the drift classification below.

## The `verdict` field — the one floor-relevant part

`verdict` is the only field any floor checker reads from a committed report to decide alone — with one exception since
7.23.0: `check-loop.mjs`'s no-progress stop also compares `regressions` (as a set of gate ids) with the previous
iteration's copy, and only where its table would otherwise continue (its header, "THE NO-PROGRESS STOP"); an
unreadable `regressions` there means "no comparison", never a stop. Four checkers read `verdict`, and
here — unlike `pharn/pharn-contracts/verify-report.md`, where the sets diverge — **all four accept the
same set**, `{no-regressions, regressions, inconclusive}`:

| consumer                               | on a value outside the set             |
| -------------------------------------- | -------------------------------------- |
| `.dev/floor/check-ship.mjs`            | `INCONCLUSIVE`, exit 2 — fail-closed   |
| `pharn/floor/check-loop.mjs`           | `INCONCLUSIVE`, exit 2 — fail-closed   |
| `pharn/floor/render-ship-briefing.mjs` | the honest literal `n/a` in the render |
| `pharn/floor/check-ship-briefing.mjs`  | RED (shape)                            |

The agreement is worth stating rather than assuming: the verify-report's four sets are **not** identical,
so "the two spine reports behave the same way here" is a fact about this artifact, not a symmetry a
reader may take for granted.

**A repeated top-level key (7.3.0).** `check-loop.mjs` refuses — `INCONCLUSIVE`, exit 2 — a regression report whose
top-level object carries any key twice, exactly as it does a verify report (`pharn/pharn-contracts/verify-report.md`).
A key repeated inside a nested object is not refused, and the other three consumers still read `JSON.parse`'s last
copy.

**A value outside the set is REFUSED, never defaulted.** One committed report exercises this live —
`.dev/features/dev-product-boundary/regression-report.json` carries `verdict: "not-applicable"`, and both
stop cores return `INCONCLUSIVE` exit 2 naming the value and the allowed set. A missing or unparseable
report reaches the same fail-closed state. Nothing anywhere reads an absent verdict as "fine".

## Who reads this artifact — and the distinction that matters

- **FLOOR consumers — exactly the four above, and each reads `verdict` and nothing else.** This is a
  measurement, not a reading of their source: see the probe record in
  `pharn/pharn-contracts/verify-report.md` § "How the \"only `verdict`\" claim was verified", which was
  executed over **both** reports in one pass.
- **The EMITTER is not a consumer.** `pharn/floor/check-regress.mjs` **produces** this object; it never
  reads a committed report. Feeding one back to its `verdict` subcommand yields `inconclusive` exit 2
  (`gate "base" is not an integer exit code`), because its inputs are two `{ "<gate-id>": <int> }` maps,
  not reports.
- **ORCHESTRATOR reads are a different class, and are ADVISORY.** `/pharn-ship` and `/pharn-dev-ship`
  present `regressions[]` to a human at their gates, and `REGRESSION.md` renders `outside_gates`. These
  are **LLM-performed presentation reads**, not floor reads: they steer what a human is shown, never a
  deterministic branch. So "only `verdict` is read" is true **of the floor** and false as an unqualified
  sentence. **Since 6.23.0, the product `REGRESSION.md` itself is no longer model-written prose** — it is
  rendered by `pharn/floor/render-regression.mjs`, deterministic code the stage script calls before
  writing it (`pharn/pharn-contracts/stage-exit.md`). The dev twin's `REGRESSION.md` remains hand-written.

## The opt-in `per_test` block (6.72.0, advisory shape — dev path)

`check-regress.mjs verdict` adds it only when called with `--per-test <gate> --base-tests <b> --head-tests <h>`, on
the positional path (`/pharn-dev-regress` passes it for its outside `tests` gate; the stamp path refuses the flags and
reads its stamps' own records instead — the product path, below). The two files are `pharn-test-results/1`
documents (`test-results-record.md`, the `pharn-json` format), read by the record builder that contract names.

```json
{
  "gate": "tests",
  "base": { "passed": 5620, "failed": 2, "skipped": 4, "suite_errors": 0 },
  "head": { "passed": 5619, "failed": 3, "skipped": 4, "suite_errors": 0 },
  "new_failures": [{ "id": "t/b.test.mjs::b1", "base": "passed" }],
  "still_failing": 2
}
```

- **What it changes in the table:** for that one gate, base ≠ 0 and head ≠ 0 is a **regression** (the gate id goes
  in `regressions`, not `pre_existing`) when `new_failures` is non-empty — a test failed at head whose base status is
  `passed`, `skipped` or `absent` — or head reports more suite errors than base. Otherwise the row is `pre_existing`,
  as before, and every other row is unchanged. So with the block, `regressions` is no longer only "0 at base".
- **The direction is deliberate.** Under machine load a test red at head only reads as a regression where the single
  exit code read `pre_existing`: a false RED in place of a false GREEN. A run once hid 11 real head failures behind a
  load-red base (`.dev/features/frontmatter-parser-parity/REGRESSION.md`).
- **Fail-closed** (`inconclusive`, exit 2): `usage-error` (the flags incomplete, on the stamp path, or naming a gate
  absent from the maps), `per-test-record-refused` (a record unreadable, malformed, over a cap, contradicting its exit,
  or holding an anomaly), `per-test-unaccounted-red` (a red gate whose record shows no failed test and no suite error).
- **Trust:** `new_failures[].id` is repository test-title text — untrusted DATA, never read by a floor op. The
  records themselves are unauthenticated files the caller names; the comparison is floor over what they say, never
  proof of what ran.

## The `per_test` block on the product path (7.17.0, regress-per-test-product)

`/pharn-regress`'s verdict (`check-regress.mjs verdict --base-stamp … --head-stamp …`) adds the block when **all** of
these hold: the project's `pharn.config.json` declares `testResults.test` (`test-results-record.md`, "Opting in"), and
`test` is non-zero at **both** sides. That row is the only one a per-test view can change — base `0` / head non-zero is a
regression already, base non-zero / head `0` is not — so no record is read anywhere else, and a project without the
opt-in gets exactly the report it got before (no read, no key, the same bytes).

- **The records.** Each side's results file is the one the runner wrote beside that side's stamp and bound to it by
  `results_sha256` (`gate-run-record.md`, "Per-test results"); `per-test-results-core.mjs` `gateResults` re-hashes it.
  An entry-derived BASE stamp carries the entry `base:test` run's file (`gate-run-record.md`, the reuse matrix). A BASE
  checkout's absolute report paths are mapped back to repo-relative ones by `base-worktree.mjs` `baseCheckoutRelative`.
- **File membership.** Only tests whose file is one of the files the HEAD stamp's `test` run was given (the outside
  tests) are compared and counted; a test in a file inside the feature is ignored by membership, never matched by name.
  The block adds `ignored: {base, head}`, the tests each side left out.
- **The rule** is the positional one above: `test` is a regression when a compared test failed at head whose base status
  is `passed`, `skipped` or `absent`, or head reports more suite errors than base (suite errors carry no file, so they
  stay whole-record); otherwise `pre_existing`.
- **Fail-closed** (`inconclusive`, exit 2, the table still reported): `per-test-record-refused` — a `pharn.config.json`
  that exists but cannot be read, a side's record absent, unbound (`null` digest), changed after the runner hashed it,
  from a timed-out run, malformed, over a cap, or holding an anomaly in a compared file — and `per-test-unaccounted-red`
  — a red side whose record holds no failed test in a compared file and no suite error (so a comparison over zero failed
  tests, such as reporter paths that never match the gate's files, is refused, never read as `pre_existing`). Both are `gate-run-core.mjs`
  `UNMEASURED_CODES`: verdicts over accepted stamps, so `check-loop-fresh.mjs` check B passes them and `check-loop.mjs`
  stops `STOP_TERMINAL` / `unmeasured`. The step runs after the two timed-out rules, so their reports keep their bytes.
- **Re-derivable.** The checker reads nothing the stamps do not bind except the config and, to map BASE paths, the
  process's temp root (`TMPDIR`), so `check-loop-fresh.mjs` check E's re-run under the same environment reproduces the
  verdict, and its check J binds each results file. Under a different `TMPDIR` BASE paths stay absolute and E stops
  `report-verdict-mismatch` over an honest report — a fail-closed stop, never a pass.
- **The trade, stated (PR #381's).** Under machine load a test red at head only reads as a regression where the gate
  exit read `pre_existing`: a false RED in place of a false GREEN. Two rows move the same way when the opt-in is
  declared: a head that timed out over a measured-red base, `pre_existing` before, is now `per-test-record-refused` (a
  killed run has no record); and a base commit whose reporter setup predates the opt-in writes no base record, so a
  both-red `test` is `inconclusive` until the base carries the reporter.
- **Bounds (P0).** The records are the reporter's word — project code, as is `pharn.config.json`, which no hook guards;
  the check certifies agreement between record and stamp (L43), never what ran. The verdict depends on that config staying
  unchanged until check E re-reads it, as the AC gate's does. A `TMPDIR` changed between a fresh BASE run and the
  verdict leaves BASE paths absolute, so no base failure sits in a compared file and the base side is refused
  `per-test-unaccounted-red` (fail-closed). An entry-derived BASE names project-relative paths, so `TMPDIR` does not
  touch it.

### The whole-suite HEAD run (7.18.0, head-test-single-run)

When `testResults.test` is declared, `/pharn-regress` runs `test` at HEAD as the **whole suite**, so that
`/pharn-verify` can reuse that one execution (`gate-run-record.md`, "One execution of `test` for regress and verify").
The HEAD run's `compare_files` (the outside tests) is the domain, and the BASE side still runs exactly those files. The
HEAD exit then counts inside tests too, so `check-regress.mjs` reads the HEAD stamp and switches to a whole-suite mode.
The stamp alone decides the mode, so check E re-derives it.

- **When:** whenever HEAD `test` is red, whatever the base exit. A green HEAD reads no record and adds no block.
- **A HEAD red caused only by tests inside the feature is NOT a regression.** The HEAD record's L34 refusal is judged
  over the WHOLE record, because this run was given every file: a failed test in any file accounts for the red. When no
  compared test failed at head and head reported no suite error, nothing at head can be new. The BASE record is then not
  read (`base: null`), `test` is in neither `regressions` nor `pre_existing` (a red base keeps it `pre_existing`), and
  `ignored.head` counts the inside tests left out. `/pharn-verify`, which reuses that run, judges the inside failures.
  A red whose record holds no failed test in any file and no suite error is still `per-test-unaccounted-red`.
- **Otherwise** the BASE record is read and the rule above decides. A BASE `test` run recorded `no-files` (an empty
  comparison set) reads as an empty record, never as a missing one. A BASE record that should exist and does not is
  `per-test-record-refused`, in the base-green row too.
- **The declaration must still hold at verdict time.** A whole-suite HEAD red whose project no longer declares
  `testResults.test`, or whose declaration cannot be read, is `per-test-record-refused`. It is never read through the raw
  exit table.
- The block gains `head_run: "whole-suite"`. Without it the block is the 7.17.0 one, byte-identical.
- **Trades (P0).**
  - Suite errors carry no file in any supported format. HEAD counts them over every file, while BASE ran only the
    compared ones, so a suite error in a file inside the feature (an AC test file that fails to import) reads as a
    regression. That is a false RED, and the common case when it happens.
  - A test in a file outside the test universe is ignored, as the subset run never executed it either.
  - A regress `test` red caused only by inside tests no longer shows as a regression: verify judges it.

## Extra keys are IGNORED (deliberately not a closed-key object)

Additional keys are **ignored, not RED** — the `pharn/pharn-contracts/loop-record.md` posture, for the
same structural reason: **nothing downstream reads them**, so there is no privileged decision for a
smuggled field to reach. Real runs have annotated their reports with `feature`, `style_gates`,
`base_rationale`, `escape_exempt` and similar; a closed-key object would retroactively invalidate those
honest artifacts to buy a guarantee no consumer needs.

## Measured conformance — a dated measurement, NOT an invariant

Measured **2026-09-09 at commit `8bc6c0a`** over **121** committed `regression-report.json` files, by
parsing every one (never by grepping prose):

- **121/121 (100%)** carry `{regressions, verdict}`.
- **118/121 (97.5%)** carry the full core `{base, inside, outside_gates, pre_existing, regressions,
verdict}`; **113** carry **exactly** that core, which is the emitter's output unmodified.
- **120/121** carry a `verdict` inside the enum (`no-regressions` ×120). The `regressions` and
  `inconclusive` members are reachable per the emitter but appear in **no** committed report.

**The three non-conforming reports are hand-assembled, not emitter output**, and each is classified here
rather than averaged away:

| file                                                                | classification                                                                                                                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.dev/features/dev-product-boundary/regression-report.json`         | **Excluded as a documented non-instance**, not drift. Its own `note` field states it "is NOT a check-regress.mjs base<->head verdict object". Its out-of-enum `verdict` is refused fail-closed (above). |
| `.dev/features/forward-looking-claims-sweep/regression-report.json` | **Legacy drift.** Hand-assembled with `baseline_commit` / `baseline_method` in place of `base` / `inside` / `outside_gates` / `pre_existing`. Its `verdict` is in-enum, so a consumer accepts it.       |
| `.dev/features/plan-cue-continuation/regression-report.json`        | **Legacy drift**, missing only `inside`.                                                                                                                                                                |

Legacy drift is recorded, **not** retro-fixed: rewriting a committed audit artifact to match a contract
written afterwards would falsify the record these files exist to preserve.

**This is a count over a growing corpus and it expires as runs accumulate** — the next pipeline run
commits a 122nd report this paragraph does not describe. It is recorded with its date and commit so a
reader can re-derive it, and it must **never** be read as an invariant the repo maintains.

## The rule of the contract (P0)

- **FLOOR (enum-regex, `pharn/ARCHITECTURE.md §2` primitive #3):** `verdict` is tested for membership at
  the four sites above, and a value outside the set is **refused fail-closed**, never guessed at. That
  guarantee belongs to **those checkers**, and it exists whether or not this document does.
- **ADVISORY (everything else, and it is most of the document):** that a report matches the object above,
  that `outside_gates` is complete, that `regressions[]` agrees with `verdict`, that `base` names the real
  baseline, that `inside` is the true partition. **No checker validates a report against this contract.**
  Three committed reports already diverge from it and every gate in this repo is green over them.
- **Consequently: this contract DOCUMENTS a shape; it does not ENFORCE one.** A shape-validating checker
  is deliberately not built (P7) — the review that prompted this document classed the drift as
  **structural, not an active defect**, and no dogfood run, eval, or user report has failed on report
  shape. Should a real failure surface, that is the trigger to give it a floor check, and this section is
  where the change would be recorded.

## Residual (named, not hidden — `pharn/LIMITS.md §2`)

Narrower than the verify-report's, and narrower for a structural reason rather than by luck: this
artifact carries **no untrusted free text** (outside a report's `per_test.new_failures` ids, which no floor op
reads), so there is no injected-quote channel through it. The
residual that remains is the honest one about the verdict itself — a `no-regressions` verdict is only as
wide as the suite that produced it, and a reader who takes it as "the change is safe" has substituted a
guarantee about **gates** for a guarantee about **behavior**. The document says exactly what the gates
say; it cannot say more.

## The additive `gate_run` block (advisory shape)

Since the gate-run-stamp increment, `/pharn-regress` runs both sides' gates through
`pharn/floor/run-gates.mjs` and passes the two stamps to `check-regress.mjs verdict --base-stamp/--head-stamp`.
The verdict fields are **unchanged**; the report additionally carries a **per-side** block:

```json
{
  "gate_run": {
    "base": { "stamp_sha256": "<sha256>", "source": "explicit | discover", "fingerprint": { "algo": "<token>", "final": "<sha256>" } },
    "head": { "stamp_sha256": "<sha256>", "source": "explicit | discover", "fingerprint": { "algo": "<token>", "final": "<sha256>" } }
  },
  "reason_code": "<a closed reason_code, on a fail-closed exit only>"
}
```

- **ADDITIVE and ADVISORY**, on the same evidence as the verify report's: every live consumer reads named
  fields only, verified by reading each.
- Two refusals exist only on the stamp path, each with its own `reason_code`: the base stamp's recorded
  `head` must equal the `--base` SHA (`base-head-mismatch`), and the two sides' specs must agree
  (`spec-mismatch`) — which is what makes "the set is decided once and applied to both" checkable rather
  than merely intended.
- **`gate_run.head.excluded` (6.36.0, optional).** It is copied from the HEAD stamp when the project's `gates.exclude`
  removed a discovered gate (`gate-run-record.md`, "Excluding a discovered gate"), and is absent otherwise. The base
  side runs the head's set through `base-init`'s spec copy and names nothing itself. An excluded gate runs on neither
  side, so a regression in it cannot be seen. `REGRESSION.md` renders one line directly under the verdict line
  saying so. ADVISORY: no verdict and no `check-loop-fresh.mjs` comparison reads it.
- **The bound (L43):** internal consistency, never provenance — a self-consistent fabricated pair passes.
- **One machine consumer:** `check-loop-fresh.mjs` requires each side's `gate_run.<side>.stamp_sha256` to
  equal the sha256 of that side's stamp on disk, re-derives `verdict` / `regressions` / `pre_existing` /
  `outside_gates` from the two stamps, and requires the head stamp to have ended on the tree
  `/pharn-verify` started from. A `reason_code` in its `LAPSE_CODES` subset re-runs `/pharn-regress`.
  **Since 6.23.0, `stage-regress.mjs` removes THIS feature's earlier report in its very first phase
  ("fresh"), before any step that can fail** — so a run that starts and then refuses (a RED spec→plan
  chain, a scope escape, a missing artifact) leaves no earlier report on disk for a consumer to
  misread as current (`pharn/pharn-contracts/stage-exit.md`'s `refused` row: "no machine report"). The
  residual survives only for a malformed invocation refused before that removal step (`unusable`, whose
  own row states "an argv refusal removes nothing") and, unchanged, for `/pharn-dev-regress`'s prose flow,
  which is out of this increment's scope. The head-final-equals-verify-init check remains the backstop
  whenever the build moved the tree regardless.

Full shape: `pharn/pharn-contracts/gate-run-record.md` (cited, not restated — P4).

## The additive `base_evidence` block (6.33.0, advisory shape)

A later `/pharn-regress` of the same `/pharn-loop` or `/pharn-ship` run may REUSE the BASE-side evidence an earlier
one produced, instead of re-creating the base worktree, re-installing and re-running every base gate. The product
report says what happened, as its last key:

```json
{
  "base_evidence": {
    "reused": false,
    "miss": "no-record",
    "requirement_sha256": "<sha256>",
    "recorded": true
  }
}
```

- **`reused`** — `true`: this invocation created no base worktree, ran no install and ran no base gate; the base stamp
  it compared is the one `gate_run.base.stamp_sha256` names, and the run marker, reuse record, stamp and logs agree
  with this invocation's requirement (floor). That an earlier invocation of the same delivery run produced it is
  advisory: agreement, never provenance (L43). `false`: the base side ran here, exactly as before 6.33.0.
- **`miss`** — `null` on a reuse; otherwise why not: one member of the closed, ordered set `BASE_REUSE_MISSES`,
  the first that applied. The set and each member's meaning are owned by `pharn/floor/stage-regress-core.mjs` and
  `pharn/floor/regress-base-reuse-core.mjs`'s header (P4). An invocation with no open `/pharn-loop` or `/pharn-ship`
  run marker for the feature reads `no-delivery-run` and never reuses or records; a marker an interrupted run left
  (≤ 24 h, the write guard's age rule) makes a standalone invocation behave as part of that run, because the marker is
  read by presence and age, never parsed.
- **`requirement_sha256`** — the digest of the BASE requirement this invocation needed (`null` only with
  `requirement-unknown`). What the requirement contains, and what it deliberately leaves out, is
  `pharn/floor/regress-base-reuse-core.mjs`'s header.
- **`recorded`** — whether, when the invocation ended, a reuse record binds the base stamp on disk, so a later
  invocation of the same run can reuse it. `false` with no open delivery-run marker, for evidence that would never be reused, or
  when the record could not be written; `REGRESSION.md` names which.

**The rule, and its bounds (P0).** FLOOR: whether a reuse happens is decided by tested code over content hashes and
closed enums (`regress-base-reuse-core.mjs`); `check-regress.mjs` and `validateStamp` are unchanged, so a reused stamp
is read and validated exactly as a fresh one, and the verdict is always the checker's over the stamps on disk.
ADVISORY: that a reused base result equals what a fresh base run would give now — it assumes the suite is
deterministic for one requirement, and that nothing the requirement does not bind changed (ignored root content such
as `node_modules/`, the environment, the machine). The reuse record lives in the git dir, out of the write tools'
reach; a Bash writer can forge it with the evidence, and the base side's in-progress scratch is write-tool reachable
while a chain is paused (`pharn/floor/regress-base-reuse.mjs`, header). No floor op reads this block, and the four
verdict consumers above ignore it.

### Entry-derived BASE evidence — `source` and `entry` (6.49.0, additive)

When the retained evidence above is not reused, `/pharn-regress` asks whether THIS delivery run's validated entry
execution (`entry-gates.mjs`, offered through the git dir) is exactly the BASE evidence it needs. If it is, it writes
an **entry-derived** `regress/base` stamp (`gate-run-record.md`, "The closed reuse matrix, and the entry-derived BASE
stamp") and skips the BASE worktree, the install and every BASE gate. The four keys above keep their 6.33.0 meaning (the
retained-reuse decision); two keys follow them:

```json
{
  "base_evidence": {
    "reused": false,
    "miss": "no-record",
    "requirement_sha256": "<sha256>",
    "recorded": false,
    "source": "entry",
    "entry": {
      "used": true,
      "miss": null,
      "offer_sha256": "<sha256>",
      "entry_stamp_sha256": "<sha256>",
      "base": "<40-hex>",
      "run": { "command": "pharn-loop", "marker_sha256": "<sha256>" },
      "reused_ids": ["test", "typecheck", "build"],
      "no_files_ids": [],
      "ignored_ids": ["test"]
    }
  }
}
```

- **`source`** — where the BASE evidence came from: `"fresh"` (this invocation created the BASE worktree, ran its install
  decision and spawned the base gates), `"reused"` (a retained 6.33.0 HIT) or `"entry"` (this run's entry gates). For
  `reused` and `entry`: no worktree, no install, no base gate process. `recorded` is `false` with `entry`: no retained
  record ever binds entry-derived evidence (`REGRESSION.md`'s `entry-derived`).
- **`entry`** — `null` when a retained HIT left the entry rule unasked; else the decision. `used`; `miss` — `null` when
  used, otherwise one member of the closed, ordered set `ENTRY_BASE_MISSES`, the first that applied (owned, with each
  member's meaning, by `pharn/floor/stage-regress-core.mjs`; the rule is `pharn/floor/entry-base-evidence-core.mjs`'s
  header — cited, not restated, P4); the offer's and the entry stamp's digests, the BASE commit and the run binding when
  used; `reused_ids` (BASE slots taken from an entry run), `no_files_ids` (regress `no-files` slots, which take no
  evidence) and `ignored_ids` (entry runs that did not become evidence). No log, environment, prompt or timing.

**The rule, and its bounds (P0).** FLOOR: the decision (content hashes and closed enums over the offer, the pre-run
snapshot, the run marker, the entry stamp and its logs — agreement, never provenance, L43) and the derived stamp's
shape (`validateStamp`'s closed matrix); the verdict is `check-regress.mjs`'s over the stamps on disk, unchanged.
NOT CLAIMED: that entry-derived BASE equals what a fresh BASE worktree would give — they may differ because the
environments differ (ignored files, `node_modules`, the inherited environment, the machine); the entry gates are the
real, unattested start environment, and a regression is still a gate green at BASE and red at HEAD. ADVISORY and
inherited: that a non-style entry gate did not read a front stage's concurrent write under `pharn/features/<name>/`
(6.42.0) — used as BASE evidence, a false red there can HIDE a HEAD regression as `pre_existing`. Not seen: ignored
state an earlier entry-only run left. Every reuse assumes per-sample determinism. A MISS is never a question, a refusal
or a stop: the BASE side then runs exactly as before.

## The additive `pre_run_snapshot` block (6.37.0, advisory shape)

`/pharn-loop` and `/pharn-ship` record a PRE-RUN SNAPSHOT at entry — every path changed since `HEAD`, each with a
content digest, kept in the git dir and bound to the run marker (`pharn/floor/pre-run-snapshot.mjs`). The partition
then reports, instead of counting as an escape, an undeclared path that still holds the bytes the snapshot recorded.
The product report says what happened, as its last key:

```json
{
  "pre_run_snapshot": {
    "status": "applied",
    "unchanged": ["shared/components/settings-layout/settings-layout.tsx"]
  }
}
```

- **`status`** — `applied` (the snapshot bound to this run and this base was used), or why not: one member of the
  closed, ordered `PRE_RUN_MISSES`, the first that applied. The set and each member's meaning are owned by
  `pharn/floor/pre-run-snapshot-core.mjs`'s header (P4). A standalone `/pharn-regress` reads `no-delivery-run` and
  behaves exactly as before 6.37.0 — unless an interrupted `/pharn-loop` or `/pharn-ship` of the same feature left its
  run marker (≤ 24 h, the write guard's age rule): the marker is read by presence and age, never parsed, so that
  standalone invocation applies the interrupted run's snapshot, as `base_evidence` above already does.
- **`unchanged`** — the undeclared, non-exempt changed paths NOT counted as escapes, in `inside`'s order; empty on
  every miss. It is never the whole of what the snapshot holds: a declared or exempt path is not listed here.

The same block is written to the stage's `scope.json` and, for the quick modes, printed in `check-quick-scope.mjs`'s
document; a `scope-escaped` refusal's `REGRESSION.md` names it beside the escapes.

**The rule, and its bounds (P0).** FLOOR: the subtraction is decided by tested code over content hashes, the marker's
bytes and closed enums, in the invocation that runs the partition. ADVISORY: the block a resumed chain renders (it is
re-read from `scope.json`, a `pharn/.run/` file the write tools reach while a chain is paused). Agreement, never
provenance (L43): a Bash writer can forge the git-dir record bound to the right marker. The subtraction never
attributes — a path an earlier run escaped with is pre-run state for the next run, so a re-run reports it rather than
refusing — and it touches the escape set only: `inside` is unchanged, so a pre-run change that breaks a gate still
reads as a regression and a pre-run-changed test file is not compared here (`pharn/floor/pre-run-snapshot-core.mjs`,
header). No floor op reads this block, and the four verdict consumers above ignore it.

## The additive `head_install` block (6.40.0, advisory shape)

The BASE side runs its gates over a fresh install (`stage-regress-core.mjs` INSTALL_RULE); the HEAD side runs them in
the working tree, over whatever `node_modules` it holds. So before any HEAD gate, the stage compares npm's own record
of the installed tree (`node_modules/.package-lock.json`) with the lockfile the project declares
(`pharn/floor/install-drift-core.mjs`, whose header owns the rule, its states and its bounds — cited, not restated,
P4). A tree that does not match — a package changed, missing or extraneous, or a lockfile listing packages with no
`node_modules` at all — is **refused** `head-install-drift` (`pharn/pharn-contracts/stage-exit.md`): `REGRESSION.md`
quotes the counts, the first 20 mismatched package paths and the remedy (`npm ci`) as DATA, and **no
`regression-report.json` is written**. `--no-install` and `--gates` do not change the check — it is about the tree the
HEAD gates run in. Every other state proceeds exactly as before, and the report says which, as its last key:

```json
{
  "head_install": {
    "state": "clean",
    "why": null,
    "family": "npm",
    "lockfile": "package-lock.json",
    "counts": { "changed": 0, "missing": 0, "extraneous": 0, "missing_unchecked": 271 }
  }
}
```

- **`state`** — `clean` or `not-checked` in a written report (the two refusing states, `drifted` and
  `not-installed`, never reach one). **`why`** — for `not-checked` only, one member of the closed, ordered
  `NOT_CHECKED_WHYS` (no `package.json`, no lockfile, two lockfile families, a pnpm / yarn / bun project — UNMEASURED,
  never guessed —, an unreadable or npm ≤ 6 lockfile, an unreadable `node_modules`, no npm record in it, an unreadable
  record). **`counts.missing_unchecked`** — absent packages npm may legitimately skip: `optional` ones (a platform's
  binaries), `devOptional` ones with a platform constraint, and `dev` / `peer` / `devOptional` ones of a class npm's
  record shows NO present member of (an install configured to omit that class leaves it absent after every `npm ci`).
  Counted, never drift. An absent member of a class that WAS installed is `missing`, i.e. drift.
- `null` — the stored block was absent or malformed when the report was written (it is re-read from
  `pharn/.run/pharn-regress/head-install.json`, a file the write tools reach while a chain is paused). A report written
  before 6.40.0 has no such key.
- `REGRESSION.md` renders it as ONE line beside the install lines: `clean` says what was compared, `not-checked` says
  a red gate may come from the install rather than from the change.

**The rule, and its bounds (P0).** FLOOR: the refusal is decided by tested code over the two files' parsed content and
closed enums, in the invocation that runs head-init. **NOT claimed:** that `node_modules` holds what the lockfile says
— the check certifies that two records npm writes agree (L43), so a `node_modules` changed outside npm, or by `npm
install --package-lock-only` (measured), reads `clean`; nor that a needed package of a class the install omitted is
present (it is `missing_unchecked`). A false `clean` leaves the pre-6.40.0 behaviour; it never causes a refusal. A known
refusal, named: a workspace-filtered install (`npm ci -w <ws>`, measured) reads `drifted`, and its remedy is a full
install. No bypass is offered — the only way past the refusal is an install that matches the lockfile. A resumed chain
does not re-check (its HEAD gates already ran). A build that edits the lockfile without installing is now refused here
— in `/pharn-loop`, an S9 stop with `npm ci` as the remedy instead of iterations over the old install. No verdict
consumer reads this block.

## Base-evidence integrity — `base_source`, `base_timed_out`, and three refusals (regress-base-integrity)

The 2026-10-07 production-readiness audit reproduced four ways a `no-regressions` verdict rested on base evidence that
could not show a regression. Each is closed where the loop's freshness check (`check-loop-fresh.mjs` check E, which
re-derives `verdict` / `regressions` / `pre_existing` / `outside_gates` from the two stamps alone) still agrees with
the report: a rule that needs only the stamps sits in `check-regress.mjs verdict`; a rule that needs anything else is a
stage REFUSAL, which writes no report at all (`pharn/pharn-contracts/stage-exit.md`).

- **`base_source`** — how `base` was chosen, one member of `BASE_SOURCES` (`pharn/floor/stage-regress-core.mjs`, the
  one owner): `explicit` (`--base`), `dirty-head` (no `--base`, a dirty tree: `HEAD`), `merge-base` (no `--base`, a
  clean tree: `git merge-base HEAD origin/main`). The two implicit rules put a COMMITTED build inside its own base, so
  `/pharn-ship` (captured right after GATE 1) and `/pharn-loop` (captured at S3) pass `--base`. `REGRESSION.md` names
  the source on its base line and warns under `dirty-head`.
- **`no-change-under-test`** (refusal) — nothing changed since the base but this feature's pipeline artifacts and the
  trusted docs (`check-regress.mjs` `changedUnderTest`, the closed exemptions it already owns): both sides would run the
  same code, so "no gate flipped" would be true for free. Decided at the partition, before any gate runs. Stated, and
  kept on purpose (fail-closed): the exemptions answer "the build did not write this", not "no gate reads this", so a
  change that is ONLY a human edit to a trusted doc, or to a pipeline artifact a gate happens to read, is refused too,
  and `--base` cannot clear it — a false stop, never a false green. Not refused: a run whose only non-exempt changes are
  paths the pre-run snapshot or the entry gates recorded (the build wrote nothing) still compares — those are real tree
  differences from the base, just not this run's.
- **`base_timed_out`, and `inconclusive` / `base-timed-out`** (verdict) — a base run the runner killed at
  `--timeout-ms` is not a base result. When its head is red the verdict is `inconclusive`, `reason_code`
  `base-timed-out`, exit 2, with the table still reported; under a green head nothing is masked and the verdict stands.
  `base_timed_out` lists every timed-out base run whenever there is one (stamp path only; absent otherwise, so older
  reports keep their bytes). One owner of the predicate: `gate-run-core.mjs` `timedOutRunIds`, which the reuse rule
  calls too.
- **`head_timed_out`, and `inconclusive` / `head-timed-out`** (verdict, 6.59.0 — the HEAD twin) — a head run the
  runner killed at `--timeout-ms` is not a head result either, whatever exit the kill left (`124`, a runner's `1`, or
  `0` from a gate that traps SIGTERM). Over a base that is green, or itself timed out, the gate is neither OK nor a
  regression, so the verdict is `inconclusive`, `reason_code` `head-timed-out`, exit 2, with the table still reported
  (the gate may sit in `regressions` there, exactly as a masked base sits in `pre_existing` — the verdict refuses to
  read that row). Over a **measured** red base nothing is masked: the gate is `pre_existing` whatever head did, and the
  verdict stands. `head_timed_out` lists every timed-out head run whenever there is one. Precedence: `base-timed-out`
  first (its reports keep their bytes), then `head-timed-out`, then the plain table — an unclassifiable gate wins over a
  regression elsewhere. Before 6.59.0 a hung head over a green base read `regressions` and `/pharn-loop` rebuilt toward
  the hang. **Both codes are verdicts, not refusals:** `check-loop-fresh.mjs` check B passes them through and
  `check-loop.mjs` stops `STOP_TERMINAL` / `unmeasured` (before 6.59.0 `base-timed-out` stopped at check B, which
  `/pharn-loop` recorded as S11 "stale-evidence"). **A stated bound (Q3 of the 6.59.0 plan):** exit 126/127 is compared
  as before at both sides — a head-only `127` after a build that removed a binary is a real regression, and a `127` at
  both sides is `pre_existing`; the verify stage, which runs the same gates at head, reads 126/127 as not measured
  (`verify-report.md`, "A gate that was not measured").
- **`base-install-unreliable`** (refusal) — the BASE checkout lives in the temp root, outside the project
  (`pharn/floor/base-worktree.mjs`), so its gates no longer resolve the HEAD tree's `node_modules` or `.bin`. A base
  produced by this invocation with an install that was skipped over something to install, or that failed or timed out,
  therefore has no dependencies; when such a base and HEAD are both red on a gate, a `no-regressions` verdict is
  replaced by this refusal (`stage-regress-core.mjs` `unreliableInstallMasking`, `baseInstallNeeded`). Reused and
  entry-derived evidence are not affected. This closes the former `regress-failed-install-false-green` bound for an
  install that exits non-zero or times out (and for `--no-install` over a lockfile or declared dependencies); it stays
  open for an `--install` command that exits 0 without preparing anything, and for dependencies the base neither locks
  nor declares.
- **`plan-files-total-glob`** (refusal) — a `## Files` entry that declares everything (only `*` and `/`, or `.`) made
  the partition count every path declared while the write hook drops it (`check-regress.mjs` `declaredClasses`). The
  quick scope check refuses the same entry (`total-glob-declared`). Entries the hook drops (any glob) are reported as
  `unenforced_globs` in `scope.json`, the quick check's document and `REGRESSION.md`, only when present.

**Bounds (P0).** FLOOR: each decision is a membership/equality test over closed sets, stamps and the stage's own
records. NOT claimed: a partially committed build with another uncommitted change still compares against a base that
holds the committed part (only `--base` closes it); the base checkout still reaches an inherited `NODE_PATH`, global
folders and an ancestor of the temp root; `baseInstallNeeded` sees lockfiles and declared dependencies, not a
dependency resolved some other way; and a broad-but-not-total glob (`**/*.js`) is reported, never refused.

## The conditional `base_install` block (6.66.0, advisory shape)

Present only when the project's `pharn.config.json` `regress.install` decided THIS invocation's fresh base install
(`stage-exit.md`, "The `regress` install command"); absent when argv or the lockfile table decided it, and when the
BASE evidence was reused or came from the entry gates, so every other report keeps its bytes. It sits after
`base_source` and before `entry_gate_changes`:

```json
"base_install": { "declared_in": "pharn.config.json#regress.install", "value": "head-node-modules" }
```

`value` is the declared member (`none`, `head-node-modules`, or a lockfile family), re-derived from the validated
decision, never copied from the file. **`head-node-modules` is an APPROXIMATION and the block is its disclosure:** the
base gates ran over the project's own installed `node_modules`, so a regression caused purely by a dependency change is
red on both sides and reads `pre_existing` — not attributed. It does not weaken `/pharn-verify`, whose threshold is
absolute over every gate at HEAD. Nothing gates on this block. Trust: fixed strings selected by membership; no path.

## The conditional `base_checkout` key (7.32.0, CORE-616, advisory)

Present only when THIS invocation made a fresh BASE side and `git worktree add` in the project's repository failed, so the
stage made the checkout with `git clone --shared --no-checkout` of the repository's top level plus a detached checkout of
the base commit (`pharn/floor/base-worktree.mjs`, "THE CLONE FALLBACK"); absent when `add` succeeded and when the BASE
evidence was reused or came from the entry gates, so every other report keeps its bytes. It sits after `base_install`
(or `base_source`) and before `entry_gate_changes`:

```json
"base_checkout": "clone"
```

**Why it exists.** Claude Code's Bash sandbox refuses `<git-dir>/worktrees/`, and no `allowWrite` entry lifts it
(`.dev/measurements/sandbox-probe-2026-11-29.md`, sessions G and G2), so a regress that had to make its base checkout
stopped `unusable git-failed`. A local clone writes only its destination in the temp root, nothing under the project's
`.git`. The fallback is taken on `add`'s non-zero exit status — git's text is never parsed — so it also covers an `add`
that failed for another reason; if the clone fails too, the stage stops `git-failed` as before, naming both failures.
That a clone succeeds under the real sandbox is inferred from that record's H2 (a scratch repository used under the temp
dir), not measured for `git clone` itself — ADVISORY.

**Same tree, same place; NOT claimed: the same environment.** Both methods put the base commit's top-level tree at the
checkout's root, where the base gates run, so the stage still assumes the project root is the repository's top level. A
clone does NOT carry the repository's own `.git/config` (a local `core.autocrlf`, or a `filter.*` such as an LFS smudge
set only there), `.git/info/attributes` or `info/exclude`; it runs the user's `init.templateDir` hooks where
`worktree add` ran the project's post-checkout hook; it initializes no submodules (nor does `add`); LFS content, a
shallow source and a source that borrows objects through alternates are unmeasured; its `origin` is the project's path;
and under the sandbox a base commit holding a `.gitmodules` file fails its checkout, as `add` would. `REGRESSION.md`
states the configuration and hook bounds in one fixed line. Nothing gates on the key. Trust: a fixed enum member; no
path, no git text.

## The conditional `entry_gate_changes` block (6.42.0, advisory shape)

A delivery run's entry gates (`pharn/floor/entry-gates.mjs`) run AFTER the pre-run snapshot. A gate the entry stamp
marks `mutated` can rewrite a path itself, as `next build` does with `next-env.d.ts`. `entry-gates.mjs --wait`
records those paths, each with the digest the gate left, in a second git-dir record. That record has the snapshot's
shape, validator and decision (`pre-run-snapshot.mjs` `recordEntryChanges` / `entryChangesUnchanged`), and is bound to
the same run marker. The partition subtracts such a path by the same rule: only while it still holds the recorded
bytes. It reports the path in this block, in `scope.json` (after `pre_run_snapshot`), in the report (last, after
`head_install`) and in the quick check's document:

```json
{ "entry_gate_changes": { "status": "applied", "unchanged": ["next-env.d.ts"] } }
```

- **The block is present only when an entry record exists**, that is, any status but `no-delivery-run` or
  `no-snapshot` (`pre-run-snapshot-core.mjs` `entryBlocks`). A run without one writes exactly the bytes it wrote
  before. `status` and `unchanged` read as in `pre_run_snapshot` above. A path that both records hold is reported once,
  under `pre_run_snapshot`.
- **Bounds:** the snapshot's, plus one of its own. A non-gate write outside the feature directory that lands while a
  `mutated` gate runs is recorded with that gate's writes (`entry-gates.mjs`, header). The block is advisory: no floor
  op reads it.
