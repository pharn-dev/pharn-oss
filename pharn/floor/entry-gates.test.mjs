// pharn/floor/entry-gates.test.mjs — the entry check's suite (loop-entry-preflight, 6.42.0): the pure rules
// (entry-gates-core.mjs), the CLI end to end in throwaway git repositories (real `npm run` gates, a real detached
// runner), and the ★ WIRING of the pinned lines in /pharn-loop and /pharn-ship, EXECUTED (L45).
//
// Every test that starts a runner aborts it in `finally`, so a failed assertion never leaves a process behind on CI;
// "no gate left running" is observed as ESRCH on the pid the gate itself wrote.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  ENTRY_PATHS,
  EXIT,
  STATUSES,
  REASON_CODES,
  DIGEST_ABSENT,
  DIGEST_UNHASHABLE,
  entryVerdict,
  entryDocument,
  documentDefect,
  runnerRecordDefect,
  resultRecordDefect,
  parsePsTable,
  descendantGroups,
  BEAT_SCHEMA,
  beatRecordDefect,
  beatBound,
  beatAdvanced,
  gateChildGroup,
  killableGroups,
  listingDiff,
  shown,
  RUNNER_SCHEMA,
  RESULT_SCHEMA,
  CHANGES_RECORD,
  inProgressStampView,
  partialGateCount,
} from "./entry-gates-core.mjs";
import { STYLE_SET, unmeasuredRuns, validateStamp } from "./gate-run-core.mjs";
import { commandFamilyText } from "../../.dev/floor/command-family.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const CLI = join(HERE, "entry-gates.mjs");
const RUN_MARKER = join(HERE, "run-marker.mjs");
const PRE_RUN = join(HERE, "pre-run-snapshot.mjs");
const COMMANDS_DIR = join(ROOT, ".claude", "commands");
const FEATURE = "demo";
const NONCE = "0123456789abcdef0123456789abcdef";
const SHA = `sha256:${"a".repeat(64)}`;

// ── the pure rules ───────────────────────────────────────────────────────────────────────────────────────────────
function run(id, exit, extra = {}) {
  return { id, exit, timed_out: false, mutated: false, ...extra };
}

test("entryVerdict: a red NON-style gate counts whatever the feature directory did; a green run is green", () => {
  const stamp = { runs: [run("lint", 0), run("test", 1), run("build", 0)] };
  const fd = [
    { id: "lint", before: DIGEST_ABSENT, after: DIGEST_ABSENT },
    { id: "test", before: DIGEST_ABSENT, after: SHA },
    { id: "build", before: SHA, after: SHA },
  ];
  const v = entryVerdict({ stamp, featureDir: fd, d0: DIGEST_ABSENT });
  assert.equal(v.status, "red");
  assert.deepEqual(v.red, ["test"]);
  assert.deepEqual(v.unattributed, []);
  const g = entryVerdict({ stamp: { runs: [run("lint", 0), run("test", 0)] }, featureDir: fd, d0: DIGEST_ABSENT });
  assert.equal(g.status, "green");
  assert.deepEqual(g.red, []);
});

test("entryVerdict: a red STYLE gate counts only when the feature directory held d0 before AND after it — every member, every way to miss", () => {
  for (const id of STYLE_SET) {
    const stamp = { runs: [run(id, 1)] };
    const at = (before, after) => entryVerdict({ stamp, featureDir: [{ id, before, after }], d0: DIGEST_ABSENT });
    assert.deepEqual(at(DIGEST_ABSENT, DIGEST_ABSENT).red, [id], `${id}: untouched → counts`);
    for (const [before, after, why] of [
      [DIGEST_ABSENT, SHA, "written during the gate"],
      [SHA, SHA, "written before the gate"],
      [DIGEST_UNHASHABLE, DIGEST_UNHASHABLE, "unhashable"],
    ]) {
      const v = at(before, after);
      assert.deepEqual(v.red, [], `${id}: ${why} → not counted`);
      assert.deepEqual(v.unattributed, [id], `${id}: ${why} → reported as unattributed`);
      assert.equal(v.status, "green");
    }
    assert.deepEqual(entryVerdict({ stamp, featureDir: [], d0: DIGEST_ABSENT }).unattributed, [id], `${id}: no digests → unattributed`);
    assert.deepEqual(
      entryVerdict({ stamp, featureDir: [{ id, before: DIGEST_UNHASHABLE, after: DIGEST_UNHASHABLE }], d0: DIGEST_UNHASHABLE })
        .unattributed,
      [id],
      `${id}: an unhashable d0 never attributes`
    );
    // d0 need not be absent: in /pharn-ship the approved SPEC.md is already there.
    assert.deepEqual(entryVerdict({ stamp, featureDir: [{ id, before: SHA, after: SHA }], d0: SHA }).red, [id]);
  }
});

// ── 6.75.0 (entry-timeout-unmeasured): a gate the runner did not measure is UNMEASURED, never red ───────────────────
test("entryVerdict: a timed-out gate is unmeasured, not red, whatever exit the kill left; `mutated` and `excluded` are reported, never decided on", () => {
  for (const exit of [143, 124, 1, 0]) {
    const stamp = {
      runs: [run("test", exit, { timed_out: true }), run("build", 0, { mutated: true })],
      excluded: { declared_in: "pharn.config.json#gates.exclude", ids: ["e2e"] },
    };
    const v = entryVerdict({ stamp, featureDir: [], d0: DIGEST_ABSENT });
    assert.equal(v.status, "unmeasured", `exit ${exit}`);
    assert.deepEqual(v.red, [], `exit ${exit}`);
    assert.deepEqual(v.unattributed, []);
    assert.deepEqual(v.unmeasured, [{ id: "test", cause: "timed-out" }], `exit ${exit}`);
    assert.deepEqual(v.mutated, ["build"]);
    assert.deepEqual(v.excluded, ["e2e"]);
  }
});

test("entryVerdict: exit 126 / 127 is `not-started` (unmeasured); every other non-zero exit without a timeout stays a measured red (control)", () => {
  for (const exit of [126, 127]) {
    const v = entryVerdict({ stamp: { runs: [run("test", exit)] }, featureDir: [], d0: DIGEST_ABSENT });
    assert.equal(v.status, "unmeasured", `exit ${exit}`);
    assert.deepEqual(v.unmeasured, [{ id: "test", cause: "not-started" }], `exit ${exit}`);
    assert.deepEqual(v.red, [], `exit ${exit}`);
  }
  for (const exit of [1, 2, 125, 128, 137, 143]) {
    const v = entryVerdict({ stamp: { runs: [run("test", exit)] }, featureDir: [], d0: DIGEST_ABSENT });
    assert.equal(v.status, "red", `exit ${exit}`);
    assert.deepEqual(v.red, ["test"], `exit ${exit}`);
    assert.deepEqual(v.unmeasured, [], `exit ${exit}`);
  }
});

test("entryVerdict: an unmeasured STYLE gate is unmeasured whatever the feature directory did — never red or unattributed", () => {
  for (const id of STYLE_SET) {
    for (const extra of [{ timed_out: true }, {}]) {
      const exit = extra.timed_out ? 143 : 127;
      const cause = extra.timed_out ? "timed-out" : "not-started";
      for (const [before, after] of [
        [DIGEST_ABSENT, DIGEST_ABSENT],
        [DIGEST_ABSENT, SHA],
        [DIGEST_UNHASHABLE, DIGEST_UNHASHABLE],
      ]) {
        const v = entryVerdict({ stamp: { runs: [run(id, exit, extra)] }, featureDir: [{ id, before, after }], d0: DIGEST_ABSENT });
        assert.deepEqual(v.unmeasured, [{ id, cause }], `${id} ${cause} ${before}→${after}`);
        assert.deepEqual(v.red, []);
        assert.deepEqual(v.unattributed, []);
        assert.equal(v.status, "unmeasured");
      }
    }
  }
});

test("entryVerdict: RED FIRST — a measured red beside an unmeasured gate is status red, and both lists are filled", () => {
  const stamp = { runs: [run("lint", 0), run("build", 2), run("test", 143, { timed_out: true }), run("typecheck", 127)] };
  const v = entryVerdict({ stamp, featureDir: [], d0: DIGEST_ABSENT });
  assert.equal(v.status, "red");
  assert.deepEqual(v.red, ["build"]);
  assert.deepEqual(v.unmeasured, [
    { id: "test", cause: "timed-out" },
    { id: "typecheck", cause: "not-started" },
  ]);
  const doc = entryDocument({ status: v.status, feature: FEATURE, verdict: v, changesRecord: "none" });
  assert.equal(documentDefect(doc), null, "a red document may carry unmeasured entries");
  assert.equal(EXIT[doc.status], 4);
});

test("L35 — `unmeasured` is gate-run-core.mjs unmeasuredRuns minus base:test (one owner), and the core spells no second copy", () => {
  const stamp = {
    runs: [
      run(ENTRY_BASE_TEST_ID, 143, { timed_out: true }), // imported below (6.49.0 section); imports are hoisted
      run("lint", 127),
      run("test", 0, { timed_out: true }),
      run("build", 1),
      run("typecheck", 126),
    ],
  };
  const v = entryVerdict({ stamp, featureDir: [], d0: DIGEST_ABSENT });
  assert.deepEqual(
    v.unmeasured,
    unmeasuredRuns(stamp).filter((u) => u.id !== ENTRY_BASE_TEST_ID)
  );
  assert.equal(v.unmeasured.length, 3, "control: the stamp really holds three unmeasured gates besides the slot");
  const src = readFileSync(join(HERE, "entry-gates-core.mjs"), "utf8");
  assert.ok(src.includes("unmeasuredRuns(stamp)"), "the core calls the one owner");
  assert.doesNotMatch(src, /timed_out\s*===\s*true/, "no second copy of the timed-out predicate");
  assert.doesNotMatch(src, /\b12[67]\b/, "no second copy of the not-started exits");
});

test("EXIT.unmeasured is 6 — the number the commands branch on", () => {
  assert.equal(EXIT.unmeasured, 6);
  assert.ok(STATUSES.includes("unmeasured"));
});

test("documentDefect: `unmeasured` is closed for every status, and an unmeasured status must name a gate and no red", () => {
  for (const status of STATUSES) {
    const verdictStatus = ["green", "red", "unmeasured"].includes(status);
    const verdict =
      status === "unmeasured"
        ? entryVerdict({ stamp: { runs: [run("test", 0, { timed_out: true })] }, featureDir: [], d0: DIGEST_ABSENT })
        : status === "red"
          ? entryVerdict({ stamp: { runs: [run("test", 1)] }, featureDir: [], d0: DIGEST_ABSENT })
          : status === "green"
            ? entryVerdict({ stamp: { runs: [run("test", 0)] }, featureDir: [], d0: DIGEST_ABSENT })
            : null;
    const doc = entryDocument({
      status,
      feature: FEATURE,
      verdict,
      changesRecord: verdictStatus ? "none" : null,
      reasonCode: status === "unusable" ? "crashed" : null,
    });
    assert.ok(Object.hasOwn(doc, "unmeasured"), `${status}: the key is present`);
    assert.equal(documentDefect(doc), null, `${status}: well-formed`);
    if (!verdictStatus) assert.deepEqual(doc.unmeasured, [], `${status}: [] off a verdict`);
  }
  const good = entryDocument({
    status: "unmeasured",
    feature: FEATURE,
    verdict: entryVerdict({ stamp: { runs: [run("test", 0, { timed_out: true })] }, featureDir: [], d0: DIGEST_ABSENT }),
    changesRecord: "none",
  });
  assert.equal(documentDefect(good), null, "control");
  for (const [why, bad] of [
    ["an unmeasured status with no unmeasured gate", { ...good, unmeasured: [] }],
    ["an unmeasured status with a red", { ...good, red: ["build"] }],
    ["a green status with an unmeasured gate", { ...good, status: "green" }],
    ["an unknown cause", { ...good, unmeasured: [{ id: "test", cause: "slow" }] }],
    ["a missing id", { ...good, unmeasured: [{ cause: "timed-out" }] }],
    ["an empty id", { ...good, unmeasured: [{ id: "", cause: "timed-out" }] }],
    ["an extra key", { ...good, unmeasured: [{ id: "test", cause: "timed-out", exit: 143 }] }],
    ["not an array", { ...good, unmeasured: "test" }],
    ["no changes record", { ...good, changes_record: null }],
    ["a missing key", Object.fromEntries(Object.entries(good).filter(([k]) => k !== "unmeasured"))],
  ]) {
    assert.notEqual(documentDefect(bad), null, why);
  }
});

test("EXIT covers every status, distinct, and never 1 (a crash is never a verdict)", () => {
  assert.deepEqual(Object.keys(EXIT).sort(), [...STATUSES].sort());
  assert.equal(new Set(Object.values(EXIT)).size, STATUSES.length);
  assert.ok(!Object.values(EXIT).includes(1));
});

test("the runner and result records are CLOSED both ways", () => {
  const rec = { schema: RUNNER_SCHEMA, feature: FEATURE, nonce: NONCE, pid: null, timeout_ms: 540000, d0: DIGEST_ABSENT };
  assert.equal(runnerRecordDefect(rec), null);
  assert.equal(runnerRecordDefect({ ...rec, pid: 1234 }), null);
  for (const [why, bad] of [
    ["extra key", { ...rec, x: 1 }],
    ["missing key", Object.fromEntries(Object.entries(rec).filter(([k]) => k !== "d0"))],
    ["bad nonce", { ...rec, nonce: "x" }],
    ["pid 1", { ...rec, pid: 1 }],
    ["bad slug", { ...rec, feature: "../x" }],
    ["bad digest", { ...rec, d0: "sha256:zz" }],
    ["schema", { ...rec, schema: "x" }],
  ]) {
    assert.notEqual(runnerRecordDefect(bad), null, why);
  }
  const done = {
    schema: RESULT_SCHEMA,
    status: "done",
    feature: FEATURE,
    nonce: NONCE,
    stamp_sha256: "b".repeat(64),
    feature_dir: [],
    gate_changes: [{ id: "build", paths: [["next-env.d.ts", "c".repeat(64)]] }],
  };
  assert.equal(resultRecordDefect(done), null);
  for (const [why, bad] of [
    ["extra key", { ...done, detail: "x" }],
    ["no gate_changes", Object.fromEntries(Object.entries(done).filter(([k]) => k !== "gate_changes"))],
    ["a gate change that is not [path, digest]", { ...done, gate_changes: [{ id: "build", paths: [["x", "sha256:zz"]] }] }],
    [
      "a repeated gate_changes id",
      {
        ...done,
        gate_changes: [
          { id: "b", paths: [] },
          { id: "b", paths: [] },
        ],
      },
    ],
    ["bad sha", { ...done, stamp_sha256: "x" }],
    [
      "repeated id",
      {
        ...done,
        feature_dir: [
          { id: "a", before: SHA, after: SHA },
          { id: "a", before: SHA, after: SHA },
        ],
      },
    ],
    ["bad digest", { ...done, feature_dir: [{ id: "a", before: "?", after: SHA }] }],
    ["unknown status", { ...done, status: "maybe" }],
    [
      "unusable without a known reason",
      { schema: RESULT_SCHEMA, status: "unusable", feature: FEATURE, nonce: NONCE, reason_code: "x", runner_reason: null, detail: "" },
    ],
    [
      "unusable with a foreign runner_reason",
      {
        schema: RESULT_SCHEMA,
        status: "unusable",
        feature: FEATURE,
        nonce: NONCE,
        reason_code: "child-refused",
        runner_reason: "x",
        detail: "",
      },
    ],
  ]) {
    assert.notEqual(resultRecordDefect(bad), null, why);
  }
  assert.equal(
    resultRecordDefect({
      schema: RESULT_SCHEMA,
      status: "unusable",
      feature: FEATURE,
      nonce: NONCE,
      reason_code: "child-refused",
      runner_reason: "tree-changed-between-gates",
      detail: "d",
    }),
    null
  );
});

