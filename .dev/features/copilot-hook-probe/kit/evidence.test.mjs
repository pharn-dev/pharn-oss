// CORE-630 record: what `npm test` holds about the committed record, kit and evidence.
//
//   1. every citation in RECORD.md has its row in evidence/ (and no citation-looking text escapes the parser);
//   2. no committed file of this feature matches four shapes (a path below `/Users/` or `/home/`, a macOS temp root,
//      a GitHub token prefix, an e-mail address outside the reserved `.invalid`) or holds the home directory of the
//      machine the test runs on;
//   3. no committed file of this feature sits at a path a coding harness discovers (lessons-learned L70);
//   4. kit/paths.mjs refuses a runs root that is unset or inside a git repository;
//   5. three totals the record states equal the counts over evidence/;
//   6. kit/collect-evidence.mjs, run on a small runs folder built in a temp directory, writes the four evidence files
//      scrubbed, withholds a line it cannot scrub, and refuses each input its header says it refuses.
//
// What it does not hold: that a committed line is the line Copilot wrote (the raw logs are not in the repository),
// that RECORD.md equals the comments on CORE-630, and any identifying string outside the shapes of check 2. Check 6
// holds how the collector behaves on the folder built here, not what it did on the real runs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCitations, LOOSE_RE, recordComments, scrubClasses, scrubText, leftovers } from "./collect-evidence.mjs";
import { runsRoot, pharnSrc, gitRootAbove } from "./paths.mjs";

const KIT = path.dirname(fileURLToPath(import.meta.url));
const FEATURE = path.dirname(KIT);
const read = (rel) => fs.readFileSync(path.join(FEATURE, rel), "utf8");
const jsonl = (rel) =>
  read(rel)
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

function filesUnder(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p));
    else out.push(p);
  }
  return out;
}

// --- 1. citations ------------------------------------------------------------------------------------------------
test("every citation in RECORD.md has its row in the committed evidence", () => {
  const record = read("RECORD.md");
  const { citations, consumedHeads } = parseCitations(record);

  // No silent skip: every `hook-log:N` / `log:N` / `events:N` in the file, however it is written, was read by the
  // parser as a full token. A citation outside backticks or in a form the parser does not know makes the counts
  // differ. A bare `:N` is always read; the parser throws when it continues no citation on its line of text.
  assert.equal(consumedHeads, (record.match(LOOSE_RE) || []).length, "a citation-looking token was not parsed");

  // Non-vacuity. 61 distinct per-run citations were counted in the nine comments when this was planned; ranges,
  // condition-level triples and the five examples in the head section bring the parsed total well above that. 60
  // is one under the 61, so a parser that starts matching next to nothing fails here.
  assert.ok(citations.length >= 60, `only ${citations.length} citations parsed`);

  const rows = new Set();
  for (const r of jsonl("evidence/hook-logs.jsonl")) rows.add(`${r.run} hook-log ${r.line}`);
  for (const r of jsonl("evidence/cited-lines.jsonl")) rows.add(`${r.run} ${r.kind} ${r.line}`);
  const missing = citations.filter((c) => !rows.has(`${c.run} ${c.kind} ${c.line}`)).map((c) => `${c.run} ${c.kind}:${c.line}`);
  assert.deepEqual(missing, []);
});

test("the citation parser reads each form and refuses a malformed one", () => {
  const lines = (s) => parseCitations(s).citations.map((c) => `${c.run} ${c.kind}:${c.line}`);
  assert.deepEqual(lines("see `A1/t1 hook-log:1`, `A12/t1 log:5` to `:7` and `:9`, and `E1T log:10/20/30`."), [
    "A1/t1 hook-log:1",
    "A12/t1 log:5",
    "A12/t1 log:6",
    "A12/t1 log:7",
    "A12/t1 log:9",
    "E1T/t1 log:10",
    "E1T/t2 log:20",
    "E1T/t3 log:30",
  ]);
  // Words between the numbers: each bare `:N` is one more line of the citation before it, never a range.
  assert.deepEqual(lines("`B2/t1 log:14` and `:20`, the same line, followed at `:15` and `:21` by"), [
    "B2/t1 log:14",
    "B2/t1 log:20",
    "B2/t1 log:15",
    "B2/t1 log:21",
  ]);
  assert.deepEqual(lines("`F3/t1 hook-log:2` (`pharn-matcher`) and `:3` (`all-tools`)"), ["F3/t1 hook-log:2", "F3/t1 hook-log:3"]);
  assert.throws(() => parseCitations("`A1/t1 log:9` to `:3`"), /must rise/);
  assert.throws(() => parseCitations("`A1 events:1/2/3`"), /condition-level/);
  assert.throws(() => parseCitations("`A1/t1 log:9`\nand `:10`"), /continues no citation/);
  assert.throws(() => parseCitations("`E1T log:1/2/3` and `:4`"), /continues no citation/);
  assert.throws(() => parseCitations("only `:4`"), /continues no citation/);
});

