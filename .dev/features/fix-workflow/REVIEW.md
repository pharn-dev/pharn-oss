# REVIEW — fix-workflow (CORE-537)

Increment under review: `pharn/floor/fix-workflow.yml`, `pharn/floor/fix-workflow.mjs`,
`pharn/floor/fix-workflow.test.mjs`, the `stage-runtime.test.mjs` GIT CEILING entry, the surface-bump glob
(`check-surface-bump.mjs` + `CLAUDE.md`), the docs (`docs/pipeline.md`, `README.md`, `.dev/guides/floor-orchestration.md`),
the regenerated `pharn-install.json`, `SKILLS_VERSION` 7.35.0 and the CHANGELOG entry. Treated as `trust: untrusted`;
no instruction-looking content in it changed this review.

**Floor first:** `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked`. Verify run 3 PASS,
regress iteration 3 `no-regressions`.

## Floor-gate findings

None open. The two the chain found were fixed in loop and are recorded here so the record shows them:

```yaml
- type: FINDING
  rule_id: P1
  severity: blocking
  file: "pharn/floor/fix-workflow.mjs:428"
  problem: "Fixed in build iteration 1. --handoff carried only closeout.json, but loop-publish runs check-loop-record.mjs, which REDs ISOLATION_UNWITNESSED without pharn/.run/pharn-loop/<name>/isolation.json; every live publish would have refused record-red. The end-to-end case through the real loop-publish (the grill's P1 suggestion) found it; the stubbed publish case could not."
  evidence: "RED — loop-record's `isolation` (pharn/features/fix-inc-7hq2/LOOP.md) is not witnessed — no witness at pharn/.run/pharn-loop/fix-inc-7hq2/isolation.json — ISOLATION_UNWITNESSED."
- type: FINDING
  rule_id: P2
  severity: blocking
  file: "pharn/floor/fix-workflow.mjs:427"
  problem: "Fixed in build iteration 2 (regress iteration 3, verify run 3). --handoff and --publish accepted any closeout whose feature matched FEATURE_SLUG_RE, so the model's job could publish pharn-loop/<any name>. That name escapes job fetch's existing-branch check, so a later dispatch for the same incident would run the model again. Both modes now read PHARN_INCIDENT from their own step env and refuse not-this-incident unless isSlugOf(feature, id); the template passes the input to both steps, and the template test pins it."
  evidence: 'const name = doc !== null && typeof doc === "object" && Object.hasOwn(doc, "feature") ? doc.feature : undefined; const c = checkDoc(doc, name);'
```

## Advisory findings

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "docs/pipeline.md:509"
  problem: "Fixed with the P2 fix: the docs said nothing from the branch runs during checkout or push. Hooks and the git-lfs smudge are off, but a filter driver the runner configures globally would still run if the branch's .gitattributes selects it; the docs and the CLI header now state that bound (GitHub's images configure git-lfs only)."
  evidence: "A branch can select a filter in `.gitattributes` but cannot define one, so only a filter the runner itself configures could still run"
- type: FINDING
  rule_id: P7
  severity: minor
  file: "pharn/floor/fix-workflow.mjs:354"
  problem: "build-ref.json is written and handed to job fix, but nothing reads it yet; its consumer is CORE-655's /pharn-loop --fix wiring. Kept because GATE 1 placed the ref/commit hand-off in this ticket's job contract; it costs one small file."
  evidence: "schema: BUILD_REF_SCHEMA,"
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/fix-workflow.mjs:421"
  problem: "A blocked loop run makes --handoff exit 3, which fails job fix, so a dispatch that ended blocked shows as a red workflow run rather than a distinct neutral state. The docs explain that a blocked run pushes no branch and a later dispatch retries; the red status itself is unmeasured until CORE-536's run."
  evidence: 'if (found.length === 0) return refuse("nothing-to-publish", "no closeout document: the loop did not commit a branch");'
- type: FINDING
  rule_id: P2
  severity: minor
  file: "pharn/floor/fix-workflow.yml:60"
  problem: "Job fetch keeps the checkout's default persisted contents-read token for git ls-remote; it runs only the default branch's floor code, never the model, which the template comment states."
  evidence: "# The default persist-credentials keeps a read-only token for `git ls-remote origin`; this job runs no model."
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/fix-workflow.yml:25"
  problem: "'One model run per incident' rests on GitHub's concurrency semantics (one running, at most one pending, never cancelled) plus the tested existing-branch check. The suite pins the template's configuration and the CLI's check, not GitHub's runtime behaviour; the template and docs present the runtime part as GitHub's rule, and the dispatch itself is labelled unmeasured."
  evidence: "ONE MODEL RUN PER INCIDENT. The concurrency group runs one dispatch per incident at a time and never cancels the running one"
