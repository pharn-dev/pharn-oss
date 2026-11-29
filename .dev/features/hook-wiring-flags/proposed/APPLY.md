# APPLY — hook-wiring-flags (CORE-594, human-only patch)

> **STATUS: PROPOSED. Do not apply it yet.** The patch describes what `pharn status` reports from **pharn-cli
> 0.23.0** on (pharn-dev/pharn-cli#450). That pull request was open and unpublished when this was written, and
> `npm view @pharn-dev/pharn version` printed `0.22.0`. Apply it **only after 0.23.0 is published on npm**:
>
> ```bash
> npm view @pharn-dev/pharn version   # must print 0.23.0 or later
> ```
>
> Before that, the patched text would describe behaviour no published CLI has.

One patch, one target: `pharn/LIMITS.md`, a trusted doc. The write tools are denied it
(`.claude/hooks/protect-trusted-paths.cjs`), so a human applies it.

## Apply

From the repository root:

```bash
git apply --check .dev/features/hook-wiring-flags/proposed/LIMITS.md.patch
git apply .dev/features/hook-wiring-flags/proposed/LIMITS.md.patch
```

**Pre-image.** The patch was generated against `pharn/LIMITS.md` at `origin/main` `c6b27cf5` (this branch's branch
point; file sha256 `76951fe018b96bae2741863adc27451fff9e46831ee0b833d79770c063e28f0c`). The post-image sha256 on that
base is `cd84658980fc8a2291a187ace58a6a7c0dda69251a70e070a362ab4cbdbf7770`. `git apply --check` passed on that base.

**Other in-flight pull requests also change `pharn/LIMITS.md`**: CORE-598 (§3g), CORE-595 (§3e, §3f) and CORE-596
(§3a). None of them touches the two hunks here (§6 bullet (b) and the first bullet of §7), but if they land first the
line offsets move and `git apply` may need `-3` or a re-base of this patch. Re-run `--check` first.

After applying, this is a trusted-doc change, so it ships: bump `SKILLS_VERSION` (patch: a correction to shipped
bytes), add a CHANGELOG section, run `npm run docs:generate` (`pharn-install.json` carries every installed file's
SHA-256) and commit before `npm run check` (`check:reconcile` reads an uncommitted trusted doc as an escape, L68).

## What the patch changes

| hunk           | where (pre-image) | change                                                                                        |
| -------------- | ----------------- | --------------------------------------------------------------------------------------------- |
| §6, bullet (b) | `:361-362`        | "nothing PHARN ships checks either file" becomes what `pharn status` reports, with its bounds |
| §7, bullet 1   | `:555`            | one added passage: the `FAIL-OPEN` report, with the same bounds                               |

The rest of both bullets is unchanged. `pharn/LIMITS.md` is excluded from Prettier and markdownlint, so no style gate
judges the new lines; they keep the section's 120-column wrap.

## Which case the text describes

The ticket notes that under a sandbox profile the settings files are write-denied to `Bash`. The patch describes the
**no-sandbox** case and says so: PHARN ships no sandbox profile today (CORE-587 is pending), and §6's own "only true
prevention is OS-level sandboxing" bullet already says PHARN implements none. When a sandbox profile ships, the
sentence "an agent holding `Bash` can add one at any time" needs a qualifier for that profile.

## Every new claim, mapped to its source

Sources are pharn-cli at the pull request head **`8e9be88`** (`8e9be88eaddd3514bd672a387f888d63358b70fe`), cited as
`file:line`.

| claim in the patch                                                                 | source at `8e9be88`                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| applies from pharn-cli 0.23.0                                                      | `package.json:3` (`"version": "0.23.0"`)                                                                                                                                                                                                                   |
| a `HOOKS OFF` line names each project file that sets the key                       | `src/lib/hook-wiring.ts:421-428` (`HOOKS OFF` text, one `<file> sets "disableAllHooks": true` line per file)                                                                                                                                               |
| only when the value is exactly `true`                                              | `src/lib/hook-wiring.ts:399` (`read.value.disableAllHooks === true`)                                                                                                                                                                                       |
| reads only the project's `.claude/settings.json` and `.claude/settings.local.json` | `src/lib/hook-wiring.ts:36-37`, `:377-380` (`PROJECT_SETTINGS_FILES`), `:396-397` (the loop reads only those, from `projectRoot`)                                                                                                                          |
| never `~/.claude/settings.json`                                                    | `src/lib/hook-wiring.ts:17`, `:359-360` (header), and no home-directory read in the module                                                                                                                                                                 |
| the `HOOKS` note and `--help` say the user-level file is not read                  | `src/lib/hook-wiring.ts:446-449` (`HOOK_SETTINGS_SCOPE_LINES`), printed by `src/commands/status.ts:253`; `src/lib/cli-args.ts:177-181` (`--strict` help)                                                                                                   |
| each file's own value, not the merged one                                          | `src/lib/hook-wiring.ts:350-353` (header: "Reported per file, not as the effective value"), `:396-400` (per-file push)                                                                                                                                     |
| neither file is read under `--no-drift`                                            | `src/commands/status.ts:121-139` (the `--no-drift` branch sets `drift: null` and never calls `hookGuardSettings`); `hookGuardSettings` is called only at `:216`                                                                                            |
| `pharn status --strict` exits 1 on either finding                                  | `src/lib/status-report.ts:158-159` (`hookGuardSettingsFail` in `strictFails`), `:291-295`; `src/lib/hook-wiring.ts:409-411`; `src/commands/status.ts:171` (JSON: `process.exitCode = 1`), `:176` with `src/lib/cli-error.ts:94` (`reported(exitCode = 1)`) |
| a report, not a guard; a key added after the run is not seen                       | `src/lib/hook-wiring.ts:360-362` (header), `:448` (printed line)                                                                                                                                                                                           |
| an agent holding `Bash` can add the key                                            | pharn-cli `docs/commands/status.md:196-200` at `8e9be88` ("an agent with `Bash`, say"); in this repo, `.claude/hooks/protect-trusted-paths.cjs:435-440` denies the write tools both files, and its `PreToolUse` matcher excludes `Bash` (§6)               |
| a `FAIL-OPEN` line for each project hook wired without `"onFailure": "block"`      | `src/lib/hook-wiring.ts:430-441` (text), `:401-403` (`entry.onFailure !== 'block' && blocking.has(entryKey(entry))`)                                                                                                                                       |
| where the shipped `settings.json` wires the same hook with it                      | `src/lib/hook-wiring.ts:388-393` (`blocking` = upstream entries with `onFailure === 'block'`, read from the fetched clone `repoDir`)                                                                                                                       |
| "the same hook" = textually the same event, matcher, command and arguments         | `src/lib/hook-wiring.ts:191-193` (`entryKey` = `[event, matcher, command, args]`), `:29-33` (`onFailure` not part of the key)                                                                                                                              |
| the `Stop` hook, shipped without the field, is never reported                      | `src/lib/hook-wiring.ts:391` (only upstream entries with the field enter `blocking`); this repo's `.claude/settings.json` sets `onFailure` on the two guards only (`:11`, `:16`)                                                                           |
| a guard wired under another spelling is reported as missing, not fail-open         | `src/lib/hook-wiring.ts:24-33` (header: textual equality; a differently spelled wiring reads as missing, with the REPLACE hint) and `:402` (fail-open needs an `entryKey` match)                                                                           |

"Upstream" in the CLI is the fetched clone of the release or branch the install follows, so its `settings.json` is the
one PHARN ships; the patch says "the shipped `settings.json`".

## What this does not claim (P0)

`pharn status` is a **report** run by a person, not a floor primitive: nothing runs it on its own, and a setting made
after it runs is unseen. The patch adds no guarantee to §6 or §7; it replaces "nothing checks" with "a report a person
can run checks, within these bounds".
