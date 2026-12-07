# CORE-540 decision record — what an outside checker may read as "this SPEC was approved"

- **Status:** decided 2026-12-07. The user delegated every decision of epic CORE-493 to its orchestrator ("you make
  all decisions, do not ask me"), so the decision below is a **model decision made under that delegation**, never a
  human approval. It is the orchestrator's D2 (2026-12-07, delegated). Nothing is built here.
- **Paired with pharn-ci CORE-472.** CORE-472 asks the same question from the reader's side and has two decisions:
  decision 1 (which contract pharn-ci reads) and decision 2 (what counts as approved). **Both were made by the
  orchestrator under the owner's delegation** as D1 and D2, and this record writes D2 down for pharn-oss. CORE-472 is
  a pharn-ci ticket; its own record (`product/DECISIONS.md` in pharn-ci) is written there, under CORE-473.
- **Grounded at:** `origin/main` `555d4277` (SKILLS_VERSION 7.35.0). Every `file:line` below was read at that commit in
  this increment. The tickets' line numbers are from `072f34ce`; where one moved, the live one is cited.
- **Beside this file:** `PROTECTED-FOLLOWUPS.md` holds the prepared `pharn/LIMITS.md` §1d text. `PLAN.md` only declares
  this increment's writes-scope.
- **Labels:** **[S]** read in this repository at `555d4277`; **[L]** read in Linear on 2026-12-07; **[C]** read in a
  local pharn-ci checkout at `6062fe4d`; **[D]** decided here, not built. No check marked [D] exists yet (L2).

## 1. The problem in five facts

1. **`state: Approved` and its pin are lines the agent writes.** `/pharn-spec` Step 5 sets `state: Approved` and
   `spec_content_hash:` to the value `check-spec.mjs --hash` prints (`.claude/commands/pharn-spec.md:360-376`) [S]. Every
   downstream gate reduces to that enum plus hash equality: `check-spec-approved.mjs` is "the deterministic
   APPROVED-INPUT GATE for /pharn-plan" over `state === "Approved"` and the pin (`pharn/floor/check-spec-approved.mjs:2-8`)
   [S]. `pharn/LIMITS.md` §1d names the consequence: "Approved" is forgeable at the write surface, and the hash "never
   proves a _person_ set the pin" (`pharn/LIMITS.md:59-67`) [S].
2. **The only approver ever recorded is the model.** `approved_by` may hold one value, `model`
   (`APPROVED_BY_ENUM = ["model"]`, `pharn/floor/check-spec.mjs:193`; refused otherwise at `:417-423`) [S]. A human
   approval "carries no key at all", and absence is not detected: a model-approved SPEC without the key passes
   (`:190-192`) [S]. The key sits in the frontmatter, outside the body hash
   (`pharn/pharn-contracts/spec-template.md:133`) [S].
3. **`state` is reset after the fact.** A `/pharn-loop` stop that is not green edits the frontmatter back to
   `state: Draft`, `spec_content_hash: ""` and removes `approved_by` (`.claude/commands/pharn-loop-close.md:17-35`) [S].
   SPECs of shipped features read `state: Draft` in pharn-ci's repository [L]. So `state` cannot be read as "a person
   agreed to this".
4. **`/pharn-spec` writes one file.** Its `writes:` is `["pharn/features/<name>/SPEC.md"]`
   (`.claude/commands/pharn-spec.md:23`) [S]. `/pharn-test` writes the AC test files and the lock
   (`.claude/commands/pharn-test.md:25`) [S]. Nothing at `555d4277` writes a contract an outside reader could take.
5. **pharn-ci promises not to read PHARN's artifacts.** "pharn-ci does not need PHARN installed and does not read its
   artifacts" (pharn-ci `README.md:238` at `6062fe4d`; the ticket cites `:226`) [C]. It wants a rule "an agent pull
   request must carry an approved spec" (CORE-472, CORE-477) [L], and needs to know what it may trust.

## 2. The decision

### D-1. Approval by review (CORE-540 option 2)

The approval an outside checker may read is **GitHub's record that the SPEC was merged to the default branch before
the build's pull request**, not any field a PHARN run writes. Concretely [D]:

- The **approved part** of the contract `pharn/features/<name>/spec-contract.json` (D3/D4 of the epic brief: `schema`,
  `spec` {`id`, `content_hash`, `path`}, `approval` {`by`}, `criteria` [{`id`}]) is merged **together with** the pinned
  `SPEC.md`, in a **spec pull request**, before the build.
- The **build pull request** may only **add** the completed part (`tests`, `pinned`, `scope`). The approved part on its
  head must equal the approved part on its base.
- pharn-ci's check (CORE-473/CORE-477, pharn-ci's to build): read the contract at the build PR's **base** commit; the
  approved part must be present there and unchanged on the head. That is a deterministic comparison of two committed
  files, which the agent cannot satisfy by writing a field.

