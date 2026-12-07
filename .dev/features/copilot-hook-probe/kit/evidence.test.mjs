// CORE-630 record: what `npm test` holds about the committed record, kit and evidence.
//
//   1. every citation in RECORD.md has its row in evidence/ (and no citation-looking text escapes the parser);
//   2. no committed file of this feature holds a home path, a temp root, a token shape or an e-mail address;
//   3. no committed file of this feature sits at a path a coding harness discovers (lessons-learned L70);
//   4. kit/paths.mjs refuses a runs root that is unset or inside a git repository;
//   5. three totals the record states equal the counts over evidence/.
//
// What it does not hold: that a committed line is the line Copilot wrote (the raw logs are not in the repository),
// that RECORD.md equals the comments on CORE-630, and any identifying string outside the shapes of check 2.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCitations, LOOSE_RE } from "./collect-evidence.mjs";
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