test("L62 — `shown` never throws, on the value whose String() does (control asserted)", () => {
  const hostile = JSON.parse('{"toString":1}');
  assert.throws(() => String(hostile), "control: String() really throws on it");
  assert.equal(typeof shown(hostile), "string");
  assert.equal(typeof shown([hostile]), "string");
  assert.equal(documentDefect(entryDocument({ status: "unusable", feature: FEATURE, reasonCode: "crashed", detail: hostile })), null);
});

test("parsePsTable / descendantGroups: integer rows only; transitive; the root's own group and groups <= 1 never returned", () => {
  const rows = parsePsTable(" 10 1 10\n 11 10 10\n 12 11 12\n 13 12 12\n 14 1 14\nnot a row\n 15 12 0\n 16 13 16\n");
  assert.equal(rows.length, 7);
  assert.deepEqual(descendantGroups(rows, 10), [12, 16]);
  assert.deepEqual(descendantGroups(rows, 99), []);
});

test("killableGroups (review R4): a survivor group is killed only when one of its processes still matches a frozen (pid, ppid, pgid); a reused group id is never signalled", () => {
  const frozen = [
    { pid: 12, ppid: 11, pgid: 12 },
    { pid: 13, ppid: 12, pgid: 12 },
    { pid: 16, ppid: 13, pgid: 16 },
  ];
  assert.deepEqual(killableGroups(frozen, [{ pid: 13, ppid: 12, pgid: 12 }], [12, 16]), [12], "a member of the frozen group");
  assert.deepEqual(killableGroups(frozen, [{ pid: 16, ppid: 1, pgid: 16 }], [12, 16]), [], "reparented or reused: not the frozen triple");
  assert.deepEqual(killableGroups(frozen, [], [12, 16]), []);
});

// ── THE BEAT (7.32.2, CORE-615): the pure rules ──────────────────────────────────────────────────────────────────
const RUNNER_REC = { schema: RUNNER_SCHEMA, feature: FEATURE, nonce: NONCE, pid: 4242, timeout_ms: 1000, d0: DIGEST_ABSENT };
const beatOf = (over = {}) => ({ schema: BEAT_SCHEMA, feature: FEATURE, nonce: NONCE, pid: 4242, seq: 1, ...over });

test("beatRecordDefect (CORE-615): closed both ways — every field's refusal, and total over hostile parsed JSON (L62)", () => {
  assert.equal(beatRecordDefect(beatOf()), null);
  const hostile = JSON.parse('{"toString":1}');
  assert.throws(() => String(hostile), "control: String() really throws on it");
  const bad = [
    [null, /not an object/],
    [[], /not an object/],
    [hostile, /exactly the keys/],
    [{ ...beatOf(), extra: 1 }, /exactly the keys/],
    [beatOf({ schema: "pharn-entry-beat/2" }), /schema/],
    [beatOf({ feature: "Not A Slug" }), /feature/],
    [beatOf({ feature: hostile }), /feature/],
    [beatOf({ nonce: "abc" }), /nonce/],
    [beatOf({ pid: 1 }), /pid/],
    [beatOf({ pid: -4242 }), /pid/],
    [beatOf({ pid: "4242" }), /pid/],
    [beatOf({ pid: hostile }), /pid/],
    [beatOf({ seq: 0 }), /seq/],
    [beatOf({ seq: 1.5 }), /seq/],
    [beatOf({ seq: hostile }), /seq/],
  ];
  for (const [b, re] of bad) assert.match(beatRecordDefect(b), re, JSON.stringify(b));
});

test("beatAdvanced (CORE-615): true ONLY for two reads bound to the runner record (nonce, feature, pid) with a greater seq — each binding is falsifiable (L60)", () => {
  assert.equal(beatAdvanced(beatOf({ seq: 1 }), beatOf({ seq: 2 }), RUNNER_REC), true, "the positive case");
  assert.equal(beatAdvanced(beatOf({ seq: 2 }), beatOf({ seq: 2 }), RUNNER_REC), false, "no advance");
  assert.equal(beatAdvanced(beatOf({ seq: 3 }), beatOf({ seq: 2 }), RUNNER_REC), false, "backwards");
  const other = "f".repeat(32);
  assert.equal(beatAdvanced(beatOf({ nonce: other, seq: 1 }), beatOf({ nonce: other, seq: 2 }), RUNNER_REC), false, "another nonce");
  assert.equal(beatAdvanced(beatOf({ feature: "x", seq: 1 }), beatOf({ feature: "x", seq: 2 }), RUNNER_REC), false, "another feature");
  assert.equal(beatAdvanced(beatOf({ pid: 99, seq: 1 }), beatOf({ pid: 99, seq: 2 }), RUNNER_REC), false, "another pid");
  assert.equal(beatAdvanced(beatOf({ seq: 1 }), { ...beatOf({ seq: 2 }), extra: 1 }, RUNNER_REC), false, "a defective later read");
  assert.equal(beatAdvanced(null, beatOf({ seq: 2 }), RUNNER_REC), false, "no first read");
  assert.equal(beatAdvanced(beatOf({ seq: 1 }), beatOf({ seq: 2 }), { ...RUNNER_REC, pid: null }), false, "a record with no pid");
  assert.equal(beatBound(beatOf(), RUNNER_REC), true);
  assert.equal(beatBound(beatOf(), null), false);
});

test("gateChildGroup (CORE-615): run-gates' lock.child → {pgid, runnerPid}; null for anything not two pids above 1, or the runner's own group", () => {
  assert.deepEqual(gateChildGroup({ runner_pid: 500, pgid: 501, started_ms: 1 }, RUNNER_REC), { pgid: 501, runnerPid: 500 });
  const hostile = JSON.parse('{"toString":1}');
  for (const v of [
    null,
    [],
    hostile,
    { runner_pid: 500 },
    { runner_pid: 500, pgid: 1 },
    { runner_pid: 500, pgid: 0 },
    { runner_pid: 500, pgid: -501 },
    { runner_pid: 500, pgid: "501" },
    { runner_pid: 500, pgid: hostile },
    { pgid: 501 },
    { runner_pid: 1, pgid: 501 },
    { runner_pid: 500, pgid: RUNNER_REC.pid },
  ])
    assert.equal(gateChildGroup(v, RUNNER_REC), null, JSON.stringify(v));
});

test("listingDiff + entryVerdict (review R1): only a MUTATED gate's changes are taken; the last such gate's digest wins; a path back at HEAD is recorded with its digest now", () => {
  const before = new Map([
    ["a", "1".repeat(64)],
    ["b", "2".repeat(64)],
  ]);
  const after = new Map([
    ["a", "3".repeat(64)],
    ["c", "4".repeat(64)],
  ]);
  assert.deepEqual(
    listingDiff(before, after, () => "5".repeat(64)),
    [
      ["a", "3".repeat(64)],
      ["b", "5".repeat(64)],
      ["c", "4".repeat(64)],
    ]
  );
  const stamp = { runs: [run("lint", 0), run("build", 0, { mutated: true }), run("e2e", 0, { mutated: true })] };
  const gateChanges = [
    { id: "lint", paths: [["x", "6".repeat(64)]] },
    { id: "build", paths: [["n", "7".repeat(64)]] },
    { id: "e2e", paths: [["n", "8".repeat(64)]] },
  ];
  const v = entryVerdict({ stamp, featureDir: [], d0: DIGEST_ABSENT, gateChanges });
  assert.deepEqual(v.mutated, ["build", "e2e"]);
  assert.deepEqual(v.changed, [["n", "8".repeat(64)]], "lint was not mutated: its listing diff is not taken");
});

// ── the CLI, end to end ──────────────────────────────────────────────────────────────────────────────────────────
/** A gate script: optionally writes its pid, writes files, sleeps, then exits. Committed into the sandbox. */
function gateSource({ exit = 0, sleepMs = 0, pidFile = null, writes = [] }) {
  return [
    'const fs = require("node:fs"); const path = require("node:path");',
    pidFile ? `fs.writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));` : "",
    ...writes.map(
      ([p, c]) =>
        `fs.mkdirSync(path.dirname(${JSON.stringify(p)}), {recursive: true}); fs.writeFileSync(${JSON.stringify(p)}, ${JSON.stringify(c)});`
    ),
    `setTimeout(() => process.exit(${exit}), ${sleepMs});`,
  ].join("\n");
}

function sandbox({ gates = {}, config = null, noPackage = false, ignoreStateRoot = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "entry-gates-"));
  const scripts = {};
  mkdirSync(join(dir, "gates"));
  for (const [id, spec] of Object.entries(gates)) {
    const file = `gates/${id.replace(/[^a-z0-9]/g, "_")}.cjs`;
    writeFileSync(join(dir, file), gateSource(spec));
    scripts[id] = `node ${file}`;
  }
  if (!noPackage) writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "sb", private: true, scripts }));
  if (config) writeFileSync(join(dir, "pharn.config.json"), JSON.stringify(config));
  // ignoreStateRoot: false is an install that never ignored PHARN's state root (L80) — pharn/.run/ visible to git.
  writeFileSync(join(dir, ".gitignore"), ignoreStateRoot ? "pharn/.run/\n" : "node_modules/\n");
  writeFileSync(join(dir, "a.txt"), "a\n");
  const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  git("init", "-q", ".");
  git("add", "-A");
  git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init");
  return dir;
}

function cli(dir, ...args) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8" });
}
// LOAD HEADROOM (load-flake-regress): a fixture gate is one short `node` process, but under parallel agent load the
// batch recorded this file failing with a `continue` where a verdict was expected and a result file that "never
// appeared" — the 60 s --wait budget and the 15 s / 10 s polls can be outrun. Both ceilings cost nothing when the gates
// finish — --wait returns at the result, a poll at its condition — so they are 5 minutes and 2 minutes.
// Kept EQUAL to each other, so the foreground drain's arithmetic (elapsed + timeout <= budget) is what it was. A test
// that wants a timeout or a `continue` passes its own small value.
const GATE_TIMEOUT_MS = "300000";
const WAIT_BUDGET_MS = "300000";
const POLL_CEILING_MS = 120000; // waitForFile / untilEvent: polls that return as soon as their condition holds
const start = (dir, t = GATE_TIMEOUT_MS) => cli(dir, "--start", "--feature", FEATURE, "--timeout-ms", t);
function wait(dir, budget = WAIT_BUDGET_MS) {
  const r = cli(dir, "--wait", "--feature", FEATURE, "--budget-ms", budget);
  const doc = JSON.parse(r.stdout);
  assert.equal(documentDefect(doc), null, `every printed document is well-formed: ${r.stdout}`);
  assert.equal(r.status, EXIT[doc.status], "the exit is the status's");
  return { status: r.status, doc };
}
// THE TAKEOVER CLOCK (7.3.0, audit 2026-11-03 LOW-1). A takeover gets its free first slow step only when the wait call
// reached it within POLL_MS (250 ms) of starting, and after that step it may start another only while elapsed + gate
// timeout <= budget — false at once when the two are equal (5 min each, above). On an idle machine every wait call
// reaches the takeover in time, runs one gate, and the pinned retry loop finishes the drain. Under parallel agent load a
// call can spend more than 250 ms before the takeover and run nothing, so six calls ended on exit 5 (`expected 4,
// actual 5`). The virtual-clock preload (load-flake-regress, 6.72.0) FREEZES `Date.now()` in the --wait process — its
// `git` match never fires — so the budget arithmetic reads 0 elapsed at any load and the takeover drains every gate in
// one call. Only that process's clock is frozen: the runner, run-gates.mjs and the gates keep the real one. The two
// TAKEOVER tests keep their retry loops, so the assertions are unchanged.
const FROZEN_CLOCK = `${pathToFileURL(join(HERE, "test-fixtures", "virtual-clock", "preload.mjs")).href}?git=__entry-gates-takeover-never__&ms=1`;
function frozenWait(dir, env = undefined) {
  const r = spawnSync(process.execPath, ["--import", FROZEN_CLOCK, CLI, "--wait", "--feature", FEATURE, "--budget-ms", WAIT_BUDGET_MS], {
    cwd: dir,
    encoding: "utf8",
    ...(env ? { env } : {}),
  });
  const doc = JSON.parse(r.stdout);
  assert.equal(documentDefect(doc), null, `every printed document is well-formed: ${r.stdout}`);
  assert.equal(r.status, EXIT[doc.status], "the exit is the status's");
  return { status: r.status, doc, stdout: r.stdout, stderr: r.stderr };
}
const abort = (dir) => cli(dir, "--abort", "--feature", FEATURE);
function cleanup(dir) {
  abort(dir);
  rmSync(dir, { recursive: true, force: true });
}
function gone(pid) {
  try {
    process.kill(pid, 0);
    return false;
  } catch (e) {
    return e.code === "ESRCH";
  }
}
function waitForFile(p, ms = POLL_CEILING_MS) {
  const until = Date.now() + ms;
  while (!existsSync(p) && Date.now() < until) execFileSync("sleep", ["0.1"]);
  assert.ok(existsSync(p), `${p} never appeared`);
}

test("CLI: green — every discovered gate runs once, style first, e2e kept; the document lists them", () => {
  const dir = sandbox({ gates: { test: {}, e2e: {}, lint: {}, build: {} } });
  try {
    const s = start(dir);
    assert.equal(s.status, 0, s.stderr);
    assert.match(s.stdout, /started 4 gate\(s\) .*\(lint, test, build, e2e\)/);
    const { status, doc } = wait(dir);
    assert.equal(status, 0, JSON.stringify(doc));
    assert.deepEqual(
      doc.gates.map((g) => g.id),
      ["lint", "test", "build", "e2e"]
    );
    assert.deepEqual(doc.red, []);
  } finally {
    cleanup(dir);
  }
});

test("CLI: red — a non-style gate's non-zero exit is exit 4, naming it; a style red before any artifact counts too", () => {
  const dir = sandbox({ gates: { lint: { exit: 1 }, test: { exit: 0 }, build: { exit: 2 } } });
  try {
    assert.equal(start(dir).status, 0);
    const { status, doc } = wait(dir);
    assert.equal(status, 4);
    assert.deepEqual(doc.red, ["lint", "build"]);
  } finally {
    cleanup(dir);
  }
});