Options 1 (nothing new: `approved_by: model` read as model-approved, everything else "not stated") and 3 (a signature
over the hash with a key the agent does not hold) were not chosen: 1 gives pharn-ci nothing to trust, and 3 is heavy to
set up for what review already records. Option 1's reading survives inside D-3: the contract's `approval.by` says
`model` or `unstated`, and never more.

### D-2. The fallback where spec and code are one pull request: a label from a reviewer who is not the author

When the approved part is not on the base (spec and code in one PR, which is what every `/pharn-loop` run produces,
§4), the other route is a label applied by a reviewer who is **not the pull request's author**, read the way pharn-ci
already reads its accept label: from the PR's issue events, ignored when they cannot be read
(pharn-ci `packages/action/src/accept-label.ts`, `applyAcceptLabel`, `MAX_EVENT_PAGES = 10`) [C]. The label's name and
its policy key are pharn-ci's to choose under CORE-477 [D].

### D-3. The contract never says a person approved

`approval.by` ∈ {`"model"`, `"unstated"`} [D]. It reads `model` only when the SPEC carries `approved_by: model`, i.e.
under `/pharn-spec --model-approve` (`.claude/commands/pharn-spec.md:355`) [S]; otherwise `unstated`. A person's
approval is never written into the contract, because a run-writable file cannot carry it (fact 1): it lives in
GitHub's merge and review record (D-1) or in the label event (D-2). **`approved_by: model` is never presented as a
person's sign-off** (`.claude/commands/pharn-spec.md:357`) [S]: in the contract it means "a model approved its own
SPEC", and pharn-ci must render it so.

### D-4. A solo developer gets the spec checks at warn level, never block

A developer who works alone and opens the pull request under their own account has no reviewer who is not the author,
so D-2 cannot help them, and D-1's merge record shows only that they merged their own spec. For them the spec checks
run at **warn** level, and a missing approval route **never blocks** [D]. pharn-ci cannot detect "works alone"; the
rule it implements is: the approval requirement fails closed to **warn** by default, and **block** is an opt-in for a
team that has a second reviewer. A team that opts into block and has neither route met is blocked; a solo developer
who leaves the default is warned and merges.

## 3. The ticket's three open points, settled

### (1) What sits on the default branch

The **approved part of `spec-contract.json`** (D4: `schema`, `spec`, `approval`, `criteria`) **and `SPEC.md`**, merged in
the spec pull request [D]. pharn-ci reads the contract, never `SPEC.md` (fact 5). The binding between the two is
PHARN's, not pharn-ci's: CORE-538's writer derives the approved part from the SPEC's pin, and its completer refuses
when the approved part on disk differs from what the SPEC pin yields (epic brief D4) [D]. pharn-ci cannot recompute the
SPEC's body hash without PHARN's body extraction, and does not try; that `spec.content_hash` equals the SPEC's pin is
agreement between two run-writable files (`pharn/LIMITS.md` §9, `:849`) [S].

**Proposed to pharn-ci (CORE-477), not decided here:** treat the file at `spec.path` as part of the approved part by
**blob identity** (its git blob id on head equals that on base), with no parsing. That keeps pharn-ci's promise not to
read PHARN's artifacts, and catches a build PR that edits the SPEC body, which PHARN's own floor catches only inside a
run (`check-plan-spec-agree.mjs`, `.claude/commands/pharn-build.md:135`) [S].

### (2) What the build pull request may add

