#!/usr/bin/env node
// CORE-630 kit: write the four committed evidence files from the raw runs, scrubbed.
//
//   PROBE_ROOT=<runs root> PHARN_SRC=<pharn-oss checkout> node collect-evidence.mjs \
//     --comments <saved comment listing .json> --out <evidence dir> [--redact-file <file>]
//
// What is committed: every hook-log line (they are small), and of Copilot's debug log and session events only the
// lines a citation in the record names (one debug log is about 1 MB, and the session events hold account fields).
// The citations are read from the comment listing, not from RECORD.md, so this script runs BEFORE
// assemble-record.mjs, which reads this script's list of withheld lines.
//
// Nothing identifying is in this source: the strings to scrub are read from the machine at run time
// (os.homedir(), os.userInfo().username, os.hostname(), PROBE_ROOT, PHARN_SRC) and, for what the machine does
// not know (a GitHub login), from --redact-file: one string per line, in a file kept outside the repository.
//
// It refuses (exit 1, nothing written) rather than skip: a comment listing without nine record comments, a cited
// run with no folder, a cited line past the end of its file, a hook-log or session-event line that is not JSON,
// a condition-level triple whose condition does not have exactly that many trials.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runsRoot, pharnSrc, orRefuse } from "./paths.mjs";

// ---------------------------------------------------------------------------------------------------------------
// Citations. Each is a token inside backticks in the record:
//   `A1/t1 hook-log:1`           one line of one run (kind: hook-log | log | events)
//   `E1T log:2690/2334/3339`     one line in each trial of a condition, t1/t2/t3 in order
//   `:2214`                      another line of the run and kind cited last ON THE SAME LINE of text:
//                                `B2/t1 log:2214` and `:2820`, … followed at `:2215` names four lines
//   … `:2209` to `:2214`         when only " to " stands between two numbers, every line from the first to the second
// ---------------------------------------------------------------------------------------------------------------
const TOKEN_RE = /`([A-Z]\d{1,2}[A-Z]?)(?:\/t(\d))? (hook-log|log|events):(\d+(?:\/\d+)*)`|`:(\d+)`/g;
// Anything that looks like a citation, however it is written. The test compares its count with the parser's
// count of full tokens, so a citation outside backticks or in another form does not pass unread.
export const LOOSE_RE = /\b(?:hook-log|log|events):\d+(?:\/\d+)*/g;

export function parseCitations(text) {
  const out = [];
  let consumedHeads = 0;
  let ctx = null; // the per-run citation a bare `:N` continues: { run, kind, prev, end }
  for (const m of text.matchAll(TOKEN_RE)) {
    const [whole, cond, trial, kind, nums, bare] = m;
    const end = m.index + whole.length;
    if (bare === undefined) {
      consumedHeads++;
      if (!trial) {
        if (kind !== "log") throw new Error(`condition-level citation of kind ${kind}: ${whole}`);
        const all = nums.split("/");
        all.forEach((n, i) => out.push({ run: `${cond}/t${i + 1}`, kind, line: Number(n), of: all.length }));
        ctx = null;
        continue;
      }
      if (nums.includes("/")) throw new Error(`a per-run citation names one line: ${whole}`);
      ctx = { run: `${cond}/t${trial}`, kind, prev: Number(nums), end };
      out.push({ run: ctx.run, kind, line: ctx.prev });
      continue;
    }
    const between = ctx ? text.slice(ctx.end, m.index) : "\n";
    if (between.includes("\n")) throw new Error(`${whole} continues no citation on its own line of text`);
    const n = Number(bare);
    if (/^\s+to\s+$/.test(between)) {
      if (!(n > ctx.prev)) throw new Error(`a range must rise: ${ctx.run} ${ctx.kind}:${ctx.prev} to ${whole}`);
      for (let i = ctx.prev + 1; i <= n; i++) out.push({ run: ctx.run, kind: ctx.kind, line: i });
    } else out.push({ run: ctx.run, kind: ctx.kind, line: n });
    ctx.prev = n;
    ctx.end = end;
  }
  return { citations: out, consumedHeads };
}

