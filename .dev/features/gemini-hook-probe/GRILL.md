# GRILL — gemini-hook-probe

Plan `.dev/features/gemini-hook-probe/PLAN.md` (amended at GATE 1); spec-hash check: `8566b443…` recomputed with
`hash-doc.mjs`, matches the pin; **Step 1b lessons-declaration verdict (FLOOR): GREEN** — `check-plan-lessons.mjs`
exit 0, all 12 cited ids (L13, L19, L37, L39, L40, L48, L57, L61, L70, L71, L78, L86) resolve and are referenced in the
plan body.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep
omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is
not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions true — lines 111 (migration), 112 (migration), 175 (migration), 176 (migration), 297 (migration). Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 7 (logging), 23 (logging), 25 (logging), 31 (logging), 35 (logging), 37 (logging), 62 (spans), 90 (spans), 118 (logging), 129 (logging), 130 (logging), 131 (logging), 154 (logging), 169 (logging), 199 (logging), 216 (logging), 217 (logging), 229 (logging), 230 (logging), 248 (logging), 249 (logging), 250 (logging), 257 (logging). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings (advisory — grouped by axis)

### privacy (P2)

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/gemini-hook-probe/PLAN.md:78"
  problem: "The forbidden-string set covers the user name, the home prefix and the temp segment, but not the machine's
    host name, which CLI stderr and tool output could carry into cli-output.json."
  evidence: "**The three forbidden strings** are the macOS user name, the home-directory prefix (the volume name
    `Users` between two slashes) and the per-user temp directory segment"
```

### security (P2)

```yaml
- type: FINDING
  rule_id: P2
  severity: important
  file: ".dev/features/gemini-hook-probe/PLAN.md:132"
  problem: "The smoke test launches the real Gemini CLI with the real HOME; the before/after cmp covers three
    settings files only, so a token refresh or other write to the credentials file would go unseen, and the plan
    rightly forbids opening that file."
  evidence: "`cmp` the real `~/.gemini/trustedFolders.json`, `settings.json` and `projects.json` against copies taken
    first; no credentials file is opened"
```

Disposition at build: add the host name (`hostname -s`, built at run time, never typed) to the script's refusal set
and to the post-build grep; before and after the smoke test, record `stat` size and mtime of every entry directly in
`~/.gemini/` (a `stat` does not open a file) and report any change, the credentials file included, by name only.

## Axes with no finding

- **Guarantee audit (P0).** Every claim is labelled: the measurement, the scrub, the name grep and the smoke test are
  advisory; only "no product-surface byte changed" reduces to the floor (`check:surface-bump`, `check:ship-record`,
  `validate.mjs`). Nothing is called guaranteed on Gemini CLI.
- **Evals (P1) / testability.** No capability or `rule_id` is added, so no eval is owed. Presence recognized: the
  plan declares its checks (per-line scrub assertion, exactly-once kit replacements with equal surrounding bytes, the
  three proofs, the L70 `find`, the smoke test, the gates). Adequacy: nothing re-checks the scrub after merge, and the
  plan says so.
- **Trust (P2).** The comments, logs and run files are quoted as data; the corrections come from the orchestrator,
  who checked the raw files, and the record states them as corrections.
- **Error handling (P7).** Declaration recognized: the script refuses to overwrite, asserts counts and replacement
  matches, and writes nothing on a mismatch; the kit refuses an unset, relative, missing or in-git `PROBE_ROOT`; the
  smoke test has a declared failure branch. A truncated copy of the scratch root inside a capped field would survive
  the scrub and trip the refusal set; it was checked in the source files before this grill (none in `hook.jsonl` or
  the replay outputs), and `cli-output.json` cuts its 400 characters after scrubbing.
- **Architecture, coupling, comprehension, documentation (P3/P4).** Everything sits in one feature directory plus
  three repo-meta files, with no product or sibling-module reference. The record must say how to run the kit (it
  expects to live at `$PROBE_ROOT/kit`); the plan names "how to run it" in the record's last section.
- **Migrations, observability.** The scanner hits are `gemini hooks migrate` and the hook log, not a schema migration
  or a production service; no finding.
- **a11y, i18n, performance.** Not applicable to a measurement record and a scratch-run kit.
- **Determinism (P5) / scope (P7).** Every scrub step is a fixed replacement; the trigger is the issue's own "a
  committed record: not done" row and the GATE-1 additions; nothing speculative is added.

ADVISORY VERDICT: 2 concerns raised (0 blocking-severity, 2 advisory) — for the human to weigh before
/pharn-dev-build. Both are dispositioned into the build above.