Only `tests`, `pinned` and `scope` [D]. These are written at `/pharn-test` from the lock (and, for `scope`, by CORE-539
from the plan), **after** approval, and cannot be merged first: a test written before the build fails, by design
(the red run, `pharn/pharn-contracts/ac-tests.md`) [S]. They are therefore **the agent's own record, not a person's
approval**: they say what the run claims it tested, pinned and scoped. pharn-ci's docs must say so (CORE-472 decision
2, option 1's note) [L]. A reviewer of the build PR sees them; nothing records that one read them.

### (3) Who pins a draft

**The pin is written in the spec pull request, before the merge** [D]. When the person approves at `/pharn-spec` Step 4
("Render + HALT for explicit human approval", `.claude/commands/pharn-spec.md:302`) [S], Step 5 pins the SPEC and (after
CORE-538) writes the approved part; both are committed to the spec PR. A review that asks for a change sends the SPEC
back to `Draft` with the frontmatter edit Step 5 already uses for that (`state: Draft`, `spec_content_hash: ""`,
`.claude/commands/pharn-spec.md:387`) [S]; after the edit it is approved and pinned again, in the same PR. The merge then lands exactly the hash the reviewer saw.

The other option, "merging counts as approval and a floor step writes the hash afterwards", is rejected:

- `/pharn-plan` takes only a pinned SPEC (`.claude/commands/pharn-plan.md:146`, `check-spec-approved.mjs`) [S], so the
  hash must exist before the build anyway.
- A floor step after the merge is a **write to the default branch that no one reviewed**: it needs a direct push (a
  bypass of the review it claims to record) or a second PR, and the hash it writes was computed by a machine after the
  person's last look.
- A `Draft` merged with an empty hash has **no approved part** (CORE-538 writes it at the pin), so pharn-ci finds nothing
  to read as approved. A spec PR from CORE-541 (spec-draft-pr) that is merged as `Draft` therefore does not satisfy D-1;
  CORE-541 must pin in its PR before the merge [D].

## 4. Which stages need the SPEC on the default branch

- **Required:** the build pull request must be **opened after** the spec PR merged, so its base holds the approved part.
  That is the only moment pharn-ci looks [D].
- **Recommended:** run `/pharn-plan` only after the spec PR merged. A review change re-pins the SPEC, and every stage
  after the pin re-checks it and refuses a drifted one: `/pharn-plan` (`.claude/commands/pharn-plan.md:146`),
  `/pharn-grill` (`.claude/commands/pharn-grill.md:147`), `/pharn-test` (`.claude/commands/pharn-test.md:88`) and
  `/pharn-build` (`check-plan-spec-agree.mjs`, `.claude/commands/pharn-build.md:135`) [S]. Planning before the merge
  risks redoing every stage from `/pharn-plan` on.
- **`/pharn-ship`** fits: it ends its turn at GATE 1, the SPEC approval (`.claude/commands/pharn-ship.md:91`, `:191`)
  [S]. The person opens and merges the spec PR there, then resumes. How the resumed run gets a branch whose base holds
  the merge is a workflow question for CORE-541, not settled here.
- **`/pharn-loop`** does not fit and is not changed: it starts at intent and always creates a fresh feature directory
  (S2, `.claude/commands/pharn-loop.md:339-341`), approves its own SPEC, and commits everything once
  (`:251-254`) [S]. Its PR is one PR with `approval.by: "model"`. The human gate is the draft pull request
  `loop-publish.mjs` opens and never merges (`pharn/floor/loop-publish.mjs:9-13`) [S]; for pharn-ci that is D-2's label
  route, or warn (D-4).

## 5. The cost, and the opt-out

- **Cost for a solo developer:** two pull requests per feature (spec, then build), and a wait between them; with no
  second reviewer, the spec PR's merge record says only that they merged their own spec.
- **Opt-out:** keep spec and code in one PR. pharn-ci then runs the spec checks at warn level (D-4), and the PR is
  never blocked for a missing approval. PHARN writes the same contract either way: the two-PR flow is a choice of how
  to merge, not a PHARN mode, and no PHARN check enforces it.

## 6. What this record does not prove (P0)

- **GitHub's merge record is outside PHARN's floor.** For PHARN the review route is **advisory**: no hook,
  content-hash or enum check in this repository sees a merge or a review. It is **deterministic only inside pharn-ci's
  check**, and only for what that check compares: the approved part present on the base and unchanged on the head.