test("CLI: a front-stage write under pharn/features/<name>/ during the gates neither refuses nor marks a gate mutated; a style red overlapping it is unattributed, a non-style red still counts", () => {
  const spec = join("pharn", "features", FEATURE, "SPEC.md");
  const dir = sandbox({
    gates: {
      lint: { exit: 1, writes: [[spec, "# SPEC\n"]] },
      test: { exit: 1, writes: [[join("pharn", "features", FEATURE, "PLAN.md"), "# PLAN\n"]] },
      build: { exit: 0 },
    },
  });
  try {
    assert.equal(start(dir).status, 0);
    const { status, doc } = wait(dir);
    assert.equal(status, 4, JSON.stringify(doc));
    assert.deepEqual(doc.red, ["test"]);
    assert.deepEqual(doc.unattributed, ["lint"]);
    assert.deepEqual(doc.mutated, [], "the feature directory is outside the entry fingerprint");
  } finally {
    cleanup(dir);
  }
});

test("CLI: a write OUTSIDE the feature directory during a gate is reported as `mutated` (control for the exclusion), with its path; with no run open nothing is recorded", () => {
  const dir = sandbox({ gates: { test: { exit: 0, writes: [["b.txt", "b\n"]] } } });
  try {
    assert.equal(start(dir).status, 0);
    const { status, doc } = wait(dir);
    assert.equal(status, 0);
    assert.deepEqual(doc.mutated, ["test"]);
    assert.deepEqual(doc.changed_paths, ["b.txt"]);
    assert.equal(doc.changes_record, "no-delivery-run");
  } finally {
    cleanup(dir);
  }
});

test("CLI (review R1, reproduced): a `build` gate rewriting a tracked file inside an open run — recorded beside the pre-run snapshot, so the partition reports it while it keeps those bytes", () => {
  const dir = sandbox({ gates: { lint: {}, build: { exit: 0, writes: [["a.txt", "rewritten by the build\n"]] } } });
  try {
    const o = spawnSync(process.execPath, [RUN_MARKER, "--open", "pharn-ship", FEATURE], { cwd: dir, encoding: "utf8" });
    assert.equal(o.status, 0, o.stderr);
    assert.equal(start(dir).status, 0);
    const { status, doc } = wait(dir);
    assert.equal(status, 0, JSON.stringify(doc));
    assert.deepEqual(doc.mutated, ["build"]);
    assert.deepEqual(doc.changed_paths, ["a.txt"], "lint changed nothing; the gates/*.cjs files are not listed");
    assert.equal(doc.changes_record, "recorded");
    const ask = (code) =>
      spawnSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `const m = await import(${JSON.stringify(PRE_RUN)}); const head = (await import("node:child_process")).execFileSync("git", ["rev-parse", "HEAD"], {encoding: "utf8"}).trim(); ${code}`,
        ],
        { cwd: dir, encoding: "utf8" }
      );
    const r = ask(`console.log(JSON.stringify(m.entryChangesUnchanged({ feature: "demo", base: head, inside: ["a.txt"] })));`);
    assert.deepEqual(JSON.parse(r.stdout), { status: "applied", unchanged: ["a.txt"] });
    writeFileSync(join(dir, "a.txt"), "then the build edited it\n");
    const r2 = ask(`console.log(JSON.stringify(m.entryChangesUnchanged({ feature: "demo", base: head, inside: ["a.txt"] })));`);
    assert.deepEqual(JSON.parse(r2.stdout).unchanged, []);
    // A new --start removes the earlier run's record.
    assert.equal(start(dir).status, 0);
    wait(dir);
    const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], { cwd: dir, encoding: "utf8" }).trim();
    assert.ok(existsSync(join(gitDir, "pharn-entry-gate-changes.json")), "the re-run's build rewrote it again and re-recorded");
  } finally {
    cleanup(dir);
  }
});

test("CLI (review R6): --start refuses `runner-unverifiable`, wiping nothing, when an earlier runner's pid is alive and ps cannot verify it", () => {
  const dir = sandbox({ gates: { test: {} } });
  try {
    mkdirSync(join(dir, ENTRY_PATHS.root), { recursive: true });
    const rec = { schema: RUNNER_SCHEMA, feature: FEATURE, nonce: NONCE, pid: process.pid, timeout_ms: 1000, d0: DIGEST_ABSENT };
    writeFileSync(join(dir, ENTRY_PATHS.runner), JSON.stringify(rec));
    const r = spawnSync(process.execPath, [CLI, "--start", "--feature", FEATURE, "--timeout-ms", "60000"], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, PATH: "/nonexistent-for-the-test" },
    });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /refused runner-unverifiable/);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8")), rec, "nothing was wiped");
    assert.ok(!gone(process.pid), "and nothing was signalled");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: a timed-out gate is UNMEASURED — exit 6, not red (6.75.0; it was exit 4 before)", () => {
  const dir = sandbox({ gates: { test: { sleepMs: 20000 } } });
  try {
    assert.equal(start(dir, "800").status, 0);
    const { status, doc } = wait(dir);
    assert.equal(status, 6, JSON.stringify(doc));
    assert.equal(doc.status, "unmeasured");
    assert.deepEqual(doc.red, []);
    assert.deepEqual(doc.unmeasured, [{ id: "test", cause: "timed-out" }]);
    assert.equal(doc.gates[0].timed_out, true);
  } finally {
    cleanup(dir);
  }
});

test("CLI: no gates — no package.json, or no allowlisted script — is exit 3 at start AND at wait (L34)", () => {
  for (const opts of [{ noPackage: true }, { gates: { other: {} } }]) {
    const dir = sandbox(opts);
    try {
      assert.equal(start(dir).status, 3, JSON.stringify(opts));
      assert.equal(wait(dir).status, 3);
    } finally {
      cleanup(dir);
    }
  }
});

test("CLI: the project's gates.exclude is honoured and disclosed; a malformed one refuses at start (child-refused, its runner reason)", () => {
  const dir = sandbox({ gates: { test: {}, build: { exit: 1 } }, config: { gates: { exclude: ["build"] } } });
  try {
    assert.equal(start(dir).status, 0);
    const { status, doc } = wait(dir);
    assert.equal(status, 0, "the excluded red gate never ran");
    assert.deepEqual(doc.excluded, ["build"]);
  } finally {
    cleanup(dir);
  }
  const bad = sandbox({ gates: { test: {} }, config: { gates: { exclude: ["nope"] } } });
  try {
    const s = start(bad);
    assert.equal(s.status, 2);
    assert.match(s.stderr, /refused child-refused/);
    const { doc } = wait(bad);
    assert.equal(doc.reason_code, "child-refused");
    assert.equal(doc.runner_reason, "bad-gate-exclusion");
  } finally {
    cleanup(bad);
  }
});

test("CLI: continue — the budget is spent while the gates run (exit 5); the same line again gets the verdict", () => {
  const dir = sandbox({ gates: { test: { sleepMs: 2500 } } });
  try {
    assert.equal(start(dir).status, 0);
    const first = wait(dir, "300");
    assert.equal(first.status, 5);
    assert.equal(first.doc.status, "continue");
    assert.equal(wait(dir).status, 0);
  } finally {
    cleanup(dir);
  }
});

test("CLI: --abort stops a running gate (ESRCH on its pid), records `aborted`, and --wait reads it; a second abort is a no-op", () => {
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const dir = sandbox({ gates: { test: { sleepMs: 30000, pidFile } } });
  try {
    assert.equal(start(dir).status, 0);
    waitForFile(pidFile);
    const pid = Number(readFileSync(pidFile, "utf8"));
    const a = abort(dir);
    assert.equal(a.status, 0);
    assert.match(a.stdout, /gate group\(s\) were stopped/);
    assert.ok(gone(pid), "the gate is not running after --abort");
    const { doc } = wait(dir);
    assert.equal(doc.reason_code, "aborted");
    assert.equal(abort(dir).status, 0);
  } finally {
    cleanup(dir);
    rmSync(dirname(pidFile), { recursive: true, force: true });
  }
});

test("CLI: a new --start supersedes the tree's earlier runner (one per tree, L38) — the earlier gate is gone", () => {
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const dir = sandbox({ gates: { test: { sleepMs: 30000, pidFile } } });
  try {
    assert.equal(start(dir).status, 0);
    waitForFile(pidFile);
    const first = Number(readFileSync(pidFile, "utf8"));
    rmSync(pidFile);
    const s = start(dir);
    assert.equal(s.status, 0);
    assert.match(s.stdout, /superseded/);
    assert.ok(gone(first), "the superseded runner's gate was stopped");
  } finally {
    cleanup(dir);
    rmSync(dirname(pidFile), { recursive: true, force: true });
  }
});

