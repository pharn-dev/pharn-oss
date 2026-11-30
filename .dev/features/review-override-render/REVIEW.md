# REVIEW — review-override-render (CORE-617)

Floor first: `node pharn/floor/validate.mjs .` → `FLOOR: GREEN — 37 capabilities checked` (exit 0). Everything below
is advisory. Reviewed: `git diff 9467c985..48b0b4a3` — `pharn/floor/render-review.mjs`,
`pharn/floor/check-review-assignments.mjs`, their tests, `render-review-assignments.test.mjs`, and the release
bookkeeping (`SKILLS_VERSION`, `CHANGELOG.md`, README badge, `pharn-install.json`). No instruction-looking content in
the reviewed files steered this review.

## Floor-gate findings

None.

## Advisory findings

```yaml
- type: FINDING
  rule_id: P0
  severity: minor
  file: "pharn/floor/render-review.mjs:255"
  problem: "The line says `--allow-large-target` let the target through, but the renderer only knows the record carries a well-formed field; a hand-edited record (nothing binds a record to its producer, CORE-596) would make REVIEW.md state a flag was passed that never was. The CHANGELOG states the bound ('the line shows what the record says'), the module header does not."
  evidence: "`Total size: the target is ${o.target_bytes} bytes, over the ${o.cap_bytes}-byte total cap; \\`--allow-large-target\\` let it through (the record's \\`total_size_override\\`).`"
```

```yaml
- type: FINDING
  rule_id: P2
  severity: minor
  file: "pharn/floor/render-review.mjs:254"
  problem: "The shape test and the template read `o.target_bytes` / `o.cap_bytes` separately, so an object whose properties are getters could pass the test and print different values; not reachable from the CLI (JSON.parse yields data properties only), reachable only by a caller of the exported renderReview() passing a crafted object."
  evidence: "totalSizeOverrideProblem(o) === null\n        ? `Total size: the target is ${o.target_bytes} bytes"
```

```yaml
- type: FINDING
  rule_id: P3
  severity: minor
  file: "pharn/floor/render-review.mjs:81"
  problem: "The renderer now loads the checker and, through it, the emitter module (child_process imported, never called), so an emitter-only edit now changes what REVIEW.md rendering loads; accepted at GATE 1 for L35 and stated in the header, with the load-graph test pinning no direct child_process import and no spawning call."
  evidence: 'import { totalSizeOverrideProblem } from "./check-review-assignments.mjs";'
```

## The lenses

- **L-floor (P0).** Each claim matches its reduction:
  - The line appears only after a deterministic shape test (enum/regex class), pinned by the AC1 test.
  - Byte identity without the field is pinned by two SHA-256 digests taken from the unmodified renderer before the edit
    (content-hash), and by the AC1/AC3 tests that remove the one added block and compare to the plain render.
  - "One copy of I10" is labelled advisory in the plan. The checker's existing `i10_shape` cases now also assert that
    the exported predicate returns `checkRecord`'s exact reason.
  - The L60 controls were run once by hand in a scratch copy of `pharn/floor/`, and each mutant turned its named test
    red: the line made unconditional (AC2), the shape test skipped (AC3), the line never pushed (AC1), and an inherited
    read (L15).
- **L-eval (P1).** No capability, `enforces` or `rule_id` changed. `validate` is GREEN and agrees.
- **L-trust (P2).** No free text from the field is rendered, fenced or not. The figures are inline only as positive
  safe integers, and a malformed field yields fixed renderer text. The AC3 test asserts that no marker from 15
  malformed shapes reaches the render (`{"toString":1}` included, with its control). The getter note above is the only
  residual, and the CLI cannot reach it.
- **L-axis (P3).** `render-review.mjs` still changes for one reason (how REVIEW.md is rendered). The checker gains an
  export of a test it already owned. No `pharn-contracts` boundary is crossed; both files sit in `pharn/floor/`, where
  floor modules import each other.

## Verdict

GREEN — 0 floor-gate findings, 3 advisory minor findings, for the human to weigh at GATE 2.

## Proposed lesson candidate

None proposed for canon. One candidate surfaced, listed for the human, not carried:

- A worktree with no `node_modules` of its own runs `npm run <style gate>` against the nearest ancestor's install. Here
  that was the main checkout's stale `markdownlint-cli2` 0.16.0, not the lockfile's 0.24.2, and it produced a false
  `lint:md` RED on files this increment never touched (`VERIFY.md`, run 1). It is close to the existing auto-memory
  note about sibling worktrees breaking local gates. Whether it is a repo lesson (a check that the resolved tool
  version matches the lockfile) or a machine-setup fact is the human's call.
