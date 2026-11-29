# PROTECTED-FOLLOWUPS — fix-entry-decision (CORE-533)

Prepared text for two trusted docs the agent may not write (`.claude/hooks/protect-trusted-paths.cjs`, hard constraint 1):
`pharn/THREAT-MODEL.md` and `pharn/LIMITS.md`. **Nothing here is applied by this increment.** Each block is a draft for
the PR named beside it, which applies it through a user-run patch script. The decisions behind it are in `DECISION.md`.

## Rules for the PR that applies a block

1. **Apply it in the PR that builds what it describes, never earlier.** A block describes behaviour CORE-534 or
   CORE-535 builds; landed before that, every sentence is a false present-tense claim (L33).
2. **Re-check every sentence against your own build before applying it** (L37, L64). The drafts were written from the
   decisions and from the code at `455f9d9b`; names marked `<…>` (a version, a stop reason, a reason code) are filled
   from the build. A sentence the build does not support is cut or corrected, not kept.
3. **Hand over the patch script only after your verify has passed** (L68, L88), so the human's write lands outside the
   build's anchor-to-verify window.
4. A trusted-doc edit is product surface: bump `SKILLS_VERSION`, run `npm run docs:generate` (it rewrites
   `pharn-install.json`), and re-measure `.dev/floor/stage-load-budget.test.mjs` (CONTRIBUTING, "Editing product
   commands"), since stages load these docs.
5. Neither doc is touched by both PRs at the same anchor; if CORE-535 lands first, its blocks do not depend on
   CORE-534's.

Anchors below quote the current text at `455f9d9b`. Re-read them live: a later PR may have moved them.

## CORE-534 (loop-fix-entry) — the fix run

### T1. `pharn/THREAT-MODEL.md` §2 — a new surface 11

Anchor: after item 10 (its last sentence ends "are in" followed by `pharn/LIMITS.md §6`), before the `---` that closes §2.

```text
11. **a fix task** (`/pharn-loop --fix <task-file>`, <X.Y.Z>) — a structured document from a hosted service
    (pharn.dev), whose strings come from a stack trace in somebody's production. It is one step further from the
    user than the prose `/pharn-spec` structures: the person who runs the loop did not write it and may never read it.
    Its paths, function names and error class name are attacker-influenced text of a limited alphabet. The run reads
    it only after `<task checker>` accepts it (a closed schema `fix-task.v1.json` at every level, size caps, a grammar
    for every string, no backtick and no line break), and a deterministic renderer, never the model, copies its values
    into ONE fenced block of the SPEC tagged as untrusted data. No field is executed, and no field names a file to
    write: the writes-scope still comes from the plan's `## Files` (surface 10). Only the checked incident id leaves
    the run, as the SPEC's `incident:` line and the commit's `Pharn-Incident:` trailer. What remains is §5's
    fix-task channel.
```

### T2. `pharn/THREAT-MODEL.md` §3 — a new table row

Anchor: after the `plan as write-scope input` row.

```text
| fix task | the task is checked before any model reads it (closed schema, caps, per-string grammar); its values reach the SPEC only through a deterministic renderer, inside one fenced block tagged untrusted; criterion 1 is rendered by the floor; only the checked incident id reaches the commit | enum/regex membership (the task checker) + content-hash (the task's sha256 in the entry witness, re-checked at the closeout) |
```

### T3. `pharn/THREAT-MODEL.md` §5 — a new residual (7)

Anchor: after residual (6), whose last sentence ends "the added criteria are named in the commit message and" followed
by `RUN-REPORT.md`, and before the sentence beginning "The quantifier is corrected in the heading".

```text
(7) The **fix-task** channel (<X.Y.Z>): a `--fix` run's SPEC carries the task's paths, names and class
inside a fenced block, and the model reads it to find an input that reaches the reported frame. A value that passes
the grammar can still be worded to steer the model: the fence is enforced by the model that may be compromised
(`pharn/LIMITS.md §1b`). The floor holds the task's shape, that criterion 1 is the floor's fixed sentence, that the
regression test failed before the build, and that only the checked id reaches the commit. It does not hold what the
model does with the block. The run's other proof of cause, that the regression test failed naming the reported class
and file, is a text match over the project's own test output, and the test's code can print that text itself
(`pharn/LIMITS.md §9`).
```

### T4. `pharn/LIMITS.md` §1d — a bullet after the `amend-spec` bullet

```text
- **A fix run (`/pharn-loop --fix`, <X.Y.Z>) approves its own SPEC too.** The SPEC is written from a checked fix task
  and approved with `--model-approve`, so this section's residual applies unchanged. Two things narrow it: criterion 1
  ("the reported error class is no longer raised at the reported frame") is rendered by the floor, so the model can
  add at most two criteria (the quick cap) but cannot reword what the run must prove; and the run's result reaches
  GitHub only as a draft pull request that a person decides on. Neither makes the approval a person's.
```

### T5. `pharn/LIMITS.md` §9 — a bullet before `- **Those commands run with your environment.**`

```text
- **"Failed for the reported reason" is a text match (<X.Y.Z>, `--fix` runs only).** For the regression test only,
  the red run also records whether that test's own failure messages name the reported error class and a stack frame
  in the reported file, with the sha256 of the messages it read (`ac-tests-lock/7`). The match is literal, over the
  messages the project's reporter wrote, so it inherits this section's bound: the test's code can print the class and
  a frame itself, and then the match passes. It catches a test that fails by accident, never one written to pass the
  check. A results format with no per-test messages (`pharn-json`) cannot answer, and the run stops blocked
  (`<stop reason>`) rather than passing.
```

### T6. `pharn/LIMITS.md` — a new §12

Anchor: after §11, at the end of the file, preceded by `---` as the other sections are.

```text
## 12. An unattended fix run proves a red reproduction, not a fix

`/pharn-loop --fix <task-file>` (<X.Y.Z>) is a `--quick` loop whose SPEC is written from a structured fix task
(`pharn/THREAT-MODEL.md §2`, surface 11). What it can do, and what it cannot:

- **It can:** refuse a task that fails its schema before any model reads it; write a regression test for the reported
  error, require it to fail before the build, and record that failure (§9); build a change that makes that test pass
  under the same gates as any quick run; and commit the result to a new local branch whose commit names the checked
  incident id, and nothing else from the task.
- **It cannot:** see the request that failed in production. The task holds no input and no message, so the model has
  to find an input that reaches the reported frame, and when it cannot, the run stops blocked (`<stop reason>`) and
  commits nothing. How often a model can is not measured until <CORE-536's record>.
- **It cannot prove the fix is the fix.** A passing regression test shows the reported class is no longer raised on
  the input the model found. Another input can still reach the same frame, and the reason check that ties the red run
  to the report is a text match (§9).
- **It runs on the checkout it is given.** The task's production commit is recorded data; the loop does not check it
  out. A moved line still matches, because the reason check reads the file, not the line; a renamed or deleted file
  cannot be reproduced and the run stops blocked.
- **The approval is a model's** (§1d), and the incident trailer is a claim anyone who can push can write: it links a
  change to an incident and loosens nothing.
```

## CORE-535 (loop-publish) — the publish step

### T7. `pharn/THREAT-MODEL.md` §2 — a new surface 12

Anchor: after item 11 (T1), or after item 10 if CORE-535 lands first, then renumbered by the later PR.

```text
12. **the publish step's input** (`pharn/floor/loop-publish.mjs`, <X.Y.Z>) — a step that runs no model, holds a
    token that can push a branch and open a pull request, and acts only on a finished run's closeout document. That
    document and the branch are run-writable state: a compromised run can leave a branch whose content it chose and a
    closeout that names it. What bounds the step is what it refuses and what it never does: it pushes only the one
    branch a green closeout names, in the `pharn-loop/` grammar, opens the pull request as a draft with no option to
    turn that off, never merges, never force-pushes, and refuses to run while a model session's run markers are
    present. The person who reviews the draft is the gate.
```

### T8. `pharn/LIMITS.md` §6 — a sub-bullet in the isolation bullet

Anchor: inside the bullet "An unattended `/pharn-loop` refuses to start without evidence of a sandbox (7.1.0), and that
is all it does.", before its last sub-bullet, which begins "`/pharn-ship` runs no such check".

```text
  - **The model never holds a push token; the publish step does (<X.Y.Z>).** `/pharn-loop` pushes nothing, and
    the optional publish step (`pharn/floor/loop-publish.mjs`) runs after the model has stopped, with its own token.
    Inside GitHub Actions this check does not enforce that split: `GITHUB_TOKEN` is not counted there (7.3.0, so that
    `env:GITHUB_ACTIONS` stays usable), and the git probe reads only `credential.*helper`, not a token a checkout step
    stored as an `http.<url>.extraheader`. So in CI the model's job holding no push token is the workflow's property —
    its `permissions:`, a checkout with `persist-credentials: false`, and no token in the step's environment — and
    not a PHARN floor check. `GH_TOKEN` is still counted everywhere.
```