test("CLI: --abort never signals a pid that is not this runner (a reused pid) — and is a no-op for another feature or no record", () => {
  const dir = sandbox({ gates: { test: {} } });
  try {
    assert.match(abort(dir).stdout, /nothing to abort/);
    mkdirSync(join(dir, ENTRY_PATHS.root), { recursive: true });
    const rec = { schema: RUNNER_SCHEMA, feature: FEATURE, nonce: NONCE, pid: process.pid, timeout_ms: 1000, d0: DIGEST_ABSENT };
    writeFileSync(join(dir, ENTRY_PATHS.runner), JSON.stringify(rec));
    const a = abort(dir);
    assert.equal(a.status, 0);
    assert.match(a.stdout, /no runner is running/);
    assert.ok(!gone(process.pid), "this test process was not signalled");
    writeFileSync(join(dir, ENTRY_PATHS.runner), JSON.stringify({ ...rec, feature: "other" }));
    assert.match(abort(dir).stdout, /another feature/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ── THE BEAT (7.32.2, CORE-615): --abort with `ps` unavailable, end to end ───────────────────────────────────────────
// `ps` is taken away per call through PATH, in the two ways a sandbox presents it: no `ps` on PATH at all (ENOENT), and
// a `ps` that is found but cannot be executed (EACCES — the shape of Claude Code's sandbox refusing the setuid
// `/bin/ps`, which node reports as a spawn error, EPERM, measured with `sandbox-exec`). Each test asserts its PATH
// really hides `ps` (a control) before relying on it.
// NO PROCESS LEFT BEHIND (GATE 1 condition b): every process a test spawns is killed by group in `finally`, whatever
// assertion failed; each bystander also exits on its own after BYSTANDER_LIFE_MS, and each fixture gate after 60 s, so a
// crashed test process cannot leave one running for long. The real runner is aborted by `cleanup` (with `ps`).
// LOAD: every wait is an until-loop with a generous ceiling that returns as soon as its condition holds; the beat check
// itself is seq-based (a later bound read with a greater seq), with a 10 s give-up — a frozen runner, not a slow one.
const BYSTANDER_LIFE_MS = 180000;
function noPsPath(kind) {
  const d = mkdtempSync(join(tmpdir(), `entry-nops-${kind}-`));
  if (kind === "refused") {
    writeFileSync(join(d, "ps"), "#!/bin/sh\nexit 0\n");
    chmodSync(join(d, "ps"), 0o644); // found on PATH, not executable: the exec is refused
  }
  const probe = spawnSync("ps", ["-p", String(process.pid)], { env: { PATH: d }, encoding: "utf8" });
  assert.ok(probe.error, `control: ps is unavailable on this PATH (${kind}) — got status ${probe.status}`);
  assert.equal(probe.error.code, kind === "refused" ? "EACCES" : "ENOENT", "control: the refusal is the planned kind");
  return d;
}
/** The bystander's program: a CONSTANT. Its data arrives as argv — [lifeMs, beatFile, schema, feature, nonce], the last
 *  four empty for a bystander that writes no beat — never spliced into the code (CodeQL js/bad-code-sanitization). */
const BYSTANDER_SCRIPT = [
  'const fs = require("node:fs");',
  "const [lifeMs, beatFile, schema, feature, nonce] = process.argv.slice(1);",
  "setTimeout(() => process.exit(0), Number(lifeMs));",
  "setInterval(() => {}, 1000);",
  "if (beatFile) {",
  "  let seq = 0;",
  "  const w = () => {",
  "    fs.writeFileSync(beatFile + '.t', JSON.stringify({ schema, feature, nonce, pid: process.pid, seq: ++seq }));",
  "    fs.renameSync(beatFile + '.t', beatFile);",
  "  };",
  "  w();",
  "  setInterval(w, 100);",
  "}",
].join("\n");
/** Starts argv[1] (a program) with the rest of argv as its arguments, detached, prints its pid and exits. A CONSTANT. */
const LAUNCHER_SCRIPT =
  'const [code, ...rest] = process.argv.slice(1); const c = require("node:child_process").spawn(process.execPath, ["-e", code, ...rest], { detached: true, stdio: "ignore" });' +
  " c.unref(); process.stdout.write(String(c.pid));";
/** A live process in its own group that is NOT a runner — optionally writing a beat every 100 ms with `nonce`. */
function bystander({ beatFile = null, nonce = NONCE } = {}) {
  const data = beatFile ? [beatFile, BEAT_SCHEMA, FEATURE, nonce] : ["", "", "", ""];
  // Started through a launcher that exits at once, so the bystander's parent is init/launchd, which reaps it when it
  // dies. A direct child of this test process would stay a zombie (kill 0 succeeds) while the test blocks in a
  // synchronous wait, and "gone" could never be observed.
  const r = spawnSync(process.execPath, ["-e", LAUNCHER_SCRIPT, BYSTANDER_SCRIPT, String(BYSTANDER_LIFE_MS), ...data], {
    encoding: "utf8",
  });
  const pid = Number(r.stdout);
  assert.ok(Number.isInteger(pid) && pid > 1, `the bystander started: ${r.stdout}${r.stderr}`);
  return { pid };
}
function killGroupQuietly(pid) {
  if (!Number.isInteger(pid) || pid <= 1) return;
  for (const sig of ["SIGCONT", "SIGKILL"]) {
    try {
      process.kill(-pid, sig);
    } catch {
      /* gone */
    }
  }
}
function killQuietly(pid) {
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    /* gone */
  }
}
function untilGone(pid, ms = POLL_CEILING_MS) {
  const until = Date.now() + ms;
  while (!gone(pid) && Date.now() < until) execFileSync("sleep", ["0.1"]);
  return gone(pid);
}
function abortWithPath(dir, pathDir) {
  return spawnSync(process.execPath, [CLI, "--abort", "--feature", FEATURE], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, PATH: pathDir },
  });
}
/** A runner record naming `pid` (no runner was started), in a fresh sandbox's entry root. */
function plantRunner(dir, pid) {
  mkdirSync(join(dir, ENTRY_PATHS.root), { recursive: true });
  writeFileSync(join(dir, ENTRY_PATHS.runner), JSON.stringify({ ...RUNNER_REC, pid }));
}

for (const kind of ["absent", "refused"]) {
  test(`CLI ★ (CORE-615 AC1, ps ${kind}): --abort stops the runner it started and the gate it is running — and only them — verified by the runner's beat`, () => {
    const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
    const dir = sandbox({ gates: { test: { sleepMs: 60000, pidFile } } });
    const pathDir = noPsPath(kind);
    const by = bystander();
    let gatePid = null;
    let runnerPid = null;
    try {
      assert.equal(start(dir).status, 0);
      waitForFile(pidFile);
      gatePid = Number(readFileSync(pidFile, "utf8"));
      runnerPid = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8")).pid;
      waitForFile(join(dir, ENTRY_PATHS.beat)); // L60: the route under test has a beat to read
      waitForFile(join(dir, ENTRY_PATHS.gateChild)); // and run-gates has recorded the running gate's group
      const a = abortWithPath(dir, pathDir);
      assert.equal(a.status, 0, a.stderr);
      assert.match(
        a.stdout,
        /the runner and 1 gate group\(s\) were stopped \(the runner verified by its beat; ps -A unavailable/,
        a.stdout
      );
      assert.ok(untilGone(gatePid), "the gate is not running after --abort");
      assert.ok(untilGone(runnerPid), "the runner is not running after --abort");
      assert.ok(!gone(by.pid), "a process that is not this runner's was not signalled");
      assert.equal(JSON.parse(readFileSync(join(dir, ENTRY_PATHS.result), "utf8")).status, "aborted");
    } finally {
      killGroupQuietly(by.pid);
      cleanup(dir); // --abort with ps: the runner and its gates, if this test failed before its own abort
      if (runnerPid !== null && !gone(runnerPid)) killGroupQuietly(runnerPid);
      if (gatePid !== null && !gone(gatePid)) killQuietly(gatePid);
      rmSync(pathDir, { recursive: true, force: true });
      rmSync(dirname(pidFile), { recursive: true, force: true });
    }
  });
}

test("CLI ★ (CORE-615 AC2): with ps unavailable, a live pid the beat does not verify is NEVER signalled — no beat, a frozen beat, an advancing beat for another nonce; the positive twin (the record's nonce) IS signalled", () => {
  const dir = sandbox({ gates: { test: {} } });
  const pathDir = noPsPath("absent");
  const spawned = [];
  const beatFile = join(dir, ENTRY_PATHS.beat);
  const unverified = /could not be verified; nothing was signalled/;
  try {
    // (a) no beat at all
    const a = bystander();
    spawned.push(a.pid);
    plantRunner(dir, a.pid);
    const ra = abortWithPath(dir, pathDir);
    assert.equal(ra.status, 0, ra.stderr);
    assert.match(ra.stdout, unverified, "(a)");
    assert.ok(!gone(a.pid), "(a) not signalled");
    assert.ok(!existsSync(join(dir, ENTRY_PATHS.result)), "(a) no aborted result is written");

    // (b) a beat bound to the record that never advances (a dead runner's last beat, the pid since reused)
    writeFileSync(beatFile, JSON.stringify({ schema: BEAT_SCHEMA, feature: FEATURE, nonce: NONCE, pid: a.pid, seq: 7 }));
    const rb = abortWithPath(dir, pathDir);
    assert.match(rb.stdout, unverified, "(b)");
    assert.ok(!gone(a.pid), "(b) not signalled");
    rmSync(beatFile);

    // (c) an advancing beat written by the live pid itself, but for ANOTHER nonce
    const c = bystander({ beatFile, nonce: "f".repeat(32) });
    spawned.push(c.pid);
    plantRunner(dir, c.pid);
    waitForFile(beatFile);
    const rc = abortWithPath(dir, pathDir);
    assert.match(rc.stdout, unverified, "(c)");
    assert.ok(!gone(c.pid), "(c) not signalled");
    killGroupQuietly(c.pid);
    assert.ok(untilGone(c.pid), "(c) torn down before (d)");
    rmSync(beatFile, { force: true });

    // (d) the positive twin: the same writer with the record's nonce — the binding is what (c) refused
    const d = bystander({ beatFile, nonce: NONCE });
    spawned.push(d.pid);
    plantRunner(dir, d.pid);
    waitForFile(beatFile);
    const rd = abortWithPath(dir, pathDir);
    assert.match(rd.stdout, /the runner and 0 gate group\(s\) were stopped \(the runner verified by its beat/, rd.stdout);
    assert.ok(untilGone(d.pid), "(d) signalled: the verified pid's group was killed");
    assert.ok(!gone(a.pid), "(d) and still nothing else");
  } finally {
    for (const pid of spawned) killGroupQuietly(pid);
    rmSync(dir, { recursive: true, force: true });
    rmSync(pathDir, { recursive: true, force: true });
  }
});

// A `ps` that is the real one, except that its SECOND `-A` listing fails — the listing that confirms the frozen set.
// A CONSTANT; the counter file arrives through the environment.
const FLAKY_PS_SCRIPT = [
  "#!/bin/sh",
  'case " $* " in',
  '  *" -A "*)',
  '    n=$(cat "$PS_LISTINGS_FILE" 2>/dev/null || echo 0); n=$((n + 1)); echo "$n" > "$PS_LISTINGS_FILE"',
  '    [ "$n" -ge 2 ] && exit 1 ;;',
  "esac",
  'for p in /bin/ps /usr/bin/ps; do [ -x "$p" ] && exec "$p" "$@"; done',
  "exit 127",
  "",
].join("\n");
// A gate that writes its pid, starts a child in its OWN process group (a descendant group the listing finds), writes
// that child's pid, and sleeps. A CONSTANT; both paths arrive through the environment.
const DETACHING_GATE_SCRIPT = [
  'const fs = require("node:fs");',
  'const { spawn } = require("node:child_process");',
  "fs.writeFileSync(process.env.GATE_PID_FILE, String(process.pid));",
  'const c = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { detached: true, stdio: "ignore" });',
  "c.unref();",
  "fs.writeFileSync(process.env.CHILD_PID_FILE, String(c.pid));",
  "setTimeout(() => process.exit(0), 60000);",
  "",
].join("\n");

test("CLI (CORE-615, PR review): a listing that fails AFTER descendant groups were frozen leaves none of them stopped — each still gets TERM + CONT beside run-gates' gate group", () => {
  const dir = sandbox({ gates: { test: {} } });
  writeFileSync(join(dir, "gates", "test.cjs"), DETACHING_GATE_SCRIPT);
  execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qam", "detaching gate"], { cwd: dir });
  const work = mkdtempSync(join(tmpdir(), "entry-flakyps-"));
  const fake = join(work, "bin");
  mkdirSync(fake);
  writeFileSync(join(fake, "ps"), FLAKY_PS_SCRIPT);
  chmodSync(join(fake, "ps"), 0o755);
  const files = {
    GATE_PID_FILE: join(work, "gate.pid"),
    CHILD_PID_FILE: join(work, "child.pid"),
    PS_LISTINGS_FILE: join(work, "listings"),
  };
  let gatePid = null;
  let childPid = null;
  try {
    const s = spawnSync(process.execPath, [CLI, "--start", "--feature", FEATURE, "--timeout-ms", GATE_TIMEOUT_MS], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, ...files },
    });
    assert.equal(s.status, 0, s.stderr);
    waitForFile(files.CHILD_PID_FILE);
    gatePid = Number(readFileSync(files.GATE_PID_FILE, "utf8"));
    childPid = Number(readFileSync(files.CHILD_PID_FILE, "utf8"));
    waitForFile(join(dir, ENTRY_PATHS.gateChild));
    const a = spawnSync(process.execPath, [CLI, "--abort", "--feature", FEATURE], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, ...files, PATH: `${fake}:${process.env.PATH}` },
    });
    assert.equal(a.status, 0, a.stderr);
    assert.equal(readFileSync(files.PS_LISTINGS_FILE, "utf8").trim(), "2", "control: one listing succeeded, the second failed");
    assert.match(a.stdout, /the runner and 2 gate group\(s\) were stopped/, a.stdout);
    assert.ok(untilGone(childPid, 30000), "the descendant group frozen by the first listing was terminated, not left stopped");
    assert.ok(untilGone(gatePid), "the gate run-gates recorded was stopped");
  } finally {
    if (childPid !== null) killGroupQuietly(childPid);
    if (gatePid !== null && !gone(gatePid)) killQuietly(gatePid);
    cleanup(dir);
    rmSync(work, { recursive: true, force: true });
  }
});

