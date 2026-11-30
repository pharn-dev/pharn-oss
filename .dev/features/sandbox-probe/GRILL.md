# GRILL — sandbox-probe

Plan `.dev/features/sandbox-probe/PLAN.md`; spec-hash check: `8566b443…` recomputed, matches the pin; **Step 1b
lessons-declaration verdict (FLOOR): GREEN** — `check-plan-lessons.mjs` exit 0, all 11 cited ids (L4, L13, L19, L37,
L40, L43, L57, L61, L64, L66, L86) resolve and are referenced in the plan body.

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed; deep
omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding is
not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the
  migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 25 (logging), 108 (logging), 252 (logging), 255 (logging). Not a
  finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## GATE 1 amendments (orchestrator, delegated by the user; recorded here because the approved PLAN is not re-edited)

1. No `bypassPermissions` anywhere. D1/D2 run under `--permission-mode acceptEdits` with a narrow allow rule for the
   one probe command; if the control cannot be produced without bypass, that half is "not measured" with the reason.
2. Credential probes use dummy non-secret values only; the contents of `~/.npmrc` or any real token are never
   printed or committed; the record names variables and files only.
3. The proposed-profile section also states whether Bash-write-denying `pharn.config.json` and the capability trees
   breaks anything an install does through Bash (pharn-cli `update` runs outside Claude Code, said explicitly), and
   what an install on native Windows gets (docs-only).
4. The RUNBOOK fallback stays; a refused `git -C <clone> worktree add`/`commit` ends the run with "RUNS NEEDED".
5. `~/Projects/pharn-measure/core-586/` is removed and every background process started is stopped before the end.

## Findings (advisory — grouped by axis)

### security (P2)

```yaml
- type: FINDING
  rule_id: P2
  severity: important
  file: ".dev/features/sandbox-probe/PLAN.md:96"
  problem: "The scratch clones are cloned from the local pharn-app path, so their `origin` remote is the real
    pharn-app checkout; an auto-mode session (or the loop) that pushes would write into the measured project."
  evidence: "`app-main/`: `git clone` of `~/Projects/pharn-app` (read-only source; its own `pharn/.run/` is never
    touched)"
- type: FINDING
  rule_id: P2
  severity: important
  file: ".dev/features/sandbox-probe/PLAN.md:47"
  problem: "Auto-mode sessions run with this host's real credentials present (the `~/.npmrc` token, gh login) outside
    the sandbox's file-deny scope in the no-credentials controls; debug logs and stream JSON may echo them."
  evidence: "This host has `~/.npmrc` carrying a `registry.npmjs.org` auth token"
```

Disposition at build: remove `origin` from every scratch clone right after cloning (the loop pushes nothing, but a
stray `git push` must have nowhere to go); keep the token scan of the Trust audit and extend it to the stream files
before any excerpt is taken.

### error-handling (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: important
  file: ".dev/features/sandbox-probe/PLAN.md:262"
  problem: "The go/no-go accepts 'a stop not caused by the sandbox' without saying how the cause is decided; that is
    an attribution (L40) and needs a stated test."
  evidence: "(`STOP_GREEN`, or a stop not caused by the sandbox) under `candidate`"
```

Disposition at build: a stop counts as sandbox-caused when the stopping stage's failing command has a sandbox denial
line in the debug file or a `Sandbox`/`Operation not permitted` result in the stream within that stage's window; a
non-green stop with no such line is classed "not shown to be sandbox-caused" and, budget permitting, re-run under
`baseline` (L3) to test the attribution with the condition false. If neither applies, the record says the cause is
undecided and the verdict is no-go.

### testability (P1)

Presence recognized: the plan's verification is the evidence itself (syscall rows from `probe.mjs`, the baseline
control B that must show every target writable, the loop records). No absence finding. One advisory note: the probe
script has no unit test; its correctness is shown only by control B agreeing with a plain `touch`. The build records
B's rows next to A's, which is the check.

### performance (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/sandbox-probe/PLAN.md:155"
  problem: "The network allowlist is a single domain; pharn-app's lockfile may resolve packages elsewhere (git or
    tarball URLs), and its test suite may bind localhost ports, which macOS Seatbelt denies by default."
  evidence: '"network": { "allowedDomains": ["registry.npmjs.org"] }'
```

Disposition at build: read pharn-app's `package-lock.json` `resolved` hosts before E3; let the loops show whether any
test binds a port, and record `network.allowLocalBinding` as the setting tried if one does.

### Other grillers

a11y, i18n, migrations, privacy, documentation, comprehension, coupling, architecture, observability: no finding. The
increment builds no UI, schema, user-facing text or runtime service; the privacy scanner is clean (the dummy
credential values are fixed non-secret strings and the record names variables only); the observability mentions are
the debug files this measurement reads, not a shipped log; the files sit in apparatus folders already used for the
same purpose (`.dev/measurements/`, `.dev/features/<slug>/evidence/`), so no coupling or architecture concern.

## Summary

The plan's structure holds. Three concerns need handling during the build, and each has a disposition above: the
scratch clones' `origin` points at the real benchmark checkout; the go/no-go's "not caused by the sandbox" needs a
stated test; and the single-domain allowlist plus Seatbelt's default port rule may not cover pharn-app. A fourth note:
the probe script's only check is control B. The five GATE 1 amendments are recorded above and override the plan's
`bypassPermissions` rows.

ADVISORY VERDICT: 4 concerns raised (0 blocking-severity, 4 advisory: 3 important, 1 minor) — for the human to weigh
before /pharn-dev-build.