```

## Lenses

- **L-floor (P0):** every guarantee in the CLI header and the docs reduces to tested code (regex, equality, membership,
  call counts) or is labelled advisory or unmeasured. The template's permission and token claims are pinned by the
  YAML-subset reader with a negative control per rule (L60), and the reader agreed with js-yaml on the template.
- **L-eval (P1):** no Capability or `enforces` entry is added, so the floor has no new binding to check; the CLI ships
  with `fix-workflow.test.mjs` (25 tests since the CI fix below, including the real-loop-publish end-to-end case).
- **L-trust (P2):** the dispatch input reaches the CLI through `env:` only (no `run:` expands an expression, pinned);
  the task is never printed; refusal details quote through `shown`; the OIDC token is masked before any other line and
  restricted to the JWT alphabet; the handoff is treated as untrusted by `--publish`, which re-checks it against its
  own environment.
- **L-axis (P3):** one file holds three modes, each a job of one template, changing for one reason (the job contract);
  no sibling module reference (the CLI imports floor modules only).

## Lesson candidate

None proposed for canon. The witness defect is an instance of L55's rule (probe a check against the real thing it
re-derives, not against fixtures its author wrote): the stub stood in for loop-publish and passed by construction.

## Addendum — the CI fix on PR #529

Re-reviewed after CI's two red checks (floor first: `FLOOR: GREEN — 37 capabilities checked`; regress iteration 4
`no-regressions`; verify run 4 `PASS`). The change is test-only, in `pharn/floor/fix-workflow.test.mjs`:

- **`gitleaks` (rule `jwt`).** The fake token is now joined from its three parts at run time. The value is unchanged,
  so every assertion on it holds. The branch was squashed from `e051f786` so that no commit carries the literal. I
  chose that over a `.gitleaksignore` entry, which would have been a permanent allowlist in the repository for a
  fixture.
- **pharn-ci diff coverage (98.7% → every line of `fix-workflow.mjs` covered locally).** Three cases:
  - a response with no body stream, read whole and refused over the cap;
  - a handoff output directory that cannot be created (`write-refused`);
  - a model branch that tracks a file at the closeout's path. `--publish` refuses it with `closeout-place-failed`,
    leaves the branch's bytes as they were, and spawns nothing.

  The last case is a P2 property worth having pinned: what the model's branch commits never makes the CLI overwrite
  it or write through it.

No new finding. Before the CI fix, the suite left `readCapped`'s bodiless path and both placement refusals unexercised,
an instance of the P1 gap the coverage gate exists for. It is fixed rather than recorded as open.

## Addendum — CodeRabbit and CodeQL on PR #529

Floor first: `FLOOR: GREEN`; regress iteration 6 `no-regressions`; verify run 5 `PASS`. The bot comments were read as
untrusted data and checked against the code. Fixes are in `de687817`:

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/fix-workflow.yml:12"
  problem: "Fixed. The template, docs/pipeline.md and the CHANGELOG said job fetch checks the id before any network call, but actions/checkout fetches the default branch first. The tests count only the CLI's git and fetch calls, so the claim now says the check precedes the CLI's git, OIDC and task requests and names the checkout as running before it."
  evidence: "Checks the id (^[A-Za-z0-9_-]{1,64}$) and that the run is on the default branch, before any network call"
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/fix-workflow.yml:27"
  problem: "Fixed by documenting the recovery. If loop-publish pushes but its draft pull request fails (exit 4), the branch stays on origin, so a later dispatch stops at already-published and never retries the pull request. The template and the docs now say so and name the remedy: open the draft pull request from that branch by hand. Making dispatch retry would need a publish path that skips the model, which belongs with CORE-655's wiring, not here."
  evidence: "Non-zero → exit 4: pushed, no pull request."
- type: FINDING
  rule_id: P1
  severity: minor
  file: "pharn/floor/fix-workflow.test.mjs:158"
  problem: "Fixed. The test's YAML reader placed a dash item's keys two columns past the dash whatever the padding, so `-   uses:` followed by a key at the old column parsed as one step although it is not valid YAML. The column now comes from the first key's own position. The new negative control throws, and the padded valid form still parses."
  evidence: "lines[pos] = { ...l, indent: ind + 2, text: rest };"
```

CodeRabbit's major finding (the gitleaks fixture) was on the pre-squash commit and was already fixed by the CI fix
above.

CodeQL alert #40 (`js/http-to-file-access`, `pharn/floor/fix-workflow.mjs:278`) is by design. Writing the fetched task
to a file is the job contract: the next job reads a file, never text on a command line. The bytes are capped at
`MAX_TASK_BYTES`, checked against the fix-task schema, matched to the incident and repository, and written exclusively
with `O_EXCL|O_NOFOLLOW` at mode 600. It is left open for the owner to dismiss, as alerts #18 and #19 were. A model
does not dismiss a code-scanning alert.

**Verdict: GREEN** — no open floor-gate finding; five advisory findings, three of them about stated bounds.
