# PROTECTED-FOLLOWUPS — spec-approval-decision (CORE-540)

Prepared text for `pharn/LIMITS.md` §1d, a trusted doc the agent may not write (`.claude/hooks/protect-trusted-paths.cjs`,
hard constraint 1). **Nothing here is applied by this increment.** The maintainer applies it, or the PR named below
hands the maintainer a patch script for it. The decision behind it is in `DECISION.md`.

## Rules for applying it

1. **Apply it with CORE-538 (spec-contract-writer) or after it merges, never earlier.** The text describes
   `spec-contract.json` and its `approval.by` field, which CORE-538 builds; landed before that, its present-tense
   sentences would be false (L33).
2. **Re-check every sentence against the build before applying it** (L37, L64). Fill `<X.Y.Z>` with the version that
   ships the writer. A sentence the build does not support is cut or corrected, not kept. If pharn-ci's CORE-477 has not
   shipped its approval rule, the sentence naming pharn-ci's check stays in the conditional ("pharn-ci's spec check,
   where a repository enables it") or is cut.
3. **If the PR that applies it also runs a build, hand over the patch script only after its verify has passed** (L68,
   L88), so the human's write lands outside the build's anchor-to-verify window.
4. A trusted-doc edit is product surface: bump `SKILLS_VERSION`, run `npm run docs:generate` (it rewrites
   `pharn-install.json`), and re-measure `.dev/floor/stage-load-budget.test.mjs` (CONTRIBUTING, "Editing product
   commands"), since stages load this doc.

The anchors quote the text at `origin/main` `555d4277` (7.35.0), `pharn/LIMITS.md:85-88` and `:101-105`. Re-read them
live: a later PR may have moved them.

## E1. Replace the "Closing the gate itself" sentence at the end of the Backstop bullet

**Current text (replaced), `pharn/LIMITS.md:85-88`:**

```text
  Closing the gate itself needs an out-of-band approval signal the Write tool
  cannot forge (e.g. a `PreToolUse` hook admitting the Draft→Approved transition only against a
  human-supplied signed marker) — that is **harness-layer**, environment-dependent, not expressible in
  markdown methodology. Until an environment supplies it, this stays a named limit, not a guarantee.
```

**Replacement:**

```text
  Closing the gate itself needs an out-of-band approval signal the Write tool
  cannot forge (e.g. a `PreToolUse` hook admitting the Draft→Approved transition only against a
  human-supplied signed marker) — that is **harness-layer**, environment-dependent, not expressible in
  markdown methodology. Until an environment supplies it, this stays a named limit, not a guarantee, inside
  the run. Outside the run, one such signal already exists, and PHARN neither writes nor checks it: the
  repository host's record that the SPEC was merged to the default branch before the build's pull request
  (the next bullet).
```

## E2. A new bullet after "A fix run (7.35.0)"

**Anchor (kept), `pharn/LIMITS.md:101-105`:** the bullet that begins `- **A fix run (7.35.0)** is a model-approved
quick run` and ends `` `Pharn-Incident:` trailer names that id; what the trailer does not say is in §12. ``

**Insert directly after it, before the blank line that precedes "A related bound on the same checker":**

```text
- **Approval by review (<X.Y.Z>)** is what a reader outside the run may take as "this SPEC was approved".
  `/pharn-spec` writes, beside `SPEC.md`, the approved part of `spec-contract.json` (the spec id, its pin and
  the criteria ids) when it pins the SPEC; `/pharn-test` later adds the tests, pinned files and scope. If the
  approved part is merged with `SPEC.md` in its own pull request before the build's, the host's merge and
  review record — which the agent cannot write — shows a person let that spec in, and pharn-ci's spec check,
  where a repository enables it, compares the approved part on the build's base with its head. The contract
  never says a person approved: its `approval.by` reads `model` (under `--model-approve`, never a person's
  sign-off) or `unstated`. Three bounds. That record is outside PHARN's floor: no hook, content-hash or enum
  check here sees a merge or a review, so for PHARN it is advisory, and it is deterministic only inside the
  outside check that compares the two commits. It is worth what the default branch's protection is: a direct
  push, a bypass actor's merge or a rule with no required review puts the contract on the base unreviewed,
  and an agent holding a merge-capable token is a person to the host. And it covers only the approved part:
  the tests, pinned files and scope the build's pull request adds are the run's own record (§9), approved by
  no one. A `/pharn-loop` run puts the SPEC and the code in one pull request, so its SPEC's approval stays a
  model's (this section's residual) until a reviewer who is not the author accepts the draft pull request.
```

## Why these two edits and no others

- E1 keeps the struck claim and true statement of §1d unchanged: inside a run, `state: Approved` still proves an
  un-drifted body and nothing about who set the pin. It only stops the section from implying no signal exists
  anywhere.
- E2 is the one new fact §1d needs once CORE-538 ships: a record a reader outside the run may use, its three bounds,
  and that the loop does not produce it. `.claude/commands/pharn-loop-close.md:469-470` already reports for a human
  that §1d's backstop list should name "the merge review"; E2 covers that half. The Draft revert half is not part of
  this decision and stays a separate item.
