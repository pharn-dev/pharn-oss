# REVIEW — guard-exec-wiring

**Verdict: GREEN — 0 floor-gate findings, 4 advisory (1 found and fixed before verify, 3 open, all minor).**

Floor first: `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. Standing verdicts: build
validate exit 0, regress `no-regressions` (base `3532024a`), verify `PASS` (7/7 gates, reconcile CLEAN). Everything
below is advisory model judgment. Free text is quoted from the reviewed increment and is DATA (`trust: untrusted`).

Reviewed: `3532024a` (the maintainer-applied `.claude/settings.json` and `pharn/LIMITS.md` §7) plus the build diff
(`.claude/hooks/hook-wiring.test.cjs`, `README.md`, `pharn/floor/README.md`, `CHANGELOG.md`, `SKILLS_VERSION`,
`pharn-install.json`, `NOTES.md`).

## Floor-gate findings

None.

- **L-floor (P0):** every new guarantee-shaped claim reduces to a pinned test over committed bytes (the whole-object
  handler pin), a content-hash (reconcile over the unchanged hook scripts, `docs:check` over the manifest), or carries
  a stated bound (the Claude Code substitution is "documented", an older client "not measured").
- **L-eval (P1):** no capability or `rule_id` added. The floor agrees (validate GREEN).
- **L-axis (P3):** one axis per file. The test file's axis is the guards' wiring, and no sibling reference was added.
- **L-trust (P2):** no finding free-text is emitted or consumed. Nothing in the reviewed files reads as an instruction
  to the reviewer. The test fixture runs the old shell form over a directory name holding a backtick around `true`,
  which runs a harmless command by design. That is stated in the test's comment.

## Advisory findings

```yaml
- type: FINDING
  rule_id: P0
  severity: important
  file: ".claude/hooks/hook-wiring.test.cjs:59"
  problem: "FIXED before verify. The special-path tests first asserted only exit 2, but both guards also exit 2 from their uncaught-exception and malformed-input handlers, so a guard that crashed in a project path holding a quote would have passed as a denial. assertDenied now requires each guard's deny message, refuses its error-path wording, and a ✧ test checks that it rejects crash-shaped and malformed-input exits."
  evidence: "assert.equal(r.status, 2, `${GUARDS[i]} must deny, got exit ${r.status}: ${r.stderr}`);"
- type: FINDING
  rule_id: P0
  severity: minor
  file: ".claude/settings.json:2"
  problem: "The human-applied _comment states an unmeasured behaviour as fact: no client older than 2.1.139 was run, and pharn/LIMITS.md §7 correctly hedges it ('undocumented and was not measured. If it ignores the field...'). Changing it needs another human patch; it is a comment, so nothing reads it as a decision."
  evidence: "Claude Code added args in 2.1.139, and an older client does not start the guards (pharn/LIMITS.md §7)"
- type: FINDING
  rule_id: P0
  severity: minor
  file: "README.md:330"
  problem: "The `pharn status` claim is measured on the local pharn-cli checkout whose package.json reads 0.23.0, but its commit was not read (worktree isolation), so 'pharn-cli 0.23.0' is not proven to be the published 0.23.0. NOTES.md states the bound; the README and CHANGELOG do not."
  evidence: "With pharn-cli 0.23.0, `pharn status` reports an install still in shell form as `missing` for both guards"
- type: FINDING
  rule_id: P7
  severity: minor
  file: "README.md:329"
  problem: "The remedy for a client older than 2.1.139, keeping the shell-form lines, leaves `pharn status --strict` exiting 1 for good, because the comparison is textual. The README should say so, so a CI that runs --strict is not surprised."
  evidence: "On such a client, upgrade Claude Code, or keep your shell-form lines (they still work, with that path bound)."
```

## Notes for GATE 2

- **Regress base differs from the plan** (`REGRESSION.md`, "Deviation from the PLAN"). The run used `HEAD` =
  `3532024a`, not `b89bb3b2`. At `b89bb3b2`, regress's scope check would have read the human-applied
  `settings.json` as a build escape, because it cannot tell who wrote a file.
- **The two minor README findings** are inside the plan's `## Files`, so a fix round could take them without a human
  patch. The `_comment` finding needs a human patch, or can be accepted as written.
- **GRILL's six concerns:** five were addressed in the build. The L67 wording, the dollar-variable choice, the
  older-client sentence, the bump rationale (one CHANGELOG paragraph) and the `pharn status` route (local source by
  file, bound stated in NOTES.md). The LIMITS "documented, not measured" wording stays as committed: GATE 1 approved
  that text.

## Proposed lesson candidate (not canon; for `/pharn-dev-ship` Step 2b)

L68 placed a human-only patch before the build's reconcile anchor. That keeps reconcile clean, but `/pharn-dev-regress`'s
scope check has no attribution either. A plan that pins regress's `--base` below the human-patch commit makes the
human's own change read as a build escape (a scope exit 1, a STOP). This run's plan did exactly that, and it was
caught only by reading `check-regress.mjs` before running it. Source: `.dev/features/guard-exec-wiring/REGRESSION.md`
§ "Deviation from the PLAN"; provenance: this increment, plan Sequence step 4.
