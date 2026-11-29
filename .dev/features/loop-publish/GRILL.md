# GRILL — loop-publish (CORE-535)

Plan: `.dev/features/loop-publish/PLAN.md` · spec-hash: `8566b443…a9167` recomputed with `.dev/floor/hash-doc.mjs`,
equal to the plan's pin · **Step 1b lessons declaration: GREEN** (`check-plan-lessons.mjs` exit 0, 13 ids resolve and
are referenced in the body).

grillers: 13 registered, 13 printed (pharn/floor/griller-extract.mjs) — 194044 B of griller files, 99396 B printed;
deep omission: 13 pharn-owned, 0 other; left out where present: guarantee-audit (13), machine-readable-emission (13),
two-layers (13), layer-1 (13), finding-output (13); kept whole: none

## Deterministic plan scans (`pharn/floor/grill-scan.mjs`)

Advisory: each finding below gates nothing. The scanners detect a pattern's presence on a line; a scanner finding
is not the griller's judgment.

Findings: none (no secrets, PII or i18n scanner hit).

- `scan-plan-migrations`: mentions false. Not a finding: whether the plan needs or adequately declares this is the migrations griller's judgment.
- `scan-plan-observability`: mentions true — lines 265 (logging), 266 (logging), 267 (logging), 271 (logging). Not a finding: whether the plan needs or adequately declares this is the observability griller's judgment.

## Findings

### security (P2)

```yaml
- type: FINDING
  rule_id: P2
  severity: important
  file: ".dev/features/loop-publish/PLAN.md:99"
  problem: "The push goes to the remote named origin, but gh pr create resolves its base repository from gh's own default-repository rule, so with several remotes the pull request can be opened against a different repository than the one that received the branch."
  evidence: "the pull request: `gh pr create --draft --head <branch> --title <title> --body-file -` ... No `--base`: gh targets the repository's default branch."
- type: FINDING
  rule_id: P2
  severity: minor
  file: ".dev/features/loop-publish/PLAN.md:96"
  problem: "git push runs the repository's pre-push hook, which is project code; the plan's 'only these three spawns' and 'no other ref' hold for the step's own argv, not for what a hook it triggers does."
  evidence: "the push: `git push --porcelain origin <commit>:refs/heads/<branch>` ... no other ref."
```

### error-handling (P7)

```yaml
- type: FINDING
  rule_id: P7
  severity: minor
  file: ".dev/features/loop-publish/PLAN.md:100"
  problem: "Exit 4 (pushed, no pull request) names no remedy; the plan should say that re-running the same line is safe — the push of the same SHA is a no-op and only the pull request is retried."
  evidence: "Non-zero → exit 4: the branch is pushed, no pull request — the document and stdout say so."
```

### testability (P1)

Presence recognized: `## Evals to write (P1)` lists the stub-binary cases, the refusal cases, the argv cases and the
source scans, each with its expected result. GATE 1 added one requirement the build must carry: the stub test asserts
the exact order of the three network calls (label lookup, push, pull request). No finding.

### Other axes

- a11y, i18n, migrations, privacy, performance: no surface in this plan (a CLI with no UI, no schema, no personal
  data, one bounded body read); no finding.
- architecture / coupling (P3): `loop-publish.mjs` imports `isLoopBranchOf`, `GREEN_TOKENS` and `SCHEMA` from
  `loop-closeout.mjs`, a floor-to-floor import inside one directory with an existing precedent (the closeout imports
  `supervisor.mjs`, `spec-amend.mjs`); one reason to change each. No finding.
- observability: the scanner's lines are the plan's own output section (step-by-step headers, a closing JSON
  document); the step's outcome is observable. No finding.
- comprehension / documentation: the plan names its docs (pipeline, guarantees, README, the floor guide). No finding.

## Summary

The plan's floor claims reduce to enum/regex and tested code, and its bounds (agreement, not provenance; accidental-only
session check; operator-held token) are labelled. The one important concern is a repository mismatch between the push
(`origin`) and gh's base repository when several remotes exist: the build should either pin gh to origin's repository
or document and test the single-remote assumption. The two minor ones ask the docs to name the pre-push hook bound and
the exit-4 remedy.

ADVISORY VERDICT: 3 concerns raised (0 blocking-severity, 3 advisory: 1 important, 2 minor) — for the human to weigh
before /pharn-dev-build.
