# REVIEW — sandbox-probe (CORE-586)

Reviewed: the build `1968454c` and the review-fix commit `fdba42bc`, against `origin/main` `c6b27cf5` (the later
merge of `origin/main` brings no change of this feature). The increment is `trust: untrusted` for this review. It is
build apparatus only: a measurement record, a kit (two Node scripts, four profiles, a prompt file), a runbook, two
evidence bundles, one `.prettierignore` line and one CHANGELOG entry.

## Step 1 — Floor first

`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. The increment adds no capability, so the
floor has nothing of it to check; the GREEN says the product surface is unchanged in shape, nothing about the record.

## Floor-gate findings

None. No guarantee is claimed that would need a floor reduction, no capability or `enforces` entry is added, and no
sibling reference is introduced.

## Advisory findings

```yaml
- type: FINDING
  rule_id: P0
  severity: important
  file: "CHANGELOG.md:32"
  problem: "The CHANGELOG restatement said the denyWrite entry refused writes to 'the trusted docs'; the probe covered two of the four (CONSTITUTION.md, LIMITS.md)."
  evidence: "writes to `pharn/floor/`, the trusted docs, memory-bank canon"
  disposition: "fixed in fdba42bc: 'two of the trusted docs' (L64: a restatement re-derives its quantifier)."
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/measurements/sandbox-probe-2026-11-29.md:269"
  problem: "'Every key in it was in force in at least one measured session' is true, but several denyWrite entries were in force without being written to as probe targets."
  evidence: "Every key in it was in force in at least one measured session"
  disposition: "fixed in fdba42bc: the paragraph now names the entries that were in force but not probed."
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".dev/measurements/sandbox-probe-2026-11-29.md (question 5)"
  problem: "'npm ci did not fail … hung' is one session under load; the hang length is not a property of the sandbox alone."
  evidence: "**`npm ci` did not fail.** It hung until the Bash tool's 600 s limit"
  disposition: "kept: the section is labelled [measured, E1] and the Bounds section states n = 1 and the load."
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/sandbox-probe/evidence/loops.json"
  problem: "The loop bundles carry the benchmark project's model-written SPEC/PLAN/GRILL/LOOP text (clipped) as JSON strings; it is untrusted data and nothing reads it as instructions."
  evidence: "feature_files: { 'SPEC.md': …, 'LOOP.md': … }"
  disposition: "kept: JSON only (L61), the directory is in .prettierignore, and the record cites the bundles as evidence, never as guidance."
- type: FINDING
  rule_id: P3
  severity: minor
  file: ".dev/features/sandbox-probe/kit/probe.mjs:1"
  problem: "probe.mjs carries three modes (writes, env, time) for three questions; the time mode was added mid-run and is not in the plan's one-line description of the file."
  evidence: "node probe.mjs time <out.json> <npm script> [args...]"
  disposition: "kept; the path was declared, and SHIP.md records the deviation."
```

## Lens notes

- **L-floor (P0).** Every answer is labelled [measured] with its sessions, or [docs]. The verdict comes from a rule
  fixed in the plan before the loops ran. The record says the sandbox covers Bash only and credits it with no
  Write-tool, hook or MCP control. Each causal claim carries its control: B for the writes, D2c for the escape, F2 for
  credentials, H3's unsandboxed run for the hook test, T-unsb3 for timing. Where no control decided (L1's timeout), the
  record says the cause is not attributed (L40).
- **L-eval (P1).** No capability, so no eval obligation. The kit scripts have no tests. They are measurement apparatus
  whose output is the evidence, and control B (every target writable unsandboxed) checks that the write probe reports
  what it measures.
- **L-trust (P2).** The probe prompts are fixed text. The model's own descriptions were never used as answers: syscall
  rows, tool results and checker outputs were. The evidence was scanned for token shapes before commit, and the
  credential probes used dummy values and record names only. Nothing in the reviewed files tried to instruct the
  reviewer.
- **L-axis (P3).** Apparatus files only, under `.dev/`; no product path, no sibling reference.

## Verdict

GREEN — 0 floor-gate findings, 5 advisory (2 fixed in `fdba42bc`, 3 kept with reasons).

## Proposed lesson candidate

One candidate, for GATE 2 to accept or deny (not written to canon here):

- **A measurement on a real benchmark should pre-flight the gates it depends on under the measured condition before
  spending a full run.** Two of three full loops (about USD 6.6 and 27 minutes together) stopped at entry gates for
  reasons that cheaper checks would have shown first. A 10-minute sandboxed `vitest run` would have shown L2's socket
  refusals. Reading the base's `format:check` against 7.29.0's red-entry rule would have shown that L3 needed
  `--allow-red-entry`. Provenance: feature `sandbox-probe`, source this REVIEW.md and
  `.dev/measurements/sandbox-probe-2026-11-29.md` question 4.
