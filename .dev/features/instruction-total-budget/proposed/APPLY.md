# APPLY — instruction-total-budget (human-only patch, Linear CORE-595)

> **STATUS: PENDING.** Apply after GATE 1 and **before** `/pharn-dev-build` Step 0 (see "When").

One patch, to one trusted doc the agent may not write: `pharn/LIMITS.md` §3e (the total cap beside the growth budget,
and what a dropped key means for each) and the last sentence of §3f (accumulated growth is bounded only by the total
cap, where a project sets one). `protect-trusted-paths.cjs` denies the Write/Edit surface on this path (fix #2), so a
human applies it.

## When (lessons L68, L88)

**Before `/pharn-dev-build` Step 0**, which anchors the reconciliation epoch. The agent then commits the doc on its own,
so it is part of the committed base the build anchors on. Applied after the anchor, `/pharn-dev-verify`'s `reconcile`
gate would read it as an escape (`denied_by: protect-trusted-paths.cjs`) and verify would FAIL: reconcile reports what
changed, never who changed it. The apply script refuses while an epoch is open
(`pharn/.run/reconcile/baseline.json` exists), so an apply after the anchor fails loudly instead of landing in the window.

## Apply

Either the script the orchestrator hands over (it checks the pre-image sha256 and prints the post-image sha256), or,
from the repository root:

```bash
git apply .dev/features/instruction-total-budget/proposed/LIMITS.md.patch
shasum -a 256 pharn/LIMITS.md
```

- pre-image sha256: `76951fe018b96bae2741863adc27451fff9e46831ee0b833d79770c063e28f0c` (origin/main `c6b27cf5`)
- post-image sha256: `0d60ca4d4c3563b94d60708e249d9522d87e9be11d92af04953fc4d396cfbf46`

The patch names no `SKILLS_VERSION`, so a renumber when `origin/main` is merged needs no second patch.

## Afterwards (the agent)

Verify the post-image bytes, commit `pharn/LIMITS.md` alone, then run the build, whose `npm run docs:generate`
regenerates `pharn-install.json` (it carries the doc's sha256).
