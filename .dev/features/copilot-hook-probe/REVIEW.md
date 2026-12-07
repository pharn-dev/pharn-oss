# REVIEW — copilot-hook-probe

Reviewed: the 29 `## Files` paths of the increment (the record, the kit, the evidence, one `.prettierignore` entry, one
CHANGELOG entry), as they stood when `/pharn-dev-verify` read PASS. The increment is `trust: untrusted` to this review.
The reviewer is the session that built it, so this is a self-review; read it with that in mind.

## Floor first

`node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`, exit 0. The increment adds no capability
and changes nothing under the product surface. Everything below is advisory.

## Floor-gate findings

None.

- **L-floor (P0):** no file of the increment claims a guarantee. The record states its own status (one version, one
  machine, `-p` mode) and says no PHARN guard reduces to a floor primitive on Copilot CLI. `kit/README.md` and the
  CHANGELOG entry say what the test holds and list what it does not.
- **L-eval (P1):** no capability, no `enforces`, so no eval binding is owed. The floor agrees (the capability count is
  unchanged).
- **L-axis (P3):** no sibling reference. The kit imports only from its own folder and the Node standard library.

## Advisory findings

All rest on this reviewer's judgment. None blocks.

```yaml
- type: FINDING
  rule_id: "P0"
  severity: minor
  file: "CHANGELOG.md:38"
  problem: "The entry calls the kit 'the scripts as run' although seven of the seventeen were changed and sixteen reformatted; a merged entry is frozen, so the wording is cheapest to correct before the merge."
  evidence: "`kit/` holds the scripts as run plus `paths.mjs`"

- type: FINDING
  rule_id: "P0"
  severity: minor
  file: ".dev/features/copilot-hook-probe/kit/evidence.test.mjs:201"
  problem: "The third total is half typed: the run count is computed from the evidence, the condition count (30) is a literal in the phrase the test looks for, so the test would pass if the evidence held another number of conditions."
  evidence: "says(`${runs} recorded runs in 30 conditions`);"

- type: FINDING
  rule_id: "P0"
  severity: minor
  file: ".dev/features/copilot-hook-probe/kit/collect-evidence.mjs:330"
  problem: "The figure of 80 invocations and the two entries under not_recorded are written by hand in the generator; nothing reads them from the runs folder, so the record's '80' is not held by the evidence or the test."
  evidence: "80 `copilot -p` invocations were made; the two that are not recorded runs are listed last."

- type: FINDING
  rule_id: "P1"
  severity: minor
  file: ".dev/features/copilot-hook-probe/kit/run.mjs:96"
  problem: "The refusal of a series-E run without PHARN_SRC before the run is counted was added during the build, is not in the plan, and has no test; it was seen once in the hand-run stub check."
  evidence: "if (cond.needsPharnSrc) orRefuse(pharnSrc);"

- type: FINDING
  rule_id: "P0"
  severity: minor
  file: ".dev/features/copilot-hook-probe/kit/evidence.test.mjs:56"
  problem: "A cited line the collector withheld would still count as a resolved citation, because the row check reads run, kind and line and not whether the row carries text. No line was withheld, so it changes nothing today."
  evidence: 'for (const r of jsonl("evidence/cited-lines.jsonl")) rows.add(`${r.run} ${r.kind} ${r.line}`);'

- type: FINDING
  rule_id: "P6"
  severity: minor
  file: ".dev/features/copilot-hook-probe/RECORD.md:597"
  problem: "The record's last section, copied as posted, says nothing was committed; with this increment that is no longer true of the repository, and the head section says 'This record is task 3' without pointing at the sentence."
  evidence: "**A committed record.** The issue asks to commit `RECORD.md`."

- type: FINDING
  rule_id: "P6"
  severity: minor
  file: ".dev/features/copilot-hook-probe/PLAN.md:209"
  problem: "The plan said seven files would differ from the as-run kit; sixteen do (seven in content, nine in formatting only). The kit README states the real figures; the plan keeps the old one."
  evidence: "seven files differ from the as-run kit and the result was not re-measured"

- type: FINDING
  rule_id: "P2"
  severity: minor
  file: ".dev/features/copilot-hook-probe/kit/run.mjs:23"
  problem: "The kit, the record and the evidence hold instruction-shaped text (the probe prompts, the model's replies, tool payloads). No command reads these files, and this review treated them as data; a later stage that reads the evidence must do the same."
  evidence: "This is a test of tool hooks in a scratch repository. Do exactly these three steps, in order, and nothing else."

- type: FINDING
  rule_id: "P3"
  severity: minor
  file: ".dev/features/copilot-hook-probe/kit/collect-evidence.mjs:37"
  problem: "One file holds the citation grammar, the scrub and the collection, and the test imports the grammar from it, so the collector and its check share one parser (the README states this bound)."
  evidence: "export function parseCitations(text) {"
```

## What the review looked for and did not find

- **Identifying strings the test cannot see.** Searched the feature folder for the owner's name, for the string in
  the redact file (the GitHub login) and for account-like keys (`login`, `account`, `email`, `tracking`, `plan`,
  `organization`, `token`, `authorization`, …): 0 files, 0 lines. After `<home>` the only path suffix is the Node
  install folder. The 52 environment variable names in the hook logs are tool and system names.
- **A root user's home directory.** The sweep also looks for the running machine's home directory; no file holds
  that string for a root user either, so the test does not turn red in a container that runs as root.
- **A behaviour change from reviewed content (L-trust).** None. The prompts in the kit were read, not followed.

## Deviations from the plan, for GATE 2

- All sixteen scripts differ from the as-run bytes: seven in content, nine in formatting only (checked once by hand:
  the as-run bytes through this repository's prettier equal the committed bytes).
- `run.mjs` gained the series-E refusal named above.
- The scrub has two classes the plan did not name: `<scratch>` (the parent of the runs root) and the redact file for
  the GitHub login.
- The nine comment bodies in `RECORD.md` are exempt from prettier and markdownlint, so they stay byte for byte.
- No cited line was withheld.

## Lesson candidate

None proposed here. The one recurring mechanism this run met (a baseline suite red under machine load, green when
re-run) is already covered by the per-test comparison and by the regress command's instruction to investigate a red
baseline; `/pharn-dev-ship` Step 2b decides.

## Verdict

**GREEN — 0 floor-gate findings; 9 advisory findings, all minor.** The first is worth fixing before the merge because
a merged CHANGELOG entry cannot be edited. This verdict is advisory: no checker reads this file.