test("CLI (CORE-615): a runner whose beat worker cannot start still runs its gates and decides — it only has no beat", () => {
  const dir = sandbox({ gates: { test: {} } });
  // A preload, inherited by every node process of the run through NODE_OPTIONS (as FROZEN_CLOCK is for --wait), makes
  // `new Worker` throw — the shape of a thread that cannot be created. Only the runner constructs one.
  const pre = mkdtempSync(join(tmpdir(), "entry-noworker-"));
  const preload = join(pre, "no-worker.cjs");
  writeFileSync(
    preload,
    [
      'const wt = require("node:worker_threads");',
      'wt.Worker = class { constructor() { throw new Error("no worker thread for this test"); } };',
      'require("node:module").syncBuiltinESMExports();',
    ].join("\n")
  );
  const env = { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require ${preload}`.trim() };
  const probe = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import { Worker } from "node:worker_threads"; try { new Worker("1", { eval: true }); } catch (e) { process.stdout.write(e.message); }',
    ],
    { env, encoding: "utf8" }
  );
  assert.equal(probe.stdout, "no worker thread for this test", "control: an ESM import of Worker really throws under the preload");
  try {
    const s = spawnSync(process.execPath, [CLI, "--start", "--feature", FEATURE, "--timeout-ms", GATE_TIMEOUT_MS], {
      cwd: dir,
      encoding: "utf8",
      env,
    });
    assert.equal(s.status, 0, s.stderr);
    const { status, doc } = wait(dir);
    assert.equal(status, 0, JSON.stringify(doc));
    assert.ok(!existsSync(join(dir, ENTRY_PATHS.beat)), "no worker, so no beat — and the run was not hurt by it");
  } finally {
    cleanup(dir);
    rmSync(pre, { recursive: true, force: true });
  }
});

test("CLI (CORE-615, L80): with pharn/.run/ VISIBLE to git (an install that never ignored it), the beat written during a gate is no gate's change — no mutated gate, no beat path in gate_changes", () => {
  const dir = sandbox({ gates: { test: { sleepMs: 1500 } }, ignoreStateRoot: false });
  try {
    assert.equal(start(dir).status, 0);
    const { status, doc } = wait(dir);
    assert.equal(status, 0, JSON.stringify(doc));
    assert.ok(existsSync(join(dir, ENTRY_PATHS.beat)), "control: the runner did beat during the run");
    const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: dir, encoding: "utf8" });
    assert.match(untracked, /pharn\/\.run\/pharn-entry\/beat\.json/, "control: git sees the beat in this posture");
    const progress = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.progress), "utf8"));
    assert.deepEqual(
      progress.gate_changes.map((g) => [g.id, g.paths]),
      [["test", []]]
    );
    assert.deepEqual(
      doc.gates.filter((g) => g.mutated),
      [],
      "no gate reads mutated"
    );
  } finally {
    cleanup(dir);
  }
});

test("CLI: TAKEOVER — the runner killed mid-gate (as a harness that kills a Bash call's descendants would), --wait runs what is left itself, keeping the digests so far", () => {
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const dir = sandbox({ gates: { lint: { exit: 1 }, test: { sleepMs: 1500, pidFile }, build: { exit: 2 } } });
  try {
    assert.equal(start(dir).status, 0);
    waitForFile(pidFile);
    const runner = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8"));
    process.kill(-runner.pid, "SIGKILL"); // the runner and run-gates; the gate is its own group and finishes alone
    const progress = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.progress), "utf8"));
    assert.deepEqual(
      progress.feature_dir.map((x) => x.id),
      ["lint"],
      "the gate finished before the kill is in progress.json"
    );
    // A takeover starts a slow step only within the budget (the 6.23.0 rule), so the pinned line is simply run again on
    // exit 5 — exactly what the commands say. The wait runs on the frozen clock (THE TAKEOVER CLOCK, above).
    let r = frozenWait(dir);
    for (let i = 0; i < 5 && r.status === 5; i++) r = frozenWait(dir);
    const { status, doc } = r;
    assert.equal(status, 4, JSON.stringify(doc));
    assert.deepEqual(
      doc.gates.map((g) => g.id),
      ["lint", "test", "build"]
    );
    assert.deepEqual(doc.red, ["lint", "build"], "lint's red is still attributed through the kept digests");
  } finally {
    cleanup(dir);
    rmSync(dirname(pidFile), { recursive: true, force: true });
  }
});

test("CLI: --wait refuses what it cannot bind — no runner, another feature's runner, a foreign result, a changed stamp, a dead runner", () => {
  const dir = sandbox({ gates: { test: {} } });
  try {
    assert.equal(wait(dir).doc.reason_code, "no-runner");
    assert.equal(start(dir).status, 0);
    assert.equal(wait(dir).status, 0);
    const resPath = join(dir, ENTRY_PATHS.result);
    const res = JSON.parse(readFileSync(resPath, "utf8"));
    writeFileSync(resPath, JSON.stringify({ ...res, nonce: NONCE }));
    assert.equal(wait(dir).doc.reason_code, "result-unbound", "another runner's result");
    writeFileSync(resPath, JSON.stringify(res));
    const stampPath = join(dir, ENTRY_PATHS.stamp);
    writeFileSync(stampPath, `${readFileSync(stampPath, "utf8")} `);
    assert.equal(wait(dir).doc.reason_code, "result-unbound", "the stamp is not the one the result names");
    const runner = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8"));
    writeFileSync(join(dir, ENTRY_PATHS.runner), JSON.stringify({ ...runner, feature: "other" }));
    assert.equal(wait(dir).doc.reason_code, "no-runner");
    writeFileSync(join(dir, ENTRY_PATHS.runner), JSON.stringify(runner));
    rmSync(resPath);
    rmSync(stampPath);
    assert.equal(wait(dir).doc.reason_code, "runner-died", "no result, no runner and no gate run in progress");
    writeFileSync(
      resPath,
      JSON.stringify({
        schema: RESULT_SCHEMA,
        status: "unusable",
        feature: FEATURE,
        nonce: runner.nonce,
        reason_code: "child-refused",
        runner_reason: "tree-changed-between-gates",
        detail: "d",
      })
    );
    const u = wait(dir).doc;
    assert.deepEqual([u.reason_code, u.runner_reason], ["child-refused", "tree-changed-between-gates"]);
  } finally {
    cleanup(dir);
  }
});

test("CLI: a symlinked pharn/.run/pharn-entry is refused (path-containment), never followed (L54)", () => {
  const dir = sandbox({ gates: { test: {} } });
  const elsewhere = mkdtempSync(join(tmpdir(), "entry-elsewhere-"));
  try {
    mkdirSync(join(dir, "pharn", ".run"), { recursive: true });
    symlinkSync(elsewhere, join(dir, ENTRY_PATHS.root));
    const s = start(dir);
    assert.equal(s.status, 2);
    assert.match(s.stderr, /refused path-containment/);
    assert.equal(wait(dir).doc.reason_code, "path-containment");
    assert.deepEqual(execFileSync("ls", ["-A", elsewhere], { encoding: "utf8" }), "", "nothing was written through the link");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(elsewhere, { recursive: true, force: true });
  }
});

test("CLI: usage — no default for --timeout-ms or --budget-ms (L41), one mode, a slug, no unknown flag", () => {
  const dir = sandbox({ gates: { test: {} } });
  try {
    for (const args of [
      ["--start", "--feature", FEATURE],
      ["--start", "--feature", FEATURE, "--timeout-ms", "5"],
      ["--wait", "--feature", FEATURE],
      ["--start", "--wait", "--feature", FEATURE, "--timeout-ms", "1000"],
      ["--abort", "--feature", "../x"],
      ["--abort", "--feature", FEATURE, "--extra", "x"],
      ["--abort", "--feature"],
      [],
    ]) {
      const r = cli(dir, ...args);
      assert.equal(r.status, 2, JSON.stringify(args));
    }
    const w = cli(dir, "--wait", "--feature", FEATURE);
    assert.equal(JSON.parse(w.stdout).reason_code, "usage-error");
    assert.ok(!existsSync(join(dir, ENTRY_PATHS.root)), "a usage error writes nothing");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ── gate-evidence-cache (Linear CORE-86): a measured red stops the next run on the same tree at --start ───────────────
const CACHE_FILE = (dir) => join(dir, ".git", "pharn-entry-gate-cache.json");
const startAs = (dir, feature, ...extra) => cli(dir, "--start", ...extra, "--feature", feature, "--timeout-ms", GATE_TIMEOUT_MS);
function waitAs(dir, feature) {
  const r = cli(dir, "--wait", "--feature", feature, "--budget-ms", WAIT_BUDGET_MS);
  const doc = JSON.parse(r.stdout);
  assert.equal(documentDefect(doc), null, r.stdout);
  return { status: r.status, doc, stderr: r.stderr };
}
/** A red recorded by feature `demo`, its feature directory left behind as a stopped run leaves it. */
function recordedRed(gates = { lint: {}, test: { exit: 1 } }) {
  const dir = sandbox({ gates });
  assert.equal(start(dir).status, 0);
  const w = wait(dir);
  assert.equal(w.status, 4, JSON.stringify(w.doc));
  assert.ok(existsSync(CACHE_FILE(dir)), "the red was recorded");
  mkdirSync(join(dir, "pharn", "features", FEATURE), { recursive: true });
  writeFileSync(join(dir, "pharn", "features", FEATURE, "SPEC.md"), "# left behind by the stopped run\n");
  return dir;
}

test("CLI cache (L84, AC4): a red recorded by one run stops the next run's --start on the same tree — exit 4, no runner, the source run and its age named", () => {
  const dir = sandbox({ gates: { lint: {}, test: { exit: 1 } } });
  try {
    const s = start(dir);
    assert.match(s.stdout, /cached evidence — miss no-record/);
    const w = waitAs(dir, FEATURE);
    assert.equal(w.status, 4);
    assert.equal(w.stderr, "", "a successful record is silent, like the offer");
    const rec = JSON.parse(readFileSync(CACHE_FILE(dir), "utf8"));
    assert.deepEqual(rec.red, ["test"]);
    assert.equal(rec.source.feature, FEATURE);
    mkdirSync(join(dir, "pharn", "features", FEATURE), { recursive: true });
    writeFileSync(join(dir, "pharn", "features", FEATURE, "SPEC.md"), "# left behind by the stopped run\n");

    const hit = startAs(dir, "demo-2");
    assert.equal(hit.status, EXIT.red, hit.stdout + hit.stderr);
    assert.match(
      hit.stdout,
      /red on cached evidence for 'demo-2' — test red on this tree in run 'demo' \(its gates started \S+Z, < 1 min ago\); no gate was run/
    );
    assert.match(hit.stdout, /--refresh/);
    const runner = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8"));
    assert.equal(runner.pid, null, "no runner was spawned");
    const res = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.result), "utf8"));
    assert.equal(res.status, "unusable");
    assert.equal(res.reason_code, "cached-red");
    assert.equal(resultRecordDefect(res), null);
    // What a stray read or the stop's cleanup meets: an unusable document, never a takeover; an abort with nothing to stop.
    const w2 = waitAs(dir, "demo-2");
    assert.equal(w2.status, EXIT.unusable);
    assert.equal(w2.doc.reason_code, "cached-red");
    const p = cli(dir, "--peek", "--feature", "demo-2");
    assert.equal(JSON.parse(p.stdout).reason_code, "cached-red");
    const a = cli(dir, "--abort", "--feature", "demo-2");
    assert.equal(a.status, 0);
    assert.match(a.stdout, /no runner process was recorded/);
    assert.ok(!existsSync(join(dir, ENTRY_PATHS.stamp)), "no gate ran");

    // --refresh measures again (the loops' --refresh-entry / --allow-red-entry, /pharn-ship's Continue) and re-records.
    const again = startAs(dir, "demo-2", "--refresh");
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stdout, /cached evidence — miss refresh/);
    assert.match(again.stdout, /started 2 gate\(s\)/);
    const w3 = waitAs(dir, "demo-2");
    assert.equal(w3.status, 4);
    assert.equal(JSON.parse(readFileSync(CACHE_FILE(dir), "utf8")).source.feature, "demo-2", "the slot holds the latest measurement");
    // --refresh belongs to --start only.
    assert.equal(cli(dir, "--abort", "--refresh", "--feature", "demo-2").status, 2);
  } finally {
    cli(dir, "--abort", "--feature", "demo-2");
    cleanup(dir);
  }
});

test("CLI cache (AC1, AC6): each changed input is its named miss, and the gates then run exactly as before", () => {
  const dir = recordedRed();
  const missOf = (...extra) => {
    const r = startAs(dir, "demo-2", ...extra);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /started 2 gate\(s\)/, "a miss starts the runner as before");
    const m = /cached evidence — miss ([a-z-]+)/.exec(r.stdout);
    cli(dir, "--abort", "--feature", "demo-2");
    return m && m[1];
  };
  try {
    writeFileSync(join(dir, "package-lock.json"), '{"lockfileVersion":3}\n');
    assert.equal(missOf(), "install-changed", "a lockfile change (it moves the tree too)");
    rmSync(join(dir, "package-lock.json"));
    writeFileSync(join(dir, "pharn.config.json"), JSON.stringify({ gates: { exclude: ["e2e"] } }));
    assert.equal(missOf(), "exclude-changed", "a gates.exclude change that removes no discovered gate");
    rmSync(join(dir, "pharn.config.json"));
    writeFileSync(join(dir, "a.txt"), "changed\n");
    assert.equal(missOf(), "tree-changed");
    writeFileSync(join(dir, "a.txt"), "a\n");
    assert.equal(cli(dir, "--start", "--feature", "demo-2", "--timeout-ms", "240000").stdout.match(/miss ([a-z-]+)/)[1], "timeout-changed");
    cli(dir, "--abort", "--feature", "demo-2");
    // The production age limit (L41): the same record, dated 25 h ago, through the real CLI.
    const rec = JSON.parse(readFileSync(CACHE_FILE(dir), "utf8"));
    rec.source.measured_at = new Date(Date.now() - 25 * 3600 * 1000).toISOString();
    writeFileSync(CACHE_FILE(dir), JSON.stringify(rec));
    assert.equal(missOf(), "expired");
    writeFileSync(CACHE_FILE(dir), "{nope");
    assert.equal(missOf(), "record-unusable");
  } finally {
    cli(dir, "--abort", "--feature", "demo-2");
    cleanup(dir);
  }
});

test("CLI cache (AC3): a green clears the slot; a timed-out, a style-only or a peeked red is never recorded", () => {
  const dir = recordedRed();
  try {
    writeFileSync(join(dir, "gates", "test.cjs"), gateSource({ exit: 0 }));
    assert.match(startAs(dir, "demo-2").stdout, /miss tree-changed/);
    const g = waitAs(dir, "demo-2");
    assert.equal(g.status, 0);
    assert.equal(g.stderr, "", "a successful clear is silent");
    assert.ok(!existsSync(CACHE_FILE(dir)), "a re-measured green removes the stale red");
  } finally {
    cli(dir, "--abort", "--feature", "demo-2");
    cleanup(dir);
  }
  // LOAD (7.32.2, verify attempt 2 at load 145): at a 1000 ms per-gate timeout the red `test` gate's own npm start
  // outran it and read unmeasured. 8 s still kills the 30 s `build` gate, so the property under test is unchanged.
  const slow = sandbox({ gates: { test: { exit: 1 }, build: { sleepMs: 30000 } } });
  try {
    assert.equal(start(slow, "8000").status, 0);
    const w = wait(slow);
    assert.equal(w.status, 4, "red with an unmeasured gate beside it");
    assert.deepEqual(
      w.doc.unmeasured.map((u) => u.id),
      ["build"]
    );
    assert.ok(!existsSync(CACHE_FILE(slow)), "a run with a timed-out gate is never cached");
  } finally {
    cleanup(slow);
  }
  const style = sandbox({ gates: { lint: { exit: 1 }, test: {} } });
  try {
    assert.equal(start(style).status, 0);
    const w = wait(style);
    assert.equal(w.status, 4);
    assert.deepEqual(w.doc.red, ["lint"]);
    assert.ok(!existsSync(CACHE_FILE(style)), "a style-only red is never cached");
  } finally {
    cleanup(style);
  }
  const peeked = sandbox({ gates: { test: { exit: 1 } } });
  try {
    assert.equal(start(peeked).status, 0);
    waitForFile(join(peeked, ENTRY_PATHS.result));
    const p = cli(peeked, "--peek", "--feature", FEATURE);
    assert.equal(p.status, 4);
    assert.ok(!existsSync(CACHE_FILE(peeked)), "--peek writes nothing, the cache included");
    assert.equal(wait(peeked).status, 4);
    assert.ok(existsSync(CACHE_FILE(peeked)), "control: the --wait after it records");
  } finally {
    cleanup(peeked);
  }
});

test("CLI cache: a record that cannot be written or cleared is one stderr note — the document and the exit stay the verdict's", () => {
  // A red whose record cannot be written: a non-empty directory stands at the record's path, so the rename fails.
  const red = sandbox({ gates: { test: { exit: 1 } } });
  try {
    mkdirSync(join(CACHE_FILE(red), "blocker"), { recursive: true });
    assert.equal(start(red).status, 0);
    const w = waitAs(red, FEATURE);
    assert.equal(w.status, 4, "still the red verdict");
    assert.deepEqual(w.doc.red, ["test"]);
    assert.match(w.stderr, /entry-gates: note — the red could not be cached for later runs \(write-failed\)/);
  } finally {
    cleanup(red);
  }
  // A green whose clear fails: the git dir is read-only, so the earlier red's record cannot be removed (not as root).
  if (process.getuid?.() === 0) return;
  const dir = recordedRed();
  const gitDir = join(dir, ".git");
  try {
    writeFileSync(join(dir, "gates", "test.cjs"), gateSource({ exit: 0 }));
    assert.equal(startAs(dir, "demo-2").status, 0);
    // let the runner finish before the git dir turns read-only (it never writes there; the read-only window is --wait's)
    waitForFile(join(dir, ENTRY_PATHS.result));
    chmodSync(gitDir, 0o555);
    const g = waitAs(dir, "demo-2");
    assert.equal(g.status, 0, "still the green verdict");
    assert.match(g.stderr, /entry-gates: note — the cached evidence could not be cleared \(remove-failed\)/);
    assert.ok(existsSync(CACHE_FILE(dir)), "control: the record really was not removed");
  } finally {
    chmodSync(gitDir, 0o755);
    cli(dir, "--abort", "--feature", "demo-2");
    cleanup(dir);
  }
});

// ── 7.5.0 (entry-verdict-early-read): --peek — one read, no wait, no takeover, no write; red is its only partial verdict ──
function peek(dir) {
  const r = cli(dir, "--peek", "--feature", FEATURE);
  const doc = JSON.parse(r.stdout);
  assert.equal(documentDefect(doc), null, `every printed document is well-formed: ${r.stdout}`);
  assert.equal(r.status, EXIT[doc.status], "the exit is the status's");
  return { status: r.status, doc };
}

/** Every file under the entry root, path → bytes (the "writes nothing" witness). */
/** The entry root's files and bytes — minus the runner's own beat (7.32.2), which a live runner rewrites every 250 ms
 *  whatever the reader does (and whose tmp file can vanish between the listing and the read). */
function entryTree(dir) {
  const root = join(dir, ENTRY_PATHS.root);
  const beat = ENTRY_PATHS.beat.slice(ENTRY_PATHS.root.length + 1);
  const out = {};
  const walk = (rel) => {
    for (const name of readdirSync(join(root, rel)).sort()) {
      const p = rel ? `${rel}/${name}` : name;
      if (p === beat || p.startsWith(`${beat}.tmp-`)) continue;
      if (statSync(join(root, p)).isDirectory()) walk(p);
      else out[p] = readFileSync(join(root, p), "utf8");
    }
  };
  if (existsSync(root)) walk("");
  return out;
}

const costLog = (dir) => join(dir, "pharn", ".run", "cost", FEATURE, "entry.jsonl");
const costLines = (dir) => (existsSync(costLog(dir)) ? readFileSync(costLog(dir), "utf8").split("\n").filter(Boolean).length : 0);

test("inProgressStampView: null for no runs, a non-object or no fingerprint; else finalized, final = the last fp_after, required narrowed to what ran, other keys carried", () => {
  assert.equal(inProgressStampView(null), null);
  assert.equal(inProgressStampView([]), null);
  assert.equal(inProgressStampView({ runs: [], fingerprint: {} }), null);
  assert.equal(inProgressStampView({ runs: [{ id: "lint", fp_after: "b".repeat(64) }] }), null, "no fingerprint object");
  const state = {
    schema: "x",
    finalized: false,
    fingerprint: { algo: "a", init: "1".repeat(64), final: null },
    required: ["lint", "test", "build", "e2e", "typecheck"],
    entries: [{ id: "lint" }, { id: "test" }, { id: "build" }, { id: "e2e" }, { id: "typecheck" }],
    cwd: "/x",
    reuse: { y: 1 },
    runs: [
      { id: "lint", fp_after: "2".repeat(64) },
      { id: "test", fp_after: "3".repeat(64) },
    ],
  };
  const v = inProgressStampView(state);
  assert.equal(v.finalized, true);
  assert.equal(v.fingerprint.final, "3".repeat(64));
  assert.equal(v.fingerprint.init, "1".repeat(64));
  assert.deepEqual(v.entries, state.entries, "the in-progress keys are carried: validateStamp reads none of them");
  assert.deepEqual(v.required, ["lint", "test"], "completeness is what a partial run lacks (GRILL finding 1)");
  assert.equal(state.finalized, false, "the record itself is not modified");
  assert.equal(state.required.length, 5);
});

test("partialGateCount: k of n leaves the evidence-only base:test slot out of both; n falls back to k without entries", () => {
  const state = {
    entries: [{ id: "lint" }, { id: "test" }, { id: "base:test" }, { id: "build" }],
    runs: [{ id: "lint" }, { id: "base:test" }],
  };
  assert.deepEqual(partialGateCount(state), { ran: 1, total: 3 });
  assert.deepEqual(partialGateCount({ runs: [{ id: "lint" }, { id: "test" }] }), { ran: 2, total: 2 });
  assert.deepEqual(partialGateCount(null), { ran: 0, total: 0 });
});

test("CLI --peek: unusable without a runner record; continue while the gates run, writing nothing", () => {
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const dir = sandbox({ gates: { lint: {}, test: { sleepMs: 30000, pidFile } } });
  try {
    assert.equal(peek(dir).doc.reason_code, "no-runner");
    assert.ok(!existsSync(join(dir, ENTRY_PATHS.root)), "a peek with no run writes nothing");
    assert.equal(start(dir).status, 0);
    waitForFile(pidFile);
    const before = entryTree(dir);
    const lines = costLines(dir);
    const { status, doc } = peek(dir);
    assert.equal(status, 5, JSON.stringify(doc));
    assert.equal(doc.status, "continue");
    assert.deepEqual(entryTree(dir), before, "the entry root is byte-identical after a peek");
    assert.equal(costLines(dir), lines, "no observation line");
  } finally {
    cleanup(dir);
    rmSync(dirname(pidFile), { recursive: true, force: true });
  }
});

test("CLI --peek: a red gate already finished is exit 4 before the last gate — non-style counts, an untouched style gate counts; detail names k of n", () => {
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const dir = sandbox({ gates: { lint: { exit: 1 }, test: { exit: 1 }, build: { sleepMs: 30000, pidFile } } });
  try {
    assert.equal(start(dir).status, 0);
    waitForFile(pidFile);
    const state = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.state), "utf8"));
    assert.ok(state.required.length > state.runs.length, "non-vacuous: the state's required lists gates that have not run");
    assert.equal(validateStamp(state, { stage: "entry", feature: FEATURE }).ok, false, "the raw record is refused (unfinalized)");
    const before = entryTree(dir);
    const { status, doc } = peek(dir);
    assert.equal(status, 4, JSON.stringify(doc));
    assert.deepEqual(doc.red, ["lint", "test"]);
    assert.deepEqual(
      doc.gates.map((g) => g.id),
      ["lint", "test"]
    );
    assert.equal(doc.changes_record, "deferred");
    assert.match(doc.detail, /decided over 2 of 3 gates/);
    assert.ok(!existsSync(join(dir, ENTRY_PATHS.result)), "the runner is still working");
    assert.deepEqual(entryTree(dir), before, "nothing written");
  } finally {
    cleanup(dir);
    rmSync(dirname(pidFile), { recursive: true, force: true });
  }
});

test("CLI --peek: no partial verdict but red — a style red the front stages overlapped, or a gate that could not start (unmeasured), never stops early", () => {
  const spec = join("pharn", "features", FEATURE, "SPEC.md");
  for (const gates of [
    { lint: { exit: 1, writes: [[spec, "# SPEC\n"]] }, test: { exit: 0 } },
    // exit 127 is `not-started`: unmeasured so far, which a later red could still turn into S14 — so it waits.
    { lint: { exit: 0 }, test: { exit: 127 } },
  ]) {
    const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
    const dir = sandbox({ gates: { ...gates, build: { sleepMs: 30000, pidFile } } });
    try {
      assert.equal(start(dir).status, 0);
      waitForFile(pidFile);
      const { status, doc } = peek(dir);
      assert.equal(status, 5, JSON.stringify({ gates: Object.keys(gates), doc }));
    } finally {
      cleanup(dir);
      rmSync(dirname(pidFile), { recursive: true, force: true });
    }
  }
});

test("CLI --peek: never a TAKEOVER — the runner killed mid-gate leaves its gates for --wait; a red already finished is still read", () => {
  for (const [lintExit, want] of [
    [0, 5],
    [1, 4],
  ]) {
    const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
    const dir = sandbox({ gates: { lint: { exit: lintExit }, test: { sleepMs: 1500, pidFile }, build: {} } });
    try {
      assert.equal(start(dir).status, 0);
      waitForFile(pidFile);
      const runner = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8"));
      process.kill(-runner.pid, "SIGKILL");
      execFileSync("sleep", ["2"]); // the orphaned gate finishes alone; nothing records it
      const before = entryTree(dir);
      const { status } = peek(dir);
      assert.equal(status, want, `lint exit ${lintExit}`);
      assert.deepEqual(entryTree(dir), before, "no gate was run and no record written");
      assert.ok(!existsSync(join(dir, ENTRY_PATHS.result)));
      let r = frozenWait(dir);
      for (let i = 0; i < 5 && r.status === 5; i++) r = frozenWait(dir);
      assert.equal(r.status, lintExit ? 4 : 0, "the final --wait still takes over and decides");
    } finally {
      cleanup(dir);
      rmSync(dirname(pidFile), { recursive: true, force: true });
    }
  }
});

test("CLI --peek: an in-progress record it cannot bind — another feature, a chain break, malformed, a symlink — is continue, never a decision", () => {
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const dir = sandbox({ gates: { test: { exit: 1 }, lint: { exit: 1 }, build: { sleepMs: 30000, pidFile } } });
  const elsewhere = mkdtempSync(join(tmpdir(), "entry-elsewhere-"));
  try {
    assert.equal(start(dir).status, 0);
    waitForFile(pidFile);
    // Stop the runner first, so the record stays as this test writes it.
    abort(dir);
    rmSync(join(dir, ENTRY_PATHS.result), { force: true });
    const statePath = join(dir, ENTRY_PATHS.state);
    const good = readFileSync(statePath, "utf8");
    assert.equal(peek(dir).status, 4, "control: the untouched record is read");
    const st = JSON.parse(good);
    for (const [why, bytes] of [
      ["another feature", JSON.stringify({ ...st, feature: "other" })],
      ["a chain break", JSON.stringify({ ...st, runs: [st.runs[0], { ...st.runs[1], fp_before: "f".repeat(64) }] })],
      ["malformed", "{not json"],
      ["no runs", JSON.stringify({ ...st, runs: [] })],
    ]) {
      writeFileSync(statePath, bytes);
      assert.equal(peek(dir).status, 5, why);
    }
    writeFileSync(join(elsewhere, "state.json"), good);
    rmSync(statePath);
    symlinkSync(join(elsewhere, "state.json"), statePath);
    assert.equal(peek(dir).status, 5, "a symlinked state.json is never followed (L54)");
  } finally {
    cleanup(dir);
    rmSync(dirname(pidFile), { recursive: true, force: true });
    rmSync(elsewhere, { recursive: true, force: true });
  }
});

test("CLI --peek over a finished result: the same verdict as --wait, `deferred`, and none of --wait's effects — which the --wait after it performs once", () => {
  const dir = sandbox({ gates: { lint: {}, test: { exit: 1 }, build: { exit: 0, writes: [["a.txt", "rewritten by the build\n"]] } } });
  try {
    const o = spawnSync(process.execPath, [RUN_MARKER, "--open", "pharn-ship", FEATURE], { cwd: dir, encoding: "utf8" });
    assert.equal(o.status, 0, o.stderr);
    assert.equal(start(dir).status, 0);
    waitForFile(join(dir, ENTRY_PATHS.result));
    const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], { cwd: dir, encoding: "utf8" }).trim();
    const changes = join(gitDir, "pharn-entry-gate-changes.json");
    const gitFiles = () =>
      readdirSync(gitDir)
        .filter((n) => n.startsWith("pharn-entry"))
        .sort();
    const beforeGit = gitFiles();
    const lines = costLines(dir);
    const p = peek(dir);
    assert.equal(p.status, 4, JSON.stringify(p.doc));
    assert.equal(p.doc.changes_record, "deferred");
    assert.ok(!existsSync(changes), "no changes record");
    assert.deepEqual(gitFiles(), beforeGit, "no offer published in the git dir");
    assert.equal(costLines(dir), lines, "no observation line");
    const w = wait(dir);
    for (const k of ["status", "gates", "red", "unattributed", "unmeasured", "mutated", "changed_paths", "excluded"])
      assert.deepEqual(w.doc[k], p.doc[k], `${k}: one decision path`);
    assert.equal(w.doc.changes_record, "recorded", "the --wait records the gates' changes");
    assert.ok(existsSync(changes));
    assert.equal(costLines(dir), lines + 1, "the --wait appends its one observation");
  } finally {
    cleanup(dir);
  }
});

test("CLI --peek: usage — no --budget-ms, a slug, no unknown flag; a usage error prints the unusable document", () => {
  const dir = sandbox({ gates: { test: {} } });
  try {
    for (const args of [
      ["--peek", "--feature", FEATURE, "--budget-ms", "1000"],
      ["--peek", "--feature", "../x"],
      ["--peek", "--wait", "--feature", FEATURE],
      ["--peek"],
    ]) {
      const r = cli(dir, ...args);
      assert.equal(r.status, 2, JSON.stringify(args));
      assert.equal(JSON.parse(r.stdout).reason_code, "usage-error", JSON.stringify(args));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("✧ CLOSURE — every CHANGES_RECORD member has an emitter (a literal in the CLI, or a recordEntryChanges refusal code), and every emitted literal is a member (L36)", () => {
  const src = readFileSync(CLI, "utf8");
  const fromCli = [...src.matchAll(/changesRecord(?:\s*=|:)\s*"([a-z-]+)"|\?\s*"([a-z-]+)"\s*:\s*CHANGES_RECORD/g)].map(
    (m) => m[1] ?? m[2]
  );
  const pre = readFileSync(join(HERE, "pre-run-snapshot.mjs"), "utf8");
  const body = pre.slice(pre.indexOf("export function recordEntryChanges"));
  const fromRecord = [...body.slice(0, body.indexOf("\n}\n")).matchAll(/refusal\("([a-z-]+)"/g)].map((m) => m[1]);
  const fallback = [...src.matchAll(/CHANGES_RECORD\.includes\(w\.code\) \? w\.code : "([a-z-]+)"/g)].map((m) => m[1]);
  const emitted = new Set([...fromCli, ...fromRecord, ...fallback]);
  assert.ok(emitted.has("deferred") && emitted.has("none") && emitted.has("no-delivery-run"), "the scans found each source");
  for (const c of emitted) assert.ok(CHANGES_RECORD.includes(c), `${c} is not a member`);
  for (const c of CHANGES_RECORD) assert.ok(emitted.has(c), `${c} has no emitter`);
});

test("✧ CLOSURE — every reason_code the CLI emits is a member of REASON_CODES, and every member has an emitter (L36)", () => {
  const src = readFileSync(CLI, "utf8");
  const emitted = new Set(
    [...src.matchAll(/(?:unusableDoc\([^,]+,\s*|unusableResult\([^,]+,[^,]+,\s*|refuse\(\s*|fail\(\s*)"([a-z][a-z-]*)"/g)].map((m) => m[1])
  );
  assert.ok(emitted.size > 0, "the scan found nothing — the scan broke");
  for (const c of emitted) assert.ok(REASON_CODES.includes(c), `${c} is not a member`);
  for (const c of REASON_CODES) assert.ok(emitted.has(c), `${c} has no emitter`);
});

// ── ★ WIRING — the pinned lines in both commands, in order, with their branches, EXECUTED ────────────────────────
const LINES = {
  start: "node pharn/floor/entry-gates.mjs --start --feature '<name>' --timeout-ms 540000",
  wait: "node pharn/floor/entry-gates.mjs --wait --feature '<name>' --budget-ms 570000",
  abort: "node pharn/floor/entry-gates.mjs --abort --feature '<name>'",
};
const WIRING = [
  {
    file: "pharn-loop.md",
    startAfter: "node pharn/floor/mark-phase.mjs --name '<name>' --kind run-start",
    // 6.43.0 (orchestrator-direct-stage-calls): the routed stages' `route`/`read` lines are `start`/`finish` lines.
    startBefore: "node pharn/floor/stage-agent.mjs start --command pharn-loop --stage pharn-spec --name '<name>'",
    // 7.7.0: the full loop's grill is routed and followed by triage; the final wait comes after the triage read.
    waitAfter:
      "node pharn/floor/grill-triage.mjs check pharn/features/<name>/grill-triage.json --findings pharn/features/<name>/grill-findings.json",
    waitBefore: "node pharn/floor/stage-agent.mjs start --command pharn-loop --stage pharn-test --name '<name>'",
    abortIn: "\n## At the stop — ",
    rows: [
      /`3` → \*\*S4\*\*/,
      /`4` → \*\*S14\*\* \(`blocked: gates-red-at-entry`\)/,
      // 6.75.0: the exit number is built from EXIT, so the prose cannot drift from the code (L36).
      new RegExp(`\`${EXIT.unmeasured}\` → \\*\\*S14b\\*\\* \\(\`blocked: gates-unmeasured-at-entry\`\\)`),
      /`unmeasured` entries/,
      /`--allow-red-entry`/,
      /`2` or anything else → go on/,
      /`changed_paths`/,
    ],
  },
  {
    file: "pharn-ship.md",
    startAfter: "node pharn/floor/pre-run-snapshot.mjs --capture '<name>'",
    startBefore: "node pharn/floor/stage-agent.mjs start --command pharn-ship --stage pharn-plan --name '<name>'",
    waitAfter: "node pharn/floor/check-plan-lessons.mjs pharn/features/<name>/PLAN.md pharn/memory-bank/lessons-learned.md",
    waitBefore: "node pharn/floor/stage-agent.mjs start --command pharn-ship --stage pharn-test --name '<name>'",
    abortIn: "\n## Closing the run — ",
    rows: [
      /\*\*Stop\*\*/,
      /\*\*Continue\*\*/,
      /Never continue without the answer/,
      // 6.75.0: the unmeasured exit is presented and asked, like exit 4 (the number built from EXIT, L36).
      new RegExp(`\`${EXIT.unmeasured}\` \\(no gate red`),
      /`unmeasured` entries/,
    ],
  },
];