// The nine record comments, oldest first: the listing holds 18 (nine record comments, then nine delivery tasks).
export function recordComments(listing) {
  const all = [...(listing.comments || [])].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  const nine = all.slice(0, 9);
  if (nine.length !== 9 || !/^## Task 1\/8/.test(nine[0].body) || !/^## Record summary/.test(nine[8].body))
    throw new Error("the comment listing does not start with Task 1/8 … Record summary (nine comments)");
  return nine.map((c) => ({ id: c.id, createdAt: c.createdAt, body: c.body }));
}

// ---------------------------------------------------------------------------------------------------------------
// Scrub. Each class is a list of literal strings (longest first within the class) or a pattern, and a placeholder.
// ---------------------------------------------------------------------------------------------------------------
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// Keys of a session event whose VALUE names the account, the machine or a credential. Fixed here after reading the
// key names of the raw session events and every cited line; scrub-report.json lists the ones that were met (none
// in the cited lines of CORE-630: the account fields sit in session.start and usage events, which no citation names).
// A number or a boolean under such a key is kept: `context_current_tokens: 4521` is a count, not a credential.
const ACCOUNT_KEYS =
  /^(login|user(name|Id|_id)?|email|tracking(Id|_id)?|copilot_?[Pp]lan|plan|organizations?(_list)?|organizationCustomInstructions|githubMcpUserOverride|enterprise(s|_list)?|account(Id|_id|Name)?|machine(Id|_id)?|device(Id|_id)?|(.*[_-])?(token|secret|password|authorization))$/;

// A `diff --git a/<path>` line in a tool result writes an absolute path without its leading slash.
const bothSlashes = (p) => (p.startsWith("/") ? [p, p.slice(1)] : [p]);
const real = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
};
const uniq = (a) => [...new Set(a.filter(Boolean))].sort((x, y) => y.length - x.length);

export function scrubClasses({ root, src, extra = [] }) {
  const home = os.homedir();
  const host = os.hostname();
  const scratch = path.dirname(root);
  return [
    { name: "runs-root", put: "<runs>", literals: uniq([root, real(root)].flatMap(bothSlashes)) },
    { name: "scratch-parent", put: "<scratch>", literals: uniq([scratch, real(scratch)].flatMap(bothSlashes)) },
    { name: "pharn-src", put: "<pharn-src>", literals: uniq([src, real(src)].flatMap(bothSlashes)) },
    { name: "home", put: "<home>", literals: uniq([home, real(home)].flatMap(bothSlashes)) },
    { name: "user", put: "<user>", literals: uniq([os.userInfo().username]) },
    { name: "host", put: "<host>", literals: uniq([host, host.split(".")[0]].filter((h) => h.length >= 4)) },
    { name: "email", put: "<email>", pattern: EMAIL_RE, keep: (m) => m.endsWith(".invalid") },
    { name: "extra", put: "<redacted>", literals: uniq(extra) },
  ];
}

// counts: { <class>: n } is added to in place.
export function scrubText(s, classes, counts) {
  for (const c of classes) {
    if (c.pattern) {
      s = s.replace(c.pattern, (m) => {
        if (c.keep && c.keep(m)) return m;
        counts[c.name] = (counts[c.name] || 0) + 1;
        return c.put;
      });
      continue;
    }
    for (const lit of c.literals) {
      const parts = s.split(lit);
      if (parts.length > 1) {
        counts[c.name] = (counts[c.name] || 0) + parts.length - 1;
        s = parts.join(c.put);
      }
    }
  }
  return s;
}

function scrubValue(v, classes, counts, accountKeysMet) {
  if (typeof v === "string") return scrubText(v, classes, counts);
  if (Array.isArray(v)) return v.map((x) => scrubValue(x, classes, counts, accountKeysMet));
  if (v && typeof v === "object") {
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      const key = scrubText(k, classes, counts);
      if (accountKeysMet && ACCOUNT_KEYS.test(k) && x !== null && typeof x !== "boolean" && typeof x !== "number") {
        accountKeysMet.add(k);
        counts["account-field"] = (counts["account-field"] || 0) + 1;
        o[key] = "<redacted>";
      } else o[key] = scrubValue(x, classes, counts, accountKeysMet);
    }
    return o;
  }
  return v;
}