// --- 2. scrub ----------------------------------------------------------------------------------------------------
// Shapes that hold on any machine, so the check means the same in CI as on the machine that made the evidence.
const SHAPES = [
  ["home path", /\/(?:Users|home)\/[^/<>\s"'`)]+/],
  ["temp root", /\/(?:private\/tmp|var\/folders)\//],
  ["token shape", /\b(?:gh[opusr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  // An address under the reserved TLD .invalid is the kit's own fixture identity for `git commit`.
  ["e-mail address", /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?!invalid\b)[A-Za-z]{2,}/],
];
// Strings of the machine the test runs on. On the machine that made the evidence these are the strings the scrub
// replaced. A login or host name shorter than 8 characters is not searched for as a bare word: CI's login
// (`runner`) is an ordinary word in these files; its path form is still caught by the home-path shape.
function machineStrings() {
  const out = [["this machine's home directory", os.homedir()]];
  const user = os.userInfo().username;
  const host = os.hostname().split(".")[0];
  if (user.length >= 8) out.push(["this machine's user name", user]);
  if (host.length >= 8) out.push(["this machine's host name", host]);
  return out;
}
function identifying(text) {
  const hits = [];
  for (const [name, re] of SHAPES) if (re.test(text)) hits.push(name);
  for (const [name, s] of machineStrings()) if (text.includes(s)) hits.push(name);
  return hits;
}
function sweep(dir) {
  const hits = [];
  for (const f of filesUnder(dir)) {
    for (const h of identifying(fs.readFileSync(f, "utf8"))) hits.push(`${path.relative(dir, f)}: ${h}`);
  }
  return hits;
}

test("no committed file of this feature holds a home path, a temp root, a token shape or an e-mail address", () => {
  assert.deepEqual(sweep(FEATURE), []);
  const report = JSON.parse(read("evidence/scrub-report.json"));
  assert.equal(report.hits_left, 0);
});

test("the sweep catches a planted home path (mutation control)", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "core630-sweep-"));
  try {
    fs.copyFileSync(path.join(FEATURE, "evidence", "scrub-report.json"), path.join(tmp, "copy.json"));
    assert.deepEqual(sweep(tmp), []);
    fs.appendFileSync(path.join(tmp, "copy.json"), ["", "Users", "someone", "notes.txt"].join("/") + "\n");
    assert.deepEqual(sweep(tmp), ["copy.json: home path"]);
    fs.writeFileSync(path.join(tmp, "own.txt"), path.join(os.homedir(), "x") + "\n");
    assert.ok(sweep(tmp).some((h) => h.startsWith("own.txt: ")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// --- 3. discovered paths -----------------------------------------------------------------------------------------
test("no file of this feature sits at a path a coding harness discovers", () => {
  const SEGMENTS = new Set([".claude", ".github", ".agents", ".codex", ".gemini"]);
  const NAMES = new Set(["AGENTS.md", "CLAUDE.md", "SKILL.md"]);
  const bad = filesUnder(FEATURE)
    .map((f) => path.relative(FEATURE, f))
    .filter((rel) => {
      const parts = rel.split(path.sep);
      return parts.some((p) => SEGMENTS.has(p)) || NAMES.has(parts[parts.length - 1]);
    });
  assert.deepEqual(bad, []);
});

// --- 4. the runs root ----------------------------------------------------------------------------------------------
test("paths.mjs refuses an unset runs root and one inside a git repository, and accepts one outside", (t) => {
  assert.throws(() => runsRoot({}), /PROBE_ROOT is not set/);
  assert.throws(() => runsRoot({ PROBE_ROOT: "runs" }), /absolute/);
  assert.throws(() => pharnSrc({}), /PHARN_SRC is not set/);
  assert.throws(() => pharnSrc({ PHARN_SRC: "checkout" }), /absolute/);
  assert.equal(pharnSrc({ PHARN_SRC: path.join(os.tmpdir(), "checkout", ".") }), path.join(os.tmpdir(), "checkout"));

  // Where the as-run kit kept its runs: beside the kit folder, which is inside this repository. In a linked
  // worktree the repository's `.git` is a file, in a clone a directory; both are refused.
  assert.throws(() => runsRoot({ PROBE_ROOT: path.join(FEATURE, "runs") }), /inside a git repository/);

  if (gitRootAbove(os.tmpdir()) !== null) {
    t.skip("the temp folder is itself inside a git repository; the accepting case cannot be shown here");
    return;
  }
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "core630-root-")));
  try {
    // The negated condition: the same call with no repository above the root is accepted.
    assert.equal(runsRoot({ PROBE_ROOT: path.join(tmp, "plain", "runs") }), path.join(tmp, "plain", "runs"));

    fs.mkdirSync(path.join(tmp, "clone", ".git"), { recursive: true });
    assert.throws(() => runsRoot({ PROBE_ROOT: path.join(tmp, "clone", "deep", "runs") }), /inside a git repository/);

    fs.mkdirSync(path.join(tmp, "worktree"));
    fs.writeFileSync(path.join(tmp, "worktree", ".git"), "gitdir: elsewhere\n");
    assert.throws(() => runsRoot({ PROBE_ROOT: path.join(tmp, "worktree", "runs") }), /inside a git repository/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// --- 5. counts -----------------------------------------------------------------------------------------------------
test("three totals the record states equal the counts over the committed evidence", () => {
  const record = read("RECORD.md");
  // A hook log holds `start` lines and, for the timeout conditions, `signal` lines; a logger start is a `start`.
  const starts = jsonl("evidence/hook-logs.jsonl").filter((r) => r.entry.kind === "start");
  const payload = (r) => r.entry.stdin_json || {};
  const editString = starts.filter((r) => payload(r).tool_name === "Edit" && typeof payload(r).tool_input === "string").length;
  const nativePatch = starts.filter((r) => payload(r).toolName === "apply_patch").length;
  const runs = JSON.parse(read("evidence/runs.json")).recorded_runs.length;

  assert.ok(starts.length > 0 && editString > 0 && nativePatch > 0 && runs > 0);
  const says = (phrase) => assert.ok(record.includes(phrase), `RECORD.md does not say: ${phrase}`);
  says(`in ${starts.length} of ${starts.length} logger starts`);
  says(
    `${editString} of ${editString} Claude-format \`Edit\` payloads and in ${nativePatch} of ${nativePatch} payloads in Copilot's own format`
  );
  says(`${runs} recorded runs in 30 conditions`);
});

// --- 6. the collector on a synthetic runs folder -------------------------------------------------------------------
// The raw runs are not in the repository, so the collector is driven here on a small runs folder built in a temp
// directory: two runs, a comment listing that cites them, and the strings the scrub has to remove.
const COLLECT = path.join(KIT, "collect-evidence.mjs");
// Built from parts, so that this file holds none of the shapes check 2 looks for.
const FOREIGN_HOME = ["", "home", "zq-other-user", "notes.txt"].join("/");
const ADDRESS = ["zq-other-user", "example.com"].join("@");
const TOKEN = "gh" + "p_" + "a".repeat(24);
const FIXTURE_ID = "probe@example.invalid";
const LOGIN = "zq-octo-login";

function buildRuns() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "core630-collect-")));
  const root = path.join(base, "scratch", "runs");
  const src = path.join(base, "checkout");
  const write = (file, body) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
  };
  const rows = (list) => list.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join("\n") + "\n";
  const meta = (cond, n) => ({
    condition: cond,
    trial: 1,
    about: `fixture ${cond}`,
    run_number: n,
    copilot_version: "0.0.0-fixture",
    startedAt: "2026-01-01T00:00:00.000Z",
    endedAt: "2026-01-01T00:00:05.000Z",
    exit_status: 0,
    exit_signal: null,
    post_state: { file: path.join(root, cond, "t1", "repo", "a.txt") },
  });

  const a1 = path.join(root, "A1", "t1");
  const fx = {
    base,
    root,
    src,
    hookLog: path.join(a1, "hook-log.jsonl"),
    log: path.join(a1, "copilot-logs", "process-1.log"),
    events: path.join(a1, "copilot-home", "session-state", "s1", "events.jsonl"),
    eventsB: path.join(root, "B2", "t1", "copilot-home", "session-state", "s9", "events.jsonl"),
    listing: path.join(base, "comments.json"),
    redact: path.join(base, "redact.txt"),
  };
  fs.mkdirSync(src, { recursive: true });
  write(path.join(a1, "meta.json"), JSON.stringify(meta("A1", 1)));
  write(path.join(a1, "usage.json"), JSON.stringify({ modelMetrics: { "fixture-model": {} }, totalPremiumRequestCost: 1 }));
  write(
    fx.hookLog,
    rows([
      { kind: "start", cwd: path.join(a1, "repo"), stdin_json: { toolName: "apply_patch" } },
      { kind: "signal", script: path.join(src, "hooks", "guard.cjs") },
    ])
  );
  write(
    fx.log,
    rows([
      "a line no citation names",
      [
        `wrote ${path.join(a1, "repo", "a.txt")} from ${src}`,
        `for ${path.join(os.homedir(), "notes.txt")}`,
        `as ${ADDRESS} and ${FIXTURE_ID}, login ${LOGIN},`,
        `diff --git a/${root.slice(1)}/x`,
        `seen ${root.slice(1)}/y`,
      ].join(" "),
      `read ${FOREIGN_HOME}`,
    ])
  );
  write(
    fx.events,
    rows([
      {
        type: "session.start",
        data: {
          login: LOGIN,
          email: ADDRESS,
          api_token: 4521,
          cwd: path.join(a1, "repo"),
          nested: [{ user: "zq-other-user", plan: null }],
        },
      },
      { type: "tool.execution_start", data: { toolCallId: "c1", toolName: "apply_patch" } },
      { type: "tool.execution_complete", data: { toolCallId: "c1", success: true } },
      { type: "tool.execution_complete", data: { toolCallId: "c9", success: false } },
    ])
  );
  // B2/t1 ended before Copilot wrote usage.json, and no hook was wired, so it has no hook log.
  write(path.join(root, "B2", "t1", "meta.json"), JSON.stringify(meta("B2", 2)));
  write(path.join(root, "B2", "t1", "copilot-logs", "process-9.log"), "the only line\n");
  write(fx.eventsB, rows([{ type: "session.idle", data: {} }]));
  // Not runs: a folder that is not named like a condition, a file that is, and a trial folder with no meta.json.
  fs.mkdirSync(path.join(root, "notes"));
  fs.writeFileSync(path.join(root, "Z9"), "a file\n");
  fs.mkdirSync(path.join(root, "C3", "t1"), { recursive: true });
  write(fx.redact, `${LOGIN}\nab\n\n`);

  // Eleven comments, newest first in the file: the collector sorts them and takes the nine oldest.
  fx.cite = (extra = "") => {
    const body = (i) => {
      if (i === 1) return "## Task 1/8 — fixture";
      if (i === 9)
        return (
          "## Record summary\n" +
          "`A1/t1 hook-log:1`, `A1/t1 log:2` and `:3`, once more `A1/t1 log:2`, `A1/t1 events:1` and `B2/t1 log:1`. " +
          extra
        );
      return i < 9 ? `## Task ${i}/8` : `## To deliver ${i - 9} of 2`;
    };
    const comments = [];
    for (let i = 11; i >= 1; i--)
      comments.push({ id: `c${i}`, createdAt: `2026-12-06T10:00:${String(i).padStart(2, "0")}Z`, body: body(i) });
    write(fx.listing, JSON.stringify({ comments }));
  };
  fx.cite();
  return fx;
}

function collect(fx, out, { redact = false, env = {}, drop = [] } = {}) {
  const e = { ...process.env, PROBE_ROOT: fx.root, PHARN_SRC: fx.src, ...env };
  for (const k of drop) delete e[k];
  const args = [COLLECT, "--comments", fx.listing, "--out", out];
  if (redact) args.push("--redact-file", fx.redact);
  return spawnSync(process.execPath, args, { env: e, encoding: "utf8" });
}
const nothingWritten = (out) => !fs.existsSync(out) || fs.readdirSync(out).length === 0;
// The collector refuses a runs root inside a git repository, so its tests need a temp folder that is not in one.
const tempIsInARepo = () => gitRootAbove(os.tmpdir()) !== null;

test("the collector writes the four evidence files scrubbed, and the same bytes on a second run", (t) => {
  if (tempIsInARepo()) {
    t.skip("the temp folder is itself inside a git repository; the collector refuses a runs root there");
    return;
  }
  const fx = buildRuns();
  try {
    const out = path.join(fx.base, "out");
    const r = collect(fx, out, { redact: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /collect-evidence: 2 hook-log lines, 4 cited lines \(1 withheld\), 2 runs/);
    const text = (name) => fs.readFileSync(path.join(out, name), "utf8");
    const parsed = (name) =>
      text(name)
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l));

    // Every hook-log line, with the runs root and the checkout replaced.
    const hooks = parsed("hook-logs.jsonl");
    assert.deepEqual(
      hooks.map((h) => `${h.run} ${h.line}`),
      ["A1/t1 1", "A1/t1 2"]
    );
    assert.equal(hooks[0].entry.cwd, "<runs>/A1/t1/repo");
    assert.equal(hooks[1].entry.script, "<pharn-src>/hooks/guard.cjs");

    // The cited lines, each once (the record cites `A1/t1 log:2` twice), in run / kind / line order.
    const cited = parsed("cited-lines.jsonl");
    assert.deepEqual(
      cited.map((c) => `${c.run} ${c.kind}:${c.line}`),
      ["A1/t1 events:1", "A1/t1 log:2", "A1/t1 log:3", "B2/t1 log:1"]
    );
    // A root written without its leading slash is replaced too (`seen <runs>/y`). After `diff --git a/` the slash
    // belongs to the root as written with one, so it goes with it: three cited lines of the committed evidence read
    // `a<runs>/…` for that reason.
    for (const put of [
      "<runs>/A1/t1/repo/a.txt",
      "from <pharn-src>",
      "<home>/notes.txt",
      "as <email>",
      "login <redacted>",
      "a<runs>/x",
      "seen <runs>/y",
    ])
      assert.ok(cited[1].text.includes(put), `the scrubbed line lacks ${put}: ${cited[1].text}`);
    assert.ok(cited[1].text.includes(FIXTURE_ID), "an address under .invalid is the kit's own and is kept");
    // A path below another user's home directory is not a string of this machine, so the scrub cannot replace it:
    // the line is withheld, never written.
    assert.deepEqual(cited[2], { run: "A1/t1", kind: "log", line: 3, withheld: true });
    assert.equal(cited[3].text, "the only line");
    // In a session event, a string under an account key is replaced whole; a number or null under one is kept.
    const ev = JSON.parse(cited[0].text);
    assert.deepEqual(ev.data, {
      login: "<redacted>",
      email: "<redacted>",
      api_token: 4521,
      cwd: "<runs>/A1/t1/repo",
      nested: [{ user: "<redacted>", plan: null }],
    });

    const runs = JSON.parse(text("runs.json")).recorded_runs;
    assert.deepEqual(
      runs.map((x) => x.run),
      ["A1/t1", "B2/t1"]
    );
    assert.deepEqual(
      {
        models: runs[0].models,
        premium: runs[0].premium_requests,
        hooks: runs[0].hook_log_lines,
        starts: runs[0].logger_starts,
        ms: runs[0].duration_ms,
      },
      { models: ["fixture-model"], premium: 1, hooks: 2, starts: 1, ms: 5000 }
    );
    assert.deepEqual(runs[0].tool_calls, [
      { tool: "apply_patch", success: true },
      { tool: null, success: false },
    ]);
    assert.equal(runs[0].post_state.file, "<runs>/A1/t1/repo/a.txt");
    assert.deepEqual(
      { models: runs[1].models, premium: runs[1].premium_requests, hooks: runs[1].hook_log_lines },
      { models: null, premium: null, hooks: 0 }
    );

    const report = JSON.parse(text("scrub-report.json"));
    assert.deepEqual(report.withheld, [{ run: "A1/t1", kind: "log", line: 3, why: ["home-shape"] }]);
    assert.deepEqual(report.account_fields_met, ["email", "login", "user"]);
    assert.equal(report.extra_strings_supplied, 1, "the two-character line of the redact file is not a string to scrub");
    assert.equal(report.hits_left, 0);
    assert.deepEqual(report.rows, { "hook-logs.jsonl": 2, "cited-lines.jsonl": 4, recorded_runs: 2 });
    assert.deepEqual(report.citations, { parsed: 6, distinct_log_and_event_lines: 4 });
    const counted = report.replacements["cited-lines.jsonl"];
    assert.deepEqual({ email: counted.email, extra: counted.extra, account: counted["account-field"] }, { email: 1, extra: 1, account: 3 });

    // Nothing the scrub was given is left in any of the four files.
    for (const name of ["hook-logs.jsonl", "cited-lines.jsonl", "runs.json", "scrub-report.json"])
      for (const raw of [fx.base, fx.base.slice(1), os.homedir(), LOGIN, ADDRESS, FOREIGN_HOME])
        assert.ok(!text(name).includes(raw), `${name} still holds a string the scrub was given`);

    const again = path.join(fx.base, "out-again");
    assert.equal(collect(fx, again, { redact: true }).status, 0);
    for (const name of fs.readdirSync(out))
      assert.equal(fs.readFileSync(path.join(again, name), "utf8"), text(name), `${name} differs on a second run`);
  } finally {
    fs.rmSync(fx.base, { recursive: true, force: true });
  }
});

// One row per input the collector's header says it refuses, and the two leftovers it must not write.
const REFUSALS = [
  ["a hook-log line that is not JSON", (fx) => fs.appendFileSync(fx.hookLog, "{broken\n"), /A1\/t1 hook-log:3 is not JSON/],
  ["a citation of a run with no folder", (fx) => fx.cite("`C9/t1 log:1`"), /C9\/t1, which has no run folder/],
  ["a cited hook-log line past the end", (fx) => fx.cite("`A1/t1 hook-log:9`"), /A1\/t1 hook-log:9 is past the end of that hook log/],
  ["a cited log line one past the last", (fx) => fx.cite("`A1/t1 log:4`"), /A1\/t1 log 4 is past the end of that file/],
  ["a cited session event that is not JSON", (fx) => fs.writeFileSync(fx.events, "not json\n"), /A1\/t1 events 1 is not JSON/],
  [
    "an uncited session event that is not JSON",
    (fx) => fs.appendFileSync(fx.eventsB, "not json\n"),
    /B2\/t1: a session-event line is not JSON/,
  ],
  [
    "a condition cited with three lines that has one trial",
    (fx) => fx.cite("`B2 log:1/1/1`"),
    /B2 is cited with 3 line numbers but has 1 trials/,
  ],
  [
    "two debug logs in one run",
    (fx) => fs.writeFileSync(path.join(path.dirname(fx.log), "process-2.log"), "x\n"),
    /expected one process-\*\.log, found 2/,
  ],
  [
    "a run with no session events",
    (fx) => fs.rmSync(path.dirname(path.dirname(fx.eventsB)), { recursive: true }),
    /expected one session with events\.jsonl, found 0/,
  ],
  [
    "a hook-log line that names another user's home directory",
    (fx) => fs.appendFileSync(fx.hookLog, JSON.stringify({ kind: "start", cwd: FOREIGN_HOME }) + "\n"),
    /identifying content left after the scrub, nothing written: \{"hook-logs\.jsonl":\["home-shape"\]\}/,
  ],
  [
    "a hook-log line that holds a token shape",
    (fx) => fs.appendFileSync(fx.hookLog, JSON.stringify({ kind: "start", seen: TOKEN }) + "\n"),
    /identifying content left after the scrub, nothing written: \{"hook-logs\.jsonl":\["token-shape"\]\}/,
  ],
  [
    "a comment listing with eight comments",
    (fx) => fs.writeFileSync(fx.listing, JSON.stringify({ comments: JSON.parse(fs.readFileSync(fx.listing, "utf8")).comments.slice(3) })),
    /does not start with Task 1\/8/,
  ],
];
for (const [name, alter, message] of REFUSALS) {
  test(`the collector refuses ${name} and writes nothing`, (t) => {
    if (tempIsInARepo()) {
      t.skip("the temp folder is itself inside a git repository; the collector refuses a runs root there");
      return;
    }
    const fx = buildRuns();
    try {
      alter(fx);
      const out = path.join(fx.base, "out");
      const r = collect(fx, out);
      assert.equal(r.status, 1, r.stderr);
      assert.match(r.stderr, message);
      assert.ok(nothingWritten(out), "an evidence file was written");
    } finally {
      fs.rmSync(fx.base, { recursive: true, force: true });
    }
  });
}

test("the collector exits 2 without its arguments, its runs root or its checkout, and for a root inside this repository", (t) => {
  const bare = spawnSync(process.execPath, [COLLECT], { encoding: "utf8" });
  assert.equal(bare.status, 2);
  assert.match(bare.stderr, /usage: /);
  if (tempIsInARepo()) {
    t.skip("the temp folder is itself inside a git repository; the remaining cases need a runs root outside one");
    return;
  }
  const fx = buildRuns();
  try {
    const out = path.join(fx.base, "out");
    const cases = [
      [{ drop: ["PROBE_ROOT"] }, /refused: PROBE_ROOT is not set/],
      [{ env: { PROBE_ROOT: path.join(FEATURE, "runs") } }, /refused: PROBE_ROOT lies inside a git repository/],
      [{ drop: ["PHARN_SRC"] }, /refused: PHARN_SRC is not set/],
    ];
    for (const [how, message] of cases) {
      const r = collect(fx, out, how);
      assert.equal(r.status, 2, r.stderr);
      assert.match(r.stderr, message);
      assert.ok(nothingWritten(out), "an evidence file was written");
    }
  } finally {
    fs.rmSync(fx.base, { recursive: true, force: true });
  }
});

test("the scrub's parts: the nine record comments, a replacement per class, and what counts as left over", () => {
  assert.throws(() => recordComments({}), /nine comments/);
  assert.throws(() => recordComments({ comments: [{ createdAt: "1", body: "## Task 1/8" }] }), /nine comments/);

  // A runs root that does not exist yet is taken as written (there is nothing to resolve a symlink through).
  const classes = scrubClasses({
    root: path.join(os.tmpdir(), "core630-no-such", "runs"),
    src: path.join(os.tmpdir(), "core630-no-src"),
    extra: [LOGIN],
  });
  assert.deepEqual(
    classes.map((c) => c.put),
    ["<runs>", "<scratch>", "<pharn-src>", "<home>", "<user>", "<host>", "<email>", "<redacted>"]
  );
  const counts = {};
  assert.equal(scrubText(`${ADDRESS} ${FIXTURE_ID} ${LOGIN} ${LOGIN}`, classes, counts), `<email> ${FIXTURE_ID} <redacted> <redacted>`);
  assert.deepEqual(counts, { email: 1, extra: 2 });
  assert.deepEqual(leftovers(`${ADDRESS} ${LOGIN} ${TOKEN} ${FOREIGN_HOME}`, classes), ["email", "extra", "token-shape", "home-shape"]);
  assert.deepEqual(leftovers(`<home>/notes.txt ${FIXTURE_ID}`, classes), []);
});