function count(hay, needle) {
  return hay.split(needle).length - 1;
}

for (const w of WIRING) {
  test(`★ WIRING: ${w.file} pins start, wait and abort exactly once, in order, with each exit's branch`, () => {
    const body = commandFamilyText(COMMANDS_DIR, w.file);
    for (const [k, line] of Object.entries(LINES)) assert.equal(count(body, line), 1, `${w.file}: the ${k} line, exactly once`);
    const at = (s, from = 0) => body.indexOf(s, from);
    const startAt = at(LINES.start);
    assert.ok(at(w.startAfter) >= 0 && at(w.startAfter) < startAt, "start after the entry steps");
    assert.ok(at(w.startBefore, startAt) > startAt, "start before the first stage");
    const waitAt = at(LINES.wait);
    assert.ok(at(w.waitAfter) >= 0 && at(w.waitAfter) < waitAt, "wait after the grill");
    assert.ok(at(w.waitBefore, waitAt) > waitAt, "wait before the test stage");
    const section = at(w.abortIn);
    const abortAt = at(LINES.abort);
    assert.ok(section >= 0 && abortAt > section && abortAt - section < 600, `abort first in ${w.abortIn}`);
    const branch = body.slice(waitAt, waitAt + 1900);
    for (const re of w.rows) assert.match(branch, re, `${w.file}: the wait line's branch ${re}`);
  });

  test(`★ WIRING: ${w.file}'s three committed lines, EXECUTED in a git sandbox, start → wait (red) → abort`, () => {
    const body = commandFamilyText(COMMANDS_DIR, w.file);
    const line = (k) => {
      const found = body.split("\n").find((l) => l.trim() === LINES[k]);
      assert.ok(found, `${w.file}: the committed ${k} line`);
      return found
        .trim()
        .replace("<name>", FEATURE)
        .replace("node pharn/floor/entry-gates.mjs", `node ${JSON.stringify(CLI)}`);
    };
    const dir = sandbox({ gates: { test: { exit: 1 } } });
    try {
      const sh = (k) => spawnSync("sh", ["-c", line(k)], { cwd: dir, encoding: "utf8" });
      assert.equal(sh("start").status, 0);
      const r = sh("wait");
      assert.equal(r.status, 4, r.stdout);
      assert.deepEqual(JSON.parse(r.stdout).red, ["test"]);
      assert.equal(sh("abort").status, 0);
    } finally {
      cleanup(dir);
    }
  });
}

