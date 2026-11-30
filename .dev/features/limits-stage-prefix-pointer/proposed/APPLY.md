# APPLY — limits-stage-prefix-pointer (CORE-598, human-only patch)

One patch, one target: `pharn/LIMITS.md` §3g, the sentence that said how much smaller a `pharn-stage` first request
is than a `general-purpose` one "is not measured in this document". The 2026-11-23 benchmark did measure it. The
patch replaces that sentence with the figure, a cite to the record and the record's own bounds. `LIMITS.md` is a
trusted doc. `.claude/hooks/protect-trusted-paths.cjs` denies the write tools on it, so the agent drafts the patch here
and a human applies it.

## Apply

From the repository root, on a tree whose `pharn/LIMITS.md` has sha256
`76951fe018b96bae2741863adc27451fff9e46831ee0b833d79770c063e28f0c` (main at `c6b27cf5`, 7.29.0):

```bash
git apply .dev/features/limits-stage-prefix-pointer/proposed/LIMITS.md.patch
```

Expected post-image sha256: `d94e4bdb5467f74f1f7176b9f878b168ae6ed1e2e1614ea5012c7f96be9e225a`. `git apply --check`
exited 0 on main at `c6b27cf5`. Applying the patch with `patch -p1` to a copy of that file gave the post-image hash
above. So did the exact-string apply script used for this PR, run on a scratch copy.

Then run `npm run docs:generate` (`pharn-install.json` records the SHA-256 of every installed file, `LIMITS.md`
included, so `docs:check` stays red until it is regenerated), bump `SKILLS_VERSION` (patch) and add the CHANGELOG
entry.

## The figure and bounds, checked against the record

Every number is in `.dev/measurements/stage-agent-benchmark-2026-11-23.md`:

| Claim in the patch                                           | Where the record says it                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------- |
| 33,011 tokens against 60,207, plan and grill agents          | headline bullet (line 13); §4 table, plan and grill           |
| same project instruction files and memory index in both      | headline bullet (lines 13–14)                                 |
| 45.2% smaller (33,011 / 60,207 = 54.83%)                     | headline bullet (line 14)                                     |
| gap 27,196 in four of the five shared stages, 27,212 in spec | §4 "What can be attributed"                                   |
| n = 1 per arm                                                | status line; §6 first bound                                   |
| one project                                                  | §1 setup: both arms on the same measured project base         |
| a one-line doc-comment feature                               | headline bullet (line 11); §6 "replaces one doc-comment line" |
| Claude Code 2.1.328                                          | §1 setup table, both arms                                     |
| "measured once per type on 2026-11-23"                       | title and §1 (both runs on 2026-11-23)                        |

The ticket gave the same figures (33,011, 60,207, 45.2%, the four bounds). They were checked against the record
above, not copied from the ticket.

## What it does not claim (P0)

It is a measurement with n = 1, not a guarantee. The text states that it gives no mean and no spread, and that it
does not carry over to another project's instruction files or another Claude Code build. The figure is for the
first request only. The record shows that the later requests of the two arms mixed the agent type with different
work (§4, §6), so the patch quotes none of the later sums.