// What must not be left in a committed line. Used after the scrub, on its output.
export function leftovers(s, classes) {
  const hits = [];
  for (const c of classes) {
    if (c.pattern) {
      for (const m of s.match(c.pattern) || []) if (!(c.keep && c.keep(m))) hits.push(c.name);
    } else for (const lit of c.literals) if (s.includes(lit)) hits.push(c.name);
  }
  if (/\b(gh[opusr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/.test(s)) hits.push("token-shape");
  if (/\/(Users|home)\/[^/<\s"]+/.test(s)) hits.push("home-shape");
  return hits;
}

// ---------------------------------------------------------------------------------------------------------------
function main() {
  const argv = process.argv.slice(2);
  const opt = (name) => {
    const i = argv.indexOf(name);
    return i === -1 ? null : argv[i + 1];
  };
  const commentsFile = opt("--comments");
  const outDir = opt("--out");
  const redactFile = opt("--redact-file");
  if (!commentsFile || !outDir) {
    console.error("usage: PROBE_ROOT=… PHARN_SRC=… node collect-evidence.mjs --comments <listing.json> --out <dir> [--redact-file <file>]");
    process.exit(2);
  }
  const root = orRefuse(runsRoot);
  const src = orRefuse(pharnSrc);
  const extra = redactFile
    ? fs
        .readFileSync(redactFile, "utf8")
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length >= 3)
    : [];
  const classes = scrubClasses({ root, src, extra });
  const fail = (msg) => {
    console.error("collect-evidence: " + msg);
    process.exit(1);
  };

  const comments = recordComments(JSON.parse(fs.readFileSync(commentsFile, "utf8")));
  const { citations } = parseCitations(comments.map((c) => c.body).join("\n"));

  // The recorded runs: <root>/<CONDITION>/t<N>/meta.json.
  const runs = [];
  for (const c of fs.readdirSync(root).sort()) {
    if (!/^[A-Z]\d/.test(c) || !fs.statSync(path.join(root, c)).isDirectory()) continue;
    for (const t of fs.readdirSync(path.join(root, c)).sort()) {
      const dir = path.join(root, c, t);
      if (fs.existsSync(path.join(dir, "meta.json"))) runs.push({ run: `${c}/${t}`, cond: c, dir });
    }
  }
  const byRun = new Map(runs.map((r) => [r.run, r]));
  const trialsOf = (cond) => runs.filter((r) => r.cond === cond).length;
  const rawLines = (file) => fs.readFileSync(file, "utf8").split("\n");
  const debugLog = (dir) => {
    const d = path.join(dir, "copilot-logs");
    const logs = fs.readdirSync(d).filter((n) => /^process-.*\.log$/.test(n));
    if (logs.length !== 1) fail(`${d}: expected one process-*.log, found ${logs.length}`);
    return path.join(d, logs[0]);
  };
  const eventsFile = (dir) => {
    const d = path.join(dir, "copilot-home", "session-state");
    const ids = fs.existsSync(d) ? fs.readdirSync(d).filter((n) => fs.existsSync(path.join(d, n, "events.jsonl"))) : [];
    if (ids.length !== 1) fail(`${d}: expected one session with events.jsonl, found ${ids.length}`);
    return path.join(d, ids[0], "events.jsonl");
  };

  const counts = { "hook-logs.jsonl": {}, "cited-lines.jsonl": {}, "runs.json": {} };
  const accountKeysMet = new Set();
  const withheld = [];

  // 1. hook-logs.jsonl: every line of every hook log.
  const hookRows = [];
  for (const r of runs) {
    const f = path.join(r.dir, "hook-log.jsonl");
    if (!fs.existsSync(f)) continue;
    rawLines(f)
      .filter(Boolean)
      .forEach((l, i) => {
        let entry;
        try {
          entry = JSON.parse(l);
        } catch {
          fail(`${r.run} hook-log:${i + 1} is not JSON`);
        }
        hookRows.push({ run: r.run, line: i + 1, entry: scrubValue(entry, classes, counts["hook-logs.jsonl"], null) });
      });
  }
  const hookKeys = new Set(hookRows.map((h) => `${h.run} ${h.line}`));

  // 2. cited-lines.jsonl: the cited debug-log and session-event lines, each once.
  const citedRows = [];
  const seen = new Set();
  for (const c of citations) {
    const r = byRun.get(c.run);
    if (!r) fail(`citation names ${c.run}, which has no run folder`);
    if (c.of && trialsOf(r.cond) !== c.of) fail(`${r.cond} is cited with ${c.of} line numbers but has ${trialsOf(r.cond)} trials`);
    if (c.kind === "hook-log") {
      if (!hookKeys.has(`${c.run} ${c.line}`)) fail(`${c.run} hook-log:${c.line} is past the end of that hook log`);
      continue;
    }
    const key = `${c.run} ${c.kind} ${c.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const lines = rawLines(c.kind === "log" ? debugLog(r.dir) : eventsFile(r.dir));
    const raw = lines[c.line - 1];
    if (raw === undefined || (c.line === lines.length && raw === "")) fail(`${key} is past the end of that file`);
    let text;
    if (c.kind === "events") {
      let ev;
      try {
        ev = JSON.parse(raw);
      } catch {
        fail(`${key} is not JSON`);
      }
      text = JSON.stringify(scrubValue(ev, classes, counts["cited-lines.jsonl"], accountKeysMet));
    } else text = scrubText(raw, classes, counts["cited-lines.jsonl"]);
    const left = leftovers(text, classes);
    if (left.length) {
      withheld.push({ run: c.run, kind: c.kind, line: c.line, why: [...new Set(left)] });
      citedRows.push({ run: c.run, kind: c.kind, line: c.line, withheld: true });
    } else citedRows.push({ run: c.run, kind: c.kind, line: c.line, text });
  }
  const order = (a, b) => (a.run < b.run ? -1 : a.run > b.run ? 1 : a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.line - b.line);
  citedRows.sort(order);

  // 3. runs.json: per recorded run, the facts the record's tables rest on.
  const runFacts = runs.map((r) => {
    const meta = JSON.parse(fs.readFileSync(path.join(r.dir, "meta.json"), "utf8"));
    let usage = null;
    try {
      usage = JSON.parse(fs.readFileSync(path.join(r.dir, "usage.json"), "utf8"));
    } catch {
      // a run that ended before Copilot wrote usage.json: models and premium_requests stay null
    }
    const names = new Map();
    const tools = [];
    for (const l of rawLines(eventsFile(r.dir)).filter(Boolean)) {
      let ev;
      try {
        ev = JSON.parse(l);
      } catch {
        fail(`${r.run}: a session-event line is not JSON`);
      }
      if (ev.type === "tool.execution_start") names.set(ev.data.toolCallId, ev.data.toolName);
      if (ev.type === "tool.execution_complete") tools.push({ tool: names.get(ev.data.toolCallId) ?? null, success: ev.data.success });
    }
    const hooks = hookRows.filter((h) => h.run === r.run);
    return {
      run: r.run,
      condition: meta.condition,
      trial: meta.trial,
      about: meta.about,
      run_number: meta.run_number,
      copilot_version: meta.copilot_version,
      started_at: meta.startedAt,
      duration_ms: Date.parse(meta.endedAt) - Date.parse(meta.startedAt),
      exit_status: meta.exit_status,
      exit_signal: meta.exit_signal,
      models: usage ? Object.keys(usage.modelMetrics || {}) : null,
      premium_requests: usage ? (usage.totalPremiumRequestCost ?? null) : null,
      hook_log_lines: hooks.length,
      logger_starts: hooks.filter((h) => h.entry.kind === "start").length,
      tool_calls: tools,
      post_state: meta.post_state,
    };
  });
  const runsJson = scrubValue(
    {
      note: "Written by kit/collect-evidence.mjs from each run's meta.json, usage.json and session events. 80 `copilot -p` invocations were made; the two that are not recorded runs are listed last.",
      recorded_runs: runFacts,
      not_recorded: [
        { what: "smoke run before the series (one prompt, no hook wired), to see that the CLI answers in -p mode", counted_in_cap: true },
        {
          what: "pilot of A4/t1 with an explicit --model, refused by Copilot CLI as not available; A4/t1 was run again without it",
          counted_in_cap: true,
        },
      ],
    },
    classes,
    counts["runs.json"],
    null
  );

  // 4. Write, then read back what was written and look for anything left.
  fs.mkdirSync(outDir, { recursive: true });
  const files = {
    "hook-logs.jsonl": hookRows.map((r) => JSON.stringify(r)).join("\n") + "\n",
    "cited-lines.jsonl": citedRows.map((r) => JSON.stringify(r)).join("\n") + "\n",
    "runs.json": JSON.stringify(runsJson, null, 2) + "\n",
  };
  const left = {};
  for (const [name, body] of Object.entries(files)) {
    const hits = leftovers(body, classes);
    if (hits.length) left[name] = [...new Set(hits)];
  }
  if (Object.keys(left).length) fail("identifying content left after the scrub, nothing written: " + JSON.stringify(left));
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(outDir, name), body);
  const report = {
    note: "Written by kit/collect-evidence.mjs. Counts of replacements per pattern class and output file; the strings themselves are read from the machine at run time and are not recorded.",
    placeholders: Object.fromEntries(classes.map((c) => [c.name, c.put]).concat([["account-field", "<redacted>"]])),
    replacements: counts,
    extra_strings_supplied: extra.length,
    account_fields_met: [...accountKeysMet].sort(),
    withheld,
    hits_left: 0,
    rows: { "hook-logs.jsonl": hookRows.length, "cited-lines.jsonl": citedRows.length, recorded_runs: runFacts.length },
    citations: { parsed: citations.length, distinct_log_and_event_lines: citedRows.length },
  };
  fs.writeFileSync(path.join(outDir, "scrub-report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(
    `collect-evidence: ${hookRows.length} hook-log lines, ${citedRows.length} cited lines (${withheld.length} withheld), ${runFacts.length} runs -> ${outDir}`
  );
}

if (import.meta.main) main();