// 7.3.2: a run stopped S14 on an `e2e` gate that could not run on the machine, and the stop never offered the
// 6.36.0 `gates.exclude` declaration. The remedy is owed at every S14/S14b site, so the sites are one enumeration
// and every assertion iterates it (L29): each table row and each stop-procedure bullet names the declaration, the
// `--allow-red-entry` alternative and the declaration's cost.
function entryStopSites(loop) {
  const row = (id) => loop.split("\n").find((l) => new RegExp(`^\\| ${id}\\s+\\|`).test(l));
  const bullet = (exit, id) => {
    const start = loop.indexOf(`- \`${exit}\` → **${id}** (`);
    if (start < 0) return undefined;
    const end = loop.indexOf("\n- ", start + 1);
    return loop.slice(start, end < 0 ? undefined : end);
  };
  return [
    { site: "S14 row", text: row("S14") },
    { site: "S14b row", text: row("S14b") },
    { site: "exit-4 bullet", text: bullet(4, "S14") },
    { site: `exit-${EXIT.unmeasured} bullet`, text: bullet(EXIT.unmeasured, "S14b") },
  ];
}

// 7.5.0 (entry-verdict-early-read) — the PEEK line: three times in /pharn-loop (before the spec stage since 7.26.0,
// CORE-398; after the spec; after the plan), once in /pharn-ship (after the plan), each with its branch. A copy-pair
// (L31): one table ranges over both commands; the ship copy has no pre-spec peek (no observed failure there, P7).
const PEEK_LINE = "node pharn/floor/entry-gates.mjs --peek --feature '<name>'";
const PEEK_WIRING = [
  {
    file: "pharn-loop.md",
    sites: [
      {
        // 7.26.0 (CORE-398): a red that already finished stops the run before the spec stage spends requests.
        after: LINES.start,
        before: "node pharn/floor/stage-agent.mjs start --command pharn-loop --stage pharn-spec --name '<name>'",
      },
      {
        after: "node pharn/floor/check-spec-approved.mjs pharn/features/<name>/SPEC.md",
        before: "node pharn/floor/stage-agent.mjs start --command pharn-loop --stage pharn-plan --name '<name>'",
      },
      {
        after: "node pharn/floor/stage-agent.mjs finish --command pharn-loop --name '<name>' --stage pharn-plan --budget-ms 570000",
        // 7.7.0: the full loop reads the grill's two stops before its grill agent; the peek precedes that read.
        before: "node pharn/floor/check-plan-spec-agree.mjs pharn/features/<name>/PLAN.md pharn/features/<name>/SPEC.md",
      },
    ],
    rows: [
      /`4` → \*\*S14\*\*/,
      new RegExp(`\`${EXIT.unmeasured}\` → \\*\\*S14b\\*\\*`),
      /`--allow-red-entry`/,
      /every\s+other exit → go on/,
      /never re-run on `5`|Never run this line again on `5`/,
    ],
  },
  {
    file: "pharn-ship.md",
    sites: [
      {
        after: "node pharn/floor/check-plan-lessons.mjs pharn/features/<name>/PLAN.md pharn/memory-bank/lessons-learned.md",
        before: "node pharn/floor/stage-agent.mjs start --command pharn-ship --stage pharn-grill --name '<name>'",
      },
    ],
    rows: [
      /`4` or `6`/,
      /\*\*Stop\*\* \/ \*\*Continue\*\*/,
      /every other exit → proceed/,
      /A \*\*Continue\*\* here carries to Step 2\.3's final read/,
      /its `2` still asks/,
    ],
  },
];

for (const w of PEEK_WIRING) {
  test(`★ WIRING (7.5.0): ${w.file} pins the peek line at each early boundary, before the final wait, each with its branch`, () => {
    const body = commandFamilyText(COMMANDS_DIR, w.file);
    assert.equal(count(body, PEEK_LINE), w.sites.length, `${w.file}: the peek line, exactly ${w.sites.length} time(s)`);
    let from = 0;
    for (const site of w.sites) {
      const at = body.indexOf(PEEK_LINE, from);
      const after = body.lastIndexOf(site.after, at);
      assert.ok(after >= from && after < at, `${w.file}: a peek after ${site.after}`);
      const before = body.indexOf(site.before, at);
      const next = body.indexOf(PEEK_LINE, at + 1);
      assert.ok(before > at && (next === -1 || before < next), `${w.file}: and before ${site.before}`);
      assert.ok(at < body.indexOf(LINES.wait), `${w.file}: the peek comes before the final wait`);
      const branch = body.slice(at - 600, at + 900);
      for (const re of w.rows) assert.match(branch, re, `${w.file}: the peek's branch ${re}`);
      from = at + 1;
    }
  });
}

// ── 7.16.0 (gate-timeout-above-bash-cap — CORE-87): the declared per-gate timeout, `gates.timeoutMs` ───────────────
const runnerRec = (dir) => JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8"));

test("CLI timeout AC1 (L41): with no config, and with a config that declares no timeout, runner.json carries the PINNED value", () => {
  for (const config of [null, { testResults: {} }, { gates: { exclude: [] } }]) {
    const dir = sandbox({ gates: { test: {} }, config });
    try {
      assert.equal(start(dir).status, 0, JSON.stringify(config));
      assert.equal(runnerRec(dir).timeout_ms, Number(GATE_TIMEOUT_MS), "the pinned --timeout-ms, unchanged");
      assert.equal(wait(dir).status, 0);
    } finally {
      cleanup(dir);
    }
  }
});

test("CLI timeout AC2 (L84): a gate longer than the pinned timeout is UNMEASURED without a declaration and MEASURED with one", () => {
  const gates = { test: { sleepMs: 1500 } };
  const plain = sandbox({ gates });
  try {
    assert.equal(start(plain, "800").status, 0);
    const { status, doc } = wait(plain);
    assert.equal(status, 6, JSON.stringify(doc));
    assert.deepEqual(doc.unmeasured, [{ id: "test", cause: "timed-out" }]);
  } finally {
    cleanup(plain);
  }
  const declared = sandbox({ gates, config: { gates: { timeoutMs: 20000 } } });
  try {
    assert.equal(start(declared, "800").status, 0);
    assert.equal(runnerRec(declared).timeout_ms, 20000, "runner.json carries the declared value, so a takeover uses it too");
    const { status, doc } = wait(declared);
    assert.equal(status, 0, JSON.stringify(doc));
    assert.equal(doc.status, "green");
    assert.deepEqual(doc.unmeasured, []);
  } finally {
    cleanup(declared);
  }
});

test("CLI timeout: a declaration below the pinned value refuses at start (bad-gate-timeout), runs nothing, and --wait reports it", () => {
  const dir = sandbox({ gates: { test: {} }, config: { gates: { timeoutMs: 500 } } });
  try {
    const s = start(dir, "800");
    assert.equal(s.status, 2);
    assert.match(s.stderr, /refused bad-gate-timeout/);
    assert.match(s.stderr, /may only lengthen it/);
    assert.equal(existsSync(join(dir, ENTRY_PATHS.gates)), false, "no gate run was initialised");
    const { status, doc } = wait(dir);
    assert.equal(status, 2);
    assert.equal(doc.reason_code, "bad-gate-timeout");
    assert.equal(runnerRec(dir).timeout_ms, 800, "the refused run records the pinned value, never the refused one");
  } finally {
    cleanup(dir);
  }
});

test("CLI timeout (GRILL G1): a malformed timeoutMs is refused by init as a malformed block — child-refused, bad-gate-exclusion, as before", () => {
  const dir = sandbox({ gates: { test: {} }, config: { gates: { timeoutMs: "900000" } } });
  try {
    const s = start(dir);
    assert.equal(s.status, 2);
    assert.match(s.stderr, /refused child-refused/);
    assert.match(s.stderr, /gates\.timeoutMs/);
    const { doc } = wait(dir);
    assert.equal(doc.reason_code, "child-refused");
    assert.equal(doc.runner_reason, "bad-gate-exclusion");
  } finally {
    cleanup(dir);
  }
});

test("★ /pharn-loop names the gates.exclude remedy, its cost and --allow-red-entry at every S14/S14b site (L29)", () => {
  const sites = entryStopSites(commandFamilyText(COMMANDS_DIR, "pharn-loop.md"));
  assert.equal(sites.length, 4);
  for (const { site, text } of sites) {
    assert.ok(text, `${site}: not found`);
    // A bullet slice that missed its terminator would swallow the next bullet and pass on its words.
    assert.ok(text.length < 900, `${site}: the slice is ${text.length} chars, so it ran past its own site`);
    for (const re of [/`gates\.exclude`/, /`pharn\.config\.json`/, /`--allow-red-entry`/, /does not run/, /reported as\s+excluded/])
      assert.match(text, re, `${site}: ${re}`);
  }
});

test("★ WIRING: /pharn-loop's S14 and S14b rows exist and the opt-in is part of both entry grammars", () => {
  const loop = commandFamilyText(COMMANDS_DIR, "pharn-loop.md");
  assert.match(loop, /^\| S14\s+\|/m);
  // 7.5.0: the rows name every entry read (the peeks and Step 4's final read); 7.26.0 (CORE-398) adds the peek before
  // the spec stage.
  const reads = String.raw`an entry read \(a peek before or after Step 3's spec stage or after the plan, or Step 4's final read\)`;
  assert.match(loop, new RegExp(String.raw`^\| S14\s+\| ${reads} exits ` + "`4`", "m"));
  assert.match(loop, new RegExp(String.raw`^\| S14b\s+\| ${reads} exits ` + "`6`", "m"), "6.75.0: the unmeasured stop row, on exit 6");
  // 7.1.0: `--accept-host-execution` joins both entry grammars, before the description; gate-evidence-cache adds
  // `--refresh-entry` beside `--allow-red-entry`.
  assert.ok(
    loop.includes("`/pharn-loop [--allow-red-entry] [--refresh-entry] [--accept-host-execution] [--max-iter N] <increment description>`")
  );
  assert.ok(
    loop.includes(
      "`/pharn-loop --quick [--allow-red-entry] [--refresh-entry] [--accept-host-execution] [--max-iter N] <increment description>`"
    )
  );
  assert.match(loop, /^\| S14c\s+\| Step 1a's entry start exits `4`/m, "gate-evidence-cache: the cached-red stop row, on --start's exit 4");
});

test("✧ the isolation opt-in is a leading operator flag, never read from the description or any file (prose pin)", () => {
  // Nothing parses a /pharn-loop invocation (the rule is ADVISORY, an instruction to the orchestrator), so what can be
  // pinned is the rule's text: the flag sits before `<increment description>` in both grammars (above), and the command
  // says it counts only among the leading flags and never from the description, the SPEC, the PLAN or a file.
  const loop = commandFamilyText(COMMANDS_DIR, "pharn-loop.md");
  const at = loop.indexOf("`--accept-host-execution` (7.1.0)");
  assert.ok(at >= 0, "the flag's rule paragraph");
  const para = loop.slice(at, loop.indexOf("\n\n", at));
  assert.match(para, /only from the leading flags of the line the person typed, before the description/);
  assert.match(para, /never from the description, the SPEC, the PLAN, a prior Handoff or any file/);
  assert.match(para, /cannot know who typed the flag/);
});

test("★ WIRING: /pharn-loop's isolation lines sit between --open and --capture, each once, and stop as S15", () => {
  const loop = commandFamilyText(COMMANDS_DIR, "pharn-loop.md");
  const plain = "node pharn/floor/check-run-isolation.mjs --feature '<name>' > pharn/.run/pharn-loop/<name>/isolation.json";
  // 7.3.0: the flag leads — check-run-isolation.mjs accepts it only first, so the granted `--feature *` cannot carry it.
  const flag =
    "node pharn/floor/check-run-isolation.mjs --accept-host-execution --feature '<name>' > pharn/.run/pharn-loop/<name>/isolation.json";
  const lines = loop.split("\n").map((l) => l.trim());
  assert.equal(lines.filter((l) => l === plain).length, 1);
  assert.equal(lines.filter((l) => l === flag).length, 1);
  const open = loop.indexOf("node .claude/hooks/require-loop-record.cjs --open '<name>' --cap <M>");
  const capture = loop.indexOf("node pharn/floor/pre-run-snapshot.mjs --capture '<name>'");
  assert.ok(open >= 0 && capture > open, "--open then --capture");
  assert.ok(loop.indexOf(plain) > open && loop.indexOf(flag) < capture, "the isolation lines between them");
  assert.match(loop.slice(loop.indexOf(flag), capture), /\*\*Non-zero → STOP, S15\*\* \(`blocked: not-isolated`\)/);
  assert.match(loop, /^\| S15\s+\| Step 1a's isolation check exits non-zero/m);
});

// ── OBSERVATIONS for the cost ledger (6.48.0, entry-gates-ledger-row) — real processes, the real emitter and checker ──
import { renderLedger } from "./render-cost-ledger.mjs";
import { checkLedger } from "./check-cost-ledger.mjs";
import { readEntryEvents, ENTRY_FILE } from "./entry-observations.mjs";

const MARK_PHASE = join(HERE, "mark-phase.mjs");
/** The environment every observation test runs under: no session id, so the binding is the run-start and nothing else. */
const OBS_ENV = (() => {
  const e = { ...process.env };
  delete e.CLAUDE_CODE_SESSION_ID;
  return e;
})();
const ocli = (dir, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8", env: OBS_ENV });
const ostart = (dir, t = GATE_TIMEOUT_MS) => ocli(dir, "--start", "--feature", FEATURE, "--timeout-ms", t);
function owait(dir, budget = WAIT_BUDGET_MS) {
  const r = ocli(dir, "--wait", "--feature", FEATURE, "--budget-ms", budget);
  return { status: r.status, doc: JSON.parse(r.stdout), stderr: r.stderr, stdout: r.stdout };
}
const mark = (dir, kind) =>
  execFileSync(process.execPath, [MARK_PHASE, "--name", FEATURE, "--kind", kind], { cwd: dir, env: OBS_ENV, stdio: "ignore" });
const entryFile = (dir) => join(dir, "pharn/.run/cost", FEATURE, ENTRY_FILE);
const events = (dir) => readEntryEvents(entryFile(dir)).records;
/** The runner appends its segment-end just AFTER result.json, so a reader that saw the result may be a moment early. */
function untilEvent(dir, pred, ms = POLL_CEILING_MS) {
  const until = Date.now() + ms;
  while (!events(dir).some(pred) && Date.now() < until) execFileSync("sleep", ["0.05"]);
  assert.ok(events(dir).some(pred), "the expected observation was written");
}
function ledgerOf(dir) {
  const empty = mkdtempSync(join(tmpdir(), "entry-proj-"));
  const led = renderLedger({ name: FEATURE, sessionId: null, projectsDir: empty, markersBase: join(dir, "pharn/.run/cost"), repo: dir });
  rmSync(empty, { recursive: true, force: true });
  return led;
}

test("OBSERVED: finished before the first wait — start bound to THIS run-start, runner begin/end with its gate count, one wait; the emitter binds them and the checker is GREEN", () => {
  const dir = sandbox({ gates: { lint: {}, test: {}, build: {} } });
  try {
    mark(dir, "run-start");
    assert.equal(ostart(dir).status, 0);
    waitForFile(join(dir, ENTRY_PATHS.result));
    untilEvent(dir, (e) => e.event === "segment-end");
    const w = owait(dir);
    assert.equal(w.status, 0);
    mark(dir, "run-stop");
    const ev = events(dir);
    const start = ev.find((e) => e.event === "start");
    const marker = JSON.parse(readFileSync(join(dir, "pharn/.run/cost", FEATURE, "markers.jsonl"), "utf8").split("\n")[0]);
    assert.deepEqual(start.run, { seq: marker.seq, ts: marker.ts }, "the run-start read AT --start");
    assert.equal(start.outcome, "started");
    const end = ev.find((e) => e.event === "segment-end");
    assert.deepEqual([end.kind, end.end, end.gates], ["runner", "done", 3]);
    assert.ok(Number.isInteger(end.elapsed_ms) && end.elapsed_ms >= 0);
    // gate-durations (L84, realistic input): one `gate` fact per gate the runner ran, named by its segment, each an
    // integer duration — and the stamp the runner finalized carries the same value on the same gate.
    const gateEvents = ev.filter((e) => e.event === "gate");
    assert.deepEqual(gateEvents.map((e) => e.id).sort(), ["build", "lint", "test"]);
    const stampRuns = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.stamp), "utf8")).runs;
    for (const g of gateEvents) {
      assert.equal(g.segment, end.segment, `${g.id}: the runner's own segment`);
      assert.ok(Number.isSafeInteger(g.duration_ms) && g.duration_ms >= 0, g.id);
      assert.equal(stampRuns.find((r) => r.id === g.id).duration_ms, g.duration_ms, `${g.id}: the stamp's value`);
    }
    const led = ledgerOf(dir);
    assert.deepEqual(checkLedger(led).reds, []);
    assert.deepEqual(
      led.entry_events
        .filter((e) => e.event === "gate")
        .map((e) => e.id)
        .sort(),
      ["build", "lint", "test"],
      "cost.json carries every entry gate's milliseconds as entry_events[] facts"
    );
    assert.equal(led.entry.invocations.length, 1);
    const x = led.entry.invocations[0];
    assert.equal(x.lifetime.status, "measured");
    assert.equal(x.lifetime.end_by, "runner");
    assert.equal(x.segment_coverage, "all");
    assert.deepEqual(
      x.waits.map((v) => [v.status, v.takeover]),
      [["green", null]]
    );
    assert.ok(
      x.lifetime.elapsed_ms >= 0 && x.segments_union_ms <= x.lifetime.elapsed_ms + 50,
      "a segment lies inside its lifetime (ms clock skew aside)"
    );
  } finally {
    cleanup(dir);
  }
});

