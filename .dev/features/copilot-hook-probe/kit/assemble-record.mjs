#!/usr/bin/env node
// CORE-630 kit: write RECORD.md from the saved comment listing.
//
//   node assemble-record.mjs --comments <listing.json> --scrub-report <evidence/scrub-report.json> --out <RECORD.md>
//
// The record is the nine comments posted on CORE-630 (Task 1/8 to Task 8/8, Record summary), in posting order,
// each body copied as it is: every one already opens with its own `## ` heading and has none below it, so no
// heading level is changed. This script adds the H1, a head section a comment thread did not need, two switches
// that keep prettier and markdownlint off the posted text (prettier would re-indent the quoted JSON payloads;
// the posted text uses a bold line where the linter wants a heading), and a "(line withheld)" mark after any
// citation collect-evidence.mjs could not commit. It runs AFTER collect-evidence.mjs, whose scrub-report.json
// names the withheld lines.
//
// Nothing compares the result with Linear: the bodies come from a listing saved outside the repository. The
// comment ids are printed so a reader can compare. prettier and markdownlint format the head section only.
import fs from "node:fs";
import { recordComments } from "./collect-evidence.mjs";

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
};
const commentsFile = opt("--comments");
const reportFile = opt("--scrub-report");
const outFile = opt("--out");
if (!commentsFile || !reportFile || !outFile) {
  console.error("usage: node assemble-record.mjs --comments <listing.json> --scrub-report <scrub-report.json> --out <RECORD.md>");
  process.exit(2);
}
const listing = JSON.parse(fs.readFileSync(commentsFile, "utf8"));
const nine = recordComments(listing);
const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));

// The nine delivery tasks: the comments after the record, each headed "## To deliver N of 9: <title> (<slug>)".
const tasks = [...listing.comments]
  .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
  .slice(9)
  .map((c) => /^## To deliver (\d) of 9: (.*) \(([a-z0-9-]+)\)\s*$/.exec(c.body.split("\n")[0]));
if (tasks.length !== 9 || tasks.some((m) => !m)) {
  console.error("assemble-record: the listing does not hold nine `To deliver N of 9: … (slug)` comments after the record");
  process.exit(1);
}

let bodies = nine.map((c) => c.body.trim());
for (const w of report.withheld) {
  const token = "`" + `${w.run} ${w.kind}:${w.line}` + "`";
  bodies = bodies.map((b) => b.split(token).join(token + " (line withheld)"));
}
const withheldList = report.withheld.length ? report.withheld.map((w) => "`" + `${w.run} ${w.kind}:${w.line}` + "`").join(", ") : "none";
const day = (iso) => iso.slice(0, 10);

const head = `# CORE-630: GitHub Copilot CLI against PHARN's Claude Code hook wiring, the probe record

## About this record

This file is the record of the spike CORE-630 (Linear, project pharn-oss, label "Copilot Support"): what PHARN's two
write guards do when GitHub Copilot CLI works in a repository that carries PHARN's Claude Code wiring. The nine
sections after this one are the nine comments posted on that issue on ${day(nine[0].createdAt)}, in posting order. Each body is
copied from a saved listing of the comments as it stands there; no formatter and no lint rule is applied to it.

- **Measured:** ${day(nine[0].createdAt)}, GitHub Copilot CLI 1.0.121, one machine (macOS, arm64), \`-p\` mode only. 80 \`copilot -p\`
  invocations: 78 recorded runs in 30 conditions, one smoke run and one refused pilot.
- **PHARN under test:** \`main\` at \`de4d365d\` (\`SKILLS_VERSION\` 7.34.0), and for one condition the tree at \`b89bb3b2\`
  (7.32.2, written \`4b76ee2a^\` in the kit and in the comments).
- **Status of every statement about Copilot CLI below:** measured on that one version, on one machine, in one mode. On
  Copilot CLI no PHARN guard reduces to a floor primitive in this measurement (P0); the Record summary says what PHARN
  may and may not claim.
- **This task does not decide Copilot support.** The decision and the work that follows are the nine tasks listed at
  the end of this section.

### How a citation resolves

A citation names one line of one run's log. \`<condition>/t<trial>\` is the run; the kind says which file.

| Written in the record            | Meaning                                                              | Where the line is                                           |
| -------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------- |
| \`A1/t1 hook-log:1\`               | line 1 of the logger's \`hook-log.jsonl\` in run A1, trial 1           | \`evidence/hook-logs.jsonl\`, the row with that \`run\` and \`line\` |
| \`A1/t1 log:350\`                  | line 350 of Copilot's debug log (\`--log-level debug\`) in that run    | \`evidence/cited-lines.jsonl\`, \`kind\` \`log\`                  |
| \`E5T/t3 events:13\`               | line 13 of the session's \`events.jsonl\` in that run                  | \`evidence/cited-lines.jsonl\`, \`kind\` \`events\`               |
| \`A12/t1 log:2209\` to \`:2214\`     | every line from 2209 to 2214 of that file                            | one row per line                                            |
| \`E1T log:2690/2334/3339\`         | one line in each trial of the condition: t1, t2, t3 in that order    | one row per trial                                           |

\`evidence/hook-logs.jsonl\` holds every line of every hook log (${report.rows["hook-logs.jsonl"]} lines). Of the debug logs and the session events
only the cited lines are committed (${report.rows["cited-lines.jsonl"]} lines): one debug log is about 1 MB, and the session events hold account
fields. \`evidence/runs.json\` has one entry per recorded run (exit code, duration, model, premium requests, tool-call
outcomes, the files left behind). \`kit/evidence.test.mjs\`, which \`npm test\` runs, checks that every citation in this
file has its row.

The evidence is a scrubbed copy. \`kit/collect-evidence.mjs\` replaced the runs folder with \`<runs>\`, its parent with
\`<scratch>\`, the pharn-oss checkout with \`<pharn-src>\`, the home directory with \`<home>\`, and would have replaced the
user name, the host name, an e-mail address and an account field; \`evidence/scrub-report.json\` has the count per class
and file. Lines withheld because the scrub could not make them non-identifying: ${withheldList}. The raw logs are not in
the repository, so that a committed line is the line Copilot wrote rests on that script and is not checked here.

### The kit

\`kit/\` holds the scripts that made the runs, the two that wrote this file and the evidence, and one test.
\`kit/README.md\` lists each file, the sha256 of every file as it was run, and what was changed before the commit. The
committed kit was not run against Copilot CLI after those changes.

### What has to be delivered after this spike

The nine tasks are comments on CORE-630, after the record. Named here by slug only:

${tasks.map((m) => `${m[1]}. \`${m[3]}\`: ${m[2]}.`).join("\n")}

This record is task 3.

### The comments this file was assembled from

${nine.map((c, i) => `${i + 1}. \`${c.id}\`, posted ${c.createdAt}`).join("\n")}

<!-- From here on the text is the comments as posted, byte for byte. prettier is told to leave it alone
(it would otherwise re-indent the quoted JSON payloads), and no lint rule is applied to it. -->
<!-- markdownlint-disable -->
<!-- prettier-ignore-start -->
`;

fs.writeFileSync(outFile, head + "\n" + bodies.join("\n\n") + "\n\n<!-- prettier-ignore-end -->\n");
console.log(`assemble-record: ${nine.length} comments, ${tasks.length} task slugs, ${report.withheld.length} withheld -> ${outFile}`);