- **"On the base" proves a person reviewed it only as far as the default branch's protection does.** A direct push, an
  admin merge by a bypass actor, or a branch rule with no required review puts the contract on the base with no review.
  This repository is itself an example: its owner is the review ruleset's bypass actor (`CLAUDE.md`, hard constraint 1)
  [S]. pharn-ci's docs must state that the record is worth what the branch protection is.
- **An agent that holds a merge-capable token is a person, to GitHub.** If the session holds the user's credentials,
  the agent can open a pull request, apply a label or merge as that user. `/pharn-loop`'s isolation check covers its
  own run only; an interactive session holds whatever the user's shell holds (`pharn/LIMITS.md` §6, §7) [S].
- **The completed part is not approved by anyone** (§3 (2)). Approval by review covers the spec id, its hash and the
  criteria ids, never the tests, pins or scope.
- **The contract's agreement with `SPEC.md` and the lock is agreement, not provenance** (`pharn/LIMITS.md` §9) [S]:
  CORE-538's floor writer makes the bytes deterministic, and that is all it makes them.
- **`pharn/LIMITS.md` §1d stays true inside a run.** Nothing here changes what `state: Approved` proves to PHARN's own
  stages; it adds a record outside the run for a reader outside the run.

## 7. What pharn-ci must do (for the orchestrator to pass on)

- **CORE-473** — adopt `pharn/floor/spec-contract.v1.schema.json` (authored first in pharn-oss by CORE-538, epic brief
  D1) byte for byte into pharn-ci's `schema/`, under the file name **`spec-contract.json`** at
  `pharn/features/<name>/` with `"schema": "spec-contract/1"` (D3). The drift check against pharn-ci's published copy,
  and "pharn-ci's reader accepts a fixture", are deferred to CORE-473 because no reader exists yet (epic brief D1).
  Record CORE-472's two decisions in pharn-ci's `product/DECISIONS.md` as made by the orchestrator under the owner's
  delegation.
- **CORE-477** — the approval rule: D-1 (approved part on the base, unchanged on the head), else D-2 (the label by a
  non-author), else warn; block only where a team opted in (D-4). Render `approval.by: "model"` as "approved by a
  model", never as a person's approval (D-3). Consider the blob-identity check of `spec.path` (§3 (1)).
- **`README.md` (pharn-ci, `:238` at `6062fe4d`, the ticket's `:226`) — wording proposal:**

  > pharn-ci does not need PHARN installed. It reads one PHARN-independent file when a repository has one, the spec
  > contract (`spec-contract.json`, schema in `schema/`), which PHARN writes and any other tool or a person can write
  > too; it reads no other PHARN artifact. It is useful on its own in any repo with an lcov- or Cobertura-producing
  > test run.

  The reading of approval belongs in pharn-ci's `docs/what-it-proves.md`, not the README: "approved" there means the
  approved part was on the base branch before the pull request (worth what the branch protection is), or a non-author
  applied the label; the tests, pins and scope are the agent's own record.

## 8. Follow-ups in pharn-oss

- **CORE-538 (spec-contract-writer)** — writes the approved part at the pin with `approval.by` per D-3, and the
  completed part at `/pharn-test`; it repeats §6's last two bullets next to the writer.
- **CORE-539 (contract-scope-pin)** — `scope` is part of the completed part (§3 (2)): the agent's record of what the
  plan allowed, not a person's approval. A person-written scope in the approved part is out of v1 (P7: no failure
  asks for it yet).
- **CORE-541 (spec-draft-pr)** — its PR is pinned before the merge (§3 (3)), or it does not count as approved.
- **`pharn/LIMITS.md` §1d** — the prepared text in `PROTECTED-FOLLOWUPS.md`, applied with or after CORE-538 (it
  describes the contract CORE-538 builds; L33).
- **A ticket for the loop's own record:** `.claude/commands/pharn-loop-close.md:469-470` already reports for a human
  that §1d's backstop list should name the Draft revert and the merge review [S]; the prepared §1d text covers the
  merge review.

## What this record may claim (P0)

It records a decision and where the code at `555d4277` supports it. Every check marked [D] is unbuilt until CORE-538,
CORE-539, CORE-541 or pharn-ci CORE-473/CORE-477 merges with its tests; none of them is a floor guarantee today. Line
numbers are of `555d4277` (and pharn-ci `6062fe4d`) and go stale with later commits.