test("OBSERVED: still running at the wait, a budget continuation, then the verdict — two wait calls, one runner segment, nothing double-counted", () => {
  const dir = sandbox({ gates: { test: { sleepMs: 2500 } } });
  try {
    mark(dir, "run-start");
    assert.equal(ostart(dir).status, 0);
    assert.equal(owait(dir, "300").status, 5);
    assert.equal(owait(dir).status, 0);
    untilEvent(dir, (e) => e.event === "segment-end");
    const led = ledgerOf(dir);
    assert.deepEqual(checkLedger(led).reds, []);
    const x = led.entry.invocations[0];
    assert.deepEqual(
      x.waits.map((w) => w.status),
      ["continue", "green"]
    );
    assert.equal(x.segments.length, 1);
    assert.ok(x.waits_union_ms <= x.waits.reduce((s, w) => s + w.elapsed_ms, 0) + 50, "the union never exceeds the calls it covers");
  } finally {
    cleanup(dir);
  }
});

test("OBSERVED: TAKEOVER — the killed runner's segment stays incomplete; each takeover is its own segment, named by the wait call that ran it", () => {
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const dir = sandbox({ gates: { lint: { exit: 1 }, test: { sleepMs: 1500, pidFile }, build: { exit: 2 } } });
  try {
    mark(dir, "run-start");
    assert.equal(ostart(dir).status, 0);
    waitForFile(pidFile);
    const runner = JSON.parse(readFileSync(join(dir, ENTRY_PATHS.runner), "utf8"));
    process.kill(-runner.pid, "SIGKILL");
    let r = frozenWait(dir, OBS_ENV); // the frozen clock: THE TAKEOVER CLOCK, above
    for (let i = 0; i < 5 && r.status === 5; i++) r = frozenWait(dir, OBS_ENV);
    assert.equal(r.status, 4);
    const led = ledgerOf(dir);
    assert.deepEqual(checkLedger(led).reds, []);
    const x = led.entry.invocations[0];
    const runnerSeg = x.segments.find((s) => s.kind === "runner");
    assert.equal(runnerSeg.status, "incomplete", "a killed runner never gets an end");
    const takeovers = x.segments.filter((s) => s.kind === "takeover");
    assert.ok(takeovers.length >= 1);
    assert.deepEqual(
      x.waits
        .filter((w) => w.takeover !== null)
        .map((w) => w.takeover)
        .sort(),
      takeovers.map((s) => s.segment).sort(),
      "every takeover segment is named by the wait call it ran inside"
    );
    assert.equal(x.lifetime.end_by, "takeover");
    assert.equal(x.segment_coverage, "partial");
    // gate-durations: the gates a takeover ran carry ITS segment; the runner, killed mid-gate, left one for each gate it
    // finished (here `lint`) — the record that separates a slow gate from a hung runner.
    const gateFacts = led.entry_events.filter((e) => e.event === "gate");
    const takeoverIds = new Set(takeovers.map((s) => s.segment));
    assert.ok(
      gateFacts.some((e) => takeoverIds.has(e.segment)),
      "a takeover segment names the gates it ran"
    );
    assert.ok(
      gateFacts.some((e) => e.segment === runnerSeg.segment && e.id === "lint"),
      "the killed runner's finished gate"
    );
    assert.equal(new Set(gateFacts.map((e) => e.id)).size, gateFacts.length, "each gate recorded once");
  } finally {
    cleanup(dir);
    rmSync(dirname(pidFile), { recursive: true, force: true });
  }
});

test("OBSERVED: no-gates and an init refusal end at the start (a known zero); an abort mid-gate ends the lifetime and leaves the segment incomplete", () => {
  const none = sandbox({ noPackage: true });
  const bad = sandbox({ gates: { test: {} }, config: { gates: { exclude: "test" } } });
  const pidFile = join(mkdtempSync(join(tmpdir(), "entry-pid-")), "gate.pid");
  const slow = sandbox({ gates: { test: { sleepMs: 30000, pidFile } } });
  try {
    for (const [dir, outcome, code] of [
      [none, "no-gates", 3],
      [bad, "init-refused", 2],
    ]) {
      mark(dir, "run-start");
      assert.equal(ostart(dir).status, code);
      const x = ledgerOf(dir).entry.invocations[0];
      assert.equal(x.start.outcome, outcome);
      assert.deepEqual([x.lifetime.status, x.lifetime.end_by, x.segment_coverage, x.segments_union_ms], ["measured", "start", "all", 0]);
    }
    mark(slow, "run-start");
    assert.equal(ostart(slow).status, 0);
    waitForFile(pidFile);
    assert.equal(ocli(slow, "--abort", "--feature", FEATURE).status, 0);
    mark(slow, "run-stop");
    const led = ledgerOf(slow);
    assert.deepEqual(checkLedger(led).reds, []);
    const x = led.entry.invocations[0];
    assert.equal(x.lifetime.end_by, "abort");
    assert.deepEqual(
      x.aborts.map((a) => [a.stopped, a.wrote_result]),
      [[true, true]]
    );
    assert.equal(x.segments[0].status, "incomplete");
    assert.equal(x.segments_union_ms, null, "unknown, never 0");
  } finally {
    for (const d of [none, bad, slow]) cleanup(d);
    rmSync(dirname(pidFile), { recursive: true, force: true });
  }
});

test("OBSERVED: consecutive invocations — a superseding --start in a NEW run binds only its own events; the earlier run's stay unbound there", () => {
  const dir = sandbox({ gates: { test: { sleepMs: 1500 } } });
  try {
    mark(dir, "run-start");
    assert.equal(ostart(dir).status, 0);
    execFileSync("sleep", ["0.3"]);
    mark(dir, "run-stop");
    mark(dir, "run-start");
    assert.equal(ostart(dir).status, 0, "supersedes the first runner");
    assert.equal(owait(dir).status, 0);
    untilEvent(dir, (e) => e.event === "segment-end" && e.end === "done");
    const led = ledgerOf(dir);
    assert.deepEqual(checkLedger(led).reds, []);
    const nonces = new Set(
      events(dir)
        .filter((e) => e.event === "start")
        .map((e) => e.nonce)
    );
    assert.equal(nonces.size, 2);
    assert.equal(led.entry.invocations.length, 1, "only the invocation started in THIS run");
    assert.equal(led.entry.invocations[0].lifetime.status, "measured");
  } finally {
    cleanup(dir);
  }
});

test("OBSERVED: no run-start before --start — the start records run null and the ledger attaches nothing to any run", () => {
  const dir = sandbox({ gates: { test: {} } });
  try {
    assert.equal(ostart(dir).status, 0);
    assert.equal(owait(dir).status, 0);
    assert.equal(events(dir).find((e) => e.event === "start").run, null);
    mark(dir, "run-start");
    const led = ledgerOf(dir);
    assert.equal(led.entry.invocations.length, 0);
    assert.deepEqual(checkLedger(led).reds, []);
  } finally {
    cleanup(dir);
  }
});

test("OBSERVED: a telemetry write that fails changes NOTHING — same exits, same stdout documents, same verdict; one note on stderr", () => {
  const runOne = (plant) => {
    const dir = sandbox({ gates: { lint: {}, test: { exit: 1 } } });
    try {
      mark(dir, "run-start");
      if (plant) mkdirSync(entryFile(dir), { recursive: true }); // a DIRECTORY where the file goes: every append fails
      const s = ostart(dir);
      waitForFile(join(dir, ENTRY_PATHS.result));
      const w = owait(dir);
      const a = ocli(dir, "--abort", "--feature", FEATURE);
      return { s, w, a, res: JSON.parse(readFileSync(join(dir, ENTRY_PATHS.result), "utf8")).status };
    } finally {
      cleanup(dir);
    }
  };
  const ok = runOne(false);
  const failing = runOne(true);
  assert.equal(failing.s.status, ok.s.status);
  assert.equal(failing.s.stdout, ok.s.stdout);
  assert.equal(failing.w.status, ok.w.status);
  assert.equal(failing.w.status, 4, "the red verdict is untouched");
  assert.equal(failing.w.stdout, ok.w.stdout, "the --wait document is byte-identical");
  assert.equal(failing.a.status, ok.a.status);
  assert.equal(failing.a.stdout, ok.a.stdout, "the --abort line is byte-identical (review F8)");
  assert.equal(failing.res, ok.res, "the runner wrote the same result");
  assert.match(failing.s.stderr, /note — an entry-gate observation for the cost ledger was not written/);
  assert.match(failing.w.stderr, /note — an entry-gate observation/);
  assert.doesNotMatch(ok.w.stderr, /note —/);
});

test("REVIEW F7 — CLOSURE: every observe() call passes a THUNK, so no observation argument (id, clock) is built outside its guard", () => {
  const src = readFileSync(CLI, "utf8");
  const calls = [...src.matchAll(/\bobserve\(([^\n]*)/g)].map((m) => m[1]).filter((rest) => !rest.startsWith("feature, build)"));
  assert.ok(calls.length >= 7, `non-vacuity: the observation sites are found (${calls.length})`);
  for (const rest of calls) assert.match(rest, /^[a-z.]+, \(\) => \(\{/, `observe(${rest.slice(0, 40)}… must take a thunk`);
  // The three helpers used outside observe() are total: each catches and yields null (the event is then refused).
  for (const name of ["nowIso", "monoNow", "freshId"]) {
    const body = src.slice(src.indexOf(`const ${name} = `), src.indexOf("};", src.indexOf(`const ${name} = `)));
    assert.match(body, /try \{[\s\S]*catch \{[\s\S]*return null;/, `${name} is total`);
  }
});

// ── 6.49.0: the base:test slot is EVIDENCE — never an entry red, never S14 ────────────────────────────────────────────
import { entryVerdict as entryVerdictSlot } from "./entry-gates-core.mjs";
import { ENTRY_BASE_TEST_ID } from "./gate-run-core.mjs";

test("entryVerdict: a red or timed-out base:test slot is listed but never counted red or unattributed (6.49.0)", () => {
  const H = "a".repeat(64);
  const r = (seq, id, extra = {}) => ({
    seq,
    id,
    exit: 0,
    ran: true,
    timed_out: false,
    mutated: false,
    fp_before: H,
    fp_after: H,
    ...extra,
  });
  for (const slot of [{ exit: 1 }, { exit: 124, timed_out: true }]) {
    const v = entryVerdictSlot({ stamp: { runs: [r(0, ENTRY_BASE_TEST_ID, slot), r(1, "test")] }, featureDir: [], d0: "absent" });
    assert.equal(v.status, "green");
    assert.deepEqual(v.red, []);
    assert.deepEqual(v.unattributed, []);
    assert.deepEqual(v.unmeasured, [], "6.75.0: the slot is never listed unmeasured either");
    assert.deepEqual(
      v.gates.map((g) => g.id),
      [ENTRY_BASE_TEST_ID, "test"]
    );
  }
  // control: the same exit on verify's own `test` IS a red the run stops on
  const v = entryVerdictSlot({ stamp: { runs: [r(0, ENTRY_BASE_TEST_ID), r(1, "test", { exit: 1 })] }, featureDir: [], d0: "absent" });
  assert.equal(v.status, "red");
  assert.deepEqual(v.red, ["test"]);
});
