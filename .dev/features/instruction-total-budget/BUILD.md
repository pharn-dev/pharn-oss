# BUILD — instruction-total-budget (Linear CORE-595)

Built from `PLAN.md` (GATE 1 decided by the orchestrator under the user's delegation). `pharn/LIMITS.md` §3e/§3f was
applied by a human (patch-CORE-595-1.py, post-image sha256 `0d60ca4d4c3563b94d60708e249d9522d87e9be11d92af04953fc4d396cfbf46`)
and committed as `97c52828` BEFORE Step 0's anchor, so it sits outside the anchor→verify window (L68, L88).

## What landed

- `instruction-files-core.mjs`: `TOTAL_CAP_KEY`, `EXCEEDED`, `parseTotalCap` (shares one own-property reader,
  `readBudgetKey`, with `parseThreshold`), `setTotal` (the one owner of the total; `reportBody` uses it), reason code
  `submodule-unmeasured`, header section "THE TOTAL CAP".
- `instruction-files.mjs`: `capAt(base)`; `--growth` adds `exceeded`, `total_bytes`, `total_cap`, `total_cap_source` to
  every decided document and refuses `submodule-unmeasured` when a cap is set, the readable total is within it, and the
  set reaches a submodule.
- Tests: 2 core, 6 CLI, 2 through the real verify script. Docs: `pharn-verify.md`, `floor-gates.md`, CONTRIBUTING,
  CHANGELOG 7.30.0, badge, `pharn-install.json` (regenerated; `docs/capabilities/**` and the lessons index unchanged).
- This repo's `pharn.config.json`: `budget.instructionTotalBytes: 40960`. Grill's testability note was taken: the
  acceptance asserts the total fields on a `within` document as well as an `over` one, and `exceeded` order when both
  budgets fail.

## Mutation runs (L60) — each in place, restored from a byte copy, `cmp` clean after

| mutation in `instruction-files.mjs`                | tests run                                           | result        |
| -------------------------------------------------- | --------------------------------------------------- | ------------- |
| `const totalOver = false;` (the cap never decides) | `check-instruction-files` `--test-name-pattern=cap` | 4 of 6 fail   |
| `capAt(head)` (the cap read from the working tree) | CLI `ANTI-GAMING` (3 tests)                         | 1 fails (cap) |
| `capAt(head)`                                      | `stage-verify` `7.30.0` (2 tests)                   | 1 fails       |
| `if (false)` in place of the submodule refusal     | CLI submodule test                                  | 1 of 1 fails  |

The growth-threshold anti-gaming test still passes under `capAt(head)`, as it should: it is the control that the
mutation is confined to the cap.
