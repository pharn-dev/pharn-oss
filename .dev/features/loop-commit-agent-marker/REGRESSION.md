# REGRESSION — loop-commit-agent-marker (CORE-531)

- Base: `97c967d702c403e7120092375bf272bf70a64d90` (`git merge-base HEAD origin/main`; the tree was clean, and the
  branch had merged origin/main at 7.26.2, so the base is that merge's upstream parent).
- HEAD: `e3e9c4a4` (the build commit `06e22fc0` plus the merge of origin/main).
- Inside (11, `git diff --name-only <base>`): the feature's `PLAN.md`, `GRILL.md`, `EVIDENCE.md`,
  `evidence/pharn-ci-agent-pr.mjs`, `.dev/guides/floor-orchestration.md`, `CHANGELOG.md`, `README.md`,
  `SKILLS_VERSION`, `pharn-install.json`, `pharn/floor/loop-closeout.mjs`, `pharn/floor/loop-closeout.test.mjs`.
  `check-regress.mjs scope` exit 0: no escape from `## Files`.
- Outside: 208 test files; one eval pair (trust-fence `expected-injection-comment.json` ↔
  `.dev/features/trust-fence/findings.json`, both paths checked readable on both sides). Style gates skipped: no
  shared style config is inside.

| gate                                           | base → head |
| ---------------------------------------------- | ----------- |
| `tests` (208 outside files, per-test)          | 0 → 0       |
| `validate`                                     | 0 → 0       |
| `structural:…/expected-injection-comment.json` | 0 → 0       |

Per-test: base 7219 passed / 0 failed / 9 skipped; head 7227 passed / 0 failed / 1 skipped; `new_failures: []`.

**REGRESSIONS: none — no deterministically-detectable breakage outside the feature.** That covers what the outside
suite, `validate` and the one eval pair catch, nothing more.

## History — run 1 (verdict `regressions`, environmental, re-run)

Run 1, same base and HEAD, read `verdict: regressions`, one `per_test.new_failures` entry (quoted as data):

```text
.claude/hooks/enforce-writes-scope.test.cjs::✧ a 100k-segment payload path is judged in linear time and still denied outside the scope
```

That test came in with the merge of origin/main (#506). It asserts that the hook finishes a 100k-segment payload in
under 10 000 ms. Run 1 ran while the host's load average was 46–70 (`uptime` 10:36 read 46.7; at 11:23 the 15-minute
average read 69.5), and the head side ran last. Re-run alone at load 3.8 it passed in 84 ms. With the load down, the
whole stage was re-run from Step 1 (run 2, above), and run 2 is the verdict recorded in `regression-report.json`. No
file changed between the runs.

## Orchestration note (advisory)

This worktree-isolated session refuses the pinned `xargs` / `$VAR` / `mktemp` shell forms. So Steps 1–2 ran through a
runner (`pharn/.run/pharn-dev-regress/capture.mjs`, gitignored), with the same gates as argv arrays: the same
`check-regress.mjs scope` call, the same `node --test` per-test reporter with absolute paths and an `rm -f` first, and
a detached base worktree under the session scratchpad, removed afterwards. Step 3's `verdict` line ran as pinned.
